# E3 — Planos Braspress (BRP), Frontend/Contratos (FRONT) e docs de melhoria — status real no código

Auditoria somente leitura, 2026-12-05. Código: `main` em `ac9d6bb` (`/home/user/Loggi_Flow_V2`). Banco ao vivo não foi consultado; onde citei o banco, a fonte é o snapshot da branch `origin/contexto` (`ea0d3b9`, 2026-12-05), e o item também vai para "Checar no banco". O MCP externo `adm01-debug/braspress-mcp-server` (privado) foi lido pela API do GitHub, sem clone: as evidências dele citam o nome da função em `worker.js`, porque a leitura não devolve número de linha.

Na tabela FRONT, a evidência que começa com "(11-29, não reconferido linha a linha)" veio de `docs/audit/2026-11-29_planos_verificacao.json`. São 106 linhas. Nelas reconferi só o que mudou depois de 11-29, ou seja, os commits que tocaram os arquivos citados. O status delas é o de 11-29, salvo nos itens marcados como mudados. `NÃO VERIFICADO` aparece como status à parte quando não houve como provar.

## Resumo

| Status | BRP (200) | FRONT (190) | PLANO_MELHORIAS (39) | Outros docs (35) | Total (464) |
|---|---|---|---|---|---|
| IMPLEMENTADO | 4 | 25 | 14 | 6 | 49 |
| PARCIAL | 13 | 56 | 8 | 3 | 80 |
| ERRADO | 2 | 2 | 4 | 10 | 18 |
| INICIADO-ABANDONADO | 0 | 0 | 1 | 0 | 1 |
| NÃO INICIADO | 154 | 102 | 0 | 2 | 258 |
| BLOQUEADO | 21 | 4 | 0 | 0 | 25 |
| OBSOLETO | 2 | 0 | 3 | 6 | 11 |
| DESCOMISSIONAR | 2 | 1 | 1 | 1 | 5 |
| NÃO VERIFICADO | 2 | 0 | 8 | 7 | 17 |

"Outros docs" soma: MELHORIAS.md (3), PERFEICAO_10_10.md (7), RELATORIO_PERFEICAO_FINAL.md (4), INVENTARIO_FUNCIONALIDADES.md (13) e prod-readiness.md (8).

**Braspress, sem rodeio:** o app Loggi Flow não tem nada da Braspress. Não há edge, tabela própria, credencial, tela nem cron. A única menção no código é a linha de exemplo `supabase/seed.sql:37`, com CNPJ falso `12345678000103` e `api_disponivel=false`. A Braspress **existe fora do app**, num servidor MCP (Cloudflare Worker `braspress-mcp (Cloudflare)`). Ele foi publicado em 2026-05-11 (commit `3539c40`) com o token de produção e **sem autenticação** na rota `/mcp`.

### Os 10 itens de maior impacto no negócio

1. **MCP Braspress aberto com a conta de produção.** Em `worker.js`, nem `handleMcp` nem o `fetch` exigem Bearer, e o CORS é `*`. Quem tiver a URL cota e rastreia pela conta da empresa, e `bp_status_info` devolve o CNPJ dela (BRP-007, BRP-140 ERRADO, BRP-008).
2. **Qualquer usuário logado se dá XP e moedas sem limite.** A função `add_user_xp` é `SECURITY DEFINER`, não confere `auth.uid()` e não tem teto (`origin/contexto:docs/contexto/supabase/functions/public/add_user_xp__6545237add1d179a.sql:1-23`). O grant para `authenticated` está em `supabase/migrations/20261120120000_restore_grant_execute_add_user_xp.sql:9`, e o front passa `p_user_id` livre em `src/hooks/gamification/useGamification.ts:188-191`. Resultado: a Loja de Recompensas pode ser esvaziada (PLANO 3.4 e INVENTARIO "Loja" ERRADO).
3. **O Dashboard mostra número inventado quando falta dado.** Em `src/hooks/analytics/useDashboardMetrics.tsx:105-112` há `|| 92` no prazo, `|| 36` no tempo de coleta e "coletas atrasadas" calculadas como 10% das pendentes. Em `useLogisticsIntelligence.tsx:47,58,68` há textos fixos como "Box 12" e "economia de 12%". Isso desmente PLANO 6.5, MELHORIAS, RELATORIO e INVENTARIO.
4. **Admin que aperta F5 em /admin é jogado para a home.** Os papéis começam vazios e `isLoading` começa `false` (`src/hooks/auth/useAuth.tsx:110,115`). Em seguida, `src/components/auth/ProtectedRoute.tsx:109-111` redireciona (FRONT-005 ERRADO; a auditoria de 11-29 dizia IMPLEMENTADO).
5. **Dez edge functions aceitam a chave pública do site.** Entre elas `nexus-auto-healing`, `accuracy-meta-monitor`, `rodonaves-api`, `lalamove-api`, `ocr-receipt-processor` e `predict-delays`. Qualquer pessoa dispara reparos e chamadas pagas (FRONT-018).
6. **A tela de cotação diz que mandou e-mail à transportadora sem mandar.** `src/pages/CotacaoMultiCanal.tsx:355-370` registra "Email Automático Enviado" (BRP-170 ERRADO).
7. **A cotação promete API onde não existe.** O seed marca `api_disponivel=true` para Correios, Loggi, Azul, Total Express e Jadlog (`supabase/seed.sql:33-42`), e `CotacaoMultiCanal.tsx:210-214` põe o canal "api" nelas. Só RTE, Melhor Envio e Lalamove são automáticas (`:225-293`) (BRP-144).
8. **O cadastro aceita CNPJ inválido.** `src/pages/Transportadoras.tsx:229-240` grava sem validar, e não há Zod em formulário nenhum. Já `src/lib/validations.test.ts:58` diz que `validateCNPJDigits` "é o guarda do cadastro", o que é falso (FRONT-133/134, PLANO 3.7 ERRADO).
9. **O PWA não instala direito.** O manifesto aponta `pwa-192x192.png` e `pwa-512x512.png`, que não existem (`vite.config.ts:84-101`), e há 3 `theme_color` diferentes (FRONT-169 ERRADO; o "PWA Ready" do RELATORIO é falso).
10. **Erros internos vazam para quem chama.** Sete funções põem `error.message` no corpo da resposta (`geocode-address:174-176`, `lalamove-tracking:178-185`, `log-security-event:166-168`, `evolution-whatsapp:279-287`, `accuracy-meta-monitor:288-291`, `predict-delays-scheduled:186-188`, `notify-client-status:128-134`) (FRONT-076).

## Tabela BRP — docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md

| ID | Item planejado | Fonte (doc:linha) | Status | Evidência (arquivo:linha) | Efeito no negócio (curto) |
|---|---|---|---|---|---|
| BRP-001 | Trocar a senha Braspress `[SEGREDO]` `[BRP]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:149 | BLOQUEADO | Depende do dono trocar a senha no portal Braspress; nada no repo | Credencial antiga pode seguir válida |
| BRP-002 | Tirar o token do código do MCP | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:150 | IMPLEMENTADO | MCP externo `adm01-debug/braspress-mcp-server` `worker.js` (função `bpFetch`): token só de `env.BRASPRESS_TOKEN_PROD`, sem literal no código | Token fora do código do MCP |
| BRP-003 | Limpar a documentação | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:151 | IMPLEMENTADO | `README.md` atual do MCP externo sem credencial (lido via API do GitHub) | — |
| BRP-004 | Varredura de vazamento | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:152 | NÃO VERIFICADO | Histórico git do repo externo não varrido (acesso só por API, sem clone) | Segredo antigo pode estar no histórico |
| BRP-005 | Credencial de homologação `[BRP]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:153 | BLOQUEADO | Depende de a Braspress liberar homologação; `worker.js` declara `HML_URL` mas `bpFetch` usa sempre `PROD_URL` | Testes batem em produção |
| BRP-006 | Segredos no Supabase `[SEGREDO]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:154 | BLOQUEADO | Sem secret `BRASPRESS_*` em `scripts/ops/set_missing_secrets.sh` nem em edge; depende de 001/005 | App não fala com a Braspress |
| BRP-007 | Autenticação no MCP HTTP | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:155 | NÃO INICIADO | `worker.js` `export default fetch`/`handleMcp`: rota `/mcp` sem checagem de Bearer, CORS `*` | Qualquer um com a URL usa a conta Braspress de produção |
| BRP-008 | Log sem proxy nem credencial | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:156 | PARCIAL | `worker.js`: não há log de proxy (B8 sumiu com a reescrita LITE); `bp_status_info` devolve o CNPJ do token e `console.error` no catch sem máscara | CNPJ da conta exposto pela tool |
| BRP-009 | Confirmar a conta `[BRP]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:162 | BLOQUEADO | Confirmação comercial com a Braspress (dono) | — |
| BRP-010 | Cadastro real da Braspress `[DDL]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:163 | BLOQUEADO | `[DDL]` decisão do dono; hoje só `supabase/seed.sql:37` (CNPJ `12345678000103`, `api_disponivel=false`) | Braspress não está cadastrada de verdade (checar banco) |
| BRP-011 | Seed sem CNPJ falso | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:164 | NÃO INICIADO | `supabase/seed.sql:33-42` ainda com CNPJs `1234567800010x` | Dados de exemplo parecem reais |
| BRP-012 | Contatos operacionais | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:165 | NÃO INICIADO | Sem campo/registro de contato Braspress em migrations ou `src/` | — |
| BRP-013 | Tabelas comuns prontas | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:166 | NÃO INICIADO | Tabelas `envios_transportadora`/`eventos_rastreio`/`codigos_rastreio`/`faturas_transportadora` não aparecem em `supabase/migrations/`, `src/` nem `supabase/functions/` | Base comum multi-transportadora não existe |
| BRP-014 a 015 | Dicionário Braspress `[DDL]` … Configuração por transportadora `[DDL]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:167-168 | BLOQUEADO | `[DDL]` decisão do dono; nenhuma coluna de modal/cubagem/limite por transportadora em migrations | — |
| BRP-016 | Origens com CNPJ | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:169 | NÃO INICIADO | Sem cadastro de origens com CNPJ ligado a transportadora em `src/`/migrations | — |
| BRP-017 | Feature flags Braspress | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:170 | NÃO INICIADO | Tabela genérica `feature_flags` existe, mas nenhuma flag Braspress em migrations/`src/` (grep vazio) | — |
| BRP-018 | ADR da integração | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:171 | NÃO INICIADO | Nenhum ADR Braspress em `docs/adr/` | — |
| BRP-019 a 020 | Edge `braspress-api` … Cliente HTTP enxuto | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:177-178 | NÃO INICIADO | Não existe edge Braspress: `ls supabase/functions` sem `braspress*`; grep "braspress" fora de docs só acha `supabase/seed.sql:37` | Sem integração Braspress no app |
| BRP-021 | Documento como texto | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:179 | NÃO INICIADO | Não existe edge Braspress: `ls supabase/functions` sem `braspress*`; grep "braspress" fora de docs só acha `supabase/seed.sql:37`. No MCP externo, `bp_cotacao_rapida` faz `parseInt` no CNPJ/CEP e perde zeros à esquerda (bug B4 vivo) | Cotação falha para CNPJ/CEP iniciado em 0 |
| BRP-022 | Teste do formato aceito `[BRP]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:180 | BLOQUEADO | Depende de teste com a Braspress (`[BRP]`) | — |
| BRP-023 a 027 | Cubagem em metros … Consignado | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:181-185 | NÃO INICIADO | Não existe edge Braspress: `ls supabase/functions` sem `braspress*`; grep "braspress" fora de docs só acha `supabase/seed.sql:37` | Sem integração Braspress no app |
| BRP-028 | Retentativa correta | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:186 | NÃO INICIADO | Não existe edge Braspress: `ls supabase/functions` sem `braspress*`; grep "braspress" fora de docs só acha `supabase/seed.sql:37`. MCP externo não tem retry algum | — |
| BRP-029 a 030 | Limite próprio de chamadas … Erros traduzidos | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:187-188 | NÃO INICIADO | Não existe edge Braspress: `ls supabase/functions` sem `braspress*`; grep "braspress" fora de docs só acha `supabase/seed.sql:37` | Sem integração Braspress no app |
| BRP-031 | Health verdadeiro | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:189 | NÃO INICIADO | Não existe edge Braspress: `ls supabase/functions` sem `braspress*`; grep "braspress" fora de docs só acha `supabase/seed.sql:37`. MCP externo: `bp_health` já trata 401/403 (B5 corrigido lá) | — |
| BRP-032 | Ambiente explícito | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:190 | NÃO INICIADO | Não existe edge Braspress: `ls supabase/functions` sem `braspress*`; grep "braspress" fora de docs só acha `supabase/seed.sql:37`. MCP externo: `HML_URL` declarado e nunca usado | — |
| BRP-033 a 040 | Registro de chamadas … Suíte comum de adaptadores | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:191-198 | NÃO INICIADO | Não existe edge Braspress: `ls supabase/functions` sem `braspress*`; grep "braspress" fora de docs só acha `supabase/seed.sql:37` | Sem integração Braspress no app |
| BRP-041 a 042 | Braspress na cotação multicanal … Sair do canal manual | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:204-205 | NÃO INICIADO | `src/pages/CotacaoMultiCanal.tsx:225-293` só automatiza RTE, Melhor Envio e Lalamove; Braspress cai no canal manual. Não existe edge Braspress | Cotação Braspress continua manual |
| BRP-043 | Cotação gravada | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:206 | NÃO INICIADO | Tabela `cotacoes_frete` existe (migration `20251215123841`:134) mas nada grava cotação Braspress | — |
| BRP-044 a 049 | Origem certa … Peso cubado local | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:207-212 | NÃO INICIADO | `src/pages/CotacaoMultiCanal.tsx:225-293` só automatiza RTE, Melhor Envio e Lalamove; Braspress cai no canal manual. Não existe edge Braspress | Cotação Braspress continua manual |
| BRP-050 | Validade correta | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:213 | NÃO INICIADO | Sem edge no app. No MCP externo a chave de cache usa `new Date().toISOString().slice(0,10)` (dia UTC, bug B6) | Validade pode virar no dia errado |
| BRP-051 | Cache do dia | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:214 | PARCIAL | Só no MCP externo: `bp_cotacao_rapida` guarda em KV por 24 h. No app, nada | — |
| BRP-052 a 054 | Recotação no fechamento … Cotação em lote | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:215-217 | NÃO INICIADO | `src/pages/CotacaoMultiCanal.tsx:225-293` só automatiza RTE, Melhor Envio e Lalamove; Braspress cai no canal manual. Não existe edge Braspress | Cotação Braspress continua manual |
| BRP-055 | Cotação na venda | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:218 | NÃO INICIADO | Nenhuma simulação de frete na tela de pedido; a parte "Bitrix" é DESCOMISSIONAR | — |
| BRP-056 | Frete no card do Bitrix24 | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:219 | DESCOMISSIONAR | Bitrix24 sai do ecossistema (decisão 2026-11-28) | Não fazer |
| BRP-057 a 062 | Comparação com tabela … Mínimo e taxa | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:220-225 | NÃO INICIADO | `src/pages/CotacaoMultiCanal.tsx:225-293` só automatiza RTE, Melhor Envio e Lalamove; Braspress cai no canal manual. Não existe edge Braspress | Cotação Braspress continua manual |
| BRP-063 a 064 | Cotação XML desligada … Tela de erro útil | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:226-227 | NÃO INICIADO | Não existe edge Braspress: `ls supabase/functions` sem `braspress*`; grep "braspress" fora de docs só acha `supabase/seed.sql:37` | — |
| BRP-065 | Tomador certo | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:233 | NÃO INICIADO | `src/pages/CotacaoMultiCanal.tsx:225-293` só automatiza RTE, Melhor Envio e Lalamove; Braspress cai no canal manual. Não existe edge Braspress | Cotação Braspress continua manual |
| BRP-066 | NF da entrega | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:234 | PARCIAL | `entregas` tem `nf_remessa`/`nf_remessa_url` (contexto `tables/public/entregas.md:29-30`), sem série nem chave de NF-e | Falta dado que a Braspress pede |
| BRP-067 a 069 | v3 como padrão … Rastreio por pedido | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:235-237 | NÃO INICIADO | Tabelas `envios_transportadora`/`eventos_rastreio`/`codigos_rastreio`/`faturas_transportadora` não aparecem em `supabase/migrations/`, `src/` nem `supabase/functions/`; nenhum cron/edge de rastreio Braspress | Rastreio Braspress manual |
| BRP-070 | Número do pedido na Braspress | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:238 | BLOQUEADO | Depende de a Braspress aceitar número do pedido (`[BRP]`) | — |
| BRP-071 a 086 | Cron de sincronização … Frete sem pedido | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:239-254 | NÃO INICIADO | Tabelas `envios_transportadora`/`eventos_rastreio`/`codigos_rastreio`/`faturas_transportadora` não aparecem em `supabase/migrations/`, `src/` nem `supabase/functions/`; nenhum cron/edge de rastreio Braspress | Rastreio Braspress manual |
| BRP-087 | Rastreio na tela | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:255 | NÃO INICIADO | Telas genéricas (`CentralRastreamento`) existem, sem dado Braspress | — |
| BRP-088 | Rastreio público | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:256 | PARCIAL | Página pública genérica `/rastrear` existe (`src/App.tsx:205`); sem timeline Braspress | Cliente não vê rastreio Braspress |
| BRP-089 | Link oficial de reserva | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:257 | NÃO INICIADO | Sem link de reserva Braspress em `src/` | — |
| BRP-090 a 091 | Botão "atualizar agora" … Saúde da sincronização | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:258-259 | NÃO INICIADO | Tabelas `envios_transportadora`/`eventos_rastreio`/`codigos_rastreio`/`faturas_transportadora` não aparecem em `supabase/migrations/`, `src/` nem `supabase/functions/`; nenhum cron/edge de rastreio Braspress | Rastreio Braspress manual |
| BRP-092 | Métricas de prazo | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:260 | PARCIAL | Painel genérico `PainelOTIF` existe; sem dado Braspress | — |
| BRP-093 | Ocorrência automática | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:266 | PARCIAL | Ocorrência automática genérica: `supabase/functions/carrier-webhook-receiver/index.ts:468` insere em `ocorrencias`; nada da Braspress | — |
| BRP-094 a 098 | Fechar sozinho … Caixa de entrada do SAC `[AVALIAR]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:267-271 | NÃO INICIADO | Sem fluxo SAC/comprovante Braspress em `src/`/`supabase/functions` (grep vazio) | Tratativa com a Braspress manual |
| BRP-099 | Comprovante no Storage | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:272 | PARCIAL | Upload genérico de comprovante (`DocumentUploadField`, bucket `documents`); sem ligação Braspress | — |
| BRP-100 a 103 | Comprovante via portal `[AVALIAR]` … Indenização | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:273-276 | NÃO INICIADO | Sem fluxo SAC/comprovante Braspress em `src/`/`supabase/functions` (grep vazio) | Tratativa com a Braspress manual |
| BRP-104 | WhatsApp operacional | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:277 | NÃO INICIADO | Edge `evolution-whatsapp` é genérica; sem mensagem pronta Braspress | — |
| BRP-105 | Prazo de resposta | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:278 | NÃO INICIADO | Sem fluxo SAC/comprovante Braspress em `src/`/`supabase/functions` (grep vazio) | Tratativa com a Braspress manual |
| BRP-106 | Comprovante por API `[BRP]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:279 | BLOQUEADO | Depende de API de comprovante da Braspress (`[BRP]`) | — |
| BRP-107 | Como a filial recebe coleta `[BRP]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:285 | BLOQUEADO | Depende da Braspress informar o canal de coleta (`[BRP]`) | — |
| BRP-108 a 114 | Pedido de coleta gerado … Coleta via portal `[AVALIAR]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:286-292 | NÃO INICIADO | Sem pedido de coleta Braspress em `src/`/edges; `CalendarioLogistico` é genérico | Coleta Braspress manual |
| BRP-115 | API de coleta `[BRP]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:293 | BLOQUEADO | API de coleta depende da Braspress (`[BRP]`) | — |
| BRP-116 | Etiqueta Braspress `[BRP]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:294 | BLOQUEADO | Etiqueta depende da Braspress (`[BRP]`) | — |
| BRP-117 a 121 | Frete cobrado pelo rastreio … Faturas | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:300-304 | NÃO INICIADO | Sem conciliação/fatura de transportadora: `faturas_transportadora` inexistente; nada Braspress | Sem conferir cobrado × cotado |
| BRP-122 | EDI de cobrança `[BRP]` `[AVALIAR]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:305 | BLOQUEADO | EDI de cobrança depende da Braspress (`[BRP]`,`[AVALIAR]`) | — |
| BRP-123 | EDI de ocorrências `[BRP]` `[AVALIAR]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:306 | BLOQUEADO | EDI de ocorrências depende da Braspress (`[BRP]`,`[AVALIAR]`) | — |
| BRP-124 a 128 | Vencimentos … Dossiê de negociação | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:307-311 | NÃO INICIADO | Sem conciliação/fatura de transportadora: `faturas_transportadora` inexistente; nada Braspress | Sem conferir cobrado × cotado |
| BRP-129 | Repositório próprio | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:317 | IMPLEMENTADO | Repo existe como `adm01-debug/braspress-mcp-server` (nome difere do plano), privado, sem `dist/` e sem credencial | — |
| BRP-130 | Correções B4–B8 | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:318 | PARCIAL | MCP externo: B5 corrigido (`bp_health`); B7/B8 deixaram de existir; B4 (`parseInt` em CNPJ/CEP) e B6 (dia UTC no cache) seguem | Cotação errada para documento com zero à esquerda |
| BRP-131 | Schema da cotação | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:319 | IMPLEMENTADO | MCP externo: `inputSchema` são objetos simples (B10). Regra de consignado no handler NÃO VERIFICADA | — |
| BRP-132 | Servidor por requisição | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:320 | OBSOLETO | MCP foi reescrito como Worker LITE sem SDK `McpServer` (`package.json` versão `2.0.0-lite`); B9 não se aplica | — |
| BRP-133 | Engine Node 20 | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:321 | OBSOLETO | Worker Cloudflare: `package.json` sem `engines` e sem Node; B15 não se aplica | — |
| BRP-134 | Scripts e docs | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:322 | NÃO INICIADO | `package.json` do MCP só tem `deploy`/`dev`/`tail`; sem `test:integration`; URLs fixas no `worker.js` | — |
| BRP-135 | Remover o inventado | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:323 | NÃO VERIFICADO | Não conferi o texto de status/ocorrências do `worker.js` contra o catálogo real (etapa 081 também não existe) | — |
| BRP-136 a 138 | Rastreio em lote … Tool "frete do pedido" | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:324-326 | NÃO INICIADO | MCP externo tem 9 tools (`bp_cotacao_rapida`, `bp_tracking_pedido`, `bp_health`, `bp_status_info`, `bp_filiais_listar`, `bp_filial_proxima`, `bp_validar_cep`, `bp_diagnostico_frete` …); nenhuma desta etapa | — |
| BRP-139 | Anotações corretas | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:327 | NÃO INICIADO | `worker.js`: nenhuma anotação `openWorldHint` | — |
| BRP-140 | Deploy | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:328 | ERRADO | Deploy feito em 2026-05-11 (commit `3539c40`, Worker `braspress-mcp (Cloudflare)`) com `BRASPRESS_TOKEN_PROD`, mas sem o Bearer que a própria etapa exige | Conta Braspress de produção exposta a quem tiver a URL |
| BRP-141 | Testes | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:329 | NÃO INICIADO | Repo do MCP sem testes nem CI de teste (só `.github/workflows/deploy.yml`) | — |
| BRP-142 | Observabilidade | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:330 | PARCIAL | `audit()` grava correlationId/tool/sucesso/latência em KV; `bp_tracking_pedido` não audita falha; `wrangler.toml` declara `RATE_LIMIT_PER_SECOND` sem uso no código | Falha de rastreio fica invisível |
| BRP-143 | Lista oficial | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:336 | BLOQUEADO | Lista oficial de transportadoras depende do dono | — |
| BRP-144 | Seed real | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:337 | NÃO INICIADO | `supabase/seed.sql:33-42` marca `api_disponivel=true` para Correios, Loggi, Azul, Total Express, Jadlog; `src/pages/CotacaoMultiCanal.tsx:210-214` põe canal "api" nelas, mas só RTE/ME/Lalamove são automáticas (`:225-293`) | Tela promete API onde não há (checar banco) |
| BRP-145 | Correios: contrato `[CONTRATO]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:338 | BLOQUEADO | Depende de contrato/acesso com a transportadora (`[CONTRATO]`) | — |
| BRP-146 a 150 | Correios: preço e prazo … Correios: faturas | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:339-343 | NÃO INICIADO | Sem edge nem código para Correios/Jadlog/Jamef/Azul/Loggi em `supabase/functions/` (grep vazio) | Essas transportadoras seguem manuais |
| BRP-151 | Jadlog: contrato `[CONTRATO]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:344 | BLOQUEADO | Depende de contrato/acesso com a transportadora (`[CONTRATO]`) | — |
| BRP-152 a 154 | Jadlog: cotação … Jadlog: rastreio | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:345-347 | NÃO INICIADO | Sem edge nem código para Correios/Jadlog/Jamef/Azul/Loggi em `supabase/functions/` (grep vazio) | Essas transportadoras seguem manuais |
| BRP-155 | Jadlog: comprovante `[AVALIAR]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:348 | NÃO INICIADO | Sem edge Jadlog; `[AVALIAR]` | — |
| BRP-156 | Jadlog: conciliação | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:349 | NÃO INICIADO | Sem edge nem código para Correios/Jadlog/Jamef/Azul/Loggi em `supabase/functions/` (grep vazio) | Essas transportadoras seguem manuais |
| BRP-157 | Jamef: acesso `[CONTRATO]` `[AVALIAR]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:350 | BLOQUEADO | Depende de contrato/acesso com a transportadora (`[CONTRATO]`) | — |
| BRP-158 a 161 | Jamef: cotação … Jamef: canal manual | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:351-354 | NÃO INICIADO | Sem edge nem código para Correios/Jadlog/Jamef/Azul/Loggi em `supabase/functions/` (grep vazio) | Essas transportadoras seguem manuais |
| BRP-162 | Azul Cargo: acesso `[CONTRATO]` `[AVALIAR]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:355 | BLOQUEADO | Depende de contrato/acesso com a transportadora (`[CONTRATO]`) | — |
| BRP-163 a 165 | Azul Cargo: cotação aérea … Azul Cargo: regra de uso | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:356-358 | NÃO INICIADO | Sem edge nem código para Correios/Jadlog/Jamef/Azul/Loggi em `supabase/functions/` (grep vazio) | Essas transportadoras seguem manuais |
| BRP-166 | Loggi: acesso `[CONTRATO]` `[AVALIAR]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:359 | BLOQUEADO | Depende de contrato/acesso com a transportadora (`[CONTRATO]`) | — |
| BRP-167 a 169 | Loggi: coleta e etiqueta … Loggi: conciliação | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:360-362 | NÃO INICIADO | Sem edge nem código para Correios/Jadlog/Jamef/Azul/Loggi em `supabase/functions/` (grep vazio) | Essas transportadoras seguem manuais |
| BRP-170 | Sem API: modelo de pedido | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:363 | ERRADO | `src/pages/CotacaoMultiCanal.tsx:355-370` registra "Email Automático Enviado" sem enviar nada | Operador acha que a transportadora foi acionada e não foi |
| BRP-171 | Sem API: leitura da resposta | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:364 | PARCIAL | `supabase/functions/normalize-freight-response/index.ts:74-83` regex primeiro, IA de reserva em `:106`; provedor OpenAI fixo em `:111` (não configurável) | — |
| BRP-172 | Sem API: rastreio por link | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:365 | PARCIAL | `url_rastreamento` existe no cadastro (`src/pages/Transportadoras.tsx:98,239,278,371`) mas não aparece na página pública | Cliente sem link de rastreio |
| BRP-173 | Sem API: EDI `[AVALIAR]` | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:366 | NÃO INICIADO | Sem EDI (`[AVALIAR]`) | — |
| BRP-174 | Matriz viva | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:367 | NÃO INICIADO | Sem tela de capacidade × transportadora em `src/pages/` | — |
| BRP-175 | Braspress no motor | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:373 | NÃO INICIADO | `smart-carrier-selection` usa `tabelas_frete` (`index.ts:75`), sem cotação Braspress | — |
| BRP-176 | Restrições Braspress | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:374 | NÃO INICIADO | Sem regra de exclusão Braspress em `smart-carrier-selection` | — |
| BRP-177 | Desempenho real | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:375 | PARCIAL | `smart-carrier-selection/index.ts:190,204,221` já usa % no prazo real (genérico); sem dado Braspress | — |
| BRP-178 | RTE × Braspress por rota | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:376 | NÃO INICIADO | Sem comparação RTE × Braspress | — |
| BRP-179 | Registro da decisão | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:377 | PARCIAL | `smart-carrier-selection/index.ts:114,234` grava em `freight_decisions`; sem métrica de economia nem Braspress | — |
| BRP-180 a 181 | WhatsApp por marco … Aviso de atraso | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:378-379 | NÃO INICIADO | Peças genéricas existem (`evolution-whatsapp`, `ai-logistics-assistant`, `AutomacaoRegras`, `client_webhooks`, `predict-delays`), nenhuma com dado Braspress | — |
| BRP-182 | Bitrix24 | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:380 | DESCOMISSIONAR | Bitrix24 sai do ecossistema (decisão 2026-11-28) | Não fazer |
| BRP-183 a 188 | Resumo diário … Simulador | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:381-386 | NÃO INICIADO | Peças genéricas existem (`evolution-whatsapp`, `ai-logistics-assistant`, `AutomacaoRegras`, `client_webhooks`, `predict-delays`), nenhuma com dado Braspress | — |
| BRP-189 a 200 | CI medido no início … Revisão de 30 dias | docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:392-403 | NÃO INICIADO | Depende das fases anteriores; nada Braspress no repo | — |

## Tabela FRONT — docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md

| ID | Item planejado | Fonte (doc:linha) | Status | Evidência (arquivo:linha) | Efeito no negócio (curto) |
|---|---|---|---|---|---|
| FRONT-001 | Tirar `.env` do Git | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:211 | IMPLEMENTADO | `.gitignore:2-4`; `git ls-files .env` vazio | — |
| FRONT-002 | Limpar `.env.example` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:212 | PARCIAL | `.env.example:13` `LALAMOVE_API_SECRET`, `:22` `VITE_GOOGLE_MAPS_API_KEY`, `:34` `SUPABASE_SERVICE_ROLE_KEY` seguem no exemplo | Convite a colar segredo no front |
| FRONT-003 | Preconnect para o banco certo | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:213 | IMPLEMENTADO | grep `uwbpzfcysppwikfpnzok` em `index.html`, `src/`, `supabase/` vazio | — |
| FRONT-004 | Ref morto em `send-password-reset` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:214 | IMPLEMENTADO | Mesmo grep vazio (o `AGENTS.md` ainda diz que o ref morto existe: doc desatualizado) | — |
| FRONT-005 | Admin não cai para `/` no F5 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:215 | ERRADO | `src/hooks/auth/useAuth.tsx:110` roles `[]` e `:115` `isLoading=false` no início; roles chegam assíncronas (`:159-165`); `src/components/auth/ProtectedRoute.tsx:109-111` redireciona para `/` se `!isAdmin` | Admin que aperta F5 em /admin é jogado para a home |
| FRONT-006 | Assistente de IA com o JWT do usuário | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:216 | IMPLEMENTADO | `src/components/ai/AIAssistant.tsx:104` usa `session.access_token`; corpo sem `userId` (`:106-110`) | — |
| FRONT-007 | Senha nunca sai do navegador | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:217 | IMPLEMENTADO | `PasswordStrengthIndicator.tsx:114-119` envia só prefixo de 5 hex | — |
| FRONT-008 | HMAC fail-closed no `nexus-webhook-receiver` `[SEGREDO]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:218 | IMPLEMENTADO | `supabase/functions/nexus-webhook-receiver/index.ts:174-177` 401 sem segredo | — |
| FRONT-009 | Assinatura antes do contrato no `lalamove-webhook` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:219 | IMPLEMENTADO | `lalamove-webhook/index.ts:72` HMAC antes de `validateContract` (`:87`); `_shared/webhookSignature.ts:40-43` comparação em tempo constante | — |
| FRONT-010 | Remover bypass `ALLOW_TEST_MODE` `[AVALIAR]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:220 | PARCIAL | `_shared/testMode.ts` mantém o bypass mas recusa o ref de produção; usado em `lalamove-webhook`, `rodonaves-webhook`, `melhor-envio-api/ambiente.ts` | Decisão final é do dono |
| FRONT-011 | `scheduled-reports` sem IDOR | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:221 | IMPLEMENTADO | `scheduled-reports/index.ts:46,56` `requireUser` + `claims.sub` | — |
| FRONT-012 | `new-device-alert` autenticado | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:222 | IMPLEMENTADO | (11-29, não reconferido linha a linha) supabase/functions/new-device-alert/index.ts:28 (requireUser → 401 sem token), :35-36 (userId/userEmail vêm de auth.claims), :39-42 (destructuring só | — |
| FRONT-013 | `external-db-bridge` com allowlist | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:223 | IMPLEMENTADO | `external-db-bridge/index.ts:144` `requireRole admin`; allowlist em `:21,25,187` | — |
| FRONT-014 | Filtro PostgREST sem interpolação | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:224 | IMPLEMENTADO | (11-29, não reconferido linha a linha) supabase/functions/nexus-webhook-receiver/index.ts:118-122 (regex E.164 ^\+?\d{6,15}$), :129 (.filter('non_api_config->>phone','eq',phone)), :137 (.il | — |
| FRONT-015 | `contract_test_logs` sem payload | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:225 | IMPLEMENTADO | (11-29, não reconferido linha a linha) supabase/functions/_shared/contract-validator.ts:32-44 (SHA-256 do payload em payloadHash), :51-54 (insert grava só payload_hash, comentário 'payload | — |
| FRONT-016 | Logs sem PII | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:226 | PARCIAL | `_shared/logger.ts:85` `redact()`; usado em 8 funções, não em todas | PII ainda pode ir a log |
| FRONT-017 | Headers de segurança no Vercel `[DONO]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:227 | NÃO INICIADO | `vercel.json` só tem `rewrites`, sem `headers` (`[DONO]`) | Sem cabeçalhos de segurança no site |
| FRONT-018 | Funções acionáveis com anon key `[SEGREDO]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:228 | PARCIAL | Sem auth no código e com `verify_jwt` padrão (anon key passa): `nexus-auto-healing`, `accuracy-meta-monitor`, `lalamove-api`, `lalamove-tracking`, `rodonaves-api`, `normalize-freight-response`, `ocr-receipt-processor`, `predict-delays`, `geocode-address`, `get-weather-data` | Quem tem a chave pública do site dispara funções pagas/sensíveis |
| FRONT-019 | Decisão: Zod 4 no Deno | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:236 | NÃO INICIADO | `supabase/functions/import_map.json:6` zod deno.land v3.22.4; sem `_shared/contracts/` | — |
| FRONT-020 | Tipo único de erro | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:237 | NÃO INICIADO | (11-29, não reconferido linha a linha) supabase/functions/_shared/contracts/ não existe (find vazio); tests/contracts/ não tem error-envelope.spec.ts; grep -r "ContractError" e "ContractErr | — |
| FRONT-021 | Catálogo de códigos | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:238 | NÃO INICIADO | (11-29, não reconferido linha a linha) supabase/functions/_shared/contracts/ não existe (ls: 'No such file or directory'); busca global por VALIDATION_FAILED/INVALID_JSON/UPSTREAM_TIMEOUT/U | — |
| FRONT-022 | Parser com limite | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:239 | NÃO INICIADO | (11-29, não reconferido linha a linha) Nenhum arquivo parseBody.ts em supabase/functions/_shared/contracts/; grep global por 'parseJsonBody' em todo o repo não retorna ocorrências | — |
| FRONT-023 | Resposta de sucesso | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:240 | NÃO INICIADO | (11-29, não reconferido linha a linha) Não existe _shared/contracts/respond.ts nem classe/tipo ContractError em nenhum arquivo .ts do repo (grep -rln "ContractError" vazio). getCorsHeaders( | — |
| FRONT-024 | Negociação de versão | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:241 | NÃO INICIADO | (11-29, não reconferido linha a linha) Não existe _shared/contracts/version.ts; grep global por 'X-Contract-Version' no repo não retorna ocorrências; etapa 121 (teste de versionamento que d | — |
| FRONT-025 | `requireNumber` estrito | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:242 | IMPLEMENTADO | `_shared/validate.ts:46-58` checa tipo antes de `Number` (commit `c7fd21f`, 2026-12-02) | — |
| FRONT-026 | Guarda de webhook em ordem fixa | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:243 | NÃO INICIADO | `_shared/webhookSignature.ts` sem ordem fixa/guarda comum | — |
| FRONT-027 | HMAC com timestamp | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:244 | NÃO INICIADO | `_shared/webhookSignature.ts` não usa timestamp | Replay de webhook possível |
| FRONT-028 | Idempotência com liberação | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:245 | NÃO INICIADO | `_shared/idempotency.ts:28-62` só insere, sem liberar em falha | Evento que falhou não reprocessa |
| FRONT-029 | Rate limiter completo | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:246 | PARCIAL | `Retry-After: "60"` fixo em 5 funções; `rateLimiter` não devolve o tempo | — |
| FRONT-030 | CORS único `[SEGREDO]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:247 | PARCIAL | `_shared/cors.ts:22` cai em `*` sem `ALLOWED_ORIGINS`; `:52` devolve `*` | Qualquer site chama as funções do navegador |
| FRONT-031 | Primitivas comuns | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:248 | NÃO INICIADO | (11-29, não reconferido linha a linha) Diretório `supabase/functions/_shared/contracts/` não existe (`find supabase/functions -iname "*contract*"` só acha `_shared/contract-validator.ts`, l | — |
| FRONT-032 | Wrapper de handler | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:249 | NÃO INICIADO | (11-29, não reconferido linha a linha) `supabase/functions/_shared/contracts/withContract.ts` não existe; `grep -rl "withContract" supabase/functions --include=*.ts` não retorna nenhum arqu | — |
| FRONT-033 | `handler` exportado em todas | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:250 | NÃO INICIADO | (11-29, não reconferido linha a linha) Depende da 032 (ausente). As funções inspecionadas continuam chamando `serve()` direto no topo do módulo: `supabase/functions/lalamove-webhook/index.t | — |
| FRONT-034 | Shim Deno para o Vitest | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:251 | NÃO INICIADO | (11-29, não reconferido linha a linha) `tests/contracts/` só contém `tests/contracts/nexus-contracts.spec.ts` (um spec de negócio, não um harness); `tests/contracts/_harness/denoShim.ts` nã | — |
| FRONT-035 | Projeto Vitest de contratos | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:252 | NÃO INICIADO | (11-29, não reconferido linha a linha) Não há `vitest.contracts.config.ts` na raiz do repo; `package.json` (scripts `test*`, linhas 10/23/24/32-37) não tem `test:contracts`. | — |
| FRONT-036 | Contrato de erro documentado | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:253 | NÃO INICIADO | (11-29, não reconferido linha a linha) `docs/api/CONTRATOS.md` não existe. `docs/api/openapi.yaml` existe (225 linhas, lista endpoints como `/lalamove-webhook`, `/carrier-webhook-receiver` | — |
| FRONT-037 | Schema `carrier-webhook-receiver` v1 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:261 | NÃO INICIADO | (11-29, não reconferido linha a linha) `supabase/functions/carrier-webhook-receiver/` só tem `index.ts` e `index_test.ts`; não existe `contract.ts` (`find ... -iname contract.ts` vazio). A | — |
| FRONT-038 | Migrar `carrier-webhook-receiver` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:262 | PARCIAL | (11-29, não reconferido linha a linha) HMAC já roda antes da validação do corpo (`carrier-webhook-receiver/index.ts:91-97` antes do `validateContract` em `:102-111`), e a idempotência já é | — |
| FRONT-039 | Schema `lalamove-webhook` v1 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:263 | PARCIAL | (11-29, não reconferido linha a linha) O efeito comportamental pedido (sem `eventId`, a chave de idempotência não usa mais `crypto.randomUUID()`) já existe: `lalamove-webhook/index.ts:99-11 | — |
| FRONT-040 | Migrar `lalamove-webhook` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:264 | PARCIAL | (11-29, não reconferido linha a linha) "HMAC primeiro" já está no código: a assinatura é verificada em `lalamove-webhook/index.ts:64-75`, antes da validação de contrato em `:78-97` (comentá | — |
| FRONT-041 | Schema `rodonaves-webhook` v1 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:265 | NÃO INICIADO | (11-29, não reconferido linha a linha) supabase/functions/rodonaves-webhook/index.ts:3-4 (importa validateContract/_shared/contract-validator.ts e requireString/_shared/validate.ts); diretó | — |
| FRONT-042 | Migrar `rodonaves-webhook` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:266 | NÃO INICIADO | (11-29, não reconferido linha a linha) supabase/functions/rodonaves-webhook/index.ts:84-94 (validateContract manual) e :169-196 (INSERT direto em webhook_events_processed com tratamento do | — |
| FRONT-043 | Schema `nexus-webhook-receiver` v1 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:267 | PARCIAL | (11-29, não reconferido linha a linha) supabase/functions/_shared/eventKey.ts (hash SHA-256 determinístico, sem Date.now) usado em nexus-webhook-receiver/index.ts:81-93; mas index.ts:3-4,49 | — |
| FRONT-044 | Migrar `nexus-webhook-receiver` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:268 | NÃO INICIADO | `nexus-webhook-receiver/index.ts:263`, `:300`, `:335` devolvem `success:false` com HTTP 200 | Parceiro acha que entregou |
| FRONT-045 | `bitrix24-integration` action `webhook` `[SEGREDO]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:269 | DESCOMISSIONAR | `bitrix24-integration/index.ts:622-658`; Bitrix24 sai do ecossistema (2026-11-28) | Não fazer; remover |
| FRONT-046 | `ingest-biosync` `[SEGREDO]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:270 | IMPLEMENTADO | (11-29, não reconferido linha a linha) supabase/functions/ingest-biosync/index.ts:25-31 (requireRole → 401/403 sem auth); parse.ts:20-29 (requireString/requireNumber) + _shared/httpError.ts | — |
| FRONT-047 | Contratos de `webhook-status` (entrada e saída) | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:271 | PARCIAL | (11-29, não reconferido linha a linha) supabase/functions/webhook-status/parse.ts:30-47 (requireEnum action → ValidationError → 422 em index.ts:200-202); mas src/hooks/integrations/useClien | — |
| FRONT-048 | `evolution-whatsapp` e `whatsapp-notification` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:272 | PARCIAL | `evolution-whatsapp/index.ts:255-258` 400 "Ação desconhecida" sem `fields` | — |
| FRONT-049 | Tabela de violações `[DDL]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:273 | BLOQUEADO | `[DDL]` decisão do dono | — |
| FRONT-050 | Apagar `contract-validator.ts` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:274 | NÃO INICIADO | `_shared/contract-validator.ts` ainda importado por 6 funções | — |
| FRONT-051 | `index_test.ts` dos 4 webhooks | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:275 | IMPLEMENTADO | `.github/workflows/ci-nexus.yml:102` roda `deno test` sem `// true`/`--no-check`, no job obrigatório `quality-gate` (não rodei) | — |
| FRONT-052 | OpenAPI dos webhooks | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:276 | NÃO INICIADO | (11-29, não reconferido linha a linha) docs/api/openapi.yaml:135-219 (único OpenAPI do repo) | — |
| FRONT-053 | `rodonaves-api` parte 1 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:282 | NÃO INICIADO | (11-29, não reconferido linha a linha) supabase/functions/rodonaves-api/index.ts:6-10 (import requireString/requireNumber de ../_shared/validate.ts), :1611-1626 (case "quotation") | — |
| FRONT-054 | `rodonaves-api` parte 2 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:283 | NÃO INICIADO | (11-29, não reconferido linha a linha) grep -rln "_shared/validate" supabase/ retorna 27 arquivos, incluindo supabase/functions/rodonaves-api/index.ts, rodonaves-webhook/index.ts, lalamove- | — |
| FRONT-055 | `melhor-envio-api` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:284 | PARCIAL | (11-29, não reconferido linha a linha) supabase/functions/melhor-envio-api/index.ts:60-85 (ambiente resolvido no servidor via resolveMelhorEnvioAmbiente, useSandbox do corpo é ignorado e só | — |
| FRONT-056 | `lalamove-api` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:285 | NÃO INICIADO | (11-29, não reconferido linha a linha) supabase/functions/lalamove-api/index.ts:170-173 (rota desconhecida -> status 404), supabase/functions/lalamove-api/parse.ts:1-10,53 (requireString de | — |
| FRONT-057 | `lalamove-tracking` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:286 | IMPLEMENTADO | (11-29, não reconferido linha a linha) supabase/functions/lalamove-tracking/parse.ts:1-34 (parseOrderId/parseDriverId, comentário cita 'etapa 152'), supabase/functions/lalamove-tracking/ind | — |
| FRONT-058 | `smart-carrier-selection` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:287 | PARCIAL | (11-29, não reconferido linha a linha) supabase/functions/smart-carrier-selection/parse.ts:8-13,20-47 (schema com estado_destino/peso_kg/urgencia/tipo_carga, não origem/destino/peso/volumes | — |
| FRONT-059 | `normalize-freight-response` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:288 | NÃO INICIADO | (11-29, não reconferido linha a linha) supabase/functions/normalize-freight-response/index.ts:29-37 | — |
| FRONT-060 | `ocr-receipt-processor` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:289 | PARCIAL | (11-29, não reconferido linha a linha) supabase/functions/ocr-receipt-processor/parse.ts:9-42 (storage_path com pattern+maxLength 300, delivery_id com pattern), supabase/functions/ocr-recei | — |
| FRONT-061 | `ai-logistics-assistant` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:290 | PARCIAL | (11-29, não reconferido linha a linha) supabase/functions/ai-logistics-assistant/parse.ts:13-30 (MAX_MESSAGE_LENGTH=4000, histórico tipado com HISTORY_ROLES e MAX_HISTORY_ITEM_LENGTH); mas | — |
| FRONT-062 | `predict-delays` e `predict-delays-scheduled` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:291 | PARCIAL | (11-29, não reconferido linha a linha) supabase/functions/predict-delays-scheduled/index.ts:29-40 (requireInternalSecret ou claims.role==='service_role'); supabase/functions/predict-delays/ | — |
| FRONT-063 | `scheduled-reports` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:292 | IMPLEMENTADO | (11-29, não reconferido linha a linha) supabase/functions/scheduled-reports/fields.ts:15-30 (ALLOWED_ACTIONS + isAllowedAction) e index.ts:38-53 (switch por action, 400 para ação desconheci | — |
| FRONT-064 | `resend-email` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:293 | IMPLEMENTADO | (11-29, não reconferido linha a linha) supabase/functions/resend-email/parse.ts:9-11,38-68 — MAX_SUBJECT_LENGTH=200, MAX_HTML_LENGTH=100_000, regex de e-mail para `to` (até 50 destinatários | — |
| FRONT-065 | `new-device-alert` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:294 | PARCIAL | (11-29, não reconferido linha a linha) supabase/functions/new-device-alert/index.ts:28-36 (userId/userEmail vêm de auth.claims, não do body — depende de 012 atendido); porém index.ts:39-42 | — |
| FRONT-066 | Funções de auth | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:295 | NÃO INICIADO | (11-29, não reconferido linha a linha) validate-login/index.ts:84 e log-login-attempt/index.ts:41 só checam `!email` (sem regex/formato); send-password-reset/index.ts:116-118 monta `redirec | — |
| FRONT-067 | `log-security-event` e `check-rate-limit` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:296 | NÃO INICIADO | (11-29, não reconferido linha a linha) log-security-event/index.ts:65-73 só checa `!event.event_type // !event.description` (sem uuid para user_id, sem enum para event_type); check-rate-lim | — |
| FRONT-068 | `secure-store` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:297 | NÃO INICIADO | (11-29, não reconferido linha a linha) supabase/functions/secure-store/index.ts:56,75,81 ainda retorna `{error:"invalid_value"}`, `{error:"decrypt_failed"}`, `{error:"invalid_action"}`; `gr | — |
| FRONT-069 | `check-password-breach` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:298 | IMPLEMENTADO | (11-29, não reconferido linha a linha) supabase/functions/check-password-breach/index.ts:19 — `!/^[0-9A-Fa-f]{5}$/.test(prefix)` rejeita prefixo que não seja exatamente 5 hex. | — |
| FRONT-070 | `geocode-address` e `get-weather-data` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:299 | PARCIAL | `get-weather-data` valida coordenadas (#590); `geocode-address` sem limite de tamanho | — |
| FRONT-071 | `get-mapbox-token`, `health`, `health-check` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:300 | PARCIAL | (11-29, não reconferido linha a linha) get-mapbox-token foi removida (git log: commit 2968937 'chore: remove residuos do token Mapbox revogado (etapa 295/S-08) #516'); supabase/functions/he | — |
| FRONT-072 | `execute-protocol` e `lgpd-erase-user` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:301 | PARCIAL | (11-29, não reconferido linha a linha) supabase/functions/execute-protocol/index.ts:39-49 só faz `if (!vehicle_id // !protocol_name)`, sem checagem de uuid nem campo `confirm`; supabase/fun | — |
| FRONT-073 | `external-db-bridge` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:302 | IMPLEMENTADO | (11-29, não reconferido linha a linha) supabase/functions/external-db-bridge/index.ts:131-152: `ALLOWED_RPCS`/`ALLOWED_TABLES` restringem table/rpcName a allowlist (ValidationError se fora | — |
| FRONT-074 | `nexus-auto-healing`, `accuracy-meta-monitor`, `accuracy-weekly-digest | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:303 | PARCIAL | (11-29, não reconferido linha a linha) supabase/functions/nexus-auto-healing/index.ts:1-114 não lê body nem faz qualquer checagem de auth — qualquer chamador com anon key dispara reparo em | — |
| FRONT-075 | `db-health-snapshot`, `db-health-weekly-report`, `db-regression-monito | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:304 | PARCIAL | (11-29, não reconferido linha a linha) supabase/functions/db-health-snapshot/index.ts:12 implementa `persist` via query string, mas o arquivo inteiro (linhas 6-54) não tem nenhuma checagem | — |
| FRONT-076 | Nenhum `error.message` no body | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:305 | PARCIAL | `error.message` no corpo: `geocode-address/index.ts:174-176`, `lalamove-tracking:178-185`, `log-security-event:166-168`, `evolution-whatsapp:279-287`, `accuracy-meta-monitor:288-291`, `predict-delays-scheduled:186-188`, `notify-client-status:128-134` | Detalhe interno vaza para quem chama |
| FRONT-077 | Sucesso unificado só em v2 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:306 | NÃO INICIADO | (11-29, não reconferido linha a linha) não existe nenhum arquivo CONTRATOS.md no repositório (`find . -iname CONTRATOS.md` sem resultado); nenhuma edge function usa o shape `{ ok: true, dat | — |
| FRONT-078 | Mapa de nomes v1→v2 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:307 | NÃO INICIADO | (11-29, não reconferido linha a linha) docs/api/CONTRATOS.md não existe; nenhuma função usa nomenclatura snake_case de v2 nem versionamento; não há registro de nenhuma decisão do dono sobre | — |
| FRONT-079 | OpenAPI gerado dos schemas | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:308 | PARCIAL | `docs/api/openapi.yaml` manual, não gerado | — |
| FRONT-080 | Gate de frescor do OpenAPI | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:309 | NÃO INICIADO | (11-29, não reconferido linha a linha) scripts/contracts/check-openapi-fresh.mjs não existe (`find . -iname "*check-openapi*"` sem resultado); nenhuma menção a openapi em .github/workflows/ | — |
| FRONT-081 | Tipos compartilhados front↔edge `[AVALIAR]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:310 | NÃO INICIADO | (11-29, não reconferido linha a linha) tsconfig.json:paths só tem "@/*" → "./src/*" (sem @contracts); vite.config.ts:77-80 resolve.alias só define "@"; supabase/functions/_shared/ não tem p | — |
| FRONT-082 | Cliente de edge tipado | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:311 | NÃO INICIADO | (11-29, não reconferido linha a linha) src/lib/edgeClient.ts não existe (Glob/Read: arquivo ausente); grep -rln "ContractError\/ContractErrorSchema" src supabase: 0 ocorrências | — |
| FRONT-083 | Migrar `functions.invoke` — hooks | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:312 | NÃO INICIADO | (11-29, não reconferido linha a linha) grep -rln "functions\.invoke" src/hooks → 20 arquivos (ex.: src/hooks/logistics/useLalamoveOrders.tsx, src/hooks/integrations/useEvolutionWhatsApp.tsx | — |
| FRONT-084 | Migrar `functions.invoke` — componentes/páginas + lint | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:313 | NÃO INICIADO | (11-29, não reconferido linha a linha) grep -rln "functions\.invoke" src → 33 arquivos no total (13 fora de src/hooks, ex.: src/components/dashboard/LogisticsMapWidget.tsx, src/pages/Integr | — |
| FRONT-085 | Harness de invocação | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:321 | NÃO INICIADO | (11-29, não reconferido linha a linha) find tests -iname "invoke.ts" e find tests -iname "*harness*": nenhum resultado; tests/contracts/ existe mas sem subpasta _harness (listagem completa | — |
| FRONT-086 | Asserção de erro | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:322 | NÃO INICIADO | (11-29, não reconferido linha a linha) grep -rln "expectContractError" . --include=*.ts: 0 ocorrências; depende do ContractErrorSchema (FRONT-082), também inexistente | — |
| FRONT-087 | Gerador de casos negativos | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:323 | NÃO INICIADO | (11-29, não reconferido linha a linha) find tests -iname "negativeCases*": nenhum resultado; tests/contracts/_harness/ não existe (mesma listagem do FRONT-085) | — |
| FRONT-088 | Casos comuns parametrizados | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:324 | NÃO INICIADO | (11-29, não reconferido linha a linha) tests/contracts/common.spec.ts não existe (listagem de tests/contracts/*.ts não contém esse arquivo); não há "registro de handlers" com 43 funções nem | — |
| FRONT-089 | `carrier-webhook-receiver` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:325 | PARCIAL | (11-29, não reconferido linha a linha) supabase/functions/carrier-webhook-receiver/index.contract.test.ts não existe; o arquivo real é index_test.ts (61 linhas), com só 4 casos: OPTIONS ok, | — |
| FRONT-090 | `lalamove-webhook` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:326 | PARCIAL | (11-29, não reconferido linha a linha) supabase/functions/lalamove-webhook/index_test.ts (30 linhas) tem só 3 casos: OPTIONS 200/204, rejeita POST sem assinatura, rejeita método errado — na | — |
| FRONT-091 | `rodonaves-webhook` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:327 | PARCIAL | (11-29, não reconferido linha a linha) tests/contracts/rodonaves-webhook-erro-generico.spec.ts:1-74 e tests/contracts/webhook-idempotencia.spec.ts:1-70 só leem supabase/functions/rodonaves- | — |
| FRONT-092 | `nexus-webhook-receiver` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:328 | PARCIAL | (11-29, não reconferido linha a linha) tests/contracts/nexus-webhook-receiver-erro-generico.spec.ts, tests/contracts/nexus-webhook-normalizacao.spec.ts e tests/contracts/event-key.spec.ts — | — |
| FRONT-093 | `bitrix24-integration`, `ingest-biosync`, `webhook-status` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:329 | PARCIAL | (11-29, não reconferido linha a linha) tests/contracts/ingest-biosync-input.spec.ts:1-112 e tests/contracts/webhook-status-input.spec.ts:1-143 chamam de fato parseBioSyncInput/parseWebhookS | — |
| FRONT-094 | `rodonaves-api` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:330 | PARCIAL | (11-29, não reconferido linha a linha) tests/contracts/rodonaves-api-erro-generico.spec.ts e rodonaves-api-auth-erro.spec.ts fazem asserção de texto-fonte sobre a mensagem de erro de login; | — |
| FRONT-095 | `melhor-envio-api`, `lalamove-api`, `lalamove-tracking` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:331 | PARCIAL | (11-29, não reconferido linha a linha) tests/contracts/melhor-envio-ambiente.spec.ts cobre o 'useSandbox ignorado do cliente' pedido na etapa; tests/contracts/melhor-envio-cotacao.spec.ts, | — |
| FRONT-096 | `smart-carrier-selection`, `normalize-freight-response`, `ocr-receipt- | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:332 | PARCIAL | (11-29, não reconferido linha a linha) tests/contracts/smart-carrier-selection-input.spec.ts:1-117 e tests/contracts/ocr-receipt-entrada.spec.ts chamam parseSmartSelectionInput/parse*Receip | — |
| FRONT-097 | `ai-logistics-assistant`, `predict-delays`, `predict-delays-scheduled` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:333 | PARCIAL | (11-29, não reconferido linha a linha) supabase/functions/ai-logistics-assistant/index.test.ts:14-47 invoca handler(req) de fato e confere 400 (mensagem ausente) e 401 (sem token) — teste r | — |
| FRONT-098 | `scheduled-reports`, `resend-email`, `new-device-alert` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:334 | PARCIAL | (11-29, não reconferido linha a linha) supabase/functions/scheduled-reports/index.test.ts:13-47 invoca handler(req) de fato e confere 200 real (action create); tests/contracts/resend-email- | — |
| FRONT-099 | Funções de auth | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:335 | PARCIAL | (11-29, não reconferido linha a linha) supabase/functions/{send-password-reset,validate-login,log-login-attempt,log-security-event,check-rate-limit,check-password-breach,secure-store}/index | — |
| FRONT-100 | `geocode-address`, `get-weather-data`, `get-mapbox-token`, `health`, ` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:336 | PARCIAL | (11-29, não reconferido linha a linha) supabase/functions/get-weather-data/index.ts:27-31 lê lat/lon da query sem qualquer validação de faixa (usa direto no fetch ao OpenWeather) — a pré-co | — |
| FRONT-101 | `execute-protocol`, `lgpd-erase-user`, `external-db-bridge` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:337 | NÃO INICIADO | (11-29, não reconferido linha a linha) supabase/functions/external-db-bridge/index.ts:137-138 tem checagem ALLOWED_TABLES, mas não há teste cobrindo 'tabela fora da allowlist' (procurei em | — |
| FRONT-102 | `nexus-auto-healing`, `accuracy-*`, `db-health-*`, `db-regression-moni | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:338 | NÃO INICIADO | (11-29, não reconferido linha a linha) Pronto-quando exige 43/43 funções com arquivo 'index.contract.test.ts'; `find . -iname index.contract.test.ts` (fora node_modules) não retorna nenhum | — |
| FRONT-103 | Envelope em toda resposta de erro | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:339 | NÃO INICIADO | (11-29, não reconferido linha a linha) tests/contracts/error-envelope.spec.ts não existe (find/grep retornaram vazio). Não há 'ContractErrorSchema' em nenhum arquivo .ts do repo (grep -rln | — |
| FRONT-104 | Nenhuma função sem contrato | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:340 | NÃO INICIADO | (11-29, não reconferido linha a linha) supabase/functions/_shared/contracts/registry.ts não existe (find -iname registry.ts vazio; `ls supabase/functions/_shared/` não lista pasta 'contract | — |
| FRONT-105 | PII fora dos logs | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:341 | PARCIAL | `_shared/logger.ts:85` `redact()` existe e 8 funções usam; sem spy test de log | — |
| FRONT-106 | Testes de saída | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:342 | NÃO INICIADO | (11-29, não reconferido linha a linha) tests/contracts/webhook-status-input.spec.ts (único teste da função) só valida ENTRADA, via parseWebhookStatusInput — ver describe 'webhook-status: en | — |
| FRONT-107 | Substituir testes‑teatro | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:343 | PARCIAL | `tests/contracts/nexus-contracts.spec.ts` importa `_shared/schemas/common.ts`, mas nenhuma edge usa esse schema | Teste passa sem proteger produção |
| FRONT-108 | Fuzzing real nos webhooks | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:344 | NÃO INICIADO | (11-29, não reconferido linha a linha) 'fast-check' não aparece em package.json (grep -n fast-check package.json vazio) — dependência não foi adicionada. Nenhum teste de propriedade ('nunca | — |
| FRONT-109 | Testes live sem skip silencioso | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:345 | NÃO INICIADO | (11-29, não reconferido linha a linha) tests/security/integrations-access.spec.ts:37,51,64,77,106 e tests/security/rls-access.spec.ts:71,82,93 usam exatamente `if (!online) ctx.skip();` — o | — |
| FRONT-110 | Job `Contract Tests` `[CI → dono]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:346 | NÃO INICIADO | (11-29, não reconferido linha a linha) package.json não tem script 'test:contracts' (grep -n test:contracts package.json vazio). .github/workflows/ci.yml só tem os jobs security(20), lint(3 | — |
| FRONT-111 | Deno para valer `[CI → dono]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:347 | PARCIAL | Sem `deno lint`/`deno check` nos workflows; Deno 1.x; `deno test` agora bloqueia | — |
| FRONT-112 | Relatório de contratos | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:348 | NÃO INICIADO | (11-29, não reconferido linha a linha) NÃO VERIFICADO em disco: `scripts/contracts/` não existe (só `scripts/generate-quality-report.mjs`, arquivo diferente); `docs/api/` contém apenas `ope | — |
| FRONT-113 | Política de versão | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:354 | NÃO INICIADO | (11-29, não reconferido linha a linha) NÃO VERIFICADO em disco: `docs/api/VERSIONAMENTO.md` não existe; nenhum commit no histórico (`git log --grep VERSIONAMENTO/versionamento`) registra es | — |
| FRONT-114 | Registro de versões | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:355 | NÃO INICIADO | (11-29, não reconferido linha a linha) `find supabase/functions/_shared -iname '*registry*'` sem resultado; não existe `supabase/functions/_shared/contracts/` nenhum | — |
| FRONT-115 | Adaptadores v1→v2 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:356 | NÃO INICIADO | (11-29, não reconferido linha a linha) `grep -rn 'toV2'` no repo não retorna nenhum arquivo de código (só a própria menção no plano `docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md`) | — |
| FRONT-116 | `carrier-webhook-receiver` v2 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:357 | NÃO INICIADO | (11-29, não reconferido linha a linha) `grep -rn "version: 'v2'\/occurred_at"` não encontra suporte a v2 em `supabase/functions/carrier-webhook-receiver/`; `grep -rn 'X-Contract-Version'` e | — |
| FRONT-117 | `rodonaves-webhook` v2 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:358 | NÃO INICIADO | (11-29, não reconferido linha a linha) `grep -rn 'contract_version\/X-Contract-Version'` em todo o repo não retorna nenhuma ocorrência fora do plano; `supabase/functions/rodonaves-webhook/` | — |
| FRONT-118 | `lalamove-webhook` v2 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:359 | NÃO INICIADO | (11-29, não reconferido linha a linha) Mesma busca global por `X-Contract-Version`/`contract_version`/`toV2` sem resultado em `supabase/functions/lalamove-webhook/`; URL `?v=2` não registra | — |
| FRONT-119 | `nexus-webhook-receiver` v2 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:360 | NÃO INICIADO | (11-29, não reconferido linha a linha) Mesma busca global sem resultado em `supabase/functions/nexus-webhook-receiver/` | — |
| FRONT-120 | Versão por parceiro `[DDL]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:361 | BLOQUEADO | `[DDL]` decisão do dono | — |
| FRONT-121 | Compatibilidade retroativa testada | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:362 | NÃO INICIADO | (11-29, não reconferido linha a linha) find tests/contracts -iname '*version*' -> nada; não existe tests/contracts/fixtures/{v1,v2}/ nem tests/contracts/versioning.spec.ts; grep -rln 'UNSUP | — |
| FRONT-122 | Descontinuação ensaiada | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:363 | NÃO INICIADO | (11-29, não reconferido linha a linha) grep -rln 'sunset/GONE' supabase/functions -> nada; nenhum teste de sunset encontrado em tests/ | — |
| FRONT-123 | Painel de versões | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:364 | NÃO INICIADO | (11-29, não reconferido linha a linha) src/pages/GestaoWebhooks.tsx: grep por 'version/contract_version/webhook_contract_violations' não retorna nada; a tabela freight_webhooks no banco ao | — |
| FRONT-124 | Desligar v1 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:365 | NÃO INICIADO | (11-29, não reconferido linha a linha) Não há v1/v2 implementados (ver FRONT-121/122/123) — não existe o que desligar | — |
| FRONT-125 | Erro global de mutação/consulta | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:371 | NÃO INICIADO | `src/App.tsx:89` `QueryClient` sem `QueryCache`/`MutationCache` com `onError` | Erros de rede sem aviso padrão |
| FRONT-126 | `onError` nas mutações críticas | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:372 | PARCIAL | (11-29, não reconferido linha a linha) src/hooks/logistics/useMelhorEnvio.tsx: 27 useMutation, 13 com onError (parcialmente coberto, como o plano já registrava); src/hooks/notifications/use | — |
| FRONT-127 | Estado de erro — parte 1 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:373 | IMPLEMENTADO | (11-29, não reconferido linha a linha) src/pages/Envios.tsx:572-587, src/pages/Clientes.tsx:409, src/pages/Ocorrencias.tsx:335, src/pages/Fornecedores.tsx:358, src/pages/FretesInternos.tsx: | — |
| FRONT-128 | Estado de erro e loading — parte 2 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:374 | PARCIAL | (11-29, não reconferido linha a linha) src/pages/CotacaoMultiCanal.tsx (1143 linhas hoje): ainda majoritariamente `toast.error(...)` (linhas 72,185,324,375,417,488,495,1004,1013,1038) com s | — |
| FRONT-129 | Paginação no servidor — Clientes | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:375 | NÃO INICIADO | `src/pages/Clientes.tsx:170,178` `limit` 1000/2000 no cliente | Lista corta acima do limite |
| FRONT-130 | Paginação — Envios, Ocorrências, Coletas, Fornecedores | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:376 | NÃO INICIADO | Limites fixos em `Envios.tsx:363,379,391`, `Ocorrencias.tsx:142`, `Coletas.tsx:218`, `Fornecedores.tsx:156,164` | Registros somem da tela |
| FRONT-131 | Supabase fora de componentes — parte 1 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:377 | NÃO INICIADO | (11-29, não reconferido linha a linha) src/components/security/GeoBlockingPanel.tsx:53,63,66,77,87,97,106,115,124 (9 chamadas supabase.from) e src/components/security/IPAccessControl.tsx:47 | — |
| FRONT-132 | Parte 2 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:378 | PARCIAL | (11-29, não reconferido linha a linha) src/components/auth/PasswordStrengthIndicator.tsx, src/components/freight/ResponseConsole.tsx, src/components/common/RealtimeStatus.tsx e src/componen | — |
| FRONT-133 | Formulário de Clientes com Zod | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:379 | NÃO INICIADO | Nenhum `zodResolver` no `src/`; schemas de `src/lib/validations.ts` sem consumidor fora de teste | Cadastro aceita dado inválido |
| FRONT-134 | Fornecedores e Transportadoras | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:380 | NÃO INICIADO | `src/pages/Transportadoras.tsx:229-240` insere CNPJ sem validar; `validateCNPJDigits` sem uso em formulário, apesar de `src/lib/validations.test.ts:58` dizer o contrário | CNPJ inválido entra no cadastro |
| FRONT-135 | Ocorrências e Fretes internos | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:381 | NÃO INICIADO | Sem Zod nesses formulários (1 `useForm` no projeto) | — |
| FRONT-136 | Coletas e Envios | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:382 | NÃO INICIADO | Idem 135 | — |
| FRONT-137 | Layout persistente — parte 1 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:383 | NÃO INICIADO | `src/App.tsx:139` `key={location.pathname}` remonta tudo; 58 páginas montam `MainLayout` próprio | Tela pisca a cada navegação |
| FRONT-138 | Layout persistente — parte 2 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:384 | NÃO INICIADO | Idem 137 | — |
| FRONT-139 | Sentry de verdade | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:385 | PARCIAL | `ErrorBoundary.tsx:34` `captureException`; `src/main.tsx:11-23` sem `release`/`beforeSend`; sem DSN não inicia | Erros de produção sem rastreio útil |
| FRONT-140 | "Hoje" no fuso certo | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:386 | NÃO INICIADO | 16 usos de `toISOString().split/slice` para "hoje"; sem `todayISO` | Depois das 21h o "hoje" vira amanhã |
| FRONT-141 | Um formatador só | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:387 | NÃO INICIADO | Formatadores duplicados: `src/lib/validations.ts:222-262` × `src/lib/formatters.ts:108-130` | — |
| FRONT-142 | Um toast só | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:388 | NÃO INICIADO | `src/App.tsx:2-3,222-223` monta dois Toasters | — |
| FRONT-143 | Hook duplicado de gamificação | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:389 | IMPLEMENTADO | Só `useGamification.ts` restou | — |
| FRONT-144 | `localStorage` sem PII | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:390 | NÃO INICIADO | `MECotacaoPanel.tsx:66` guarda remetente em `localStorage` | Dado pessoal no navegador |
| FRONT-145 | `window.open` seguro | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:391 | NÃO INICIADO | 11 `window.open` sem `noopener` | — |
| FRONT-146 | IP decidido no servidor | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:392 | NÃO INICIADO | ipify no cliente: `IPAccessControl.tsx:41`, `useNewDeviceDetection.tsx:68`, `authUtils.ts:7` | Controle de IP burlável |
| FRONT-147 | Lint de a11y `[AVALIAR]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:398 | NÃO INICIADO | Sem `eslint-plugin-jsx-a11y` | — |
| FRONT-148 | Botões só com ícone — parte 1 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:399 | PARCIAL | ~106 botões só ícone, ~21 com rótulo | Leitor de tela não entende |
| FRONT-149 | Parte 2 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:400 | PARCIAL | (11-29, não reconferido linha a linha) src/components/freight/CargoTemplates.tsx:61-62 (2 Button size="icon" sem aria-label), src/components/ai/AIAssistant.tsx:231-245 (2 ocorrências, linha | — |
| FRONT-150 | Parte 3 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:401 | PARCIAL | (11-29, não reconferido linha a linha) Regra jsx-a11y/control-has-associated-label não existe em nenhum arquivo de configuração do repo (só aparece dentro do próprio docs/PLANO_FRONTEND_CON | — |
| FRONT-151 | Labels associados — parte 1 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:402 | PARCIAL | 427 `<Label` × 50 `htmlFor` | — |
| FRONT-152 | Parte 2 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:403 | NÃO INICIADO | (11-29, não reconferido linha a linha) grep em src/pages/Clientes.tsx (12 `<Label>`, 0 `htmlFor`), src/pages/Fornecedores.tsx (10 `<Label>`, 0 `htmlFor`), src/pages/Transportadoras.tsx (20 | — |
| FRONT-153 | Parte 3 | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:404 | NÃO INICIADO | (11-29, não reconferido linha a linha) Contagem em todo src/**/*.tsx: 424 ocorrências de `<Label` vs apenas 50 de `htmlFor` — a maioria dos campos ainda sem associação. eslint.config.js (li | — |
| FRONT-154 | Clicáveis não interativos | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:405 | NÃO INICIADO | `ResponsiveTable.tsx:56` `onClick` sem teclado | — |
| FRONT-155 | Skip‑link e landmarks | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:406 | IMPLEMENTADO | `MainLayout.tsx:68` `SkipLinks` | — |
| FRONT-156 | Imagens | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:407 | NÃO INICIADO | `<img>` sem `alt`: `ImageUploader.tsx:64,139`, `DeliveryReceiptUpload:165`, `TwoFactorSetup:274`, `MFAEnroll:124` | — |
| FRONT-157 | Contraste | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:408 | NÃO INICIADO | (11-29, não reconferido linha a linha) grep -rc 'text-\[[6-9]px\]/text-\[10px\]' em src dá exatamente 793 ocorrências — o mesmo número citado no próprio plano, ou seja nenhuma substituição | — |
| FRONT-158 | Movimento reduzido | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:409 | PARCIAL | `ReducedMotion.tsx` existe; animação do splash sem media query | — |
| FRONT-159 | Teclado em DnD e overlays | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:410 | NÃO INICIADO | (11-29, não reconferido linha a linha) src/pages/KanbanEntregas.tsx:37-41 ainda importa `DragDropContext, Droppable, Draggable` de `@hello-pangea/dnd` e usa em :128,450,491 — sem role/tabIn | — |
| FRONT-160 | a11y automatizada | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:411 | NÃO INICIADO | (11-29, não reconferido linha a linha) package.json não lista `@axe-core/playwright`. tests/e2e/ contém apenas README.md, critical-paths.spec.ts, dashboard.spec.ts, helpers.ts — não há a11y | — |
| FRONT-161 | `Button` sem framer | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:417 | NÃO INICIADO | `src/components/ui/button.tsx:5` importa framer | Bundle maior em toda tela |
| FRONT-162 | `framer-motion` sob demanda | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:418 | NÃO INICIADO | Sem `LazyMotion` | — |
| FRONT-163 | `jspdf`/`xlsx` dinâmicos | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:419 | NÃO INICIADO | Import estático de jspdf/xlsx: `PickupDetailsDialog:3-4`, `CSVImporter:21`, `useExport:3-5`, `useImportData:12`, `exportUtils:1-2`, `conciliacaoImport:1` | — |
| FRONT-164 | `react-confetti` e `recharts` lazy | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:420 | NÃO INICIADO | (11-29, não reconferido linha a linha) src/components/achievements/AchievementNotification.tsx:1,4 (import estático de framer-motion e Confetti); src/components/LazyProviders.tsx:3,21 + src | — |
| FRONT-165 | i18next: remover ou adotar `[AVALIAR]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:421 | BLOQUEADO | `src/main.tsx:6` importa i18n; 0 `useTranslation` (decisão do dono) | — |
| FRONT-166 | Virtualização | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:422 | PARCIAL | Virtualização só em Coletas | — |
| FRONT-167 | Polling e chaves — hooks | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:423 | NÃO INICIADO | `useBiometricAnomalies.ts:41` polling 5000 ms; `DecisionAudit.tsx:48` 10000 ms | Carga extra no banco |
| FRONT-168 | Polling e chaves — componentes/páginas | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:424 | NÃO INICIADO | (11-29, não reconferido linha a linha) src/lib/queryKeys.ts (65 linhas); grep -rn "queryKey:\s*\[" src / grep -v queryKeys.ts = 349 ocorrências, ex. src/components/freight/FreightAudit.tsx: | — |
| FRONT-169 | PWA coerente | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:425 | ERRADO | `vite.config.ts:84-101` manifesto aponta `pwa-192x192.png`/`pwa-512x512.png` que não existem (`public/icons` só svg); 3 `theme_color`: `index.html:15` #f97316, `vite.config.ts:84` #ffffff, `public/manifest.json:8` #3b82f6 | Instalar como app falha/fica sem ícone |
| FRONT-170 | `size-limit` e ciclos no CI `[CI → dono]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:426 | NÃO INICIADO | Sem `size-limit`; `check-circular` (`package.json:41`) fora do CI | — |
| FRONT-171 | SEO/metadados | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:427 | NÃO INICIADO | `index.html` título "LogiFlow…", canonical relativo, og:image svg | — |
| FRONT-172 | CSP endurecida `[CI → dono]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:428 | PARCIAL | `unsafe-eval` saiu (#615), mas CSP em `index.html:6` ainda libera `*.lovable.app`, `cdn.gpteng.co`, `*.lovableproject.com`, `api.ipify.org` | — |
| FRONT-173 | Público só o que é público | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:429 | NÃO INICIADO | `robots.txt` Allow; `public/quality-gate-report.json` publicado | Relatório interno exposto |
| FRONT-174 | Sourcemaps e release no Sentry `[SEGREDO]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:430 | NÃO INICIADO | Sem `@sentry/vite-plugin` (`package.json:88` só `@sentry/react`) | — |
| FRONT-175 | Web Vitals úteis | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:431 | PARCIAL | `main.tsx:21` `browserTracingIntegration`; `usePerformanceMonitor.ts:86` ainda mede FID | — |
| FRONT-176 | Cache e permissões no Vercel | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:432 | NÃO INICIADO | (11-29, não reconferido linha a linha) vercel.json (conteúdo integral: `{"$schema":..., "rewrites":[{"source":"/(.*)","destination":"/index.html"}]}` — nenhum bloco `headers`) | — |
| FRONT-177 | Lixo e config morta | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:438 | IMPLEMENTADO | `.gitignore:57-58` cobre `coverage/`; `git ls-files coverage` vazio | — |
| FRONT-178 | Cobertura honesta `[AVALIAR]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:439 | NÃO INICIADO | `vitest.config.ts:20-29` sem `include` de cobertura | — |
| FRONT-179 | Dependências | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:440 | NÃO INICIADO | `decimal.js` em devDeps; `jsdom`/`@testing-library/dom` em deps | — |
| FRONT-180 | Um lockfile `[AVALIAR]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:441 | IMPLEMENTADO | Sem `bun.lock`/`bun.lockb` | — |
| FRONT-181 | Gates de segurança atualizados `[CI → dono]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:442 | PARCIAL | `codeql.yml` só em schedule/dispatch, não em PR | — |
| FRONT-182 | CI sem repetição `[CI → dono]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:443 | NÃO INICIADO | (11-29, não reconferido linha a linha) .github/workflows/ci-nexus.yml:29 (`npm run lint`) e :32 (`npm run typecheck`) repetem os jobs `lint`/`typecheck` de ci.yml:37-55; ci-nexus.yml:76,79, | — |
| FRONT-183 | Deploy de edge com gate `[CI → dono]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:444 | NÃO INICIADO | `deploy-functions.yml:37-39` CLI `latest`; sem environment com gate | — |
| FRONT-184 | Pin de SHA e baseline `[CI → dono]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:445 | NÃO INICIADO | `scripts/ci/github-settings-baseline.json:47` `sha_pinning_required: false`; 41 `uses:@vN` | — |
| FRONT-185 | Proteção da `main` `[AVALIAR]` `[DONO]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:446 | BLOQUEADO | Decisão do dono | — |
| FRONT-186 | ESLint mais forte | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:447 | PARCIAL | `.warning-budget.json` 0/0/0; regras extras ainda não ligadas | — |
| FRONT-187 | Código morto | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:448 | PARCIAL | (11-29, não reconferido linha a linha) `ls src/utils/logger.ts src/utils/performance.ts src/integrations/shared/api-schemas.ts` → inexistentes (já removidos); `src/lib/index.ts` e `src/lib/ | — |
| FRONT-188 | E2E que roda `[DONO: semear usuário]` | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:449 | PARCIAL | `e2e.yml` roda em PR com `E2E_EMAIL`; não é check obrigatório | — |
| FRONT-189 | Docs que mentem | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:450 | NÃO INICIADO | `docs/PERFEICAO_10_10.md` e `docs/RELATORIO_PERFEICAO_FINAL.md` seguem em `docs/` sem aviso | Docs dizem 10/10 que não é real |
| FRONT-190 | Fechamento e ratchet | docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:451 | NÃO INICIADO | `lint:budget:ratchet` não roda no CI | — |

## Tabela PLANO_MELHORIAS_2026.md (39 itens)

| ID | Item planejado | Fonte (doc:linha) | Status | Evidência (arquivo:linha) | Efeito no negócio (curto) |
|---|---|---|---|---|---|
| 1.1–1.2 | Rodonaves: enum e tipo dos status | docs/PLANO_MELHORIAS_2026.md:13-14 | NÃO VERIFICADO | Não conferi o enum contra a doc oficial RTE | — |
| 1.3–1.4 | Funções e `check-password-breach` no config.toml | :15-16 | OBSOLETO | `supabase/config.toml` só lista as exceções com `verify_jwt=false`; 29 funções sem entrada, por desenho | — |
| 1.5 | RLS permissiva | :17 | NÃO VERIFICADO | Depende do banco (ver "Checar no banco") | — |
| 1.6 | `geo_blocked_attempts` sem INSERT policy | :18 | NÃO VERIFICADO | Depende do banco | — |
| 2.1 | Webhook Rodonaves | :24 | IMPLEMENTADO | `supabase/functions/rodonaves-webhook/` existe | — |
| 2.2 | Cotação RTE no fluxo de despacho "em CotacaoFrete com getQuotation" | :25 | ERRADO | `src/components/freight/RodonavesQuotation.tsx` não tem nenhum importador; a cotação RTE só roda em `src/pages/CotacaoMultiCanal.tsx:235` | O doc aponta tela que não usa a função |
| 2.3 | Prazo RTE no calendário | :26 | PARCIAL | `getDeadline` só no componente órfão (`RodonavesQuotation.tsx:44`); nada grava `previsao_entrega` | Prazo não chega ao calendário |
| 2.4 | Comprovante RTE | :30 | IMPLEMENTADO | `RTEDeliveryReceipts.tsx` | — |
| 2.5 | Bitrix24 bidirecional | :31 | DESCOMISSIONAR | Decisão do dono (2026-11-28) | Não fazer |
| 2.6 | Lalamove no mapa | :32 | IMPLEMENTADO | Rota `src/App.tsx:169` | — |
| 2.7 | WhatsApp ao cliente via `useWhatsAppNotification` | :33 | INICIADO-ABANDONADO | O hook só é reexportado em `src/hooks/index.ts`; nenhum componente o chama | Cliente não recebe aviso pelo app |
| 3.1–3.3 | Resend, import CSV, upload de NF | :39-41 | IMPLEMENTADO | `supabase/functions/resend-email/`, `useImportData.ts`, `DocumentUploadField` | — |
| 3.4 | Loja de recompensas | :42 | ERRADO | `add_user_xp` sem checar `auth.uid()` (snapshot `origin/contexto` `add_user_xp__6545237add1d179a.sql:1-23`); `useGamification.ts:188-191` | Moedas infinitas para qualquer usuário |
| 3.5 | Relatórios agendados ("o agendado não funciona") | :43 | IMPLEMENTADO (doc desatualizado) | `supabase/migrations/20261202160000_cron_relatorios_agendados.sql:57-75` cria o cron `scheduled-reports-run-due`; `origin/contexto` `cron.md:35` mostra o job 105 ativo | O doc subestima o que existe |
| 3.6 | Rastreio público | :48 | IMPLEMENTADO | `src/App.tsx:205` `/rastrear` | — |
| 3.7 | Validação de CNPJ com dígito | :49 | ERRADO | `validateCNPJDigits` não é usada em nenhum formulário; `Transportadoras.tsx:229-240` grava sem validar | CNPJ inválido entra |
| 4.1 | Rolagem virtual | :55 | PARCIAL | Só em Coletas | Listas grandes travam |
| 4.2 | Índices | :56 | NÃO VERIFICADO | Banco | — |
| 4.3 | `QUERY_STALE_TIME` | :57 | IMPLEMENTADO | 22 arquivos usam | — |
| 4.4 | Prefetch | :58 | IMPLEMENTADO | `AppSidebar.tsx:68,206` | — |
| 4.5 | Service worker | :59 | PARCIAL | `vite.config.ts` sem `runtimeCaching`; ícones ausentes (FRONT-169) | — |
| 5.1 | Responsivo | :64 | PARCIAL | `ResponsiveTable` não cobre todas as listas; `ResponsiveTable.tsx:56` sem teclado | — |
| 6.3 | Error boundaries por widget | :65 | IMPLEMENTADO | `WidgetErrorBoundary` em 4 arquivos | — |
| 5.2 | Atalhos de teclado | :71 | NÃO VERIFICADO | Não reconferi os 11 atalhos | — |
| 5.3 | Contraste do tema | :74 | NÃO VERIFICADO | Exige navegador | — |
| 5.4–5.5 | Feedback de carga; onboarding | :75-76 | IMPLEMENTADO | `GlobalLoadingBar`; `OnboardingWizard` no `MainLayout` | — |
| 6.1 | Testes unitários | :82 | IMPLEMENTADO | `src/lib/*.test.ts` | — |
| 6.2 | "8 arquivos de teste" | :83 | OBSOLETO | O número mudou muito | — |
| 6.4 | Documentação de API | :84 | PARCIAL | Interna, rota só para admin (`src/App.tsx:192`) | — |
| 6.5 | "Todos os hooks consultam dado real" | :90 | ERRADO | `useDashboardMetrics.tsx:105-112`; `useLogisticsIntelligence.tsx:47,58,68` | Gestor decide com número falso |
| 7.1 | Rate limit | :96 | PARCIAL | `Retry-After` fixo em 5 funções; não cobre todas | — |
| 7.2 | Validação de input | :97 | PARCIAL | Ver FRONT-019 a 024 e 052 a 075 | — |
| 7.3 | Audit trail | :98 | NÃO VERIFICADO | Banco | — |
| 7.4 | CORS restritivo | :99 | PARCIAL | `_shared/cors.ts:22,52` cai em `*`; secret `ALLOWED_ORIGINS` não verificado | — |

## Tabela dos demais docs

| ID | Item planejado | Fonte (doc:linha) | Status | Evidência (arquivo:linha) | Efeito no negócio (curto) |
|---|---|---|---|---|---|
| MEL-1 | Contagens (60 páginas, 43 edges, 276 migrations) | docs/MELHORIAS.md:22 | OBSOLETO | Hoje: 46 edges, 296 migrations | — |
| MEL-2 | Dashboard via RPC `get_dashboard_metrics()` "fonte real" | docs/MELHORIAS.md:35 | ERRADO | Fallbacks fixos em `useDashboardMetrics.tsx:105-112` | Número inventado |
| MEL-3 | `useBitrix24`/`useN8n` nunca existiram | docs/MELHORIAS.md:41 | OBSOLETO | Histórico; Bitrix24 está sendo descomissionado | — |
| PER-1 | Sprint 21: MVs `mv_dashboard_metrics`/`mv_carrier_performance` | docs/PERFEICAO_10_10.md:19 | OBSOLETO | Removidas em `supabase/migrations/20260712110825*.sql:7,36` | — |
| PER-2 | Painel `/admin/db-health` | docs/PERFEICAO_10_10.md:32 | IMPLEMENTADO | `src/App.tsx:201`; `src/pages/admin/DbHealth.tsx`; `src/features/db-observability` | — |
| PER-3 | ADRs 0009–0013 e runbook | docs/PERFEICAO_10_10.md:28 | IMPLEMENTADO | `docs/adr/0009`–`0013`; `docs/RUNBOOK_DB_PERFORMANCE.md` | — |
| PER-4 | Monitor de regressão | docs/PERFEICAO_10_10.md:29 | IMPLEMENTADO | Edge `supabase/functions/db-regression-monitor/` (o cron é no banco) | — |
| PER-5 | "Dashboards <5 ms" | docs/PERFEICAO_10_10.md:41 | NÃO VERIFICADO | Sem medição atual | — |
| PER-6 | Timeouts por papel (service 60 s) | docs/PERFEICAO_10_10.md:48 | NÃO VERIFICADO | Banco; o relatório de hoje cita 120 s | — |
| PER-7 | Índices, reindex semanal, baseline, SLO diário 03:15 | docs/PERFEICAO_10_10.md:28-42 | NÃO VERIFICADO | Banco | — |
| REL-1 | "Dashboard 100% real-time, sem mocks" | docs/RELATORIO_PERFEICAO_FINAL.md:14-16 | ERRADO | `useDashboardMetrics.tsx:105-112` | Número inventado |
| REL-2 | "PWA Ready 10/10" | docs/RELATORIO_PERFEICAO_FINAL.md:43 | ERRADO | `vite.config.ts:84-101` aponta ícones inexistentes | App não instala bem |
| REL-3 | "Lighthouse 10/10" | docs/RELATORIO_PERFEICAO_FINAL.md:44 | NÃO VERIFICADO | Sem medição | — |
| REL-4 | "Integridade 10/10 real-time total" | docs/RELATORIO_PERFEICAO_FINAL.md:42 | ERRADO | Coletas sem canal realtime; fallbacks no dashboard | — |
| INV-1 | Coletas "Status Real-time" | docs/INVENTARIO_FUNCIONALIDADES.md:29 | NÃO INICIADO | Sem `channel`/`postgres_changes` em Coletas | Tela não atualiza sozinha |
| INV-2 | PWA offline | :18 e :118 | ERRADO | FRONT-169 | — |
| INV-3 | IA "Gemini 2.0 Flash" | :56 | ERRADO | Modelo real `gemini-3.6-flash` (`supabase/functions/ai-logistics-assistant/index.ts:245`) | Doc inexato |
| INV-4 | Loja de prêmios em produção | :47 e :115 | ERRADO | Furo do `add_user_xp` (item 2 do Resumo) | — |
| INV-5 | Motor de automação | :60-62 | PARCIAL | Motor no cliente (`useBusinessRuleEngine.tsx:181`) e no servidor (`supabase/migrations/20261203180000_motor_regras_servidor.sql:308,315`) | Confirmar no banco |
| INV-6 | Bitrix24 sync bidirecional | :74 | DESCOMISSIONAR | Decisão 2026-11-28 | Não fazer |
| INV-7 | MFA e passkeys | :87 | PARCIAL | `useWebAuthn.tsx:302-340` não confere a assinatura no servidor; passkey não serve para login (`Auth.tsx` não usa) | Passkey é enfeite |
| INV-8 | Densidades Compact/Comfortable | :98 | NÃO INICIADO | Nada encontrado em `src/` | — |
| INV-9 | Dashboard real-time | :109 | ERRADO | `useDashboardMetrics.tsx:105-112` | — |
| INV-10 | ConciliacaoFinanceira com `useLogisticsCosts` | :113 | ERRADO | O hook é usado em `CustosDashboard` e `FavoriteMetricsBar`; a conciliação usa `src/pages/conciliacao/*` | Doc inexato |
| INV-11 | Gestão de sessões | :116 | IMPLEMENTADO | `src/pages/Seguranca.tsx:6,136` monta `DeviceManagement`, que usa `useDeviceSessions` | — |
| INV-12 | GestaoBox | tabela do doc | PARCIAL | `GestaoBox.tsx:140` paginação de 16; `:78` `draggable` sem teclado | — |
| INV-13 | "Status geral 10/10" | :134 | ERRADO | Ver todos os ERRADO acima | Falsa segurança |
| PRD-1 | 61 rotas | docs/prod-readiness.md:9,22 | NÃO VERIFICADO | `grep -c "<Route" src/App.tsx` dá 63, contando wrappers; não reconciliei | — |
| PRD-2 | 43 edges | :25 | OBSOLETO | Hoje 46 (`ls -d supabase/functions/*/`, sem `_shared`) | — |
| PRD-3 | 16 workflows, lint 102≤105 | :58 | OBSOLETO | Hoje 18 workflows; orçamento 0/0/0 (`.warning-budget.json`) | — |
| PRD-4 | Mocks em AIFreightForecasting/MapIntelligenceOverlay (BLOQUEADO) | :69-70 | IMPLEMENTADO (resolvido) | `AIFreightForecasting.tsx:13-21` usa `@/lib/freightForecast`; `MapIntelligenceOverlay.tsx:13,30` usa `useMapIntelligence` | — |
| PRD-5 | `.env` versionado (BLOQUEADO) | :72-73 | IMPLEMENTADO (resolvido) | `git ls-files .env` vazio | — |
| PRD-6 | "Zero TODO em produção" | :68 | NÃO VERIFICADO | 4 ocorrências tipo TODO/FIXME hoje; não separei produção de teste | — |
| PRD-7 | Edges ACTIVE, deploy na fila | :27-50 | OBSOLETO | Deploy agora é automático (`deploy-functions.yml`) | — |
| PRD-8 | 28 crons, `ai_delay_predictions`=0, entregas/coletas=0 | :52-80 | NÃO VERIFICADO | Banco | — |


## Divergências com o relatório de 2026-12-05

Referência: `docs/audit/2026-12-05_backlog_docs_vs_realidade.md`.

- **Braspress "200/200 pendentes" (:35, :352).** Para o app, isso está certo na prática: 154 NÃO INICIADO e 21 BLOQUEADO por Braspress, dono ou contrato. Mas o relatório **não viu o MCP externo**, e na :397 diz que não o conferiu. Esse MCP está em produção desde 2026-05-11, sem autenticação, com o token real. Isso é risco ativo, não pendência. Também já há itens resolvidos no MCP: token fora do código, README limpo, B5 do health e schema simples. E há itens obsoletos pela reescrita LITE: B9 e B15.
- **FRONT-005 (F5 do admin).** O relatório não pega o bug, e a auditoria de 11-29 o deu como IMPLEMENTADO. Continua quebrado (`useAuth.tsx:110,115` e `ProtectedRoute.tsx:109-111`).
- **FRONT-169 (PWA).** O relatório não registra que os ícones PNG do manifesto não existem.
- **FRONT-025 (`requireNumber`) e FRONT-051 (`deno test` com `|| true`).** O relatório trata os dois como abertos, mas foram resolvidos (`_shared/validate.ts:46-58`, commit `c7fd21f`; `ci-nexus.yml:102`).
- **CSP (:275).** O relatório não registra que `unsafe-eval` saiu (#615). Os domínios Lovable e o ipify continuam liberados.
- **Vazamento de `error.message` (:276).** O relatório diz 5 funções; são pelo menos 7 (lista no Resumo).
- **PLANO 3.5.** O próprio plano e o relatório tratam "agendado não funciona" como pendente. O cron existe na migration `20261202160000` e está ativo no snapshot do banco (job 105).
- **prod-readiness.** Os bloqueios de mocks de UI e do `.env` versionado já foram resolvidos no código.
- **Faltou no relatório:**
  - componente `RodonavesQuotation.tsx` órfão, embora o PLANO 2.2 diga que a cotação RTE fica em CotacaoFrete;
  - `useWhatsAppNotification` sem consumidor (PLANO 2.7);
  - comentário falso em `src/lib/validations.test.ts:58`;
  - "Email Automático Enviado" sem envio (`CotacaoMultiCanal.tsx:355-370`);
  - furo do `add_user_xp`;
  - seed com `api_disponivel=true` fazendo a tela marcar "api" em transportadora sem API.
- **AGENTS.md.** Diz que o ref morto `uwbpzfcysppwikfpnzok` ainda está em `index.html` e em `send-password-reset`; grep vazio nos dois (FRONT-003/004 IMPLEMENTADO).

## Checar no banco

Banco `jvfhclubfpxrtrrazrgr`, só leitura.

1. `public.transportadoras`: existe linha "Braspress"? Conferir CNPJ (se for `12345678000103`, é seed), `api_disponivel` e `url_rastreamento`. Listar `api_disponivel=true` de todas e cruzar com as automáticas (RTE, Melhor Envio, Lalamove).
2. `public.add_user_xp(uuid,int,int)`: confirmar que segue sem `auth.uid()` nem teto e com `EXECUTE` para `authenticated`. Conferir a policy de INSERT/UPDATE em `public.user_levels`.
3. Cron `scheduled-reports-run-due` (job 105): ativo? Conferir `cron.job_run_details` e `net._http_response` das últimas execuções (status 200?).
4. Funções `public.fn_regras_executar` e triggers `tr_regras_coletas`/`tr_regras_entregas`: existem e estão habilitados? Conferir linhas em `business_rules` e `rule_execution_logs`.
5. Tabelas multi-transportadora `envios_transportadora`, `eventos_rastreio`, `codigos_rastreio`, `faturas_transportadora`, `carrier_api_calls`: confirmar que **não** existem (BRP-013).
6. `public.feature_flags`: existe alguma flag Braspress (BRP-017)?
7. `public.geo_blocked_attempts`: existe policy de INSERT (PLANO 1.6)? Para o PLANO 1.5, listar policies com `USING (true)` ou `WITH CHECK (true)` para `authenticated` ou `anon`.
8. Objetos do PERFEICAO:
   - `internal.query_baseline`, `internal.collect_db_health`;
   - `persist_db_health_snapshot`, `compute_db_slo_for`, `get_top_queries_fast`, `get_cron_jobs_status`, `get_health_anomalies_fast`;
   - tabelas `db_slo_daily` e `db_health_snapshots`;
   - crons `reindex-hot-indexes-weekly`, monitor de regressão (15 min) e SLO 03:15;
   - `statement_timeout` dos papéis `anon`, `authenticated` e `service_role` (o doc diz 5 s/15 s/60 s);
   - confirmar ausência de `mv_dashboard_metrics` e `mv_carrier_performance`.
9. RPC `get_dashboard_metrics`: devolve `otifRate`? Se devolver nulo, o dashboard mostra o 92 fixo.
10. Contagens operacionais: `ai_delay_predictions`, `entregas`, `coletas`, `cotacoes_multicanal`, `freight_decisions`. Verificar se há dado real para os painéis.
11. `webhook_contract_violations`: confirmar que não existe (FRONT-049).
12. `webauthn_credentials`/`webauthn_challenges`: policies (INVENTARIO "Passkeys").
13. Fora do banco, também a conferir: secret `ALLOWED_ORIGINS` nas edge functions. Sem ele o CORS fica `*` (`_shared/cors.ts:22`).

Origem do critério Bitrix24 = DESCOMISSIONAR: BRIEF do coordenador, com a mesma decisão registrada na memória do usuário (2026-11-28).
