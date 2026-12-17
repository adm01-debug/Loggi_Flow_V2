/**
 * URLs assinadas do Supabase Storage guardadas em colunas de comprovante/NF
 * (`/storage/v1/object/sign/<bucket>/<caminho>?token=<jwt>`). O token é um JWT
 * com `exp`; depois dele o link responde 400 e nenhuma tela regenerava.
 * Estas funções puras derivam o caminho do arquivo e detectam a expiração, para
 * gerar uma URL nova a partir do caminho (o arquivo continua no storage).
 */

const PADRAO_OBJETO =
  /\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/?#]+)\/([^?#]+)/;

export interface CaminhoStorage {
  bucket: string;
  path: string;
}

/** Extrai bucket e caminho do arquivo de uma URL do storage; `null` se não for uma. */
export function extrairCaminhoStorage(
  url: string | null | undefined,
): CaminhoStorage | null {
  if (!url) return null;
  const match = PADRAO_OBJETO.exec(url);
  if (!match) return null;
  try {
    return { bucket: match[1], path: decodeURIComponent(match[2]) };
  } catch {
    return null;
  }
}

/** Lê `exp` (segundos epoch) do `token` da URL assinada; `null` se ausente/ilegível. */
export function expiracaoDaUrlAssinada(
  url: string | null | undefined,
): number | null {
  if (!url) return null;
  const consulta = url.split("?")[1]?.split("#")[0];
  const token = consulta ? new URLSearchParams(consulta).get("token") : null;
  const payload = token?.split(".")[1];
  if (!payload) return null;
  try {
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const json = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
    const exp = (JSON.parse(json) as { exp?: unknown }).exp;
    return typeof exp === "number" ? exp : null;
  } catch {
    return null;
  }
}

/**
 * `true` se a URL assinada já expirou (ou expira em até `margemSegundos`).
 * Sem `exp` legível não há como afirmar: devolve `false` e o link abre normal.
 */
export function urlAssinadaExpirada(
  url: string | null | undefined,
  agoraMs: number = Date.now(),
  margemSegundos = 60,
): boolean {
  const exp = expiracaoDaUrlAssinada(url);
  return exp !== null && exp * 1000 - margemSegundos * 1000 <= agoraMs;
}
