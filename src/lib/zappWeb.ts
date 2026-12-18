/**
 * Links para o Zapp Web V2, o sistema de atendimento do ecossistema.
 *
 * Os botoes de WhatsApp apontavam para `https://wa.me/...`, que abre o WhatsApp
 * pessoal de quem clica: a conversa com a transportadora fica no celular de uma
 * pessoa, a equipe nao ve o historico e o atendimento nao entra em fila.
 * Apontando para o Zapp, a conversa sai do numero da empresa e fica registrada.
 *
 * O link e montado como
 * `?view=inbox&telefone=<numero>&origem=<sistema>&ref=<id>&texto=<mensagem>`,
 * no formato que o Loggi propoe ao Zapp. ATENCAO: ate 16/12/2026 o Zapp_Web_V2
 * NAO le esses parametros — `src/hooks/ui/useDeepLinks.ts` so interpreta o hash
 * (`#inbox`), e nao existe leitor de `?telefone`/`?texto` na main nem nas
 * branches. Enquanto o Zapp nao implementar (pedido registrado no mural,
 * 2026-12-16 07:50), o botao abre o Zapp na inbox inicial, sem o contato e sem o
 * rascunho. Quando implementar, `texto` pre-preenche o campo e o envio continua
 * sendo um clique humano.
 */

/**
 * Endereco do Zapp em producao. `zapp-web-v2.vercel.app` responde 503
 * `DEPLOYMENT_PAUSED`: o dominio vivo e `app.zappweb.app.br`, que serve o
 * receptor do deep link (`assets/Index-*.js`, com `get("telefone")`).
 * `VITE_ZAPP_URL` sobrepoe (homologacao ou dominio proprio).
 */
const ZAPP_URL_PADRAO = "https://app.zappweb.app.br";

export const zappBaseUrl = (): string => {
  const configurado = String(import.meta.env?.VITE_ZAPP_URL ?? "").trim();
  let base = configurado || ZAPP_URL_PADRAO;
  while (base.endsWith("/")) base = base.slice(0, -1);
  return base;
};

/**
 * Telefone em E.164 sem o `+` (`5511988887777`), ou `null` quando o cadastro
 * nao e um telefone brasileiro completo — fixo com 10 digitos ou celular com
 * 11, com ou sem o 55 na frente.
 */
export const normalizarTelefoneZapp = (raw?: string | null): string | null => {
  const digitos = (raw ?? "").replace(/\D/g, "");
  if (digitos.length < 10) return null;
  const semPais = digitos.startsWith("55") && digitos.length > 11 ? digitos.slice(2) : digitos;
  if (semPais.length < 10 || semPais.length > 11) return null;
  return `55${semPais}`;
};

/**
 * URL que abre no Zapp a conversa do telefone informado, ou `null` quando o
 * numero cadastrado esta incompleto (quem chama deixa de oferecer o botao).
 *
 * `ref` identifica o registro de origem no Loggi (id da transportadora) e
 * `texto` entra como rascunho da mensagem, ja escapado por `URLSearchParams`:
 * quem chama passa o texto cru, sem `encodeURIComponent`.
 */
export const buildZappConversaUrl = (
  telefone: string | null | undefined,
  opcoes: { ref?: string | null; texto?: string | null } = {},
): string | null => {
  const numero = normalizarTelefoneZapp(telefone);
  if (!numero) return null;
  const params = new URLSearchParams({ view: "inbox", telefone: numero, origem: "loggi" });
  if (opcoes.ref) params.set("ref", opcoes.ref);
  if (opcoes.texto) params.set("texto", opcoes.texto);
  return `${zappBaseUrl()}/?${params.toString()}`;
};
