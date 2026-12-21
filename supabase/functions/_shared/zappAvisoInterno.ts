/**
 * Aviso INTERNO (colaboradores da Promo Brindes e grupos de trabalho) pela porta
 * unica do Zapp.
 *
 * A porta recusa telefone e JID cru (mural 2026-12-15, regra 1): o colaborador e
 * identificado pelo id ou e-mail no Departamento Pessoal e o grupo pela chave
 * cadastrada no Zapp (`group_keys`). Por isso este modulo monta os destinos a
 * partir de identificadores, nunca de numeros guardados no Loggi Flow.
 */

import { colaboradorEntregavel, grupoPorChave, lerEnvPadrao, type Destino } from "./zappMensagens.ts";

/** Colaboradores que recebem o aviso interno: ids do DP ou e-mails, separados. */
export const ENV_COLABORADORES = "WHATSAPP_INTERNO_COLABORADORES";
/** Grupos de trabalho do Zapp, por chave (`group_keys`). */
export const ENV_GRUPOS = "ZAPP_GRUPOS_INTERNOS";

/** Lista separada por virgula, ponto-e-virgula ou espaco, sem vazios. */
function lista(bruto: string | undefined): string[] {
  if (!bruto) return [];
  return bruto
    .split(/[,;\s]+/)
    .map((item) => item.trim())
    .filter((item) => item !== "");
}

/**
 * Destinos do aviso interno, sem repetir e numa ordem determinada: colaboradores
 * primeiro, grupos depois. Vazio = nada configurado, e o chamador responde 503.
 */
export function destinosInternos(
  lerEnv: (nome: string) => string | undefined = lerEnvPadrao,
): Destino[] {
  const colaboradores = lista(lerEnv(ENV_COLABORADORES))
    .map((item) => colaboradorEntregavel({ id: item.includes("@") ? null : item, email: item }))
    .filter((destino): destino is Destino => destino !== null);
  const grupos = lista(lerEnv(ENV_GRUPOS))
    .map((item) => grupoPorChave(item))
    .filter((destino): destino is Destino => destino !== null);
  const chave = (destino: Destino): string => {
    if ("colaboradorId" in destino) return `id:${destino.colaboradorId}`;
    if ("emailColaborador" in destino) return `email:${destino.emailColaborador}`;
    if ("grupoKey" in destino) return `grupo:${destino.grupoKey}`;
    return `telefone:${destino.telefone}`;
  };
  const vistos = new Set<string>();
  return [...colaboradores, ...grupos].filter((destino) => {
    const identificacao = chave(destino);
    if (vistos.has(identificacao)) return false;
    vistos.add(identificacao);
    return true;
  });
}