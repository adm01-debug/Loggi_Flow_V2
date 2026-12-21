// Edge `eventos-despachante`: entrega a outbox aos destinos, assinada.
// Chamada pelo cron (pg_cron + pg_net) a cada minuto com `x-cron-secret`.
// Segredos: PROMO_EVENTOS_CRON_SECRET e um por destino (nome em evento_destinos.segredo_env).
// O segredo do destino pode guardar várias chaves com nome ({"ativa":"...","proxima":"..."});
// a usada é a de evento_destinos.nome_chave.
// Deploy com verify_jwt = false (a autenticação é o x-cron-secret).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { criarFilaSupabase, criarHandlerDespachante } from '../_shared/promo-tarefas/eventos.ts';
import { logErro } from '../_shared/logger.ts';

// Só variáveis com o prefixo do kit podem ser lidas como segredo de destino.
const segredoDe = (nome: string) => (nome.startsWith('PROMO_EVENTOS_') ? Deno.env.get(nome) : undefined);

// Fabrica exportada para o harness (etapas 088/103) poder invocar sem rede.
// So le env quando chamada; importar o modulo continua sem exigir segredo.
export function criarHandler(): (req: Request) => Promise<Response> {
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const responder = criarHandlerDespachante({
    segredoCron: Deno.env.get('PROMO_EVENTOS_CRON_SECRET'),
    fila: criarFilaSupabase(supabase),
    segredoDe,
    // Sem injecao o kit cai no registrador global cru; o logErro redige PII (logger.ts).
    logErro,
  });

  // O kit responde 405 sem `Allow` (RFC 9110 §10.2.1 / contrato casosComuns);
  // o corpo e o status sao os do kit, so o cabecalho e acrescentado.
  return async (req: Request) => {
    const resposta = await responder(req);
    if (resposta.status === 405 && !resposta.headers.has('allow')) {
      const headers = new Headers(resposta.headers);
      headers.set('allow', 'POST');
      return new Response(resposta.body, { status: 405, headers });
    }
    return resposta;
  };
}

export const handler = (req: Request) => criarHandler()(req);

// Dentro do guarda: importar o modulo em teste nao sobe porta (EX-03).
if (import.meta.main) {
  Deno.serve(criarHandler());
}
