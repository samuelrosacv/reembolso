import "server-only";
import { and, count, eq, inArray } from "drizzle-orm";
import {
  ROTULOS_DOCUMENTO,
  ROTULOS_STATUS,
  documentosExigidos,
} from "@/lib/dominio/status";
import { db } from "@/lib/db";
import {
  atendimentoDocumentos,
  atendimentos,
  documentos,
} from "@/lib/db/schema";
import { novaChave, storage } from "@/lib/storage";
import { apagarDocumentosOrfaos } from "./atendimentos";
import { ErroDeNegocio, ehUuid } from "./erros";
import { verificarSessao } from "./sessao";

export const TIPOS_DOCUMENTO = ["comprovante_pagamento", "recibo"];

/**
 * Anexa um arquivo a um ou mais atendimentos (RF18, RF24).
 * Vários atendimentos só se forem do mesmo paciente e profissional.
 * Ordem: grava o arquivo, depois o banco; se o banco falhar, apaga o arquivo.
 * @param {{ tipo: string, atendimentoIds: string[], arquivo: { conteudo: Uint8Array, nome: string, mime: string } }} dados
 */
export async function anexarDocumento({ tipo, atendimentoIds, arquivo }) {
  const { usuarioId } = await verificarSessao();
  if (!TIPOS_DOCUMENTO.includes(tipo)) {
    throw new ErroDeNegocio("Escolha o tipo do documento.", { campo: "tipo" });
  }
  const ids = [...new Set(atendimentoIds)];
  if (!ids.length || !ids.every(ehUuid)) {
    throw new ErroDeNegocio("Atendimento não encontrado.");
  }

  const alvos = await db
    .select({
      pacienteId: atendimentos.pacienteId,
      profissionalId: atendimentos.profissionalId,
    })
    .from(atendimentos)
    .where(
      and(eq(atendimentos.usuarioId, usuarioId), inArray(atendimentos.id, ids)),
    );
  if (alvos.length !== ids.length)
    throw new ErroDeNegocio("Atendimento não encontrado.");
  const mesmoPar = alvos.every(
    (a) =>
      a.pacienteId === alvos[0].pacienteId &&
      a.profissionalId === alvos[0].profissionalId,
  );
  if (!mesmoPar) {
    throw new ErroDeNegocio(
      "Um mesmo documento só pode valer para sessões do mesmo paciente e profissional.",
    );
  }

  const chave = novaChave(usuarioId);
  await storage().salvar(chave, arquivo.conteudo, { mime: arquivo.mime });
  try {
    return await db.transaction(async (tx) => {
      const [criado] = await tx
        .insert(documentos)
        .values({
          usuarioId,
          tipo,
          chave,
          nomeOriginal: arquivo.nome,
          mime: arquivo.mime,
          bytes: arquivo.conteudo.byteLength,
        })
        .returning({ id: documentos.id });
      await tx.insert(atendimentoDocumentos).values(
        ids.map((atendimentoId) => ({
          atendimentoId,
          documentoId: criado.id,
        })),
      );
      return criado;
    });
  } catch (erro) {
    await storage().apagar(chave);
    throw erro;
  }
}

/**
 * Remove o documento de um atendimento (RF22, RF24). Se ele ficar sem atendimentos,
 * o registro e o arquivo são apagados. Um documento exigido pelo status não pode ser o
 * último do seu tipo.
 * @returns false se o vínculo não existir.
 */
export async function desvincularDocumento(atendimentoId, documentoId) {
  const { usuarioId } = await verificarSessao();
  if (!ehUuid(atendimentoId) || !ehUuid(documentoId)) return false;

  const [vinculo] = await db
    .select({ status: atendimentos.status, tipo: documentos.tipo })
    .from(atendimentoDocumentos)
    .innerJoin(
      atendimentos,
      eq(atendimentos.id, atendimentoDocumentos.atendimentoId),
    )
    .innerJoin(documentos, eq(documentos.id, atendimentoDocumentos.documentoId))
    .where(
      and(
        eq(atendimentos.usuarioId, usuarioId),
        eq(atendimentoDocumentos.atendimentoId, atendimentoId),
        eq(atendimentoDocumentos.documentoId, documentoId),
      ),
    );
  if (!vinculo) return false;

  if (documentosExigidos(vinculo.status).includes(vinculo.tipo)) {
    const [{ total }] = await db
      .select({ total: count() })
      .from(atendimentoDocumentos)
      .innerJoin(
        documentos,
        eq(documentos.id, atendimentoDocumentos.documentoId),
      )
      .where(
        and(
          eq(atendimentoDocumentos.atendimentoId, atendimentoId),
          eq(documentos.tipo, vinculo.tipo),
        ),
      );
    if (total <= 1) {
      throw new ErroDeNegocio(
        `O ${ROTULOS_DOCUMENTO[vinculo.tipo].toLowerCase()} é exigido na etapa "${ROTULOS_STATUS[vinculo.status]}". Anexe outro antes de remover este.`,
      );
    }
  }

  const chaves = await db.transaction(async (tx) => {
    await tx
      .delete(atendimentoDocumentos)
      .where(
        and(
          eq(atendimentoDocumentos.atendimentoId, atendimentoId),
          eq(atendimentoDocumentos.documentoId, documentoId),
        ),
      );
    return apagarDocumentosOrfaos(tx, usuarioId, [documentoId]);
  });
  await Promise.all(chaves.map((chave) => storage().apagar(chave)));
  return true;
}

/** Arquivo do documento, só para o dono. @returns null se não existir. */
export async function lerDocumento(id) {
  const { usuarioId } = await verificarSessao();
  if (!ehUuid(id)) return null;
  const [registro] = await db
    .select({
      chave: documentos.chave,
      nome: documentos.nomeOriginal,
      mime: documentos.mime,
    })
    .from(documentos)
    .where(and(eq(documentos.usuarioId, usuarioId), eq(documentos.id, id)));
  if (!registro) return null;
  const lido = await storage().ler(registro.chave);
  return lido && { ...lido, nome: registro.nome, mime: registro.mime };
}
