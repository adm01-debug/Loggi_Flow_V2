import { refDoProjeto, sanitizarUrlSupabase } from "@/lib/supabaseEnv";

/**
 * Etapa 179 do plano de UX: a chave onde o Supabase guarda a sessao.
 *
 * O `useAuth` ja lia a sessao em cache por uma copia desta conta; a
 * sincronizacao entre abas precisa da mesma chave para saber que a sessao
 * sumiu do navegador. Um valor so, num lugar so.
 */
const SUPABASE_URL =
  sanitizarUrlSupabase(import.meta.env.VITE_SUPABASE_URL) ?? "";

export const CHAVE_SESSAO = `sb-${refDoProjeto(SUPABASE_URL)}-auth-token`;

export default CHAVE_SESSAO;
