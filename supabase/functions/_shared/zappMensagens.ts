/**
 * Porta unica de envio de WhatsApp do ecossistema: a edge `external-send-message`
 * do Zapp Web V2. O Loggi Flow nao fala com a Evolution — a instancia, o registro
 * de envio e a auditoria moram no Zapp (decisao da porta unica, mural
 * 2026-12-14). Sem a porta publicada o envio falha fechado (`aguardando`), nunca
 * por caminho alternativo.
 *
 * Contrato: `POST` com `x-cron-secret: ZAPP_MENSAGENS_SECRET` e corpo
 * `{ action: "send", project, audience, text, request_id, recipients | group_keys | group_jids }`.
 */

/** Slug deste sistema na porta unica (dado, nao literal espalhado). */
export const PROJETO = "loggi_flow";
export const TEXTO_MAX = 4096;
const TIMEOUT_MS = 10_000;

/**
 * Destino aceito pela porta unica. Aviso INTERNO (colaborador e grupo de
 * trabalho) usa identificador: colaborador pelo id/e-mail no DP, grupo pela
 * chave cadastrada no Zapp — a porta recusa telefone e JID cru (mural
 * 2026-12-15, regra 1).
 *
 * `{ telefone }` existe so para cliente/transportadora, que ainda nao tem
 * contrato com o Zapp: essas acoes ficam fechadas por flag em
 * `avisoAoCliente.ts` e este destino so chega a porta quando o contrato de
 * mensagem a cliente existir.
 */
export type Destino =
  | { colaboradorId: string }
  | { emailColaborador: string }
  | { grupoKey: string }
  | { telefone: string };

export interface ResultadoZapp {
  ok: boolean;
  entregues?: number;
  duplicado?: boolean;
  motivo?: string;
  aguardando?: string;
}

/**
 * Telefone entregavel: so digitos em E.164. Numero local de 10 ou 11 digitos
 * ganha o DDI 55. Usado apenas no caminho cliente/transportadora, que ainda nao
 * tem contrato com o Zapp.
 */
export function telefoneEntregavel(bruto: string | null | undefined): string | null {
  if (!bruto) return null;
  const digitos = bruto.replace(/\D/g, "");
  if (digitos.length === 10 || digitos.length === 11) return `55${digitos}`;
  return /^[0-9]{12,15}$/.test(digitos) ? digitos : null;
}

/**
 * Colaborador por id ou e-mail: a porta identifica a pessoa no DP. Id e tratado
 * como opaco (o DP decide o formato); o e-mail precisa ter cara de e-mail.
 */
export function colaboradorEntregavel(
  entrada: { id?: string | null; email?: string | null },
): Destino | null {
  const id = (entrada.id ?? "").trim();
  if (id !== "") return { colaboradorId: id };
  const email = (entrada.email ?? "").trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? { emailColaborador: email } : null;
}

/**
 * Chave de grupo de trabalho cadastrada no Zapp (`group_keys`). JID cru
 * (`...@g.us`) e recusado: a porta resolve o grupo pela chave, nao pelo JID.
 */
export function grupoPorChave(bruto: string | null | undefined): Destino | null {
  const limpo = (bruto ?? "").trim();
  if (limpo === "" || limpo.includes("@")) return null;
  return { grupoKey: limpo };
}

/**
 * Leitura de secret sem amarrar o modulo ao tipo global do Deno: o mesmo
 * arquivo roda na edge (Deno) e no vitest (Node), onde `Deno` nao existe.
 */
export function lerEnvPadrao(nome: string): string | undefined {
  const deno = (globalThis as {
    Deno?: { env: { get(chave: string): string | undefined } };
  }).Deno;
  return deno?.env.get(nome);
}

/** `ZAPP_MENSAGENS_URL` tem de ser https e o segredo precisa ter corpo (>=16). */
export function configuracaoZapp(
  lerEnv: (nome: string) => string | undefined = lerEnvPadrao,
): { url: string; segredo: string } | null {
  const url = (lerEnv("ZAPP_MENSAGENS_URL") ?? "").trim();
  const segredo = (lerEnv("ZAPP_MENSAGENS_SECRET") ?? "").trim();
  if (!url.startsWith("https://") || segredo.length < 16) return null;
  return { url, segredo };
}

export function corpoDoEnvio(
  destino: Destino,
  texto: string,
  requestId: string,
): Record<string, unknown> {
  const base = { action: "send", project: PROJETO, text: texto, request_id: requestId };
  if ("colaboradorId" in destino) {
    return {
      ...base,
      audience: "collaborator",
      recipients: [{ collaborator_id: destino.colaboradorId }],
    };
  }
  if ("emailColaborador" in destino) {
    return {
      ...base,
      audience: "collaborator",
      recipients: [{ email: destino.emailColaborador }],
    };
  }
  if ("grupoKey" in destino) {
    return { ...base, audience: "group", group_keys: [destino.grupoKey] };
  }
  return { ...base, audience: "client", recipients: [{ phone: destino.telefone }] };
}

export interface OpcoesEnvio {
  lerEnv?: (nome: string) => string | undefined;
  fetcher?: (url: string, init: RequestInit) => Promise<Response>;
  requestId?: string;
}

/**
 * Envia um texto para um destino. Nunca lanca: devolve `motivo`/`aguardando`
 * para o chamador decidir o status HTTP e a trilha.
 */
export async function enviarPeloZapp(
  destino: Destino,
  texto: string,
  opcoes: OpcoesEnvio = {},
): Promise<ResultadoZapp> {
  const lerEnv = opcoes.lerEnv ?? lerEnvPadrao;
  const config = configuracaoZapp(lerEnv);
  if (config === null) return { ok: false, aguardando: "canal_zapp_nao_configurado" };

  const limpo = texto.trim();
  if (limpo.length === 0 || limpo.length > TEXTO_MAX) return { ok: false, motivo: "texto_invalido" };
  if ("colaboradorId" in destino && destino.colaboradorId.trim() === "") {
    return { ok: false, motivo: "destino_invalido" };
  }
  if ("emailColaborador" in destino && colaboradorEntregavel({ email: destino.emailColaborador }) === null) {
    return { ok: false, motivo: "destino_invalido" };
  }
  if ("grupoKey" in destino && grupoPorChave(destino.grupoKey) === null) {
    return { ok: false, motivo: "destino_invalido" };
  }
  if ("telefone" in destino && telefoneEntregavel(destino.telefone) === null) {
    return { ok: false, motivo: "telefone_invalido" };
  }

  const fetcher = opcoes.fetcher ?? ((url: string, init: RequestInit) => fetch(url, init));
  const requestId = opcoes.requestId ?? crypto.randomUUID();
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const resposta = await fetcher(config.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-cron-secret": config.segredo },
      body: JSON.stringify(corpoDoEnvio(destino, limpo, requestId)),
      signal: abort.signal,
    });
    if (!resposta.ok) {
      await resposta.body?.cancel().catch(() => {});
      return { ok: false, motivo: `zapp_http_${resposta.status}` };
    }
    const dados = await resposta.json().catch(() => null) as
      | { delivered?: number; duplicate?: number }
      | null;
    if (dados === null) return { ok: false, motivo: "resposta_ilegivel" };
    const entregues = typeof dados.delivered === "number" ? dados.delivered : 0;
    const duplicado = (typeof dados.duplicate === "number" ? dados.duplicate : 0) > 0;
    if (entregues === 0 && !duplicado) return { ok: false, motivo: "nao_entregue" };
    return { ok: true, entregues, duplicado };
  } catch (erro) {
    return { ok: false, motivo: erro instanceof Error ? erro.message : String(erro) };
  } finally {
    clearTimeout(timer);
  }
}

/** Grupo de trabalho cadastrado no Zapp: `ZAPP_GRUPO_<PROPOSITO>` carrega a chave. */
export async function enviarParaGrupo(
  proposito: string,
  texto: string,
  opcoes: OpcoesEnvio = {},
): Promise<ResultadoZapp> {
  const lerEnv = opcoes.lerEnv ?? lerEnvPadrao;
  const chave = (lerEnv(`ZAPP_GRUPO_${proposito.toUpperCase()}`) ?? "").trim();
  if (chave === "") return { ok: false, aguardando: `grupo_nao_configurado:${proposito}` };
  return await enviarPeloZapp({ grupoKey: chave }, texto, opcoes);
}