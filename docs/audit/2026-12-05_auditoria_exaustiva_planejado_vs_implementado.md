# Auditoria exaustiva — planejado × implementado (2026-12-05)

Base: `main` em `ac9d6bb`. O banco de produção `jvfhclubfpxrtrrazrgr` foi consultado ao vivo, só leitura, entre 12:00 e 12:40 UTC.
Escopo: todos os planos, fichas, manifestos e auditorias anteriores a hoje, e o relatório
`2026-12-05_backlog_docs_vs_realidade.md`, cruzados com o código (front, edge functions, migrations, CI) e com o banco
ao vivo (tabelas, policies, funções, triggers, crons, vault, storage, auth).

O detalhe item a item, com evidência `arquivo:linha`, está nos anexos em `2026-12-05_auditoria_exaustiva/`:

| Anexo | O que cobre | Linhas auditadas |
|---|---|---|
| `A_relatorio_hoje_reconferido.md` | Os 80 itens "implementado errado" do relatório de hoje, os "doc mente", a seção 2 e o código morto | 161 |
| `B_fichas_pendencias.md` | As 169 fichas de `docs/pendencias/` | 169 |
| `C_telas_e_navegacao.md` + `C_codigo_morto.txt` | Rotas, menus, páginas, botões, mocks, código morto (81 arquivos) | 78 |
| `D_edge_functions.md` | As 46 edge functions, mais as citadas em doc e inexistentes | 55 |
| `E1_planos_google_maps_e_ux.md` | `PLANO_GOOGLE_MAPS_150` e `PLANO_UX_NAVEGACAO_200`, etapa a etapa | 350 |
| `E2_plano_transportadoras_rte.md` | `PLANO_TRANSPORTADORAS_200`, etapa a etapa | 200 |
| `E3_planos_braspress_front_melhorias.md` | `PLANO_BRASPRESS_200`, `FRONT_190`, `PLANO_MELHORIAS_2026`, `MELHORIAS`, `PERFEICAO_10_10`, `RELATORIO_PERFEICAO_FINAL`, `INVENTARIO`, `prod-readiness` | 464 |
| `F_auditorias_antigas.md` | Auditorias de 08-31 a 11-29, QA, ADRs, SECURITY/LGPD/SLO/DR: o que ficou de fora do relatório de hoje | 36 |
| `G_banco_producao_ao_vivo.md` | Inventário e conferência ao vivo de tudo que dependia do banco | — |

**As contagens dos anexos não se somam.** O mesmo defeito aparece em mais de uma fonte: por exemplo, o XP livre está no
plano, na ficha 02-13, no relatório de hoje e na auditoria de 11-28. A lista de prioridades abaixo já está
deduplicada.

---

## 1. Resultado em uma página

1. **O sistema está em produção, mas sem nenhuma operação real.** `entregas`, `coletas`, `clientes`, `fornecedores`,
   `cotacoes_frete` e `ocorrencias` têm 0 linhas (todas as linhas inseridas foram apagadas). São 7 usuários e nenhum
   tem 2FA. Todo número de painel, ranking, previsão ou mapa é zero ou inventado pelo front. Vários defeitos graves
   (data de entrega inventada, conciliação duplicada, aviso ao cliente) ainda não causaram estrago **só porque não há
   dado**: estouram no primeiro dia de uso real.
2. **Dos 940 passos dos 5 planos grandes, 34 estão completos (3,6%).** Há 179 parciais, 30 errados, 526 não
   iniciados e 155 bloqueados por contrato, conta ou decisão.
3. **Das 160 fichas marcadas "RESOLVIDO/CONCLUÍDO", 71 (44%) ainda têm problema real** (21 erradas, 35 parciais,
   12 bloqueadas, 3 de Bitrix24).
4. **Dos 80 itens "implementado errado" do relatório de hoje, nenhum foi corrigido:** 70 seguem errados, 3 são
   parciais e 7 dependiam do banco ou de amostra. Ao vivo: #23, #28 e #36 confirmados, #25 corrigido. #74, #75 e #77
   seguem como NÃO VERIFICADO no anexo A.
5. **Há 12 problemas de segurança e dinheiro que valem antes de qualquer funcionalidade nova** (seção 3). Os três
   piores: as credenciais das 5 transportadoras podem ser lidas por qualquer usuário logado; 9 a 14 edge functions
   aceitam a chave pública do site, entre elas a que cria e cancela pedido pago na Lalamove; e o servidor Braspress
   na Cloudflare guarda o token de produção sem senha de entrada.

### Totais por plano (etapa a etapa)

| Plano | Etapas | Completas | Parciais | Erradas | Abandonadas | Não iniciadas | Bloqueadas | Outros¹ |
|---|---|---|---|---|---|---|---|---|
| Google Maps | 150 | 0 | 10 | 6 | 1 | 42 | 91 | 0 |
| UX/Navegação | 200 | 4 | 39 | 8 | 3 | 144 | 2 | 0 |
| Transportadoras (RTE) | 200 | 1 | 61 | 12 | 2 | 84 | 37 | 3 |
| Braspress multi | 200 | 4 | 13 | 2 | 0 | 154 | 21 | 6 |
| Front | 190 | 25 | 56 | 2 | 0 | 102 | 4 | 1 |
| **Total** | **940** | **34** | **179** | **30** | **6** | **526** | **155** | **10** |

¹ Obsoleto, descomissionar (Bitrix24) ou não verificado.

O Front tem 106 linhas com status herdado da auditoria de 11-29 sem reconferência linha a linha; cada uma está marcada
no anexo E3.

### Totais por camada

| Camada | Auditado | Funciona | Parcial | Errado | Abandonado / não iniciado | Bloqueado |
|---|---|---|---|---|---|---|
| Telas e navegação (59 rotas) | 78 achados | 3 (uma linha agrupa 32 telas sem defeito) | 19 | 39 | 12 | 1 |
| Edge functions | 46 + 9 citadas | 20 | 6 | 8 | 9 + 4 | 3 |
| Banco (126 tabelas, 306 policies, 112 funções SECURITY DEFINER, 35 crons) | inventário completo | RLS em 126/126 | — | ver seção 4.3 | 4 tabelas sem uso | — |
| Fichas de pendência | 169 | 89 | 35 | 24 | 0 | 16 |

---

## 2. Bloqueios por motivo (o que depende de você e não de código)

| Motivo | Etapas | Onde |
|---|---|---|
| Conta, custo ou decisão sobre Google Maps ou Mapbox | 91 | E1 (GMAPS) |
| Liberação de escopo ou contrato da Rodonaves (403 hoje) | 22 | E2: 046, 049, 069–072, 080, 083, 084, 088, 090, 095, 097, 108, 109, 115, 116, 179–181, 183, 184 |
| Contrato e credencial da Braspress | 21 | E3 |
| Contrato e credencial da Total Express | 10 | E2: 143–152 |
| Decisão do dono (produto, LGPD, custo) | 5 + 16 fichas | E2: 098, 111, 114, 187, 192; anexo B |
| Bitrix24 sai do ecossistema (decisão de 2026-11-28) | 13 itens | ver seção 6 |

---

## 3. Prioridade máxima: segurança e dinheiro (deduplicado)

"Ao vivo" quer dizer conferido no banco de produção hoje. "Código" quer dizer lido no `main` atual.

| # | Problema | Evidência | Conferido | Efeito no negócio |
|---|---|---|---|---|
| S1 | Credenciais das transportadoras legíveis por qualquer usuário logado | `transportadoras` com SELECT `true` para `authenticated`, coluna `credentials` preenchida nas 5 de 5 | Ao vivo | Quem cria conta (o autocadastro está aberto, S5) copia login e token de Rodonaves, Lalamove, Melhor Envio etc. |
| S2 | 9 a 14 edge functions sem checar quem chama: basta a chave pública do site | `lalamove-api/index.ts:78-170` (cria pedido `:146`, cancela `:163`); `rodonaves-api/index.ts:1360-1415`; `normalize-freight-response/index.ts:150-158`; `predict-delays/index.ts:41`; `nexus-auto-healing/index.ts:31-60`; `ocr-receipt-processor`, `accuracy-meta-monitor`, `geocode-address`, `get-weather-data` | Código | Pedido pago criado ou cancelado por terceiros, cotação reescrita, WhatsApp em massa, gasto de IA |
| S3 | Servidor `braspress-mcp` (Cloudflare) com `BRASPRESS_TOKEN_PROD`, login e senha do portal, e nenhum segredo de entrada | Bindings do worker lidos na Cloudflare hoje; README antigo publica a URL | Cloudflare (o request não pôde ser feito: proxy) | Quem tem a URL usa a conta Braspress da empresa |
| S4 | XP e moedas sem limite para qualquer conta | `add_user_xp` não usa `auth.uid()`, EXECUTE para `authenticated`; `useGamification.ts:188-192` | Ao vivo | A loja de recompensas pode ser esvaziada |
| S5 | Qualquer pessoa cria conta (e-mail ou Google) e entra como `user`, e o `user` pode trocar a própria organização | `auth.identities`: 6 e-mail, 1 google; policy UPDATE de `profiles` sem WITH CHECK nem restrição de coluna | Ao vivo | Estranho entra e lê a base; o isolamento por empresa não vale |
| S6 | Logística reversa: qualquer usuário aprova e estorna | Policy "Apenas admins podem atualizar…" com `auth.uid() IS NOT NULL` | Ao vivo | Estorno sem alçada |
| S7 | Bloqueio de login (IP, país, tentativas) não bloqueia | Roda no navegador; usa o IP informado pelo cliente; `authUtils.ts:28` libera em qualquer erro | Código | Força bruta livre; dá para travar o login de outra pessoa |
| S8 | 2FA só na tela | `exigir_aal2` existe e nenhuma policy a usa; 0 fatores MFA cadastrados | Ao vivo | Senha vazada = acesso total, inclusive de admin |
| S9 | Fotos de ocorrência: qualquer logado apaga ou troca | Policies do bucket `ocorrencias-fotos` | Ao vivo | Prova de avaria some |
| S10 | Logs e notificações forjáveis | INSERT com só `auth.uid() IS NOT NULL` em `audit_logs`, `security_events`, `notifications`, `login_attempts` etc. | Ao vivo | Auditoria não serve como prova; dá para mandar notificação falsa a qualquer usuário |
| S11 | WhatsApp da empresa com texto livre para qualquer número | `whatsapp-notification/index.ts:271-285` (`send_custom`) | Código | Uso indevido do número oficial |
| S12 | Sem backup próprio da produção; CSP aceita script de qualquer projeto Supabase | O único script copia o banco antigo (desligado); `index.html` `script-src https://*.supabase.co` | Código | Perda de dado sem volta; abre caminho para script externo |

Itens graves ligados a esses, no detalhe dos anexos:
- o vault guarda a `service_role_key` de outro projeto e a `src_service_key` do banco antigo (G, DB-NEW-08);
- o schema `audit_tmp` tem 7 tabelas sem RLS (G);
- o `.gitleaks.toml:12` ignora arquivos `.env` (E1);
- o XSS do balão do mapa (`RastreamentoRealTime.tsx:139,142,172`) é rebaixado para injeção de HTML pela CSP sem `unsafe-inline` (A).

---

## 4. Implementado com falha: o sistema diz uma coisa e faz outra

### 4.1 Dinheiro e indicadores

| Problema | Evidência | Efeito |
|---|---|---|
| Conciliação casa fatura só pelo valor e ignora erro de gravação | `useConciliacao.tsx:255-263,283-286` | Pagar duas vezes; "conciliado" sem ter gravado |
| Cotação "R$ 1.500" gravada como R$ 1,50 no servidor | `_shared/number.ts:18-19` usado em `normalize-freight-response:79`; a ficha 11-28 #67 diz RESOLVIDO (só o front foi corrigido) | Preço errado no banco |
| "Melhor custo-benefício" ignora preço | `smart-carrier-selection/index.ts:176-181` lê a coluna inexistente `valor_total` | Recomendação sem custo |
| Painel inventa números quando falta dado | `useDashboardMetrics.tsx:105-112` (92% no prazo, 36 h, atrasos = 10% das pendentes) e IA com texto fixo | Decisão em cima de número falso |
| OTIF soma entregas excluídas | `get_dashboard_metrics` sem filtro de `deleted_at` (ao vivo) | Indicador inflado |
| Alerta de custo grava outra coisa | `AlertasCusto.tsx:169-185` | O alerta salvo não é o configurado |
| Ranking ignora o período | `get_leaderboard` não usa `period_filter` (ao vivo) | "Semana" = "sempre" |

### 4.2 Entrega, cotação e cliente

| Problema | Evidência | Efeito |
|---|---|---|
| Auto-cura inventa data de entrega, todo dia às 05:22 | Cron 110 ativo (ao vivo); `nexus-auto-healing/index.ts:37-43` grava `data_entrega_efetiva = updated_at` | OTIF e SLA sobre datas fabricadas assim que houver entregas |
| Webhook genérico marca "saiu para entrega" como **entregue** | `carrier-webhook-receiver/index.ts:20-24` aplicado em `:426-458` | Entrega dada como concluída antes da hora |
| Cotação diz "via API" e "e-mail enviado" sem chamar nem enviar | `CotacaoMultiCanal.tsx:355-370,415-441`; o fim do Blast conta registros como respostas (`:66-70`) | A transportadora nunca recebe o pedido |
| Lalamove cotada em coordenada 0,0; Melhor Envio com caixa fixa 20×20×20 | `CotacaoMultiCanal.tsx:252,261,297-298` | Preço errado ou ausente, sem aviso |
| Cotação Rodonaves quebrada por **duas** falhas | payload antigo `rodonaves-api:856-865` **e** resposta sem `success` (`:1635,1655` × `useRodonavesTracking.tsx:101`) | Nenhuma tela mostra preço RTE; corrigir uma falha só não basta |
| Link "Partilha Segura" abre página vazia | gera `?id=` (`RastreamentoRealTime.tsx:336`); a página lê `?code=`; `get_public_tracking` busca por código/NF/número (ao vivo) | O cliente não vê o rastreio |
| Rastreio Rodonaves não roda sozinho e duplica ocorrência | sem cron; `rodonaves-api:1950` lê `Events[0]` sem ordenar; `:1970-1976` sem deduplicação | Status parado; fila poluída |
| Cancelar coleta Rodonaves em 1 clique | `RTEPickupActions.tsx:25-29,76`, montado em `PickupDetailsDialog.tsx:685` | Cancelamento real por engano |
| Três ações RTE sempre falham (campos trocados) | ocorrência de coleta, datas por endereço, lote de comprovantes (anexo E2) | Botões que não funcionam |

### 4.3 Coisas que não funcionam (falha silenciosa)

| Problema | Evidência | Conferido |
|---|---|---|
| **A previsão de atraso nunca rodou:** 401 "Conflicting API keys" a cada 30 min | Job 99 manda `apikey = anon` e Bearer = `service_role_key` (que é de outro projeto); `ai_delay_predictions` = 0 | Ao vivo |
| Operador (`user`) não consegue mudar status de nada | UPDATE em `entregas`, `coletas`, `fretes_internos`, `ocorrencias`, `cotacoes_frete` só para admin; o enum `app_role` só tem admin e user | Ao vivo |
| Admin não consegue trocar papel de usuário | `GerenciamentoUsuarios.tsx:127-129` `onConflict: user_id`, mas a única UNIQUE é `(user_id, role)` | Ao vivo |
| Regra de negócio "enviar e-mail" sempre 401 | `useBusinessRuleEngine.tsx:31` chama `resend-email` com token de usuário | Código |
| Aviso de status ao cliente provavelmente 401 | o trigger chama sem `Authorization`; a função não está no `config.toml` | Código (sem tráfego ao vivo: 0 entregas) |
| Log tático não grava | o monitor insere `module` e `level`, que não existem em `nexus_tactical_logs` | Ao vivo |
| Zonas de risco nunca preenchidas; 500 intermitente "[object Object]" às :37 | `risk_zones` = 0 apesar do cron 111 | Ao vivo |
| `sla_alerts` sem produtor; `freight_webhooks` sem consumidor | nenhuma função grava ou lê | Ao vivo |
| `coletas` fora do realtime | publicação `supabase_realtime` | Ao vivo |
| Monitor de integrações: 1 de 8 sempre offline | resposta do cron a cada rodada | Ao vivo |
| Cadastro marca Total Express e Correios como "API homologada" | `api_disponivel = homologada = true` nas 5 | Ao vivo |
| Webhook do Melhor Envio só no navegador, com "Webhook configurado!" | `MEWebhookPanel.tsx:33-71` | Código |
| "Testar conexão" Rodonaves sempre dá erro; health conta 404 como online | `useIntegrationValidation.tsx:78`; `rodonaves-api:506-509` | Código |
| Admin que aperta F5 em /admin volta para a home; menus mostram telas de admin a quem não é admin | FRONT-005; `AppSidebar.tsx:161,163`; `MobileBottomNav.tsx:100` | Código |
| Formulário perdido no Esc ou no clique de menu; exclusão em 1 clique; `ConfirmProvider` nunca montado | anexos C e E1 | Código |
| Cadastro aceita CNPJ e e-mail inválidos (schemas Zod prontos e desligados) | anexo C | Código |
| PWA: ícones PNG do manifesto não existem; `autoUpdate` recarrega a página sozinha | FRONT-169; `vite.config.ts:71` | Código |

---

## 5. Infra, CI e governança

| Problema | Evidência | Conferido |
|---|---|---|
| O histórico de migrations vai quebrar de novo | `aplicar-migration.yml:55,64` grava a versão com ".sql"; o doc 10-11 manda usar esse workflow; hoje 0 de 296 linhas têm ".sql" | Ao vivo e código |
| Crons fora do controle de versão | jobs 108 (alerta de rollback) e 109 (`performance-metrics-weekly`) rodam no banco; no repo estão comentados ou citados numa migration que não existe | Ao vivo |
| Cutover Lovable ainda ligado e falhando | jobs 44 e 45 "Couldn't resolve host name" a cada 6 h; `audit_tmp` sem RLS | Ao vivo |
| Retenção dupla de `rate_limit_logs` | jobs 46 (90 dias) e 106 (7 dias), os dois às 03:40 | Ao vivo |
| Histórico de migrations fora do padrão da CLI | `version` guarda "timestamp_nome"; 2 pares duplicados por nome | Ao vivo |
| Teste de RLS não consegue falhar | `tests/security/rls-access.spec.ts:107-110` (ficha 11-02 dada como RESOLVIDO) | Código |
| Frete, OTIF e XP sem teste automático; home com mais de 1 MB de JS | anexo F | Código |
| Erro de tela não chega ao Sentry | `WidgetErrorBoundary` envolve as páginas logadas e só grava em tabela | Código |
| 81 arquivos de código morto (13 hooks, 17 componentes, 18 de UI, Zod) | `C_codigo_morto.txt` | Código |
| 4 tabelas sem nenhum uso no código | `db_health_score_history`, `index_proposals`, `user_ranks`, `organizations` (vazia) | Ao vivo |

---

## 6. Bitrix24: descomissionar, não consertar (decisão de 2026-11-28)

| O que existe | Onde |
|---|---|
| Edge `bitrix24-integration` (o webhook fica atrás de `requireUser`, então o Bitrix nunca conseguiria chamar) | anexo D, F04 |
| Rota e tela `/bitrix24`, item de menu na seção comum | `App.tsx:199`; `AppSidebar.tsx:161` |
| Fichas 02-12, 05-01, 05-12, 05-14 | anexo B |
| Etapas RTE 169–171, 2 BRP, 1 FRONT, 1 MELHORIAS | anexos E2 e E3 |
| `ingest-biosync` depende da integração | anexo D |
| Token antigo a revogar no Bitrix | anexo B |

Sem o Bitrix, entregas entram só por cadastro manual. Não há outra porta de entrada planejada.

---

## 7. Onde o relatório de hoje (`2026-12-05_backlog_docs_vs_realidade.md`) está errado ou incompleto

| Item do relatório | O que a reconferência mostrou | Anexo |
|---|---|---|
| "10 edges abertas", com 4 nomeadas | 9 a 14, com nome e linha | A, D, F |
| 5 edges vazando erro interno | 8 | D |
| Validação de entrada das edges "inexistente" | Parcial: existe na mão em 18 funções; Zod pronto e sem uso | D |
| #2 XSS "executa código" | A CSP barra o script; sobra injeção de HTML. Faltava o campo `numero` (`:172`) | A |
| #19 BIOSYNC fictício | Lê tabela real; só a anomalia a cada 5º ponto e o "último sync" são falsos | A, C |
| #25 rollback inflado | **Corrigido no banco** (`get_transaction_health` usa `stats_reset`) | G |
| #37 coletas e entregas | Só entregas estão erradas | A |
| #56 "reduzir movimento não faz nada" | Parcial: funciona em CSS, não no framer-motion | A, E1 |
| #73 rolagem virtual em 1 tela | São 2 telas | A |
| #80 regras `on_create`/`on_update` | O servidor já implementa; é a tela que esconde | A |
| Seção 2 (migrations fora do histórico) | Resolvido: 296 = 296; `exigir_aal2` aplicado, sem uso | A, G |
| UX-133, UX-190 pendentes | Implementados | E1 |
| Lalamove 0,0 como RTE-117 | É a RTE-119 | E2 |
| `RTECepAutoFill` de alto impacto | Não é usado em lugar nenhum | E2 |
| Google como "provedor não confirmado" | Confirmado: 1 identidade google | G |
| Agendamento de relatórios pendente | Existe (cron 105) | E3, G |
| Faltaram | cotação R$ 1.500 no servidor, webhook "saiu = entregue", partilha `?id=`, alerta de custo, Braspress worker, backup, CSP `*.supabase.co`, previsão de atraso 401, auto-cura com cron, `nexus_tactical_logs` sem coluna, gitleaks `.env` | todos |

Docs que afirmam coisa falsa e ainda não foram corrigidos:
- `AGENTS.md:102-103`: diz que o ref morto `uwbpzfcysppwikfpnzok` está no `index.html`, e não está mais;
- `docs/agentes/integracoes.md:69`: diz que a auto-cura não tem cron, e tem;
- `LGPD_COMPLIANCE.md:40-41`, `SLO.md:11`, `ARCHITECTURE.md:159`;
- `_linha-de-base`: dá OCR e Bitrix como funcionando;
- `_regras-de-negocio:14,44`;
- `PLANO_MELHORIAS:64`: marca ✅ a `ResponsiveTable`, que não é usada.

---

## 8. NÃO VERIFICADO (sem acesso nesta sessão)

- **Edge functions publicadas e seus secrets:** a Management API do Supabase e o MCP oficial recusaram a permissão.
  O que está publicado pode diferir do repo.
- **Vercel** (deploy atual, variáveis, cabeçalhos): o MCP não tem acesso ao time `juca1`.
- **Site em produção e qualquer teste em navegador:** o proxy desta sessão bloqueia o domínio. Todo comportamento de
  tela foi deduzido do código.
- **Servidor Braspress por request:** o proxy bloqueia `workers.dev`. Os bindings foram conferidos na Cloudflare.
- **Configuração do Auth** (signup ligado, MFA obrigatório, expiração): sem API. O autocadastro foi deduzido das
  identidades e do código.
- **`notify-client-status` ao vivo:** não houve tráfego, porque há 0 entregas.
- **106 linhas do plano Front:** status herdado da auditoria de 11-29.

---

## 9. Ordem sugerida para fechar o sistema como planejado

1. **Fechar o acesso** (S1–S12): credenciais, edges abertas, Braspress, XP, autocadastro, `profiles`, reversa, 2FA
   no servidor, bucket, logs, backup. Sem isso, qualquer conta criada pela internet mexe em dinheiro e dados.
2. **Corrigir o que grava dado errado** (4.1 e 4.2), antes de a operação começar: auto-cura, webhook "saiu =
   entregue", conciliação, parser de valor, custo-benefício, painel.
3. **Ligar o que está desligado em silêncio** (4.3): previsão de atraso (job 99), papel de operador, troca de papel,
   e-mail das regras, aviso ao cliente, partilha segura, cotação Rodonaves, rastreio automático.
4. **Fechar CI e governança** (5): workflow de migration, crons fora do repo, cutover Lovable, teste de RLS que não
   falha.
5. **Decidir os bloqueios** (2): contratos Rodonaves, Total Express e Braspress; Google ou Mapbox; Bitrix24 (sair).
6. **Só então seguir os planos:** 526 etapas não iniciadas, das quais UX (144) e Braspress (154) são as maiores.

A partir do item 1, toda mudança de policy, RLS ou cron é DDL em produção e precisa de PR com migration e decisão do
dono (`AGENTS.md`).
