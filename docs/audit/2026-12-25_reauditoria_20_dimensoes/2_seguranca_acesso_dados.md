# Parte 2. Segurança, acesso e dados

Reauditoria de 25/12/2026, `main` em `e7c8a510`. Resumo, scorecard e roadmap em [README.md](README.md).

Como foi verificado: leitura do código e das 108 migrations posteriores a 28/11, consultas só de leitura no banco de produção em 25/12 às 07:23 UTC, API do GitHub, e execução local dos 4 receptores de webhook (handlers reais, HMAC válido, banco simulado) no HEAD e no commit anterior à mudança. Segredos são citados por arquivo ou nome, nunca por valor.

---

## 16. Segurança: 4,5 (peso ×3, era 3,0)

**Por que essa nota.** O buraco que definia a nota de novembro foi fechado no código: 51 das 55 edges têm guarda e as 4 sem guarda são públicas de propósito (`health`, `check-password-breach`, `log-login-attempt`, `validate-login`). CORS perdeu o `*`, há headers no Vercel e o Storage ganhou dono, tamanho e tipo (conferido no banco). Não sobe mais porque a barreira parou em "está logado": com uma conta comum dá para comprar etiqueta, cancelar coleta e receber os status de todos os envios. Secret scanning segue desligado em repositório público, e o E2E entrega a código de PR um token que alcança a chave mestra do banco.

**As edges que ainda pedem ação** (as demais têm risco baixo)

| Função | Guarda hoje | Risco |
| --- | --- | --- |
| carrier-webhook-receiver, rodonaves-webhook, nexus-webhook-receiver, lalamove-webhook | HMAC | **CRÍTICO**: recusam ou ignoram o formato v1 (dimensão 6) |
| melhor-envio-api | papel admin ou user (`:49`) | ALTO: compra de etiqueta e saldo |
| lalamove-api | qualquer logado (`:98`) | ALTO: cria e cancela pedido pago, sem limite de taxa |
| rodonaves-api | segredo interno ou qualquer logado (`:3171-3172`) | ALTO: coleta e cadastro sem papel |
| carrier-gateway | qualquer logado (`:154`) | ALTO: operação paga sem papel |
| whatsapp-notification, evolution-whatsapp | logado; admin ou user | MÉDIO: texto livre |
| scheduled-reports | segredo interno ou logado (`:46,51`) | MÉDIO: relatório para qualquer e-mail |
| normalize-freight-response | logado (`:23`) | MÉDIO: reescreve preço de qualquer cotação |
| freight-webhook-dispatch | logado (`:48`) | MÉDIO: assina payload arbitrário |
| webhook-status | segredo interno ou admin | MÉDIO: envia a webhook de qualquer dono |
| lgpd-erase-user | admin | MÉDIO: exclusão incompleta |
| check-rate-limit, accuracy-meta-monitor, ingest-biosync, validate-login, log-login-attempt | variada | MÉDIO |

**Achados**

- **CRÍTICA. O E2E entrega a código de PR um token que abre o banco de produção.** `e2e.yml:50-57` põe `SUPABASE_ACCESS_TOKEN` no passo que executa o código da PR; `tests/e2e/helpers.ts:35-46` usa esse token para ler a `service_role`. Uma branch ou dependência comprometida lê e altera tudo antes de qualquer revisão. Atenuante: PR de fork e do Dependabot não recebe secrets.
- **ALTA, S-2. Qualquer usuário registra um webhook que recebe os status de todos os envios.** A policy "Webhook owners can insert" só exige `created_by = auth.uid()`, e `webhook-status/index.ts:72-96` lê todos os `client_webhooks` ativos sem olhar o dono. Hoje há 0 webhook cadastrado.
- **ALTA, S-3. Operação paga aceita o papel `user`.** `melhor-envio-api:198,257,317`, `lalamove-api:177-202`, `rodonaves-api:3791-3856`.
- **ALTA (nº 9 e 30, aberto). Secret scanning e push protection desligados**, conferido na API do GitHub em 25/12, com repositório público.
- **ALTA (nº 29). Credenciais de transportadora ainda legíveis.** Medido em 25/12: `authenticated` tem SELECT em `transportadoras.credentials`; 5 linhas preenchidas em claro, 4 com valor de exemplo, logo 1 não é de exemplo. A coluna cifrada existe, mas `transportadora_credenciais_migrar_claro()` nunca é chamada.
- **ALTA (nº 5 e 23, aberto). Rastreio público enumerável.** Conferido no banco: `get_public_tracking` é executável por visitante, aceita `numero_entrega` sequencial e devolve endereço, recebedor, comprovante e razão social, sem limite de taxa, com a chave `public_tracking_enabled` ligada.
- **MÉDIA. Segredos de servidor nas variáveis da Vercel de um SPA que não os usa**: `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `SUPABASE_SECRET_KEY`, `POSTGRES_PASSWORD` e as URLs do Postgres (nomes conferidos em 25/12).
- **MÉDIA, S-6.** `melhor-envio-api:190-335` cola identificador do cliente na URL do parceiro sem validar.
- **MÉDIA, S-7, S-8, S-9, S-10.** Relatório com até 20 entregas para qualquer e-mail (`scheduled-reports:211-252`), preço de cotação regravável (`normalize-freight-response:185-193`), payload arbitrário assinado (`freight-webhook-dispatch:97-115`), texto livre aos grupos internos (`whatsapp-notification:691-698`).
- **MÉDIA, S-12. LGPD.** `lgpd-erase-user:108-134` responde sucesso sem limpar `audit_logs`, `telemetry_logs`, `security_events` nem `login_attempts`. O encarregado no documento é fictício (`docs/LGPD_COMPLIANCE.md:31-32`).
- **MÉDIA (aberto).** Limitador usa o primeiro `x-forwarded-for` e libera em falha (`_shared/rateLimiter.ts:41-44,151`); `safeFetch` segue redirecionamento e ignora `::ffff:`, `100.64/10` e `198.18/15`; webhooks sem janela de replay.
- **CodeQL (3 abertos).** 2 altos em `xmlCte.ts:118` e `xmlNfe.ts:55`: li os dois pontos, é `DOMParser` com `text/xml` só para leitura, sem inserir no DOM. São candidatos a falso positivo e precisam de triagem registrada. 1 médio, texto de erro em `rodonaves-webhook/index.ts:362-368`.
- **BAIXA.** CSP aceita qualquer `*.supabase.co` em `script-src` e não tem `object-src` nem `base-uri` (a PR #1309 trata). Limitador antes da autenticação em 6 funções.
- **Refutado.** Popups de mapa escapam o texto. A varredura da árvore e dos 1.275 commits achou só chaves `anon`, públicas por natureza.

**Checklist.** ✔ autenticação nas edges, segredos fora do código, webhook com HMAC e tempo constante, CORS, uploads com limite, XSS · parcial: SSRF, CSP, validação de corpo, replay (só `eventos-inbox`) · ✘ papel mínimo por operação, rate limit confiável, LGPD, teste de invasão, varredura de segredos.

**Gaps para 10/10.** Papel de operador em toda operação paga; segundo fator cobrado no servidor; E2E sem credencial de produção; secret scanning ligado; limitador por usuário e falha fechada; LGPD de ponta a ponta; teste de invasão datado.

**Ações corretivas**

1. `[CRÍTICA] [SEGURANÇA] — Tirar o token da conta Supabase do E2E`
   - Impacto: Alto · Esforço: Médio · Tipo: Config/Código
   - Arquivos: `.github/workflows/e2e.yml`, `tests/e2e/helpers.ts`, `playwright.config.ts`
   - Descrição técnica: build sem nenhum secret, em job separado; login do usuário de teste por credencial própria; trace desligado ou artefato não publicado; rotacionar o token atual.
   - Critério de aceite: `grep SUPABASE_ACCESS_TOKEN .github/workflows/e2e.yml` retorna 0 e o E2E passa.
2. `[ALTA] [SEGURANÇA] — Ligar secret scanning e push protection`
   - Impacto: Alto · Esforço: Baixo · Tipo: Config · Arquivos: configuração do repositório
   - Descrição técnica: `PATCH /repos/{owner}/{repo}` com `security_and_analysis` ativo; gratuito em repositório público.
   - Critério de aceite: API devolve `enabled` nos dois.
3. `[ALTA] [SEGURANÇA] — Exigir papel nas operações pagas`
   - Impacto: Alto · Esforço: Médio · Tipo: Código/Migration
   - Arquivos: `melhor-envio-api`, `lalamove-api`, `rodonaves-api`, `carrier-gateway`, migration com o papel `operador`
   - Descrição técnica: `if (PAGAS.has(acao)) auth = await requireRole(req, ["admin","operador"]);`
   - Critério de aceite: `user` recebe 403 em `comprarFretes`, `create_order` e `pickup-cancel`; cotar e rastrear seguem 200.
4. `[ALTA] [SEGURANÇA] — Restringir webhooks de saída`
   - Impacto: Alto · Esforço: Baixo · Tipo: Migration/Código · Arquivos: `client_webhooks`, `webhook-status/index.ts`
   - Descrição técnica: INSERT só para admin, `CHECK (url ~ '^https://')` e filtro por dono admin no envio.
   - Critério de aceite: INSERT como `user` dá 42501.
5. `[ALTA] [SEGURANÇA] — Fechar transportadoras.credentials`
   - Impacto: Alto · Esforço: Médio · Tipo: Migration · Arquivos: nova migration, telas com `select("*")`
   - Descrição técnica: cifrar, esvaziar a coluna, `REVOKE SELECT ON transportadoras FROM authenticated` e `GRANT SELECT (colunas)`; trocar a credencial que esteve exposta.
   - Critério de aceite: `has_column_privilege('authenticated','public.transportadoras','credentials','SELECT')` = false.
6. `[ALTA] [SEGURANÇA] — Rastreio público só por código`
   - Impacto: Alto · Esforço: Baixo · Tipo: Migration · Arquivos: `get_public_tracking`, `get_public_tracking_events`
   - Descrição técnica: aceitar só `codigo_rastreamento`, tirar recebedor, endereço e comprovante, respeitar a chave nas duas funções.
   - Critério de aceite: como `anon`, número sequencial devolve 0 linha.
7. `[MÉDIA] [SEGURANÇA] — Limitador, safeFetch, identificadores e destinatários`
   - Impacto: Médio · Esforço: Médio · Tipo: Código · Arquivos: `_shared/rateLimiter.ts`, `_shared/safeFetch.ts`, `melhor-envio-api`, `scheduled-reports`, `normalize-freight-response`, `freight-webhook-dispatch`
   - Descrição técnica: chave por `sub` do JWT; `redirect: "manual"`; `^[\w-]{1,64}$` nos ids; relatório só para domínio da empresa.
   - Critério de aceite: `id="../x"` dá 422; destinatário externo dá 403; 302 para rede interna não é seguido.
8. `[MÉDIA] [SEGURANÇA] — LGPD de verdade`
   - Impacto: Médio · Esforço: Médio · Tipo: Código/Documentação (encarregado e prazos são decisão do dono)
   - Arquivos: `lgpd-erase-user/index.ts`, `docs/LGPD_COMPLIANCE.md`
   - Descrição técnica: RPC transacional que anonimiza as tabelas citadas e impede apagar o último admin.
   - Critério de aceite: busca pelo titular devolve 0 linha após a exclusão.

---

## 3. Autorização: 4,5 (peso ×3, era 4,0)

**Por que essa nota.** A escalada por `profiles.cargo` foi fechada, a ponte para o banco externo é de admin, as edges de cron só aceitam segredo interno e o Storage só deixa apagar dono ou admin. A nota para aí porque **duas migrations escritas para fechar buracos não fecharam nada, e isso foi confirmado no banco de produção**. O modelo continua com dois papéis: o "user" lê dado financeiro e dispara operação paga, mas não consegue atualizar entrega nem coleta.

**Achados, conferidos no banco em 25/12**

- **ALTA, Z-1. Qualquer logado forja registro de log e de segurança.** `20261214110000` apagou a policy errada; as de `20260513192139:9,13,29,53` continuam. INSERT exigindo só `auth.uid() IS NOT NULL` em: `audit_logs` e partições, `login_attempts`, `rate_limit_logs`, `geo_blocked_attempts`, `webhook_deliveries`, `notifications`, `telemetry_logs`, `rule_execution_logs`, `rastreamento_historico`, `rastreamento_alertas`, `delivery_receipt_audit` e outras.
- **ALTA, Z-2. Visitante sem login executa funções internas da malha de eventos.** `20261217050000` revogou de `anon`, mas o direito vem de `PUBLIC`. Executáveis por `anon`: `loggi_processar_inbox`, `loggi_reprocessar_inbox`, `loggi_registrar_falha`, `loggi_vincular_romaneio`, `loggi_vincular_nf_autorizada`, `loggi_entrega_total`.
- **ALTA. O operador comum não trabalha.** UPDATE de `entregas`, `coletas` e `clientes` é só de admin. Quem não é admin não avança status, e a saída natural é promover todo mundo a admin.
- **MÉDIA, Z-3. Qualquer logado apaga o histórico de chamadas às transportadoras** com `cleanup_carrier_api_calls(0)`.
- **MÉDIA. UPDATE aberto em `logistica_reversa`**, numa policy chamada "Apenas admins podem atualizar", e em `rastreamento_alertas`.
- **MÉDIA, Z-4.** Admin não consegue vincular pessoa a organização (`useOrganizacoes.ts:151-158`, privilégio de coluna ausente).
- **MÉDIA, Z-5.** `loggi_confirmar_despacho` contorna a regra de UPDATE de admin.
- **MÉDIA, Z-6. Dado financeiro visível a qualquer conta.** `/custos`, `/conciliacao`, `/faturas-transportadora`, `/exportacao` e outras 6 rotas sem `requiresAdmin` (`src/lib/routes.ts:53-96`).
- **PARCIAL (nº 16, 25).** `add_user_xp` só credita a si mesmo, mas sem teto; INSERT direto em `reward_purchases` continua livre.
- **PARCIAL (nº 28).** Teste de RLS reprova na CI, mas só testa anônimo.

**Checklist.** ✔ RLS em 161 de 161 tabelas, papel em tabela própria, `search_path` em 158 de 158 SECURITY DEFINER, Storage por dono · parcial: rotas do front · ✘ EXECUTE mínimo, escrita restrita, papel por operação, teste com conta real, efeito da migration conferido depois.

**Gaps para 10/10.** Logs gravados só pelo backend; EXECUTE por lista explícita e conferido na CI; papéis de operador e financeiro nas edges, policies e rotas; testes de RLS por papel.

**Ações corretivas**

1. `[CRÍTICA] [AUTORIZAÇÃO] — Remover as policies de INSERT que sobraram`
   - Impacto: Alto · Esforço: Baixo · Tipo: Migration (DDL em produção, precisa do dono)
   - Arquivos: nova migration e rollback, `src/pages/ImportacaoMassa.tsx:228`
   - Descrição técnica: `DROP POLICY IF EXISTS "Strict log login attempts" ON public.login_attempts;` e equivalentes; em `audit_logs` e partições, também `REVOKE INSERT, UPDATE, DELETE`. Antes, trocar o INSERT manual da importação por RPC.
   - Critério de aceite: 0 policy de INSERT com `(auth.uid() IS NOT NULL)` nas tabelas de log; INSERT como `user` dá 42501.
2. `[CRÍTICA] [AUTORIZAÇÃO] — Revogar EXECUTE de PUBLIC`
   - Impacto: Alto · Esforço: Baixo · Tipo: Migration (DDL em produção, precisa do dono)
   - Arquivos: nova migration
   - Descrição técnica: `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon, authenticated; GRANT EXECUTE ... TO service_role;` nas funções citadas e em `cleanup_carrier_api_calls`; `ALTER DEFAULT PRIVILEGES` para as futuras.
   - Critério de aceite: `has_function_privilege('anon', oid, 'EXECUTE')` falso em todas, menos nas duas de rastreio público.
3. `[ALTA] [AUTORIZAÇÃO] — Prova de efeito das migrations de permissão`
   - Impacto: Alto · Esforço: Médio · Tipo: Código/Processo · Arquivos: novo script sobre `supabase/schema-manifest.json`
   - Descrição técnica: reprovar EXECUTE de `PUBLIC` ou `anon` fora da lista e INSERT aberto em tabela de log.
   - Critério de aceite: rodado no manifesto de 17/12, aponta Z-1 e Z-2.
4. `[ALTA] [AUTORIZAÇÃO] — Papéis de operador e financeiro`
   - Impacto: Alto · Esforço: Médio · Tipo: Migration/Código (quem faz o quê é decisão do dono)
   - Arquivos: `app_role`, policies de `entregas`, `coletas`, `itens_fatura`, `tabelas_frete`, `src/lib/routes.ts`
   - Descrição técnica: operador atualiza entrega e coleta; financeiro lê custo e fatura; `user` só consulta.
   - Critério de aceite: operador avança status; `user` não lê dado financeiro.
5. `[MÉDIA] [AUTORIZAÇÃO] — logistica_reversa, organização e gamificação`
   - Impacto: Médio · Esforço: Baixo · Tipo: Migration · Arquivos: nova migration, `useOrganizacoes.ts`, `useGamification.ts:212`
   - Descrição técnica: `has_role(auth.uid(),'admin')` no UPDATE; RPC para vínculo; tirar `add_user_xp` e o INSERT em `reward_purchases` de `authenticated`.
   - Critério de aceite: os três recusam `user` com 42501 e a tela de organização grava.

---

## 2. Autenticação: 4,5 (peso ×3, era 4,5)

**Por que essa nota.** O código melhorou: a tela pede o segundo fator, o IP vem do servidor, "encerrar outras sessões" revoga de verdade e o Perfil pede a senha atual. Mas, medido no banco, nada disso protege alguém hoje: **0 fator cadastrado, nenhuma policy cobra segundo fator, o bloqueio de login não bloqueia e nenhuma sessão expira**.

**Medido em 25/12:** 8 contas, 3 administradores; 0 fator MFA; 11.857 sessões de 3 contas, 1.228 criadas em 24 h, todas sem prazo e nenhuma no segundo nível. O volume é compatível com o usuário de teste da CI (hipótese, não conferida).

**Achados**

- **ALTA, A-1. Segundo fator só na tela.** `exigir_aal2()` existe (`20261205000000`) e nenhuma policy usa; nenhuma edge lê `aal`. O comentário de `ProtectedRoute.tsx:50-54` afirma o contrário.
- **ALTA. O bloqueio de login nunca bloqueia.** `validate-login` responde 403 ou 429, `invokeEdge` lança exceção e `authUtils.ts:28-30` transforma em `{ allowed: true }`. Tentativas, IP em lista negra e país bloqueado passam. A tela diz "Aplicado no servidor a cada login" (`GeoBlockingPanel.tsx:241`).
- **ALTA (nº 24, aberto). Cadastro exposto na tela**, por e-mail e Google (`AuthFormPanel.tsx:150`, `SocialLoginButtons.tsx:14`), com papel `user` automático. Se o servidor aceita: NÃO AUDITÁVEL.
- **MÉDIA, A-3. Quando o bloqueio funcionar, pode travar o escritório inteiro.** `validate-login/index.ts:286-355` soma falhas por IP em 24 h, não zera após login certo e se renova sozinho. **Corrigir junto com o anterior.**
- **MÉDIA. `/reset-password` troca a senha de qualquer sessão aberta** sem pedir a atual e com 6 caracteres (`ResetPassword.tsx:13,32-50`).
- **MÉDIA. Admin pode ficar sem nenhum admin**: `GerenciamentoUsuarios.tsx:116-143` não tem trava.
- **MÉDIA (não testado).** Trocar a senha com 2FA ativo deve falhar (`Profile.tsx:125-135`); aba parada cerca de 1 h derruba todos os aparelhos (`useSessionTimeout.ts:59-94`).
- **ABERTO.** Sem CAPTCHA; três mínimos de senha diferentes; `[auth]` fora do `config.toml`; sem encerramento forçado por admin.

**Checklist.** ✔ sessão exigida em rota e edge, segundo fator pedido na tela, revogação pelo usuário, limpeza local ao sair · parcial: troca de senha pede a atual · ✘ segundo fator no servidor, força bruta, cadastro controlado, prazo de sessão, política única de senha, CAPTCHA, configuração versionada.

**Gaps para 10/10.** Segundo fator obrigatório e cobrado no servidor para admin; cadastro por convite; CAPTCHA e limites do próprio Auth; prazo de sessão; uma política de senha; `[auth]` versionado.

**Ações corretivas**

1. `[CRÍTICA] [AUTENTICAÇÃO] — Fazer o bloqueio de login bloquear, sem travar o escritório`
   - Impacto: Alto · Esforço: Baixo · Tipo: Código · Arquivos: `src/pages/auth/authUtils.ts`, `validate-login/index.ts`
   - Descrição técnica: em 403 e 429, devolver `allowed: false` com o motivo (`EdgeContractError` já carrega `status`). No servidor, contar por e-mail + IP, ignorar falhas anteriores ao último sucesso e as linhas do próprio bloqueio.
   - Critério de aceite: 403 e 429 impedem o envio da senha; login certo zera a conta.
2. `[ALTA] [AUTENTICAÇÃO] — Fechar o cadastro`
   - Impacto: Alto · Esforço: Baixo · Tipo: Config/Código (decisão do dono) · Arquivos: Auth, `supabase/config.toml`, `AuthFormPanel.tsx`, `SocialLoginButtons.tsx`
   - Descrição técnica: `disable_signup = true`, convite por edge de admin, conta nova sem papel até aprovação.
   - Critério de aceite: cadastro com chave `anon` é recusado pelo servidor.
3. `[ALTA] [AUTENTICAÇÃO] — Cobrar segundo fator no servidor para admin`
   - Impacto: Alto · Esforço: Médio · Tipo: Código/Migration (os 3 admins cadastram antes) · Arquivos: `_shared/auth.ts`, policies de `user_roles`, `audit_logs`, `feature_flags`
   - Descrição técnica: `if (roles.includes("admin") && claims.aal !== "aal2") return 403 MFA_REQUIRED`; policy `AS RESTRICTIVE` com `exigir_aal2()`, atrás de flag.
   - Critério de aceite: admin com um fator recebe 403 em `secure-store` e `external-db-bridge`.
4. `[MÉDIA] [AUTENTICAÇÃO] — Sessão com prazo e senha única`
   - Impacto: Médio · Esforço: Baixo · Tipo: Config/Código · Arquivos: Auth, `ResetPassword.tsx`, `Profile.tsx`, `authUtils.ts`, `useSessionTimeout.ts`
   - Descrição técnica: prazo máximo de sessão, um esquema de senha exportado, formulário só após `PASSWORD_RECOVERY`, saída com `scope: "local"`.
   - Critério de aceite: sessão comum em `/reset-password` não mostra o formulário; sessões novas têm `not_after`.
5. `[MÉDIA] [AUTENTICAÇÃO] — Trava de último admin`
   - Impacto: Médio · Esforço: Baixo · Tipo: Migration/Código · Arquivos: `GerenciamentoUsuarios.tsx`, RPC nova
   - Descrição técnica: troca de papel em RPC transacional.
   - Critério de aceite: rebaixar o último admin é recusado.

---

## 6. Data Integrity: 4,0 (peso ×3, era 4,5)

**Por que essa nota.** Houve ganho: troca de papel funciona, trava por versão chegou às telas de coleta e erros de escrita aparecem. Cai porque em 24/12 entrou uma regressão nos webhooks, a conciliação automática nunca grava e a segunda remessa de um pedido se perde. Atenuante medido: as tabelas de operação estão com 0 linha e nenhum webhook real foi processado, então **não há prejuízo de dado encontrado até agora**. O risco aparece no primeiro dia de uso.

**Achados**

- **CRÍTICA, I-1. Os webhooks de transportadora recusam ou ignoram o formato atual.** O commit `45f4cbff` converte todo corpo para um envelope novo, e `payloadDe` (`_shared/contracts/webhookV2.ts:87-92`) só aproveita `payload` ou `data`; os campos soltos do parceiro são descartados. Publicado: o deploy das edges desse commit terminou com sucesso em 24/12 às 06:26 UTC.

  | Receptor (corpo v1, HMAC válido) | Antes | HEAD |
  | --- | --- | --- |
  | carrier-webhook-receiver | 200, entrega atualizada | **400** |
  | rodonaves-webhook | aceito | **400** |
  | nexus-webhook-receiver | 200 | **400** |
  | lalamove-webhook | 200, coleta gravada | **202**, nada aplicado e marcado como processado |

  A CI ficou verde porque os testes usam corpos que já têm `data` (`webhookV2.test.ts:18`).
- **ALTA, I-2 (nº 6, aberto). O evento se perde quando o banco falha.** Provado por execução no `rodonaves-webhook`: UPDATE falha, responde 500; o reenvio recebe `duplicate:true`. Também em `carrier-webhook-receiver:421`, `ingest-biosync:79` e `lalamove-webhook:216-222`, que devolve 200 com a gravação falha.
- **ALTA, I-3. A correção existe e ninguém usa**: `_shared/idempotencyState.ts:74,157,177`.
- **ALTA. A conciliação automática nunca grava.** `useConciliacao.tsx:351-355` e `ConciliacaoAutomatica.tsx:57-74` fazem `upsert` sem `conciliacao_id` e `valor`, obrigatórios. Provado em Postgres 16 local. Coerente com a produção: 8 conciliações e 0 item.
- **ALTA. Pedido em duas remessas perde a segunda entrega.** `20261218130000:190-268` lê a remessa e nunca usa; aplicada em produção.
- **ALTA (não testado). Ocorrência registrada sem sinal pode sumir**: o desvio para a fila está dentro da `mutationFn` (`Ocorrencias.tsx:351-356`), que o TanStack Query pausa sem rede.
- **MÉDIA.** "Confirmar despacho" só marca a cotação (`logisticsService.ts:102-129`). Fatura pode ser importada duas vezes. "Excluído!" falso em Envios (`Envios.tsx:665-677`). Compra e pedido sem chave de idempotência (`melhor-envio-api:198`, `lalamove-api:177`). Cotação da Lalamove em cache sem o veículo (`lalamove-api:122`).
- **MÉDIA. Efeito escondido:** `ConciliacaoAutomatica.tsx:125-148` reprocessa itens já fechados. **Corrigir a gravação sem corrigir isso passa a desfazer conciliações manuais.**
- **ABERTO (nº 38, 39).** Total da conciliação sobrescrito pelo último arquivo; importação duplica cadastro, sem UNIQUE de CNPJ.

**Checklist.** ✔ transação e trava nas coletas, repetição sem repetir escrita em transportadora, exclusão reversível nas telas · parcial: linhas afetadas, trava em Envios e Fretes Internos, reprocesso · ✘ formato do parceiro aceito, idempotência com estado, operação de várias tabelas em transação, chave natural, uma entrega por remessa.

**Gaps para 10/10.** Receptores com v1 e v2 e teste do corpo real de cada parceiro; um mecanismo de idempotência; conciliação, despacho e papel em RPC; UNIQUE de CNPJ e CT-e; identificador e versão em toda operação offline.

**Ações corretivas**

1. `[CRÍTICA] [DATA INTEGRITY] — Restaurar o recebimento dos webhooks`
   - Impacto: Alto · Esforço: Baixo · Tipo: Código · Arquivos: `_shared/contracts/webhookV2.ts`, 4 receptores
   - Descrição técnica: em v1, `{ ...corpo, ...payloadDe(corpo) }`, reconhecer `eventType` e ler `status`, `recebedor` e códigos do conteúdo. Alternativa mais rápida: reverter `45f4cbff` nos receptores. Conferir onde `data` precisa ficar aninhado.
   - Critério de aceite: teste com o corpo v1 e v2 de cada parceiro grava o status, e o mesmo teste falha no HEAD atual.
2. `[ALTA] [DATA INTEGRITY] — Ligar a idempotência com estado`
   - Impacto: Alto · Esforço: Médio · Tipo: Código · Arquivos: 5 receptores e `carrier-gateway`
   - Descrição técnica: `claimChave`, processar, `concluirChave`; no erro, `liberarChave` e relançar.
   - Critério de aceite: UPDATE falhando dá 500, a segunda chamada processa e a terceira responde duplicado.
3. `[ALTA] [DATA INTEGRITY] — Conciliação em RPC transacional`
   - Impacto: Alto · Esforço: Médio · Tipo: Migration/Código · Arquivos: `useConciliacao.tsx`, `ConciliacaoAutomatica.tsx`
   - Descrição técnica: `UPDATE ... FROM jsonb_to_recordset(p_pares)` só em itens `pendente` da conciliação, com total por `sum()` na mesma transação.
   - Critério de aceite: itens gravam, conciliação fechada não muda e duas importações somam.
4. `[ALTA] [DATA INTEGRITY] — Uma entrega por remessa`
   - Impacto: Alto · Esforço: Baixo · Tipo: Migration · Arquivos: `loggi_criar_entrega_do_pedido`
   - Descrição técnica: guardar a remessa e exigir unicidade por pedido + remessa.
   - Critério de aceite: duas remessas criam duas entregas; repetir não cria.
5. `[ALTA] [DATA INTEGRITY] — Chave de idempotência em operação paga`
   - Impacto: Alto · Esforço: Médio · Tipo: Código · Arquivos: `carrier-gateway`, `melhor-envio-api`, `lalamove-api`, `_shared/idempotency.ts:48-61`
   - Descrição técnica: chave obrigatória, falhando fechada, liberada quando o parceiro recusa.
   - Critério de aceite: clique duplo gera uma compra; banco fora devolve 503.
6. `[MÉDIA] [DATA INTEGRITY] — Fila offline e chaves naturais`
   - Impacto: Alto · Esforço: Médio · Tipo: Código/Migration · Arquivos: `Ocorrencias.tsx`, `drenarFila.ts`, `ImportacaoMassa.tsx`, `FaturasTransportadora.tsx`
   - Descrição técnica: `networkMode: "always"`, id gerado no aparelho, UNIQUE parcial de CNPJ e de CT-e + transportadora.
   - Critério de aceite: salvar sem rede coloca na fila; importar duas vezes cria 0 linha nova.

---

## 4. Banco de dados: 5,5 (peso ×2, era 5,0)

**Por que essa nota.** Base sólida e conferida ao vivo, e o registro de migrations foi consertado: 0 versão com sufixo, 0 duplicada. Não sobe mais porque 3 migrations estão pendentes, a tabela de preço de frete não tem nenhuma regra no banco e já tem faixas sobrepostas, e a cópia do banco antigo continua ligada.

| Medido em 25/12, 07:23 UTC | Valor |
| --- | --- |
| Postgres / tamanho | 17.6 / 355 MB |
| Tabelas em `public` / sem RLS / sem PK | 161 / 0 / 0 |
| RLS sem policy | 8, todas da malha de eventos e internas |
| Policies / com `auth.uid()` avaliado por linha | 364 / 299 |
| Funções / SECURITY DEFINER / sem `search_path` | 174 / 158 / 0 |
| FKs / sem índice | 125 / 11 |
| CHECKs | 91 |
| Índices / nunca usados desde 21/08 | 645 / 402 (108 MB) |
| Grupos de índices duplicados | 4 |
| Views sem `security_invoker` | 4 |
| Migrations no repo / no ledger | 380 / 374 |
| Cron jobs ativos / com falha em 7 dias | 40 / 0 |
| Dinheiro em ponto flutuante, data sem fuso | 0 |

**Achados**

- **ALTA. 3 migrations no repositório e fora do banco** (dimensão 1). As duas de segurança de 17/12 estão aplicadas, mas uma não teve efeito (Z-2).
- **ALTA. `tabelas_frete` sem nenhum CHECK**, com 53 linhas e 2 pares de faixa de peso sobrepostos para a mesma transportadora e UF: a mesma carga pode ter dois preços.
- **ALTA (nº 33 e 48, aberto). A cópia do banco antigo segue ativa**: jobs 44 e 45 ligados, chave `src_service_key` no cofre e schema `audit_tmp`, embora `20261213202200` conste como aplicada.
- **MÉDIA. `audit_logs` cresce com ruído**: a partição de dezembro tem 180 MB, e 74.067 linhas são INSERT de `telemetry_logs`, quase tudo de `localhost`.
- **MÉDIA (nº 64, aberto). Entrega pode nascer já entregue.** Os 4 gatilhos `BEFORE INSERT` de `entregas` e `coletas` cuidam de número, homologação e frete; nenhum valida o status.
- **MÉDIA. 299 policies chamam `auth.uid()` por linha.** Sem efeito hoje, com as tabelas vazias; pesa com volume.
- **MÉDIA. O banco não é recriável a partir do repositório** (`docs/agentes/banco.md`, regra 5).
- **BAIXA.** 110 tabelas sem linha; comentário em 25 tabelas e 49 funções; `previsao_entrega` é data com hora, origem do nº 62.

**Checklist.** ✔ PK, tipos, RLS, `search_path`, partições, ledger, WAL arquivado, 0 deadlock · parcial: índices, CHECK, comentários, rollback (119 arquivos, nunca testados) · ✘ migrations em dia, UNIQUE de CNPJ, replay do zero, sobra do cutover.

**Gaps para 10/10.** 0 diferença entre repositório e banco; CHECK e exclusão de sobreposição em preço; UNIQUE em chave natural; cutover encerrado; replay testado; índices revistos após tráfego real; restauração comprovada.

**Ações corretivas**

1. `[ALTA] [BANCO] — Encerrar a cópia do banco antigo`
   - Impacto: Alto · Esforço: Baixo · Tipo: Migration (apaga dado, precisa do dono) · Arquivos: nova migration e rollback
   - Descrição técnica: `cron.unschedule` nos jobs 44 e 45, remover `src_service_key` do cofre e o schema `audit_tmp`, exportando o manifesto antes.
   - Critério de aceite: 0 job `migration-delta%`, 0 schema `audit_tmp`, 0 segredo de origem.
2. `[ALTA] [BANCO] — Regras na tabela de frete`
   - Impacto: Alto · Esforço: Médio · Tipo: Migration · Arquivos: `tabelas_frete`
   - Descrição técnica: resolver os 2 pares; `CHECK (peso_max_kg > peso_min_kg)`, valores ≥ 0 e `EXCLUDE USING gist` por transportadora, UF e faixa.
   - Critério de aceite: faixa sobreposta e preço negativo são recusados.
3. `[MÉDIA] [BANCO] — Status válido no INSERT e UNIQUE de CNPJ`
   - Impacto: Médio · Esforço: Médio · Tipo: Migration · Arquivos: `entregas`, `coletas`, `clientes`, `fornecedores`
   - Descrição técnica: gatilho que só aceita status inicial, salvo `service_role`; índice único parcial em CNPJ só com dígitos.
   - Critério de aceite: INSERT "entregue" dá 23514; CNPJ repetido dá 23505.
4. `[MÉDIA] [BANCO] — Auditoria sem ruído`
   - Impacto: Médio · Esforço: Baixo · Tipo: Migration · Arquivos: trigger de auditoria em `telemetry_logs`
   - Descrição técnica: retirar tabelas de telemetria do gatilho e definir prazo de guarda.
   - Critério de aceite: 0 linha nova de `telemetry_logs` em `audit_logs` em 24 h.
5. `[MÉDIA] [BANCO] — Banco recriável em Postgres efêmero`
   - Impacto: Alto · Esforço: Alto · Tipo: Migration/Config · Arquivos: esquema base consolidado, job de CI
   - Descrição técnica: base do estado atual mais migrations novas, com ida, volta e reaplicação.
   - Critério de aceite: job verde aplica e reverte as migrations da PR.
6. `[BAIXA] [BANCO] — Índices e policies`
   - Impacto: Médio · Esforço: Médio · Tipo: Migration · Arquivos: 4 grupos duplicados, 11 FKs, 299 policies
   - Descrição técnica: remover duplicados, indexar FKs, trocar `auth.uid()` por `(select auth.uid())`; reavaliar os 402 sem uso após 30 dias de operação.
   - Critério de aceite: 0 grupo duplicado e 0 FK sem índice.
