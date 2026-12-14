import "server-only";
import { and, asc, between, eq, inArray, sql, sum } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  atendimentos,
  encaminhamentos,
  pacientes,
  profissionais,
} from "@/lib/db/schema";
import { diasDecorridos, hojeISO, somarDias } from "@/lib/dominio/datas";
import { DIAS_AVISO_VENCIMENTO } from "@/lib/dominio/encaminhamentos";
import { verificarSessao } from "./sessao";

/** Grupos de pendência da tela inicial, nesta ordem (RF32). */
export const GRUPOS_PENDENCIA = [
  "aguardando_pagamento",
  "aguardando_recibo",
  "pronto_para_solicitar",
  "aguardando_reembolso",
];

// sum() do Postgres devolve numeric (texto no driver) e null sem linhas.
const somaCentavos = (coluna) =>
  sql`coalesce(${sum(coluna)}, 0)`.mapWith(Number);

/**
 * Números da tela inicial (RF32–RF34). `agora` só muda nos testes.
 */
export async function obterPainel({ agora = new Date() } = {}) {
  const { usuarioId } = await verificarSessao();
  const doUsuario = eq(atendimentos.usuarioId, usuarioId);
  const hoje = hojeISO(agora);
  const inicioMes = `${hoje.slice(0, 7)}-01`;
  const inicioAno = `${hoje.slice(0, 4)}-01-01`;

  const [porStatus, protocolos, [creditos], aVencer] = await Promise.all([
    db
      .select({
        status: atendimentos.status,
        quantidade: sql`count(*)`.mapWith(Number),
        valorCentavos: somaCentavos(atendimentos.valorPagoCentavos),
      })
      .from(atendimentos)
      .where(and(doUsuario, inArray(atendimentos.status, GRUPOS_PENDENCIA)))
      .groupBy(atendimentos.status),

    db
      .select({
        id: atendimentos.id,
        protocolo: atendimentos.protocolo,
        solicitadoEm: atendimentos.solicitadoEm,
        valorPagoCentavos: atendimentos.valorPagoCentavos,
        sessaoEm: atendimentos.sessaoEm,
        pacienteNome: pacientes.nome,
        profissionalNome: profissionais.nome,
      })
      .from(atendimentos)
      .innerJoin(pacientes, eq(pacientes.id, atendimentos.pacienteId))
      .innerJoin(
        profissionais,
        eq(profissionais.id, atendimentos.profissionalId),
      )
      .where(and(doUsuario, eq(atendimentos.status, "aguardando_reembolso")))
      .orderBy(asc(atendimentos.solicitadoEm), asc(atendimentos.sessaoEm)),

    db
      .select({
        mes: sql`coalesce(sum(${atendimentos.valorReembolsadoCentavos}) filter (where ${atendimentos.creditadoEm} >= ${inicioMes}), 0)`.mapWith(
          Number,
        ),
        ano: somaCentavos(atendimentos.valorReembolsadoCentavos),
      })
      .from(atendimentos)
      .where(
        and(
          doUsuario,
          eq(atendimentos.status, "reembolsado"),
          between(atendimentos.creditadoEm, inicioAno, hoje),
        ),
      ),

    db
      .select({
        id: encaminhamentos.id,
        especialidade: encaminhamentos.especialidade,
        validoAte: encaminhamentos.validoAte,
        pacienteNome: pacientes.nome,
      })
      .from(encaminhamentos)
      .innerJoin(pacientes, eq(pacientes.id, encaminhamentos.pacienteId))
      .where(
        and(
          eq(encaminhamentos.usuarioId, usuarioId),
          between(
            encaminhamentos.validoAte,
            hoje,
            somarDias(hoje, DIAS_AVISO_VENCIMENTO),
          ),
        ),
      )
      .orderBy(asc(encaminhamentos.validoAte), asc(pacientes.nome)),
  ]);

  const grupos = GRUPOS_PENDENCIA.map((status) => ({
    status,
    quantidade: 0,
    valorCentavos: 0,
    ...porStatus.find((g) => g.status === status),
  }));

  return {
    grupos,
    protocolos: protocolos.map((p) => ({
      ...p,
      dias: diasDecorridos(p.solicitadoEm, agora),
    })),
    aReceberCentavos: grupos.at(-1).valorCentavos,
    reembolsadoMesCentavos: creditos.mes,
    reembolsadoAnoCentavos: creditos.ano,
    encaminhamentosAVencer: aVencer.map((e) => ({
      ...e,
      dias: -diasDecorridos(e.validoAte, agora) || 0,
    })),
  };
}
