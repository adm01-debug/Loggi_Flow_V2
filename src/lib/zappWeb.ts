/**
 * Links para o Zapp Web V2, o sistema de atendimento do ecossistema.
 *
 * Os botoes de WhatsApp apontavam para `https://wa.me/...`, que abre o WhatsApp
 * pessoal de quem clica: a conversa com a transportadora fica no celular de uma
 * pessoa, a equipe nao ve o historico e o atendimento nao entra em fila.
 * Apontando para o Zapp, a conversa sai do numero da empresa e fica registrada.
 *
 * O Zapp resolve o telefone para o contato na rota
 * `?view=inbox&telefone=<numero>&origem=<sistema>&ref=<id>&texto=<mensagem>`
 * (Zapp_Web_V2, src/hooks/system/useDeepLinkTelefone.ts). `texto` apenas
 * pre-preenche o campo da mensagem — o envio continua sendo um clique humano.
 */

/**
 * Endereco do Zapp em producao. `VITE_ZAPP_URL` sobrepoe (homologacao ou
 * dominio proprio).
 */
const ZAPP_URL_PADRAO = "https://zapp-web-v2.vercel.app";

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
