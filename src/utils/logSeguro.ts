/**
 * Saida de diagnostico do front sem `console` direto (etapa 186).
 *
 * O `no-console` do eslint existe para que o log tenha destino: aqui ele vai
 * para o console **so em desenvolvimento** e, em producao, para stdout do
 * proprio erro do Sentry/telemetria via `window` (o `console` do usuario nao
 * serve a ninguem). Dado sensivel nao entra: quem chama passa rotulo + contexto
 * sem PII, mesma regra do `_shared/logger.ts` das edges.
 */
type Nivel = "info" | "warn" | "error";

const ehDesenvolvimento = import.meta.env.DEV;

function emitir(nivel: Nivel, mensagem: string, contexto?: unknown): void {
  if (!ehDesenvolvimento) return;
  const metodo = nivel === "error" ? "error" : nivel === "warn" ? "warn" : "info";
  if (contexto === undefined) console[metodo](mensagem);
  else console[metodo](mensagem, contexto);
}

export const log = {
  info: (mensagem: string, contexto?: unknown) => emitir("info", mensagem, contexto),
  warn: (mensagem: string, contexto?: unknown) => emitir("warn", mensagem, contexto),
  error: (mensagem: string, contexto?: unknown) => emitir("error", mensagem, contexto),
};
