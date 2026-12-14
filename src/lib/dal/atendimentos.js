import "server-only";
import {
  and,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  lt,
  ne,
  sql,
} from "drizzle-orm";
import { instanteDeEntradaLocal, somarDias } from "@/lib/dominio/datas";
import { resumoReembolso } from "@/lib/dominio/dinheiro";
import {
  aplicarTransicao,
  dadosEditaveis,
  desfazer,
  podeExcluir,
  statusInicial,
  verificarTransicao,
} from "@/lib/dominio/status";
import { db } from "@/lib/db";
import {
  atendimentoDocumentos,
  atendimentos,
  documentos,
  encaminhamentos,
  pacientes,
  profissionais,
} from "@/lib/db/schema";
import { storage } from "@/lib/storage";
import { ErroDeNegocio, ehUuid } from "./erros";
import { verificarSessao } from "./sessao";

const doUsuario = (usuarioId, id) =>
  and(eq(atendimentos.usuarioId, usuarioId), eq(atendimentos.id, id));

/**
 * Confere que paciente, profissional e encaminhamento são do usuário e combinam entre si.
 * Um profissional inativo só é aceito se já era o do atendimento (RF10).
 */
async function conferirVinculos(usuarioId, dados, { profissionalAtual } = {}) {
  const [paciente] = await db
    .select({ id: pacientes.id })
    .from(pacientes)
    .where(
      and(
        eq(pacientes.usuarioId, usuarioId),
        eq(pacientes.id, dados.pacienteId),
      ),
    );
  if (!paciente)
    throw new ErroDeNegocio("Escolha o paciente.", { campo: "pacienteId" });

  const [profissional] = await db
    .select({ id: profissionais.id, ativo: profissionais.ativo })
    .from(profissionais)
    .where(
      and(
        eq(profissionais.usuarioId, usuarioId),
        eq(profissionais.id, dados.profissionalId),
      ),
    );
  if (
    !profissional ||
    (!profissional.ativo && profissional.id !== profissionalAtual)
  ) {
    throw new ErroDeNegocio("Escolha um profissional ativo.", {
      campo: "profissionalId",
    });
  }

  if (dados.encaminhamentoId) {
    const [encaminhamento] = await db
      .select({ pacienteId: encaminhamentos.pacienteId })
      .from(encaminhamentos)
      .where(
        and(
          eq(encaminhamentos.usuarioId, usuarioId),
          eq(encaminhamentos.id, dados.encaminhamentoId),
        ),
      );
    if (encaminhamento?.pacienteId !== dados.pacienteId) {
      throw new ErroDeNegocio("Escolha um encaminhamento deste paciente.", {
        campo: "encaminhamentoId",
      });
    }
  }
}

/** RF17: cria o atendimento; o status inicial depende da data (CA04, CA05). */
export async function criarAtendimento(dados) {
  const { usuarioId } = await verificarSessao();
  await conferirVinculos(usuarioId, dados);

  const [criado] = await db
    .insert(atendimentos)
    .values({
      usuarioId,
      pacienteId: dados.pacienteId,
      profissionalId: dados.profissionalId,
      encaminhamentoId: dados.encaminhamentoId ?? null,
      sessaoEm: dados.sessaoEm,
      valorPagoCentavos: dados.valorPagoCentavos,
      observacoes: dados.observacoes ?? null,
      status: statusInicial(dados.sessaoEm),
    })
    .returning({ id: atendimentos.id, status: atendimentos.status });
  return criado;
}

/**
 * RF23: até Pronto para solicitar, todos os dados mudam; depois, só as observações.
 * @returns o id, ou null se não existir.
 */
export async function atualizarAtendimento(id, dados) {
  const { usuarioId } = await verificarSessao();
  if (!ehUuid(id)) return null;
  const [atual] = await db
    .select({
      status: atendimentos.status,
      profissionalId: atendimentos.profissionalId,
    })
    .from(atendimentos)
    .where(doUsuario(usuarioId, id));
  if (!atual) return null;

  let campos = { observacoes: dados.observacoes ?? null };
  if (dadosEditaveis(atual.status)) {
    await conferirVinculos(usuarioId, dados, {
      profissionalAtual: atual.profissionalId,
    });
    if (atual.status !== "agendado" && dados.sessaoEm > new Date()) {
      throw new ErroDeNegocio(
        "Uma sessão já realizada não pode ter data no futuro.",
        {
          campo: "sessaoEm",
        },
      );
    }
    campos = {
      ...campos,
      pacienteId: dados.pacienteId,
      profissionalId: dados.profissionalId,
      encaminhamentoId: dados.encaminhamentoId ?? null,
      sessaoEm: dados.sessaoEm,
      valorPagoCentavos: dados.valorPagoCentavos,
    };
  }

  await db.update(atendimentos).set(campos).where(doUsuario(usuarioId, id));
  return { id };
}

/** Exclui o atendimento e os documentos que só ele usava. @returns false se não existir. */
export async function excluirAtendimento(id) {
  const { usuarioId } = await verificarSessao();
  if (!ehUuid(id)) return false;
  const [atual] = await db
    .select({ status: atendimentos.status })
    .from(atendimentos)
    .where(doUsuario(usuarioId, id));
  if (!atual) return false;
  if (!podeExcluir(atual.status)) {
    throw new ErroDeNegocio(
      "Só é possível excluir atendimentos agendados, aguardando pagamento ou cancelados.",
    );
  }

  const chaves = await db.transaction(async (tx) => {
    const vinculados = await tx
      .select({ id: atendimentoDocumentos.documentoId })
      .from(atendimentoDocumentos)
      .where(eq(atendimentoDocumentos.atendimentoId, id));
    await tx.delete(atendimentos).where(doUsuario(usuarioId, id));
    return apagarDocumentosOrfaos(
      tx,
      usuarioId,
      vinculados.map((v) => v.id),
    );
  });
  await Promise.all(chaves.map((chave) => storage().apagar(chave)));
  return true;
}

/**
 * Apaga, entre os documentos dados do usuário, os que ficaram sem atendimento.
 * Uso interno da DAL, dentro de uma transação. @returns as chaves dos arquivos.
 */
export async function apagarDocumentosOrfaos(tx, usuarioId, documentoIds) {
  if (!documentoIds.length) return [];
  const apagados = await tx
    .delete(documentos)
    .where(
      and(
        eq(documentos.usuarioId, usuarioId),
        inArray(documentos.id, documentoIds),
        sql`not exists (select 1 from ${atendimentoDocumentos} where ${atendimentoDocumentos.documentoId} = ${documentos.id})`,
      ),
    )
    .returning({ chave: documentos.chave });
  return apagados.map((d) => d.chave);
}

/** Atendimento com paciente, profissional, encaminhamento e documentos. */
export async function obterAtendimento(id) {
  const { usuarioId } = await verificarSessao();
  if (!ehUuid(id)) return null;

  const [linha] = await db
    .select({
      atendimento: atendimentos,
      paciente: { id: pacientes.id, nome: pacientes.nome },
      profissional: {
        id: profissionais.id,
        nome: profissionais.nome,
        especialidade: profissionais.especialidade,
        telefone: profissionais.telefone,
        ativo: profissionais.ativo,
      },
      encaminhamento: {
        id: encaminhamentos.id,
        especialidade: encaminhamentos.especialidade,
        emitidoEm: encaminhamentos.emitidoEm,
        validoAte: encaminhamentos.validoAte,
      },
    })
    .from(atendimentos)
    .innerJoin(pacientes, eq(pacientes.id, atendimentos.pacienteId))
    .innerJoin(profissionais, eq(profissionais.id, atendimentos.profissionalId))
    .leftJoin(
      encaminhamentos,
      eq(encaminhamentos.id, atendimentos.encaminhamentoId),
    )
    .where(doUsuario(usuarioId, id));
  if (!linha) return null;

  const outrosVinculos = db
    .select({
      documentoId: atendimentoDocumentos.documentoId,
      total: count().as("total"),
    })
    .from(atendimentoDocumentos)
    .where(ne(atendimentoDocumentos.atendimentoId, id))
    .groupBy(atendimentoDocumentos.documentoId)
    .as("outros_vinculos");

  const docs = await db
    .select({
      id: documentos.id,
      tipo: documentos.tipo,
      nomeOriginal: documentos.nomeOriginal,
      mime: documentos.mime,
      bytes: documentos.bytes,
      criadoEm: documentos.criadoEm,
      outrasSessoes: sql`coalesce(${outrosVinculos.total}, 0)`.mapWith(Number),
    })
    .from(atendimentoDocumentos)
    .innerJoin(documentos, eq(documentos.id, atendimentoDocumentos.documentoId))
    .leftJoin(outrosVinculos, eq(outrosVinculos.documentoId, documentos.id))
    .where(eq(atendimentoDocumentos.atendimentoId, id))
    .orderBy(documentos.criadoEm);

  return {
    ...linha.atendimento,
    paciente: linha.paciente,
    profissional: linha.profissional,
    encaminhamento: linha.encaminhamento?.id ? linha.encaminhamento : null,
    documentos: docs,
    reembolso:
      linha.atendimento.valorReembolsadoCentavos === null
        ? null
        : resumoReembolso(
            linha.atendimento.valorPagoCentavos,
            linha.atendimento.valorReembolsadoCentavos,
          ),
  };
}

/**
 * Condição dos filtros da lista (RF36). O período usa o dia inteiro em São Paulo:
 * de 00:00 da data inicial até antes de 00:00 do dia seguinte à data final.
 */
function condicaoDaLista(usuarioId, filtros = {}) {
  const { status, pacienteId, profissionalId, de, ate } = filtros;
  const ids = [pacienteId, profissionalId].filter(Boolean);
  if (!ids.every(ehUuid)) return null;
  return and(
    eq(atendimentos.usuarioId, usuarioId),
    status ? eq(atendimentos.status, status) : undefined,
    pacienteId ? eq(atendimentos.pacienteId, pacienteId) : undefined,
    profissionalId
      ? eq(atendimentos.profissionalId, profissionalId)
      : undefined,
    de
      ? gte(atendimentos.sessaoEm, instanteDeEntradaLocal(`${de}T00:00`))
      : undefined,
    ate
      ? lt(
          atendimentos.sessaoEm,
          instanteDeEntradaLocal(`${somarDias(ate, 1)}T00:00`),
        )
      : undefined,
  );
}

/**
 * RF35, RF36: lista filtrada, da sessão mais recente para a mais antiga.
 * @param {{ status?: string, pacienteId?: string, profissionalId?: string, de?: string, ate?: string }} [filtros]
 */
export async function listarAtendimentos(filtros) {
  const { usuarioId } = await verificarSessao();
  const condicao = condicaoDaLista(usuarioId, filtros);
  if (!condicao) return [];
  return db
    .select({
      id: atendimentos.id,
      sessaoEm: atendimentos.sessaoEm,
      status: atendimentos.status,
      valorPagoCentavos: atendimentos.valorPagoCentavos,
      valorReembolsadoCentavos: atendimentos.valorReembolsadoCentavos,
      pacienteNome: pacientes.nome,
      profissionalNome: profissionais.nome,
    })
    .from(atendimentos)
    .innerJoin(pacientes, eq(pacientes.id, atendimentos.pacienteId))
    .innerJoin(profissionais, eq(profissionais.id, atendimentos.profissionalId))
    .where(condicao)
    .orderBy(desc(atendimentos.sessaoEm));
}

/** RF36: quantidade, total pago e total reembolsado dos itens filtrados. */
export async function totaisAtendimentos(filtros) {
  const { usuarioId } = await verificarSessao();
  const condicao = condicaoDaLista(usuarioId, filtros);
  const vazio = {
    quantidade: 0,
    totalPagoCentavos: 0,
    totalReembolsadoCentavos: 0,
  };
  if (!condicao) return vazio;
  const [totais] = await db
    .select({
      quantidade: sql`count(*)`.mapWith(Number),
      totalPagoCentavos:
        sql`coalesce(sum(${atendimentos.valorPagoCentavos}), 0)`.mapWith(
          Number,
        ),
      totalReembolsadoCentavos:
        sql`coalesce(sum(${atendimentos.valorReembolsadoCentavos}), 0)`.mapWith(
          Number,
        ),
    })
    .from(atendimentos)
    .where(condicao);
  return totais ?? vazio;
}

/**
 * RF24: outras sessões do mesmo paciente e profissional, para aplicar o mesmo documento.
 * Exclui as canceladas.
 */
export async function listarSessoesIrmas(id) {
  const { usuarioId } = await verificarSessao();
  if (!ehUuid(id)) return [];
  const [base] = await db
    .select({
      pacienteId: atendimentos.pacienteId,
      profissionalId: atendimentos.profissionalId,
    })
    .from(atendimentos)
    .where(doUsuario(usuarioId, id));
  if (!base) return [];

  return db
    .select({
      id: atendimentos.id,
      sessaoEm: atendimentos.sessaoEm,
      status: atendimentos.status,
    })
    .from(atendimentos)
    .where(
      and(
        eq(atendimentos.usuarioId, usuarioId),
        eq(atendimentos.pacienteId, base.pacienteId),
        eq(atendimentos.profissionalId, base.profissionalId),
        ne(atendimentos.id, id),
        ne(atendimentos.status, "cancelado"),
      ),
    )
    .orderBy(desc(atendimentos.sessaoEm))
    .limit(30);
}

// ---------------------------------------------------------------------------
// Etapas do reembolso (RF25–RF31). As regras ficam em dominio/status.js.
// ---------------------------------------------------------------------------

/**
 * Lê e trava (FOR UPDATE) os atendimentos do usuário, com os tipos de documento de cada um,
 * no formato que verificarTransicao espera.
 */
async function lerParaTransicao(tx, usuarioId, ids) {
  const linhas = await tx
    .select()
    .from(atendimentos)
    .where(
      and(eq(atendimentos.usuarioId, usuarioId), inArray(atendimentos.id, ids)),
    )
    .for("update");
  if (!linhas.length) return [];

  const tipos = await tx
    .selectDistinct({
      atendimentoId: atendimentoDocumentos.atendimentoId,
      tipo: documentos.tipo,
    })
    .from(atendimentoDocumentos)
    .innerJoin(documentos, eq(documentos.id, atendimentoDocumentos.documentoId))
    .where(
      inArray(
        atendimentoDocumentos.atendimentoId,
        linhas.map((l) => l.id),
      ),
    );
  return linhas.map((linha) => ({
    ...linha,
    documentos: tipos
      .filter((t) => t.atendimentoId === linha.id)
      .map((t) => ({ tipo: t.tipo })),
  }));
}

const gravar = (tx, usuarioId, id, colunas) =>
  tx.update(atendimentos).set(colunas).where(doUsuario(usuarioId, id));

/**
 * Muda o status de um atendimento (RF25–RF29).
 * @returns null se não existir; `{ ok: false, faltando, erros }` se faltar algo; `{ ok: true }`.
 */
export async function transicionarAtendimento(id, acao, dados = {}) {
  const { usuarioId } = await verificarSessao();
  if (!ehUuid(id)) return null;
  return db.transaction(async (tx) => {
    const [atual] = await lerParaTransicao(tx, usuarioId, [id]);
    if (!atual) return null;
    const verificacao = verificarTransicao(atual, acao, dados);
    if (!verificacao.ok) return verificacao;
    await gravar(tx, usuarioId, id, aplicarTransicao(atual, acao, dados));
    return { ok: true };
  });
}

/**
 * RF31: aplica a mesma ação a vários atendimentos no mesmo status, numa transação.
 * O lote não é atômico: os que não cumprem os pré-requisitos ficam de fora (plano, 5.3).
 * @returns {{ avancados: string[], pulados: { id: string, motivo: string }[] }}
 */
export async function transicionarEmLote(ids, acao, dados = {}) {
  const { usuarioId } = await verificarSessao();
  const unicos = [...new Set(ids)];
  if (!unicos.length || !unicos.every(ehUuid)) {
    throw new ErroDeNegocio("Atendimento não encontrado.");
  }
  return db.transaction(async (tx) => {
    const lidos = await lerParaTransicao(tx, usuarioId, unicos);
    if (lidos.length !== unicos.length) {
      throw new ErroDeNegocio("Atendimento não encontrado.");
    }
    if (new Set(lidos.map((a) => a.status)).size > 1) {
      throw new ErroDeNegocio(
        "Escolha atendimentos que estejam todos no mesmo status.",
      );
    }

    const avancados = [];
    const pulados = [];
    for (const atual of lidos) {
      const verificacao = verificarTransicao(atual, acao, dados);
      if (!verificacao.ok) {
        pulados.push({ id: atual.id, motivo: verificacao.faltando.join("; ") });
        continue;
      }
      await gravar(
        tx,
        usuarioId,
        atual.id,
        aplicarTransicao(atual, acao, dados),
      );
      avancados.push(atual.id);
    }
    return { avancados, pulados };
  });
}

/**
 * RF30: desfaz a última mudança de status.
 * @returns null se não existir; false se não houver o que desfazer; true.
 */
export async function desfazerUltimaMudanca(id) {
  const { usuarioId } = await verificarSessao();
  if (!ehUuid(id)) return null;
  return db.transaction(async (tx) => {
    const [atual] = await tx
      .select({ desfazer: atendimentos.desfazer })
      .from(atendimentos)
      .where(doUsuario(usuarioId, id))
      .for("update");
    if (!atual) return null;
    const colunas = desfazer(atual);
    if (!colunas) return false;
    await gravar(tx, usuarioId, id, colunas);
    return true;
  });
}

/**
 * RF27: último valor reembolsado do mesmo profissional, ou o valor pago.
 * Nunca passa do valor pago deste atendimento.
 * @returns centavos, ou null se o atendimento não existir.
 */
export async function sugerirValorReembolsado(id) {
  const { usuarioId } = await verificarSessao();
  if (!ehUuid(id)) return null;
  const [atual] = await db
    .select({
      profissionalId: atendimentos.profissionalId,
      valorPagoCentavos: atendimentos.valorPagoCentavos,
    })
    .from(atendimentos)
    .where(doUsuario(usuarioId, id));
  if (!atual) return null;

  const [ultimo] = await db
    .select({ valor: atendimentos.valorReembolsadoCentavos })
    .from(atendimentos)
    .where(
      and(
        eq(atendimentos.usuarioId, usuarioId),
        eq(atendimentos.profissionalId, atual.profissionalId),
        ne(atendimentos.id, id),
        isNotNull(atendimentos.valorReembolsadoCentavos),
      ),
    )
    .orderBy(desc(atendimentos.creditadoEm), desc(atendimentos.atualizadoEm))
    .limit(1);
  return Math.min(ultimo?.valor ?? Infinity, atual.valorPagoCentavos);
}
