/**
 * Ambiente minimo dos testes de contrato, em modulo proprio de proposito.
 *
 * Varias edges leem a URL/chave do Supabase em escopo de modulo
 * (`lalamove-webhook/index.ts:17-18`), e `import` e avaliado antes de qualquer
 * linha do corpo do teste: `Deno.env.set` no topo do arquivo de teste roda
 * TARDE DEMAIS e o handler sobe com `supabaseUrl` indefinido, devolvendo 500
 * "supabaseUrl is required." em vez do 422 do contrato (medido: 4 casos do
 * lalamove falhavam assim). Importar este modulo ANTES do registro de handlers
 * garante a ordem.
 *
 * Valores de fachada: o que se mede e a recusa do corpo, nao a credencial — a
 * rede fica cortada no proprio teste.
 */
Deno.env.set("ALLOWED_ORIGINS", "https://loggi.gift.app.br");
Deno.env.set("SUPABASE_URL", "https://teste.supabase.co");
Deno.env.set("SUPABASE_ANON_KEY", "anon-de-teste");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-de-teste");
