# 🛠️ LogiFlow Incident Playbook

Protocolos de resposta rápida para manutenção da excelência 10/10.

## 🚨 Nível 1 — Indisponibilidade Total do Sistema

1. **Verificar Status Cloud:** painel do Supabase (projeto `jvfhclubfpxrtrrazrgr`) e dashboard do Vercel (projeto `loggi-flow-v2`, team `juca1`). **Não há Cloudflare** na frente da aplicação.
2. **PWA Offline:** O sistema deve exibir o `OfflineBanner` automaticamente.
3. **Rollback de Migration:** **não há script de contingência automático.** Existem 68 arquivos em
   `supabase/rollbacks/` (confira com `ls supabase/rollbacks/*.sql | wc -l` — este número desatualiza
   a cada rollback novo), um por migration que ganhou rollback — aplicar é manual, pelo workflow
   `aplicar-migration.yml` (`workflow_dispatch`, digitando `APLICAR`) apontando o arquivo de rollback,
   ou direto no SQL editor do Supabase. Migration sem arquivo de rollback correspondente **não tem
   volta automática** (ficha `docs/pendencias/09-07-migrations-sem-rollback.md`).
4. **Comunicação:** Disparar alerta via Slack/WhatsApp para administradores.

## 🔌 Nível 2 — Falha em Integração Externa (Lalamove/Rodonaves)

1. **Circuit Breaker:** O sistema deve abrir o circuito automaticamente após 3 falhas seguidas.
2. **Fallback Manual:** Notificar operador para realizar a cotação/despacho manualmente via portal da transportadora.
3. **Log Check:** `public.error_events` **não recebe falha de integração** — nenhuma edge function grava ali (medido em 2026-12-02, ficha `docs/pendencias/10-03-error-events.md`; a coluna `user_id` é NOT NULL com FK, e a falha de integração não tem usuário). Onde olhar de verdade: **logs da edge function** no painel do Supabase (Functions → a função → Logs), `public.nexus_tactical_logs` para o que o monitor de regressão grava, e o **Sentry** para erro de front.
4. **Resilience:** Aguardar o reset timeout (30s) para tentativa de HALF-OPEN.

## 🔑 Nível 3 — Possível Incidente de Segurança (Leaks)

1. **Regenerar Secrets:** **não há tela para isso** (`AdminSettings` não existe). As chaves vivem como
   secrets de edge function: trocar é `supabase secrets set <NOME>=<valor>` ou o painel do Supabase
   (Edge Functions → Secrets). Os nomes esperados estão em `scripts/ops/set_missing_secrets.sh`.
2. **Password Force Reset:** **a RPC `force_logout_all` não existe** (`grep` em `src/` e `supabase/` não
   acha nada). Para encerrar sessões hoje: painel do Supabase → Authentication → Users (revogar
   sessão por usuário) ou rotacionar o JWT secret do projeto, que invalida **todas** as sessões de uma
   vez. Criar a RPC é trabalho em aberto (ficha `docs/pendencias/01-19-force-logout-admin.md`).
3. **Audit Trail Review:** Exportar logs da última hora para análise forense.

## 🚚 Nível 3.5 — Incidentes de transportadora (etapa 198 do plano de transportadoras)

Os cinco cenários abaixo são os mesmos da etapa 198 do
`docs/PLANO_TRANSPORTADORAS_200_ETAPAS.md`. Cada um diz **onde olhar** e **o que mexer**, com o
nome real da tabela, do arquivo e da flag. Nenhum passo grava dado nem altera produção.

### 1. Transportadora fora do ar

**Sintoma:** cotação, rastreio ou coleta daquela transportadora falham em sequência; a tela
`Integrações → Transportadoras` mostra as chamadas vermelhas.

1. Confirme no **status oficial da transportadora** (site/central de atendimento) — se é queda do
   parceiro, não há o que corrigir do nosso lado.
2. Olhe `carrier_api_calls` filtrado pela transportadora (a tela
   `src/pages/IntegracoesTransportadoras.tsx`, componente `CarrierCallSummary`, já resume isso):
   `ok = false` com `status_code` 5xx ou `error_code = 'transportadora_indisponivel'`.
3. O **circuit breaker** (`supabase/functions/_shared/circuitBreaker.ts`) abre sozinho após 5
   falhas seguidas e fica aberto 30 s (`CIRCUIT` em `carrier-gateway/index.ts:52`), depois tenta
   uma chamada em HALF-OPEN. Enquanto estiver aberto, o gateway embrulha a falha em
   `error.code = 'circuito_aberto'` e devolve HTTP 503 (`_shared/carrierGateway.ts:128,268`), e
   `deveRepetir()` recusa repetir (`_shared/carrierRetry.ts`).
4. **Desligar a automação e operar manualmente:** `Configurações → Automação` (`FeatureFlagsManager`)
   → desligue `carrier:<slug>` (a transportadora inteira) ou só a operação afetada, ex.
   `carrier:rodonaves:quote`. A cotação/despacho passa a ser feita no portal da transportadora.
5. Volta atrás: religue a mesma flag, sem tocar em código.

> Atenção: o circuit breaker vive **na memória do isolate** da edge. Uma instância nova começa
> fechada — o contador não é compartilhado entre instâncias. Para ver o estado real, use
> `carrier_api_calls`, não confie só no breaker.

### 2. 403 novo (chamada que antes funcionava passou a ser recusada)

**Sintoma:** `carrier_api_calls.ok = false`, `status_code = 403`, `error_code =
'transportadora_indisponivel'` (é o código que `genericRestCarrierAdapter` dá a qualquer status que
não seja 429 sem tradução específica — `_shared/genericRestCarrierAdapter.ts:254`).

1. Leia `error_message` da linha: é a mensagem crua da transportadora e costuma dizer o motivo
   (escopo, IP, endereço, contrato).
2. Compare o horário da primeira falha com a data de alguma mudança feita do nosso lado
   (`git log` da edge / do adapter da transportadora). 403 que começa no mesmo minuto de um deploy
   costuma ser payload ou header novo, não bloqueio do parceiro.
3. Se for **bloqueio do parceiro** (escopo, IP, contrato), desligue a flag da operação (passo 4 do
   cenário 1) e abra contato com a transportadora. É o único caminho — não há tela para
   reconfigurar permissão do parceiro.
4. Se a mensagem citar **token inválido**, ver o cenário 3.

### 3. Token inválido / credencial expirada

**Sintoma:** `status_code` 401 (ou 403 com mensagem de credencial); toda operação daquela
transportadora cai de uma vez, não só uma.

1. **Rodonaves/RTE:** o token é OAuth, vive 300 min e fica em cache no Redis por 4h50
   (`_shared/rodonaves-token.ts`, `TOKEN_TTL_SECONDS = 17_400`, chave `rte:token:<host>`). Se o
   parceiro invalidar o token antes do prazo, o cache entrega um token morto até expirar —
   **o cache é a primeira suspeita**.
2. Confira a credencial guardada em `transportadoras.codigo_integracao` + secrets da edge
   (`supabase/functions/_shared/carrierCredentials.ts`) contra o que o painel da transportadora
   mostra. **Nunca cole a credencial em issue, PR ou chat.**
3. Trocada a credencial, o próximo ciclo pega sozinho: nenhum redeploy é necessário para o
   **secret**; para o token em cache, a renovação acontece na primeira chamada após o TTL.
   Se o problema for o cron mandando sem `Authorization` (causa já achada: crons de rastreio RTE),
   o conserto é o da PR #1058.
4. Enquanto isso não resolve: desligue `carrier:<slug>` e opere no portal.

### 4. Cotação divergente (o valor cotado não é o valor cobrado)

**Sintoma:** a fatura chega com valor diferente do que a cotação dizia.

1. A diferença já é calculada no banco: `faturas_transportadora`/`itens_fatura` guardam
   `valor_cobrado` e `valor_cotado`, e `diferenca` é coluna gerada
   (`valor_cobrado - coalesce(valor_cotado, valor_cobrado)`, migration
   `20261207220000_faturas_transportadora.sql:67-68`). Diferença diferente de zero = divergência.
2. A conferência de XML de CT-e (`ImportarXmlCte.tsx` + `src/lib/xmlCte.ts`, função
   `divergenciasCte`) marca o que divergiu do cadastro do envio. É a primeira checagem a fazer.
3. Causas que o código **não** corrige sozinho: peso/dimensão informados errados na cotação,
   taxa de área remota (a cobertura vem de `malha_cep`, que pode estar desatualizada), e reajuste
   de tarifa do parceiro.
4. Cotação vencida é recotada por cron (`20261212001000_recotacao_cotacoes_vencidas.sql`) — se o
   valor mudou porque venceu, não é divergência, é recotação.
5. Divergência confirmada é **contestação** (fluxo de conciliação), não incidente de sistema.

### 5. Sincronização parada (rastreio deixa de andar)

**Sintoma:** envios ficam presos no mesmo status; `eventos_rastreio` não recebe linha nova.

1. Os jobs do rastreio RTE estão no pg_cron: `rte-sync-tracking-comercial`
   (`*/30 11-21 * * 1-5`), `rte-sync-tracking-fora-comercial` (`0 0-10,22-23 * * 1-5`) e
   `rte-sync-tracking-fim-de-semana` (`0 * * * 0,6`) — migration
   `20261212220000_rte_cron_sync_ocorrencia.sql`. **Fora dessas janelas o rastreio não roda por
   desenho**; "parado à noite" só é incidente no fim de semana ou dentro da janela comercial.
2. Confira se o job **executou**: `cron.job_run_details` (ou o painel Supabase → Database →
   Cron Jobs → History) para os três nomes acima. Erro de rede do `net.http_post` aparece ali.
3. **Causa já identificada:** os crons mandam só a `apikey` (anon) e não mandam
   `Authorization`/`x-internal-secret`, então a edge recusa e o job "executa" sem sincronizar nada.
   O conserto está na PR #1058. Se a PR ainda não estiver aplicada, o sintoma é exatamente este.
4. Depois de corrigida a chamada, force uma rodada para não esperar a próxima janela:
   invoque `rodonaves-api` com `{"action":"sync-tracking","modo":"ocorrencia","diasJanela":2}`
   (mesmo corpo do cron).
5. `rte_gateway_health` e `rte_slo_daily_snapshots` mostram a saúde do gateway RTE;
   `rte-gateway-health-check` roda a cada 15 min e é a fonte mais rápida para saber se o parceiro
   está respondendo.

### Desligar tudo (reserva testada)

Todas as automações de transportadora podem ser desligadas sem deploy, pelas flags `carrier:*` em
`Configurações → Automação`: `carrier:<slug>` derruba a transportadora inteira e
`carrier:<slug>:<operacao>` derruba uma operação (`quote`, `book`, `pickup`, `track`, `proof`,
`cancel`, `coverage`, `invoices`). Flag ausente = liberado; as linhas nascem ligadas na migration
`20261210005000_flags_transportadora.sql`, então desligar é um clique por chave. Para liberar
primeiro só para admin, grave `metadata {"apenas_admin": true}` na linha.

## 📉 Nível 4 — Performance Degradada

1. **Index Optimization:** Executar `EXPLAIN ANALYZE` nas queries lentas identificadas no Analytics.
2. **Partitioning Check:** Verificar se o volume de logs exige criação de novas partições mensais.
3. **Bundle Size:** Auditar se novos componentes estão impactando o LCP.

---

**Contato de Emergência:** squad-sre@logiflow.app
