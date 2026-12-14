import { z } from "zod";
import { ROTULOS_STATUS } from "@/lib/dominio/status";

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const dataValida = (v) =>
  DATA.test(v) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);

const primeiro = (v) => (Array.isArray(v) ? v[0] : v);
const uuid = (v) => (z.uuid().safeParse(v).success ? v : undefined);

/**
 * RF36: filtros da lista a partir dos `searchParams`. Valores inválidos são ignorados,
 * como se o filtro não tivesse sido informado.
 * @returns {{ status?: string, pacienteId?: string, profissionalId?: string, de?: string, ate?: string }}
 */
export function lerFiltros(params) {
  const status = primeiro(params.status);
  const de = primeiro(params.de);
  const ate = primeiro(params.ate);
  const filtros = {
    status: status in ROTULOS_STATUS ? status : undefined,
    pacienteId: uuid(primeiro(params.paciente)),
    profissionalId: uuid(primeiro(params.profissional)),
    de: de && dataValida(de) ? de : undefined,
    ate: ate && dataValida(ate) ? ate : undefined,
  };
  return Object.fromEntries(
    Object.entries(filtros).filter(([, v]) => v !== undefined),
  );
}
