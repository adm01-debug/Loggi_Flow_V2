// Edge `eventos-inbox`: recebedor genérico da malha (grava em evento_inbox sem duplicar).
// Deploy com verify_jwt = false (a autenticação é a assinatura HMAC).
// Segredo: PROMO_EVENTOS_WEBHOOK_SECRETS — texto (vários por vírgula = rotação) ou
// chaves com nome: {"ativa":"...","proxima":"..."} / {"champions":{"ativa":"..."}}.
// Contrato: PROMO_EVENTOS_CONTRATO = off (padrão) | avisar | exigir (contratos/registro.json).
// Envelope: PROMO_EVENTOS_ENVELOPE = v1 (padrão) | v2 (cobra correlacao_id).
// Assinatura: PROMO_EVENTOS_ASSINATURA = estrito (padrão, só HMAC com x-timestamp)
//   | transicao (aceita também quem assina só o corpo cru, sem carimbo — sem
//   proteção contra réplica; é o dialeto de Champions, Gifts, Design e Estoki).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { lerModoAssinatura } from '../_shared/promo-tarefas/assinatura.ts';
import { lerChaves, lerModoEnvelope, todasAsChaves } from '../_shared/promo-tarefas/envelope.ts';
import { criarCaixaSupabase, criarHandlerRecebedor, lerModoContrato } from '../_shared/promo-tarefas/eventos.ts';
import { lerModoRemetente, lerRemetentes } from '../_shared/promo-tarefas/remetente.ts';
import { logErro } from '../_shared/logger.ts';

// Fabrica exportada para o harness (etapas 088/103) poder invocar sem rede.
// So le env quando chamada; importar o modulo continua sem exigir segredo.
export function criarHandler(): (req: Request) => Promise<Response> {
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const responder = criarHandlerRecebedor({
    segredos: todasAsChaves(lerChaves(Deno.env.get('PROMO_EVENTOS_WEBHOOK_SECRETS'))),
    // PROMO_EVENTOS_DE_<SISTEMA>: a chave de cada remetente, que só vale para o que ele publica.
    remetentes: lerRemetentes(Deno.env.toObject()),
    // PROMO_EVENTOS_REMETENTE: transicao (padrao, a chave comum continua valendo) | exigir.
    modoRemetente: lerModoRemetente(Deno.env.get('PROMO_EVENTOS_REMETENTE')),
    caixa: criarCaixaSupabase(supabase),
    // PROMO_EVENTOS_CONTRATO: off (padrao, nada muda) | avisar (log) | exigir (422).
    modoContrato: lerModoContrato(Deno.env.get('PROMO_EVENTOS_CONTRATO')),
    // PROMO_EVENTOS_ENVELOPE: v1 (padrao, nada muda) | v2 (correlacao obrigatoria).
    modoEnvelope: lerModoEnvelope(Deno.env.get('PROMO_EVENTOS_ENVELOPE')),
    // PROMO_EVENTOS_ASSINATURA: estrito (padrao, nada muda) | transicao (aceita
    // tambem o dialeto sem carimbo, que e o que os emissores de hoje mandam).
    modoAssinatura: lerModoAssinatura(Deno.env.get('PROMO_EVENTOS_ASSINATURA')),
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
