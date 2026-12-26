/**
 * Etapa 144 do PLANO_FRONTEND_CONTRATOS_190_ETAPAS: dado que pertence a quem
 * estava logado nao pode sobrar no navegador para o proximo usuario.
 *
 * O `signOut` ja limpa os rascunhos (etapa 090). Faltavam as chaves escritas
 * por outros modulos sem prefixo nem dono: a fila de operacoes offline pode
 * carregar payload de coleta/expedicao, e as origens de despacho guardam o
 * endereco do remetente. Preferencias (tema, motion, tooltips, instalacao do
 * PWA) ficam: nao identificam ninguem e servem ao proximo login.
 */

import { CHAVE_FILA } from "@/lib/filaPendencias";
import { CHAVE_ORIGEM_PADRAO, CHAVE_ORIGENS } from "@/lib/rodonaves/origens";

const CHAVES_DO_USUARIO = [
  CHAVE_FILA,
  CHAVE_ORIGENS,
  CHAVE_ORIGEM_PADRAO,
  "rte-conta-situacao",
];

/** Remove as chaves de dado pessoal. Nunca lanca: logout nao pode quebrar. */
export function limparDadosLocaisDoUsuario(): void {
  if (typeof localStorage === "undefined") return;
  try {
    CHAVES_DO_USUARIO.forEach((chave) => localStorage.removeItem(chave));
  } catch {
    // Armazenamento indisponivel: nada a limpar.
  }
}

export const CHAVES_LOCAIS_DO_USUARIO = CHAVES_DO_USUARIO;
