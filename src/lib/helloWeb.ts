/**
 * Links para o Hello V3, a central de chamadas do ecossistema.
 *
 * Na ocorrencia o operador tinha e-mail e WhatsApp, mas para FALAR com o SAC da
 * transportadora ele copiava o numero e discava do proprio celular: a ligacao
 * saia de um aparelho pessoal, sem gravacao, sem fila e sem nada registrado no
 * sistema. Apontando para o Hello, a chamada sai pela central da empresa, com
 * gravacao e historico.
 *
 * Rota do Hello: `/calls?tel=<numero>&origem=<sistema>&ref=<id>&nome=<nome>`
 * (Hello_V3, src/hooks/useDeepLinkTelefone.ts): o Hello preenche o softphone e
 * espera o clique em Ligar — nunca disca sozinho.
 */

import { normalizarTelefoneZapp } from "@/lib/zappWeb";

/**
 * Endereco do Hello em producao (`https://hello-v3.vercel.app` responde 200).
 * `VITE_HELLO_URL` sobrepoe (homologacao ou dominio proprio).
 */
const HELLO_URL_PADRAO = "https://hello-v3.vercel.app";

export const helloBaseUrl = (): string => {
  const configurado = String(import.meta.env?.VITE_HELLO_URL ?? "").trim();
  let base = configurado || HELLO_URL_PADRAO;
  while (base.endsWith("/")) base = base.slice(0, -1);
  return base;
};

/**
 * URL que abre no Hello a central com o telefone preenchido, ou `null` quando o
 * cadastro nao e um telefone brasileiro completo (quem chama deixa de oferecer
 * o botao, em vez de abrir link quebrado).
 *
 * A chave do telefone e a mesma do Zapp (`55` + DDD + numero, so digitos), por
 * isso reaproveita `normalizarTelefoneZapp` em vez de duplicar a regra.
 *
 * `ref` identifica o registro de origem no Loggi (id da transportadora) e
 * `nome` rotula o contato no softphone.
 */
export const buildHelloChamadaUrl = (
  telefone: string | null | undefined,
  opcoes: { ref?: string | null; nome?: string | null } = {},
): string | null => {
  const numero = normalizarTelefoneZapp(telefone);
  if (!numero) return null;
  const params = new URLSearchParams({ tel: numero, origem: "loggi" });
  if (opcoes.ref) params.set("ref", opcoes.ref);
  if (opcoes.nome) params.set("nome", opcoes.nome);
  return `${helloBaseUrl()}/calls?${params.toString()}`;
};
