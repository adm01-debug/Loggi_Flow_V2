# Catálogo de funcionalidades planejadas — Parte 2: Plataforma

Base: `main` em `ac9d6bb` (2026-12-05). Somente leitura: nada foi alterado no repositório e o banco **não** foi
consultado nesta rodada (o que depende dele está na seção final "Checar no banco").
Escopo: autenticação, cadastro de conta, 2FA, sessões, papéis e permissões, administração de usuários, segurança,
LGPD, dashboard e indicadores, analytics/IA (inclui Nexus, clima, zonas de risco), mapas, gamificação, notificações,
regras de negócio automáticas, configurações e preferências, PWA/offline, observabilidade e Bitrix24.

## Como ler

- **Uma linha = uma coisa que o usuário faz** (ou que o sistema deveria fazer sozinho por ele).
- **Status** (consolidado entre os anexos e o código de hoje):
  IMPLEMENTADO (funciona como planejado) · PARCIAL (funciona em parte) · ERRADO (existe e faz outra coisa, ou mente) ·
  INICIADO-ABANDONADO (código pronto e desligado ou sem tela) · NÃO INICIADO · BLOQUEADO (depende de decisão, conta,
  contrato ou custo do dono) · OBSOLETO · DESCOMISSIONAR (Bitrix24, decisão do dono de 2026-11-28) ·
  NÃO VERIFICADO (sem prova nesta rodada, com o motivo).
- **"não planejada"** em "Planejada em" = existe no código e nenhum documento de plano a descreve.
- **Siglas das fontes de plano:** INV = `docs/INVENTARIO_FUNCIONALIDADES.md`; README = `README.md`;
  PM26 = `docs/PLANO_MELHORIAS_2026.md`; P10 = `docs/audit/historico/PERFEICAO_10_10.md`; RD = `docs/agentes/regras-dominio.md`;
  RN = `docs/pendencias/_regras-de-negocio.md`; UX = `docs/PLANO_UX_NAVEGACAO_200_ETAPAS.md`;
  GM = `docs/PLANO_GOOGLE_MAPS_150_ETAPAS.md`; FR = `docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md`;
  INT = `docs/agentes/integracoes.md`; LGPD = `docs/LGPD_COMPLIANCE.md`; 11-28 = `docs/audit/2026-11-28_auditoria_tecnica_20_dimensoes.md`;
  "ficha NN-NN" = `docs/pendencias/NN-NN-*.md`.
- **Prova:** IDs dos anexos de `docs/audit/2026-12-05_auditoria_exaustiva/` (A = relatório reconferido, B = fichas,
  C = telas, D = edge functions, E1 = Google Maps/UX, E3 = Braspress/Front/Melhorias, F = auditorias antigas,
  G = banco ao vivo; CONS = consolidado `2026-12-05_auditoria_exaustiva_planejado_vs_implementado.md`) e `arquivo:linha`
  do código atual. Linha marcada **NOVO** = achado desta rodada, que os anexos não tinham.

## Achados novos desta rodada (não estavam nos anexos)

1. **O XP do trabalho foi desligado em 2026-08-31 e nunca voltou.** Os gatilhos que davam XP por coleta finalizada,
   entrega entregue e frete interno concluído foram apagados (`supabase/migrations/20260831120100_drop_legacy_objects_d2.sql:3-8`).
   Hoje XP só entra pelo tour de boas-vindas (`src/hooks/ui/useOnboarding.tsx:148,163`) ou pela chamada livre do navegador.
   O aviso de frete interno ainda promete "+XP" (`supabase/migrations/20261118220000_fix_notif_type_enum_cast.sql:65`).
   Ranking, loja e conquistas ficam sem base real.
2. **Conquista nunca é ganha por desempenho.** Só o onboarding desbloqueia conquista (`useOnboarding.tsx:163,173`);
   não há regra no servidor que conceda conquista (busca em `supabase/migrations` por inserção em `user_achievements`: vazia).
3. **O usuário comum não vê nem encerra os próprios aparelhos conectados.** A aba "Dispositivos" e o cadastro de
   passkey só existem em `/seguranca` (`src/pages/Seguranca.tsx:132,135-136`), que é rota só de admin (`src/App.tsx:195`).
4. **O alerta de custo só dispara com a tela aberta.** A conta roda no navegador (`src/hooks/logistics/useCostAlerts.tsx:114,196`)
   e grava a notificação de lá (`:351`); o único consumidor é `src/pages/AlertasCusto.tsx:102`.
5. **O Painel OTIF mede só o prazo e ignora entregas finalizadas.** Conta apenas `status === "entregue"` e compara
   datas (`src/pages/PainelOTIF.tsx:118-131`): `finalizado` sai da conta e o "In Full" (completo, sem avaria) não é medido.
   Existem duas fórmulas de OTIF (esta e a RPC do painel inicial).
6. **Não há tela para cadastrar prêmios nem para dar baixa no resgate.** `reward_items` só é lido no app
   (`src/hooks/gamification/useGamification.ts:149`, `src/pages/LojaRecompensas.tsx:137`).
7. **O documento LGPD aponta a rota errada** (`docs/LGPD_COMPLIANCE.md:37` diz `/auditoria`; a rota é `/audit-trail`, `src/App.tsx:191`).

---

## 1. Autenticação e cadastro de conta

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Autenticação | AUT-01 Entrar com e-mail e senha | INV:17 | `/auth` | Supabase Auth; edges `validate-login`, `log-login-attempt` | IMPLEMENTADO | O fluxo básico funciona; a proteção contra força bruta está em SEG-01 | C UI-Demais-01 (Auth sem achado); `src/pages/Auth.tsx:90-123` |
| Autenticação | AUT-02 Voltar depois do login não cai de novo no login; login devolve à página de origem | UX:214, UX:407 | `/auth` | — | NÃO INICIADO | `navigate("/", {replace:true})` nos 3 pontos; guardar a rota de origem antes de mandar para `/auth` | E1 UX-024, UX-176–178; `Auth.tsx:69,123,169`; `src/components/auth/ProtectedRoute.tsx:41` |
| Cadastro de conta | AUT-03 Criar conta só para pessoa autorizada (convite ou domínio da empresa) | 11-28:206 (#24) | aba "Criar Conta" em `/auth` | Supabase Auth `signUp`; papel padrão `user` | ERRADO | Hoje qualquer pessoa cria conta e entra lendo a base. Desligar o autocadastro no Auth e tirar a aba, ou restringir por domínio; criar convite pelo admin (USR-03). Decisão do dono | F OLD-1128-03; G (6 identidades e-mail, 1 Google); CONS S5; `src/pages/auth/AuthFormPanel.tsx:147-150`; `Auth.tsx:157` |
| Cadastro de conta | AUT-04 Entrar com Google | ficha 07-20 | botão Google em `/auth` | OAuth via `src/integrations/lovable/index.ts` | PARCIAL | Funciona, mas sem restrição de domínio: é porta aberta junto com AUT-03. Restringir ao domínio da empresa ou desligar | B 07-20; F OLD-1128-25; G; `src/pages/auth/SocialLoginButtons.tsx:14`; `src/integrations/lovable/index.ts:13-17` |
| Autenticação | AUT-05 Esqueci a senha (pedido aprovado pelo admin, link por e-mail) | INT:57 | `/auth` → `/aprovacao-reset-senha` → `/reset-password` | tabela `password_reset_requests`; edges `send-password-reset` → `resend-email` | IMPLEMENTADO | Confirmar no banco que o visitante sem login consegue gravar o pedido | D F41; `src/pages/auth/AuthForgotPassword.tsx:38`; `src/pages/AprovacaoResetSenha.tsx:78`; `src/pages/ResetPassword.tsx:70` |
| Autenticação | AUT-06 Aviso de senha fraca ou vazada | PM26:16; ficha 07-11 | `/auth`, `/perfil` | edge `check-password-breach` (só prefixo do hash) | IMPLEMENTADO | — | B 07-11; D F06; E3 FRONT-007; `src/components/auth/PasswordStrengthIndicator.tsx:117` |
| Autenticação | AUT-07 Tela de login sem promessa falsa | ficha 03-27 | `/auth` (texto lateral) | — | ERRADO | Tirar "correção automática", "OCR integrado" (o OCR não existe, ANA-12) e a menção ao Bitrix | B 03-27; A O-05, A-26; `src/pages/auth/AuthHeroSection.tsx:52,61,79` |
| Autenticação | AUT-08 Trocar a própria senha estando logado | não planejada | `/perfil` | Supabase `updateUser` | PARCIAL | Pedir a senha atual antes de trocar (ou ligar "troca segura de senha" no Auth, NÃO VERIFICADO) | C UI-Profile-01; `src/pages/Profile.tsx:95-106` |

## 2. 2FA (verificação em duas etapas)

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| 2FA | MFA-01 Ativar 2FA com app autenticador | INV:87; ficha 07-01 | `/perfil`, `/configuracoes`, `/seguranca` | Supabase MFA (enroll, challenge, verify) | IMPLEMENTADO | Ninguém usa: 0 fatores cadastrados | `src/components/security/TwoFactorSetup.tsx:93,122`; `Profile.tsx:298`; `src/pages/Configuracoes.tsx:422`; G DB-NEW-05 |
| 2FA | MFA-02 Pedir o código 2FA no login | RN:42; INV:87 | portão antes das telas logadas | `useMfaGate` + `MFAVerify`; função `exigir_aal2()` | PARCIAL | Só o navegador cobra. Falta usar `exigir_aal2()` nas policies das tabelas sensíveis (DDL, decisão do dono) | B 07-01; A O-08, A-25; G (função sem uso); CONS S8; `src/hooks/auth/useMfaGate.tsx:77-82`; `ProtectedRoute.tsx:53` |
| 2FA | MFA-03 2FA obrigatório para administrador | INV:87 ("proteção de contas administrativas") | — | — | NÃO INICIADO | Obrigar cadastro de fator para quem é admin e checar aal2 nas policies de admin. Hoje o portão só cobra quem já cadastrou | G DB-NEW-05 (3 admins, 0 fatores); `useMfaGate.tsx:77-82` |
| 2FA | MFA-04 Entrar com passkey (biometria do aparelho) | INV:87 | `/seguranca` aba Passkeys (só admin) | `useWebAuthn`; `webauthn_credentials` | PARCIAL | Só cadastra. Falta o login por passkey com conferência da assinatura no servidor | A O-22; B 07-02; C UI-Seguranca-04; E3 INV-7; `src/hooks/auth/useWebAuthn.tsx:225-240` |

## 3. Sessões

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Sessões | SES-01 Ver e encerrar meus aparelhos conectados | INV:116; ficha 07-05 | `/seguranca` aba Dispositivos (rota só admin) | `useDeviceSessions`; `signOut({scope:"others"})` | PARCIAL | Encerrar um aparelho não corta o acesso dele (só "todos os outros"). **NOVO:** usuário comum não chega à aba, porque `/seguranca` é só admin; levar para `/perfil` | B 07-05; E3 INV-11; `src/hooks/auth/useDeviceSessions.ts:221-226`; `src/pages/Seguranca.tsx:135-136`; `App.tsx:195` |
| Sessões | SES-02 Sessão expira sem derrubar o que foi digitado | UX:408 | todas | `useSessionTimeout` | ERRADO | Não chamar `signOut` direto; parar o aviso de hora em hora (o token já renova sozinho) | A #62, A-15; E1 UX-176–178; `src/hooks/auth/useSessionTimeout.ts:44-50,75-77`; `src/integrations/supabase/client.ts:31` |
| Sessões | SES-03 Login e logout valem em todas as abas | UX:409 | — | — | NÃO INICIADO | Sincronizar estado de sessão entre abas | E1 UX-179 |
| Sessões | SES-04 Derrubar todas as sessões num incidente (admin) | ficha 01-19 | — | RPC `force_logout_all` (não existe) | NÃO INICIADO | Criar a ação; corrigir o playbook (diz 11 rollbacks, há 35) | B 01-19 |
| Sessões | SES-05 Aviso por e-mail de login em aparelho novo | INT:56 | global (`NewDeviceDetector`) | `known_devices`; edge `new-device-alert` | ERRADO | Grava "e-mail enviado" mesmo quando a Resend recusa; escapar `device_info` no HTML do e-mail | D F27, EDGE-new-device-alert-01/02; `supabase/functions/new-device-alert/index.ts:202,216`; `src/hooks/auth/useNewDeviceDetection.tsx:91-142` |

## 4. Papéis e permissões

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Papéis | PAP-01 Admin abre as telas de admin, inclusive ao recarregar (F5) | FR:215 | 12 rotas `requiredRole="admin"` | `useAuth` + `user_roles`/`has_role` | ERRADO | Esperar os papéis carregarem antes de redirecionar (hoje começa sem papel e com `isLoading=false`) | E3 FRONT-005; CONS 4.3; `src/hooks/auth/useAuth.tsx:110,115,159-165`; `ProtectedRoute.tsx:109-111` |
| Papéis | PAP-02 Menu mostra só o que o papel pode abrir | UX:201 | menu lateral, barra do celular, busca | — | ERRADO | "Auditoria Nexus" (e "Bitrix24 CRM", a remover) estão na seção comum; "Segurança" aparece a todos no celular e na busca | C UI-Rotas-03/04; E1 UX-018; `src/components/layout/AppSidebar.tsx:161,163`; `MobileBottomNav.tsx:100`; `useGlobalSearch.tsx:224-246` |
| Papéis | PAP-03 Explicar quando o acesso é negado | UX:202 | — | — | NÃO INICIADO | Mostrar "sem permissão" em vez de jogar para o início sem aviso | E1 UX-019; `ProtectedRoute.tsx:110` |
| Papéis | PAP-04 Operador (papel `user`) muda status de coleta, entrega, frete interno, ocorrência e cotação | RD:13-22 (fluxos); A #15 (RN-PAPEIS-01) | Kanban, Despachos, Coletas, Fretes internos | policies UPDATE das 5 tabelas | ERRADO | UPDATE hoje é só de admin: operador não trabalha. Policy para `user` (DDL, decisão do dono); trocar a mensagem "conflito de versão" por "sem permissão" | A #15, #33; G (UPDATE só admin); CONS 4.3; `src/lib/conflitoVersao.ts:15-17`; `src/pages/FretesInternos.tsx:243-290` |
| Papéis | PAP-05 Papéis de domínio (operador, motorista, gestor) | RD:7-9 (só admin/user existem); README:23 | — | enum `app_role` | NÃO INICIADO | Decidir os papéis; migration no enum e policies por papel | G DB-NEW-06; RD:7-9 |
| Papéis | PAP-06 Matriz de permissões por tela e ação | ficha 07-03 | `/seguranca` aba Permissões | `role_permissions` (nada lê) | BLOQUEADO | Decisão do dono; depois ligar `PermissionGate` e as policies à matriz | B 07-03; C UI-Seguranca-03; `src/components/security/PermissionMatrix.tsx:185-197` |
| Papéis | PAP-07 Só admin aprova devolução e estorno | A #3 (RN-RLS-02) | `/logistica-reversa` | policy UPDATE `logistica_reversa` | ERRADO | Policy com `has_role(admin)` (o nome diz "Apenas admins" e a regra aceita qualquer logado) e esconder os botões | A #3; C UI-LogisticaReversa-01; G #3; CONS S6; `src/pages/LogisticaReversa.tsx:433-460` |
| Papéis | PAP-08 Isolamento por empresa (usuário não troca a própria organização) | A S2-03 | — | `profiles.organization_id`; `organizations` (0 linhas) | INICIADO-ABANDONADO | Decidir se haverá multiempresa. Se não: remover coluna e policies soltas. Se sim: `WITH CHECK` no UPDATE de `profiles` e policies por organização | A S2-03; G RN-TENANT-01; CONS S5 |

## 5. Administração de usuários

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Admin usuários | USR-01 Listar usuários e seus papéis | não planejada (menu admin) | `/gerenciamento-usuarios` | `profiles`, `user_roles` | IMPLEMENTADO | — | C UI-GerenciamentoUsuarios-02; `src/pages/GerenciamentoUsuarios.tsx:118` |
| Admin usuários | USR-02 Promover ou rebaixar papel | 11-28 #36 | `/gerenciamento-usuarios` | upsert em `user_roles` | ERRADO | Falha sempre: `onConflict:"user_id"` contra a chave única `(user_id, role)`. Trocar por apagar+inserir o papel | A #24; C UI-GerenciamentoUsuarios-01; G (confirmado); `GerenciamentoUsuarios.tsx:127-129` |
| Admin usuários | USR-03 Convidar usuário | implícito em 11-28 #24 (fechar autocadastro) | — | — | NÃO INICIADO | Tela de convite (edge de admin que chama o convite do Auth) | C UI-GerenciamentoUsuarios-02 |
| Admin usuários | USR-04 Desativar ou remover usuário | implícito em 11-28 #24 | — | — | NÃO INICIADO | Bloquear e remover pela tela | C UI-GerenciamentoUsuarios-02 |
| Admin usuários | USR-05 Aprovar pedidos de troca de senha | INT:57 | `/aprovacao-reset-senha` | edge `send-password-reset` | IMPLEMENTADO | — | D F41; `AprovacaoResetSenha.tsx:66-112` |

## 6. Segurança (bloqueio de login, geo, auditoria, logs)

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Segurança | SEG-01 Bloquear login após muitas tentativas | 11-28 #4 | `/auth` | `validate-login`, `log-login-attempt`, `login_attempts` | ERRADO | Roda no navegador, usa o IP que o próprio navegador informa e libera em qualquer erro. Levar a checagem ao servidor, IP lido do servidor, falhar fechado | C UI-Seguranca-01; D F44, EDGE-validate-login-01/02; F OLD-1128-05; CONS S7; `src/pages/auth/authUtils.ts:7,28,31`; `Auth.tsx:90-103` |
| Segurança | SEG-02 Bloquear acesso por país ou IP | INV:83; PM26:18 | `/seguranca` abas IP e Geo | `geo_access_rules`, `ip_access_rules`, `geo_blocking_settings/rules` | ERRADO | Mesmo defeito de SEG-01; o "modo" e a lista negra do painel geo não são lidos por ninguém | C UI-Seguranca-01/02; E3 FRONT-146; `supabase/functions/validate-login/index.ts:81,171-186`; `src/components/security/GeoBlockingPanel.tsx:53-80` |
| Segurança | SEG-03 Ver histórico de tentativas de login | INV:83 | `/seguranca` aba Logs | edge `log-login-attempt` | PARCIAL | Qualquer um com a chave pública grava tentativa com IP e e-mail inventados (histórico envenenável) | D F24, EDGE-log-login-attempt-01; G (`login_attempts`) |
| Segurança | SEG-04 Ver eventos de segurança | INV:83 | `/seguranca` aba Eventos | `security_events` | ERRADO | Cada troca de tela grava `page_view` ali (7 instâncias); e qualquer logado insere evento. Tirar a navegação da tabela e gravar só pelo servidor | C UI-Rotas-09; A #48; E1 UX-013/014; G 1128-07/26; `src/hooks/common/useNavigationHistory.tsx:113-120` |
| Segurança | SEG-05 Alerta de evento de segurança no navegador | não planejada | global (`SecurityPushNotificationProvider`) | leitura periódica de `security_events` | IMPLEMENTADO | Só vale depois de SEG-04 | `src/hooks/notifications/useSecurityPushNotifications.tsx:109,172-191` |
| Segurança | SEG-06 Alerta de segurança por e-mail ou Slack | INT:31,56 | — | edge `log-security-event` | INICIADO-ABANDONADO | Ninguém chama; ao ligar, impedir que usuário mande `severity: critical` | D F25, EDGE-log-security-event-01 |
| Segurança | SEG-07 Trilha de auditoria (quem mudou o quê) | INV:84; PM26:98 | `/audit-trail` (admin) | `audit_logs` + `audit_log_trigger` | PARCIAL | Gatilho em 57 tabelas, não em todas; erro de carga aparece como "nenhum log"; INSERT em `audit_logs` aberto a qualquer logado (prova perde valor) | G (57 tabelas; 1128-07/26); A #74; C UI-AuditTrail-01; CONS S10; `src/components/audit/AuditTrailViewer.tsx:204,495` |
| Segurança | SEG-08 Registrar quem leu dado pessoal | ficha 01-20 | `/audit-trail` | `fn_registrar_leitura_pii` | PARCIAL | Só 1 tela registra; o documento LGPD nega que exista | B 01-20; A O-11; `AuditTrailViewer.tsx:100` |
| Segurança | SEG-09 Credenciais das transportadoras guardadas com segurança | 11-28 (1128-29) | `/transportadoras` | `transportadoras.credentials` | ERRADO | Qualquer logado lê as 5 credenciais. Tirar a coluna da leitura de `authenticated` (mover para secret de edge) e trocar as 5 senhas | G 1128-29; CONS S1 |
| Segurança | SEG-10 Funções do servidor só para quem pode chamar | ficha 07-06; PM26:96-97 | — | 9 a 14 edges sem checagem | ERRADO | `requireUser`/`requireRole`/segredo interno em `lalamove-api`, `rodonaves-api`, `predict-delays`, `normalize-freight-response`, `nexus-auto-healing`, `ocr-receipt-processor`, `accuracy-meta-monitor`, `geocode-address`, `get-weather-data`, `lalamove-tracking`; contrato que cobre edge nova | A O-07, A-19; B 07-06; D (10 sem auth); F OLD-1128-02, OLD-1128-17; CONS S2; `supabase/functions/lalamove-api/index.ts:78-170` |
| Segurança | SEG-11 Fotos de ocorrência protegidas | 11-28 (1128-27/31/66) | `/ocorrencias` | bucket `ocorrencias-fotos` | ERRADO | Qualquer logado lê, troca e apaga qualquer foto. Policies: só dono e admin alteram | G (buckets); CONS S9 |
| Segurança | SEG-12 Origem das chamadas restrita (CORS) | PM26:99; ficha 07-08 | — | `_shared/cors.ts` | PARCIAL | Sem `ALLOWED_ORIGINS` volta a `*` (valor em produção NÃO VERIFICADO) | B 07-08; A O-24; D EDGE-_shared-cors-01; `supabase/functions/_shared/cors.ts:22,31` |
| Segurança | SEG-13 Limite de requisições por IP | PM26:96; ficha 07-09 | — | `_shared/rateLimiter.ts`, `rate_limit_logs` | PARCIAL | IP vem de cabeçalho controlado pelo cliente; faltam edges sensíveis; duas limpezas conflitantes (jobs 46 e 106) | B 07-09; E3 7.1; G #28; `supabase/functions/_shared/rateLimiter.ts:37` |
| Segurança | SEG-14 Painel de limite de requisições | não planejada (menu admin) | `/rate-limit` | `rate_limit_logs` | IMPLEMENTADO | — | C UI-Demais-01 (RateLimit) |
| Segurança | SEG-15 Site não aceita script de terceiros (CSP) | ficha 07-19 | `index.html` | — | PARCIAL | `script-src` aceita qualquer projeto `*.supabase.co`, `cdn.gpteng.co` e `*.lovable.app` | B 07-19; F OLD-1128-08; CONS S12 |
| Segurança | SEG-16 Cifrar campos sensíveis | INT:65 | — | edge `secure-store` | INICIADO-ABANDONADO | Sem chamador; qualquer logado decifraria qualquer texto. Ligar com dono do dado ou remover | D F40, EDGE-secure-store-01/02 |
| Segurança | SEG-17 Backup próprio da produção | 11-28 #11, #44 | — | `scripts/ops/backup_origem.sh` (copia o banco antigo) | NÃO INICIADO | Backup lógico agendado do banco oficial | F OLD-1128-16; CONS S12 |
| Segurança | SEG-18 Teste de restauração do backup | ficha 10-06 | — | — | BLOQUEADO | Custo e decisão do dono | B 10-06 |
| Segurança | SEG-19 Repositório privado | `docs/audit/2026-09-02_auditoria_tecnica_22_dimensoes.md:241` | — | GitHub | BLOQUEADO | Decisão do dono | F OLD-0902-01 |
| Segurança | SEG-20 Teste automático de RLS que reprova policy aberta | ficha 11-02 | CI | `tests/security/rls-access.spec.ts` | ERRADO | O teste aceita qualquer 400 (até "coluna não existe"); testar com usuário logado e conferir que a escrita foi negada | F OLD-1128-04; CONS §5; `tests/security/rls-access.spec.ts:107-110` |

## 7. LGPD

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| LGPD | LGP-01 Atender pedido de exclusão do titular | LGPD:7-16; RD:70 | sem tela (só citada em `/api-docs`) | edge `lgpd-erase-user` | INICIADO-ABANDONADO | Botão em `/gerenciamento-usuarios`; tratar as outras tabelas com dado pessoal e a localização do motorista; anonimizar onde a lei exige guarda | C UI-LGPD-01; D F23, EDGE-lgpd-erase-user-01; E1 GMAPS-146; `src/pages/APIDocumentation.tsx:114-116` |
| LGPD | LGP-02 Encarregado de dados (DPO) real | LGPD:29-32 | — | — | ERRADO | Hoje: "Claude (Virtual SRE)" e e-mail `example.com`. Nomear pessoa e contato reais | A O-18; `docs/LGPD_COMPLIANCE.md:31-32` |
| LGPD | LGP-03 Documento LGPD fiel ao sistema | ficha 01-20 | — | — | ERRADO | Corrigir `:40-43` (nega o registro de leitura que existe) e **NOVO** `:37` (rota `/auditoria`; a real é `/audit-trail`) | A O-11; B 01-20; `docs/LGPD_COMPLIANCE.md:37,40-43`; `App.tsx:191` |
| LGPD | LGP-04 Prazo de guarda e expurgo do que foi excluído | ficha 01-18; GM:1291 | — | — | BLOQUEADO | Decisão do dono sobre o prazo | B 01-18; E1 GMAPS-146 |

## 8. Dashboard e indicadores (OTIF, SLA, custo)

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Dashboard | DSH-01 Números reais no painel inicial | INV:109; `docs/MELHORIAS.md:35` | `/` | RPC `get_dashboard_metrics` | ERRADO | Sem dado, o painel mostra 92% no prazo, 36 h de coleta e "atrasadas = 10% das pendentes". Mostrar "sem dado" | A #12, A-02; C UI-Index-01; E3 MEL-2, INV-9, REL-1; `src/hooks/analytics/useDashboardMetrics.tsx:105-112` |
| Dashboard | DSH-02 OTIF do painel inicial correto | README:28; INV:109 | `/` | RPC `get_dashboard_metrics` | ERRADO | A RPC soma entregas excluídas e usa 100% quando não há base. Filtrar `deleted_at` (DDL) | A #23; G #23 (confirmado); CONS 4.1 |
| Dashboard | DSH-03 Painel OTIF por transportadora | README:31 | `/painel-otif` | `entregas` (filtra excluídas) | PARCIAL | **NOVO:** conta só `entregue` (esquece `finalizado`) e mede só prazo, não "In Full". Unificar com a fórmula de DSH-02; teste automático | `src/pages/PainelOTIF.tsx:76,118-131`; F OLD-1128-10; C UI-Demais-01 |
| Dashboard | DSH-04 Ver SLA por transportadora | README:31 | `/sla-dashboard`, `/painel-sla` | `performance_metrics`, `sla_alerts`, `carrier_rankings` | PARCIAL | `sla_alerts` não tem quem grave; o cron de `performance_metrics` está fora do repositório | B 09-03, 09-08; A O-09; G (sem produtor); `src/hooks/logistics/useSLAMetrics.tsx:10-18` |
| Dashboard | DSH-05 Definir metas de SLA | ficha 03-28 | `/painel-sla` | `useSLAMetas` | ERRADO | Diz "salvo" antes de gravar e sem conferir o resultado | B 03-28; A O-03, A-16; `src/pages/PainelSLA.tsx:241-245`; `src/hooks/sla/useSLAMetas.ts:85-110` |
| Dashboard | DSH-06 Metas do painel executivo configuráveis | não planejada (achado C) | `/dashboard-executivo` | — | PARCIAL | 95%, 1%, 5%, 48 h e 90% fixos no código; ler as metas de `useSLAMetas` | C UI-DashboardExecutivo-01; `src/pages/DashboardExecutivo.tsx:373-380` |
| Dashboard | DSH-07 Painel de custos logísticos | INV:40-42 | `/custos` | `useLogisticsCosts` (`entregas`) | IMPLEMENTADO | — | C UI-Demais-01; `src/hooks/logistics/useLogisticsCosts.tsx:52-67` |
| Dashboard | DSH-08 Criar alerta de custo | menu Financeiro (`AppSidebar.tsx:112`) | `/alertas-custo` | `alertas_custo` | ERRADO | O alerta salvo não é o configurado: tipo vira "global", nome e origem somem, o valor vai para "limite mensal" | C UI-AlertasCusto-01; CONS 4.1; `src/pages/AlertasCusto.tsx:169-185` |
| Dashboard | DSH-09 Disparar alerta de custo quando o limite estoura | idem | `/alertas-custo` | `notificacoes_custo` | PARCIAL | **NOVO:** a conta roda no navegador e só com a tela aberta. Levar para cron ou gatilho no servidor | `src/hooks/logistics/useCostAlerts.tsx:114,196,351`; `AlertasCusto.tsx:102` |
| Dashboard | DSH-10 Marcar alerta de custo como lido | A #34 (RN-RLS-01) | `/alertas-custo` | `notificacoes_custo` | ERRADO | Policy UPDATE para o dono e conferir `count` | A #34; G #34 |
| Dashboard | DSH-11 Economia por consolidação de frete | não planejada (achado C) | `/inteligencia-frete` | `useFreightIntelligence` | ERRADO | 30% fixo apresentado como dado; o botão "PDF Detalhado" não faz nada | C UI-InteligenciaFrete-01; B 03-18; `src/hooks/logistics/useFreightIntelligence.tsx:190-192`; `src/pages/InteligenciaFrete.tsx:721` |
| Dashboard | DSH-12 Analytics de entregas | README:28 | `/analytics` | `useAnalytics` | IMPLEMENTADO | — | C UI-Demais-01 |
| Dashboard | DSH-13 Distância percorrida real | `docs/PLANO_TRANSPORTADORAS_200_ETAPAS.md:1081` | `/analytics`, rastreio | `useTrackingAnalytics` | ERRADO | Pedido Lalamove grava coordenada 0,0 e o cálculo não descarta | A #30; `src/hooks/logistics/useLalamoveOrders.tsx:72-73`; `src/hooks/logistics/useTrackingAnalytics.tsx:57-83` |
| Dashboard | DSH-14 Relatórios customizáveis | README:29 | `/relatorios` | `useDrillDown` | IMPLEMENTADO | — | C UI-Demais-01 |
| Dashboard | DSH-15 Relatórios agendados por e-mail | PM26:43 | `/relatorios` | edge `scheduled-reports` + cron 105 | IMPLEMENTADO | Pedir confirmação antes de excluir agendamento | B 06-03; D F39; E3 3.5; E1 UX-072 (`ScheduledReportsManager.tsx:339`) |
| Dashboard | DSH-16 Relatório em PDF | menu Cadastros (`AppSidebar.tsx:174`) | `/relatorio-pdf` | — | IMPLEMENTADO | — | C UI-Demais-01 |
| Dashboard | DSH-17 Exportar dados (CSV/JSON) | README:39 | `/exportacao` | `useExport` | IMPLEMENTADO | Carregar as bibliotecas de PDF e planilha só quando usadas | C UI-Demais-01; E3 FRONT-163 |
| Dashboard | DSH-18 Prazo da Rodonaves no calendário | PM26:26 | `/calendario` | `useLogisticsCalendar` | BLOQUEADO | Decisão do dono; gravar o prazo em `previsao_entrega` | B 01-17; E3 2.3 |
| Dashboard | DSH-19 Painéis atualizam sozinhos (tempo real) | INV:29,109; README:38 | `/`, `/coletas` | realtime de `entregas`; coletas por consulta a cada 60 s | PARCIAL | `coletas` fora da publicação realtime (decisão do dono) | B 09-04; A O-21; E3 INV-1, REL-4; G (realtime) |
| Dashboard | DSH-20 Indicadores sem número fixo (KPIs do mapa, executivo, OTIF de coletas, estatísticas, gráficos) | fichas 03-05, 03-15, 03-17, 03-26, 03-30 | `/`, `/dashboard-executivo` | — | IMPLEMENTADO | — | B 03-05, 03-15, 03-17, 03-26, 03-30 |
| Dashboard | DSH-21 Gráfico de volume por hora | não planejada | `/` (widget do mapa) | — | ERRADO | Só 7 horas têm faixa própria; o resto cai em 23 h ou 12 h | C UI-Index-05; `src/components/dashboard/LogisticsMapWidget.tsx:99-119` |
| Dashboard | DSH-22 Status de sinal e GPS no HUD | não planejada | `/` | — | ERRADO | Textos fixos ("SIGNAL: NOMINAL") | C UI-Index-08; `src/components/dashboard/CinematicHUD.tsx:35-64` |

## 9. Analytics e IA (previsão de atraso, assistente, Nexus, auto-cura, zonas de risco, clima)

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| IA | ANA-01 Previsão automática de atraso (a cada 30 min) | INV:58; README:30 | `/` (painel de previsão), `/central-rastreamento` | cron 99 → `predict-delays-scheduled` → `predict-delays`; `ai_delay_predictions` | ERRADO | Nunca rodou: o cron leva 401 "Conflicting API keys" (manda chave pública e uma `service_role_key` de outro projeto). Usar `x-internal-secret` e trocar a chave errada do vault | G DB-NEW-01, DB-NEW-08; CONS 4.3 |
| IA | ANA-02 Previsão de atraso sob demanda | INV:58 | `/rastreamento/:id`, `/central-rastreamento` | edge `predict-delays` | PARCIAL | Sem checagem de quem chama: `force:true` gasta IA e repete WhatsApp sem deduplicar. Funcionamento ao vivo NÃO VERIFICADO (0 previsões gravadas) | D F33, EDGE-predict-delays-01/02; B 06-08; `supabase/functions/predict-delays/index.ts:41,356-382` |
| IA | ANA-03 Clima entra na previsão de atraso | ficha 03-25; GM:1069 | — | `_shared/weather.ts` (OpenWeather) | BLOQUEADO | Chave OpenWeather real (hoje é de exemplo) | B 03-25; E1 GMAPS-119 |
| IA | ANA-04 Assistente de IA (conversa) | INV:56,114 | botão no menu | edge `ai-logistics-assistant` | IMPLEMENTADO | Nome do modelo e chave Google NÃO VERIFICADOS; o doc diz "Gemini 2.0" e o código usa outro | D F03; E3 FRONT-006, INV-3; `src/components/ai/AIAssistant.tsx:100-104` |
| IA | ANA-05 Clima no assistente | ficha 03-24 | idem | `getWeatherForRoutes` | BLOQUEADO | Chave OpenWeather real | B 03-24 |
| IA | ANA-06 Recomendar transportadora por custo-benefício | INV:57 | `/cotacao-frete` | edge `smart-carrier-selection` | ERRADO | Lê `valor_total`, que não existe: a nota de preço vira inválida. Ler `preco_por_kg`/`taxa_fixa` e criar teste | A #13; CONS 4.1; F OLD-1128-10; `supabase/functions/smart-carrier-selection/index.ts:176-181` |
| IA | ANA-07 Recomendações do widget inteligente do painel | ficha 03-23 | `/` | `useLogisticsIntelligence` | ERRADO | "Box 12", "12% Curitiba", "45% Nordeste" fixos. Calcular de dado real ou esconder | A #11; B 03-23; C UI-Index-02; `src/hooks/logistics/useLogisticsIntelligence.tsx:47,58,68` |
| IA | ANA-08 Acurácia das previsões, meta e resumo semanal | INT:64 | `/painel-sla` | `accuracy-meta-monitor`, `accuracy-weekly-digest` (crons) | PARCIAL | Monitor sem checagem de quem chama e devolvendo erro interno; tudo vazio enquanto ANA-01 não roda | D F01, F02; G DB-NEW-01 |
| IA | ANA-09 Causa raiz e ROI das ações contra atraso | não planejada | `/painel-sla` (`RootCausePanel`, `MitigationROIPanel`) | `useRootCauseAnalysis`, `useMitigationActions` | NÃO VERIFICADO | Nenhum anexo auditou; os dados dependem das previsões, que estão em 0 | montados em `src/pages/PainelSLA.tsx` (grep) |
| IA | ANA-10 Simulador e previsão de custo de frete | INV:42 | `/inteligencia-frete` | `src/lib/freightForecast` | IMPLEMENTADO | — | E3 PRD-4 |
| IA | ANA-11 Assistente de negociação de frete | ficha 03-10 | `/cotacao-multicanal` | `NegotiationAssistant` | PARCIAL | Botões "Argumentos" e "Aceitar Oferta" sem ação | B 03-10, 04-05; `src/components/freight/NegotiationAssistant.tsx:66,69` |
| IA | ANA-12 Ler comprovante por OCR | RN:8-9; ficha 03-11 | upload de comprovante, `/config-frete` | edge `ocr-receipt-processor` | NÃO INICIADO | Só há esqueleto que responde "não implementado"; e a edge baixa qualquer arquivo do bucket sem checar quem chama | D F32, EDGE-ocr-receipt-processor-01/02; B 03-11, `_linha-de-base`; `supabase/functions/ocr-receipt-processor/index.ts:46-68` |
| IA | ANA-13 Zonas de risco por clima | GM:1021; ficha 05-09 | `/mapa-rotas` | cron 111 → `sync-risk-zones` → `risk_zones` | BLOQUEADO | Chave OpenWeather real; pôr a edge no `config.toml`; investigar o erro 500 "[object Object]" das :37. Tabela nunca recebeu linha | B 05-09; D F43; E1 GMAPS-113; G DB-NEW-02, DB-NEW-03 |
| Nexus | ANA-14 Auto-cura de dados (Nexus) | INT:66 | botão em `RealtimeStatus` + cron 110 diário | edge `nexus-auto-healing` | ERRADO | Inventa data de entrega (`data_entrega_efetiva = updated_at`) e grava saúde "operational" fixa; sem checagem de quem chama. Desligar o cron 110 até corrigir | B 02-06, 06-06, 10-08; D F28; A #27; G (job 110 ativo); CONS 4.2; `supabase/functions/nexus-auto-healing/index.ts:37-43,76-82` |
| Nexus | ANA-15 Log tático do Nexus | A #22 | — | `nexus_tactical_logs` | ERRADO | O monitor grava `module`/`level`, colunas que não existem; o erro não é conferido | A #22, A-04; G #22; `supabase/functions/db-regression-monitor/index.ts:83-89` |
| Nexus | ANA-16 Executar protocolo Nexus no veículo | INT:66 | `/` (dossiê da anomalia) | edge `execute-protocol` → RPC `execute_nexus_protocol` | ERRADO | A tela diz "executado com sucesso"; o servidor só registra. Integrar de verdade ou tirar o botão | C UI-Index-06; D F12; `LogisticsMapWidget.tsx:1063-1082` |
| Nexus | ANA-17 Nexus Score do usuário | RD:42-43 | `/` (widget) | `nexus_score` | ERRADO | Quem não tem nota vê 85. Tirar a reserva e definir quem calcula a nota | C UI-Index-03; `src/hooks/gamification/useGamification.ts:271` |
| Nexus | ANA-18 Autorizar otimização por biometria | ficha 03-07; ficha 01-16 | `/` (widget) | WebAuthn | ERRADO | A "autorização" só muda um estado na tela. Ligar a uma ação real ou tirar | A #40; B 03-07; `src/components/dashboard/IntelligentLogisticsWidget.tsx:296-300` |
| Nexus | ANA-19 Telemetria biométrica do motorista (BIOSYNC) | GM:667 | `/mapa-rotas`, `/` | edge `ingest-biosync`; `bio_sync_telemetry` | INICIADO-ABANDONADO | Ninguém envia dados à edge; o alerta crítico vai para o Bitrix (que sai). Decidir se o recurso continua | D F19; F OLD-QA-A09; C UI-MapaRotas-03; `supabase/functions/ingest-biosync/index.ts:140` |

## 10. Mapas

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Mapas | MAP-01 Ver entregas no mapa sem token pago | INV:77; ficha 05-08 | `/mapa-rotas`, `/` | MapLibre + estilos CARTO/ESRI | IMPLEMENTADO | — | B 05-08; E1 GMAPS-006; `src/lib/mapStyles.ts:14-27` |
| Mapas | MAP-02 Pino no endereço certo (sem pino falso) | GM:421 | `/mapa-rotas` | `useDeliveryRoutes` | ERRADO | Entrega sem coordenada vira pino no centro do estado. Não desenhar e listar as sem endereço | A #46; C UI-MapaRotas-04; `src/hooks/logistics/useDeliveryRoutes.tsx:195-204` |
| Mapas | MAP-03 Transformar endereço em coordenada | INT:61 | `/mapa-rotas` | edge `geocode-address` | PARCIAL | Sem checagem de quem chama e sem limite; confiança fixa 0,4; roda no navegador a cada abertura do mapa (fazer uma vez e guardar) | D F14, EDGE-geocode-address-01; A #45; E1 GMAPS-030; `useDeliveryRoutes.tsx:207-230` |
| Mapas | MAP-04 Anomalias e "último sync" reais no mapa de rotas | GM:667 | `/mapa-rotas` | — | ERRADO | Anomalia em todo 5º ponto; "último sync" é a hora em que a tela abriu | A #19, #43; B 03-13, 03-22; C UI-MapaRotas-01/02; `src/pages/MapaRotas.tsx:76,290-292` |
| Mapas | MAP-05 Trânsito no mapa | GM:463 | `/mapa-rotas` | — | ERRADO | O estilo usado não tem camada de trânsito: esconder o botão ou contratar provedor | A #47; E1 GMAPS-045; `src/components/map/MapboxMap.tsx:245-262` |
| Mapas | MAP-06 Camada de clima no mapa | GM:1013 | `/mapa-rotas` | — | ERRADO | Desenha um retângulo fixo entre SP e RJ como "clima". Trocar pelas zonas reais (ANA-13) | E1 GMAPS-112; `MapboxMap.tsx:272-293` |
| Mapas | MAP-07 Mapa de calor | GM:1103 | `/` | — | INICIADO-ABANDONADO | Camada pronta sem botão para ligar | A S2-04; E1 GMAPS-123; `LogisticsMapWidget.tsx:81` |
| Mapas | MAP-08 Otimizar e roteirizar rotas | INV:77 ("não há roteirização"); ficha 01-16 | `/` (botão "Otimizar") | — | BLOQUEADO | Decisão de custo do provedor | B 01-16; C UI-Index-04; `LogisticsMapWidget.tsx:271-276` |
| Mapas | MAP-09 Trocar provedor de mapa (Google/Mapbox/MapLibre) e medir custo | GM:100-257 | — | `src/lib/maps/`, `map_provider_settings`, `map_usage_events` | BLOQUEADO | Conta Google Cloud e teto de custo do dono (91 etapas bloqueadas e 42 não iniciadas no plano) | E1 GMAPS-001–020; CONS §2 |
| Mapas | MAP-10 Cadastrar pontos de origem (centros de distribuição) | GM:267 | — | `locais_operacao` | NÃO INICIADO | Hoje a origem é fixa no centro de SP | E1 GMAPS-021; `src/lib/centroDistribuicao.ts:17` |
| Mapas | MAP-11 Coordenadas em clientes, fornecedores e coletas | GM:275-307 | — | colunas de latitude/longitude | NÃO INICIADO | Migration e geocodificação no cadastro | E1 GMAPS-022–026 |
| Mapas | MAP-12 Ajustar o local arrastando o pino | GM:357 | — | geocodificação reversa | NÃO INICIADO | — | E1 GMAPS-032 |
| Mapas | MAP-13 Preencher endereço pelo CEP | GM:150, GM:405 | painéis do Melhor Envio | ViaCEP chamado do navegador | ERRADO | A CSP não libera `viacep.com.br`. Liberar ou usar o ViaCEP que o servidor já consulta | A #20, A-27; E1 GMAPS-007; `src/components/melhorenvio/MECepAutoFill.tsx:27`; `index.html:6` |
| Mapas | MAP-14 Ver o motorista Lalamove no mapa | PM26:32 | `/rastreamento-motorista` | edge `lalamove-tracking` | PARCIAL | Edge sem checagem de quem chama e devolvendo erro do parceiro | E3 2.6; D F21; `supabase/functions/lalamove-tracking/index.ts:181-185` |
| Mapas | MAP-15 Rastreio em tempo real com balão seguro e dados reais | GM:471, GM:1283 | `/rastreamento/:id` | — | ERRADO | Destino, status e número entram sem escape no balão (injeção de HTML); rumo 45° e "LIVE_STATUS: NOMINAL" fixos | A #2, A-08; B 03-21; C UI-RastreamentoRealTime-01/03; E1 GMAPS-046/145; `src/pages/RastreamentoRealTime.tsx:139,142,164,172`; `src/components/map/mapboxMarkers.ts:104-105,117` |
| Mapas | MAP-16 Compartilhar link ou QR de rastreio com o cliente | INV:35 | `/rastreamento/:id` → `/rastrear` | RPC `get_public_tracking` | ERRADO | O link sai com `?id=` e a página pública lê `?code=`: o cliente vê página vazia | C UI-RastreamentoRealTime-02; G (busca por código/NF/número); CONS 4.2; `RastreamentoRealTime.tsx:336,348,356`; `src/pages/RastreamentoPublico.tsx:133` |
| Mapas | MAP-17 Mapa e previsão de chegada na página pública | GM:923 | `/rastrear` | — | PARCIAL | Só status e data prevista; sem mapa nem ETA | E1 GMAPS-101 |
| Mapas | MAP-18 Mapa de cobertura (quem atende este CEP) | GM:873 | `NexusCoverageMap` | — | PARCIAL | Responde por estado, não por CEP | E1 GMAPS-095; B 03-09 |
| Mapas | MAP-19 Marcadores clicáveis e link direto para a entrega | fichas 04-07, 04-08 | `/mapa-rotas`, `/central-rastreamento` | — | IMPLEMENTADO | — | B 04-07, 04-08 |

## 11. Gamificação (XP, moedas, ranking, conquistas, loja)

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Gamificação | GAM-01 Ganhar XP pelo trabalho (coleta finalizada, entrega entregue, frete interno) | INV:46; README:21 | automático | gatilhos `*_xp_trigger` (apagados) | ERRADO | **NOVO:** os gatilhos foram apagados em 2026-08-31 e o aviso de frete interno ainda promete "+XP". Recriar no servidor com o dono certo do XP | `supabase/migrations/20260831120100_drop_legacy_objects_d2.sql:3-8`; `supabase/migrations/20261118220000_fix_notif_type_enum_cast.sql:65`; A #36; G #36 |
| Gamificação | GAM-02 XP e moedas só pelo servidor (sem fraude) | RN:26; ficha 02-13 | — | RPC `add_user_xp` | ERRADO | Qualquer logado credita qualquer valor a qualquer conta. Tirar EXECUTE de `authenticated` ou checar `auth.uid()` e teto (DDL) | A #1; B 02-13; C UI-LojaRecompensas-01; E3 3.4; G #1; CONS S4; `src/hooks/gamification/useGamification.ts:184-192` |
| Gamificação | GAM-03 Subir de nível | INV:46 | `/conquistas`, aviso de nível | `add_user_xp` (nível = raiz(XP/100)+1; 50 moedas por nível) | PARCIAL | A regra existe, mas só é alimentada pelo tour de boas-vindas (GAM-01) | `supabase/migrations/20251220122236_gamification_triggers.sql:32,47-49`; `src/hooks/ui/useOnboarding.tsx:148` |
| Gamificação | GAM-04 Ganhar conquista por desempenho | INV:46; README:22 | `/conquistas` | `user_achievements` | NÃO INICIADO | **NOVO:** só o onboarding desbloqueia. Criar regras de conquista no servidor; INSERT em `user_achievements` só pelo servidor (hoje forjável) | `useOnboarding.tsx:163,173`; `useGamification.ts:246-251`; G 1128-07/26 |
| Gamificação | GAM-05 Ver minhas conquistas | README:22 | `/conquistas` | `achievements`, `user_achievements` | IMPLEMENTADO | — | C UI-Demais-01; B 08-02, 08-06 |
| Gamificação | GAM-06 Ver ranking geral | INV:48; README:23 | `/ranking` | RPC `get_leaderboard`, `user_levels` | IMPLEMENTADO | Só tem valor depois de GAM-01 e GAM-02 | C UI-Demais-01; B 08-02 |
| Gamificação | GAM-07 Ver ranking da semana ou do mês | ficha 02-08 | `/ranking` | `get_leaderboard(period_filter)` | ERRADO | A RPC ignora o período e a tela ordena por XP total. Somar XP por período (exige histórico de XP) | A #39; B 02-08; G #39; `src/pages/Ranking.tsx:69-71,136-141` |
| Gamificação | GAM-08 Sequência de dias (streak) | README:25; ficha 08-01 | painel e perfil | RPC `update_user_streak()` | IMPLEMENTADO | Tirar comentário velho; incluir a RPC nos tipos gerados | B 08-01; G (existe no banco); `src/services/authService.ts:49`; `useGamification.ts:19-26` |
| Gamificação | GAM-09 Resgatar prêmio na loja | INV:47; PM26:42 | `/loja` | RPC `purchase_reward`; `reward_items`, `reward_purchases` | PARCIAL | A troca funciona, mas as moedas são forjáveis (GAM-02); RPC fora dos tipos gerados | B 08-04; E3 3.4, INV-4; G; `src/pages/LojaRecompensas.tsx:177` |
| Gamificação | GAM-10 Cadastrar prêmios e dar baixa no resgate (admin) | implícito em INV:47 | — | `reward_items` (só leitura no app) | NÃO INICIADO | **NOVO:** tela de admin para catálogo, estoque e entrega do prêmio | `useGamification.ts:149`; `LojaRecompensas.tsx:137` |
| Gamificação | GAM-11 Aviso de conquista e de nível | ficha 08-07 | global | `AchievementNotification` | IMPLEMENTADO | — | B 08-07 |

## 12. Notificações (no app, push, e-mail, WhatsApp)

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Notificações | NOT-01 Central de notificações (ver, marcar como lida) | RD:22 (`notification_type`) | `/notificacoes`, sino | `notifications` + gatilhos `notify_*` | IMPLEMENTADO | — | C UI-Demais-01; `src/pages/Notificacoes.tsx:82-100` |
| Notificações | NOT-02 Excluir notificação com confirmação | UX:272 | `/notificacoes` | `notifications` | ERRADO | Apaga de vez em 1 clique. Confirmar e usar exclusão lógica | A #52; E1 UX-072; `Notificacoes.tsx:117,143,316` |
| Notificações | NOT-03 Notificação que ninguém forja | — (achado 11-28 1128-07/26) | — | policy INSERT `notifications` | ERRADO | Qualquer logado cria notificação para qualquer usuário. INSERT só pelo servidor | G 1128-07/26; CONS S10 |
| Notificações | NOT-04 Respeitar minhas preferências de notificação | ficha 06-07; RN:19-21 | `/configuracoes` | `user_notification_preferences` | PARCIAL | Os gatilhos `notify_*` ignoram as preferências; o filtro é só na exibição | B 06-07; `src/components/notifications/UserNotificationCenter.tsx:49-59` |
| Notificações | NOT-05 Push no celular | ficha 05-06 | `/notificacoes` (cartão de push) | edge `push-send`, `push_subscriptions` | PARCIAL | Nenhum evento do servidor manda push (só "teste para mim"); conferir VAPID e o 401 previsto | A O-01, M-09; B 05-06; D F35; `src/hooks/notifications/usePushNotifications.tsx:232` |
| Notificações | NOT-06 E-mail transacional | INV:76; PM26:39 | — | edge `resend-email` | IMPLEMENTADO | Chave Resend NÃO VERIFICADA | B 05-07; D F36 |
| Notificações | NOT-07 WhatsApp ao cliente quando o status muda | INV:62,75; PM26:33 | automático | gatilho → `notify-client-status` → `whatsapp-notification` (Evolution) | ERRADO | O gatilho chama sem `Authorization` e a edge não está no `config.toml` (provável 401); credencial Evolution ausente (bloqueio do dono) | B 05-05; D F31, EDGE-notify-client-status-01/02; E1 GMAPS-107; G (sem tráfego para confirmar); CONS 4.3 |
| Notificações | NOT-08 WhatsApp de alerta de atraso para a equipe | RN:22; INV:62 | automático | `predict-delays` → `whatsapp-notification` | ERRADO | Depende de ANA-01 (nunca roda); deduplicar | G DB-NEW-01; D EDGE-predict-delays-02 |
| Notificações | NOT-09 Enviar WhatsApp avulso pela tela | PM26:33 (`useWhatsAppNotification`) | sem tela | `whatsapp-notification` (`send_custom`), `evolution-whatsapp` | INICIADO-ABANDONADO | Hooks sem tela; a ação aceita qualquer texto para qualquer número de qualquer logado (restringir a admin); duas edges para o mesmo provedor | A M-01; C UI-Morto-07; D F11, F46; E3 2.7; CONS S11; `supabase/functions/whatsapp-notification/index.ts:271-285` |
| Notificações | NOT-10 Alerta de SLA estourado | README:31; ficha 09-03 | sino; ajustes no cabeçalho | `sla_alerts`; `useSLANotifications` | ERRADO | Usa status `cancelada` (não existe) e esquece `finalizado`; ninguém grava `sla_alerts`; `useSLAAlerts` sem uso | A #37, A-30, O-09; C UI-Morto-01; `src/hooks/logistics/useSLANotifications.tsx:213,247` |

## 13. Regras de negócio automáticas

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Regras | REG-01 Criar regra "se o status mudar, então avisar" | INV:62; ficha 06-01 | `/automacao-regras` | `business_rules`; motor no navegador + `fn_regras_executar` no servidor | PARCIAL | No navegador só dispara nas telas que chamam o gatilho; consolidar no servidor | B 06-01; C UI-AutomacaoRegras-01; E3 INV-5; `src/hooks/logistics/useRuleTriggers.ts:11-35` |
| Regras | REG-02 Regra ao criar ou alterar registro | ficha 06-01 | `/automacao-regras` | migration `20261203180000` | ERRADO | O servidor já suporta, mas a tela esconde as opções dizendo que "nunca disparam" | A #80; `src/hooks/logistics/useBusinessRules.tsx:105-116`; `supabase/migrations/20261203180000_motor_regras_servidor.sql:6-20,170` |
| Regras | REG-03 Ação "enviar e-mail" | INV:62 | `/automacao-regras` | `resend-email` | ERRADO | Chamada do navegador leva 401 sempre; disparar pelo servidor | D EDGE-resend-email-01; CONS 4.3; `src/hooks/logistics/useBusinessRuleEngine.tsx:31` |
| Regras | REG-04 Ações de XP, moedas e WhatsApp nas regras | 11-28 #18, #63 | `/automacao-regras` | motor do servidor aceita só notificação e alerta | PARCIAL | Implementar no servidor ou tirar das opções; normalizar operadores gravados (`equal` → `equals`) | F OLD-1128-14; G (7 regras); `20261203180000_motor_regras_servidor.sql:73-91,184,219` |
| Regras | REG-05 Avisar o sistema do cliente por webhook quando o status muda | INV:63; ficha 06-02 | `/webhooks` (admin) | gatilho `fn_webhook_status_alterado` → `webhook-status` | IMPLEMENTADO | Sem reenvio de falha; confirmar antes de excluir webhook | B 06-02; D F45, EDGE-webhook-status-01; E1 UX-072 (`WebhookManager.tsx:141`) |
| Regras | REG-06 Webhooks por transportadora | ficha 06-02 | `/transportadoras` (aba) | `freight_webhooks` | INICIADO-ABANDONADO | Cadastro sem disparador e `secret_key` nunca conferido; criar disparador ou tirar a aba | A #79, A-22; C UI-Transportadoras-01; G #79 |
| Regras | REG-07 Validar transição de status (máquina de estados) | RD:13-25; ficha 09-05 | Kanban, coletas, entregas | gatilhos `a_valida_transicao_*`; `src/lib/statusTransitions.ts` | IMPLEMENTADO | Não existe status de cancelamento para entrega nem coleta (decisão do dono); o contexto gerado diz que não há mapa | B 09-05; A #66; G (enums); `src/lib/statusTransitions.ts:15-39` |
| Regras | REG-08 Status vindo da transportadora mapeado certo | ficha 05-11 | automático | `carrier-webhook-receiver`; `rodonaves-api` | ERRADO | "Saiu para entrega" vira `entregue`; NF recusada na RTE vira `em_transito` | CONS 4.2; A #9; `supabase/functions/carrier-webhook-receiver/index.ts:20-24,426-458`; `supabase/functions/rodonaves-api/index.ts:177-185` |
| Regras | REG-09 Exclusão lógica (nada some de verdade) | INV:85; RD:29-31 | todas | `deleted_at`; checagem na CI | PARCIAL | Ainda há exclusão física em conciliações, tabelas de frete, rotas, alertas de custo, regras, cotações, ADR e notificações | B 09-06; C UI-ConciliacaoFinanceira-02 e "Checar no banco"; `src/hooks/logistics/useConciliacao.tsx:413-416`; `src/pages/AdminADR.tsx:100-104` |
| Regras | REG-10 Lixeira para restaurar o que foi excluído | INV:85; `docs/SOFT_DELETE_POLICY.md:66` | sem tela | `useBulkActions.bulkRestore` (sem tela) | ERRADO | As telas dizem "movido para a lixeira" e não há lixeira; criar a tela com `bulkRestore` | A #32, A-18, A-21, M-13; B 01-03; C UI-AuditTrail-02; `src/pages/Clientes.tsx:289,305` |
| Regras | REG-11 Apagar de vez o que está na lixeira | ficha 01-18 | — | — | BLOQUEADO | Decisão do dono | B 01-18 |
| Regras | REG-12 Aviso de edição simultânea | RD:32-38; ficha 01-05 | entregas, coletas, transportadoras | coluna `version` + `assertAtualizou` | PARCIAL | Faltam conciliação, cotações e logística reversa; `entregas` soma +2 por gravação (dois gatilhos) | B 01-05; E1 UX-181; A O-29; G VAL-12-02-A |
| Regras | REG-13 Cálculo de frete por tabela (peso × preço + taxa) | INV:40 | `/cotacao-frete` | `useFreightQuotation` | IMPLEMENTADO | O erro está só na edge de recomendação (ANA-06) | A #13; `src/hooks/logistics/useFreightQuotation.tsx:154-158` |
| Regras | REG-14 Ler "R$ 1.500" certo no servidor | 11-28 #67 | — | `_shared/number.ts` | ERRADO | O servidor grava R$ 1,50; tratar o ponto de milhar | F OLD-1128-01; CONS 4.1; `supabase/functions/_shared/number.ts:18-19` |
| Regras | REG-15 Contas de dinheiro sem erro de centavo | `docs/adr/0001-strict-ts-financial-integrity.md:9` | conciliação, edges | Decimal.js | PARCIAL | Usar Decimal na conciliação e nas edges | F OLD-ADR-0001 |
| Regras | REG-16 Banco impede valor negativo ou inconsistente | INV:86 | — | CHECK e gatilhos | NÃO VERIFICADO | Depende do banco (ver "Checar no banco") | — |
| Regras | REG-17 Teste automático de frete, OTIF e XP | 11-28 #72 | CI | — | NÃO INICIADO | Criar os testes de regra | F OLD-1128-10 |

## 14. Configurações e preferências

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Configurações | CFG-01 Tema claro, escuro ou do sistema | INV:98; PM26:74 | `/configuracoes` | `useUserPreferences` | IMPLEMENTADO | Contraste NÃO VERIFICADO em navegador | `src/features/preferences/hooks/useUserPreferences.ts:112-113`; E3 5.3 |
| Configurações | CFG-02 Densidade compacta ou confortável | INV:98; ficha 10-10 | `/configuracoes` | `densityTokens` | PARCIAL | Vale no conteúdo e nas tabelas, não no menu (E3 INV-8 diz "não iniciado": desmentido pelo código) | B 10-10; E1 UX-190; `useUserPreferences.ts:67-72` |
| Configurações | CFG-03 Tamanho da fonte | UX:423 | `/configuracoes` | variável `--font-scale` | ERRADO | Gravada e nenhum CSS lê | E1 UX-187; `useUserPreferences.ts:92-101` |
| Configurações | CFG-04 Reduzir movimento | UX:331 | `/configuracoes` | classe `reduced-motion` | PARCIAL | Corta animação CSS, não a do framer-motion; não lê a preferência do sistema | A #56; E1 UX-119/189 |
| Configurações | CFG-05 Preferências valem em qualquer computador | UX:427-429 | — | hoje no navegador | NÃO INICIADO | Gravar por usuário no banco | E1 UX-191–193; `useUserPreferences.ts:26` |
| Configurações | CFG-06 Ligar e desligar recursos (feature flags) | ficha 06-04 | `/configuracoes` | `feature_flags` | IMPLEMENTADO | Corrigir o doc que cita flags `VITE_ENABLE_*` que não existem mais | B 06-04; A #68, A-10; `src/pages/Configuracoes.tsx:384` |
| Configurações | CFG-07 Status real das integrações | menu Configurações | `/configuracoes` | `useIntegrationValidation` | ERRADO | Supabase sempre "conectado"; teste Rodonaves sempre erro; 404 conta como online | C UI-Configuracoes-03; CONS 4.3; `Configuracoes.tsx:90`; `src/hooks/security/useIntegrationValidation.tsx:78` |
| Configurações | CFG-08 Salvar configurações | ficha 04-02 | `/configuracoes` | gravação automática | PARCIAL | Já grava ao alternar; o botão só diz "salvo". Tirar o botão ou deixá-lo honesto | B 04-02; C UI-Configuracoes-01; `Configuracoes.tsx:64-76` |
| Configurações | CFG-09 Integração n8n | ficha 01-06 | `/configuracoes` (cartão) | — | BLOQUEADO | Decidir construir ou tirar o cartão | B 01-06; C UI-Configuracoes-04; D D04 |
| Configurações | CFG-10 Idioma inglês e espanhol | ficha 01-08 | — | i18n carregado sem uso | BLOQUEADO | Decidir adotar ou remover | B 01-08; E3 FRONT-165; A M-12 |
| Configurações | CFG-11 Editar perfil (nome e foto) | ficha 04-03 | `/perfil` | `profiles`, bucket `avatars` | IMPLEMENTADO | — | `Profile.tsx:76-79,121-128` |
| Configurações | CFG-12 Salvar telefone no perfil | ficha 04-03 | `/perfil` | `profiles` | ERRADO | Campo editável que nunca é gravado | A O-04, A-17; B 04-03; `Profile.tsx:43,76-79,225-229` |
| Configurações | CFG-13 Atalhos de teclado e ajuda | INV:94; PM26:71; ficha 01-15 | global | `GLOBAL_SHORTCUTS` | IMPLEMENTADO | Ver CFG-14 | B 01-15; E1 UX-133 |
| Configurações | CFG-14 Atalhos sem efeito colateral | UX:213, UX:350 | global | — | ERRADO | Alt+← volta duas telas; Alt+N troca de tela no meio da digitação | A #49, #60; E1 UX-023, UX-132 |
| Configurações | CFG-15 Uma busca global que acha telas e abre o registro | INV:94; UX:349,353-354 | Ctrl+K | `GlobalSearch` + `SearchCommand` | ERRADO | Duas buscas abrem juntas; só 14 de 59 telas; `?highlight=` ninguém lê; sem filtro de papel | A #59, #61; C UI-Rotas-05/06; E1 UX-131, UX-135/136 |
| Configurações | CFG-16 Tour de boas-vindas para usuário novo | PM26:76 | global (`OnboardingWizard`) | `user_onboarding` | ERRADO | Usuário novo é dado como "concluído" e não vê o tour; dispensar não é lembrado | A #53; E1 UX-101/102; `src/hooks/ui/useOnboarding.tsx:231,244-246` |
| Configurações | CFG-17 Som de confirmação de sucesso e erro | INV:99 | conferência de coleta, box, expedição | `useAudioFeedback` | IMPLEMENTADO | — | consumidores: `src/components/coletas/PickupConference.tsx`, `src/components/box/BoxDetailModal.tsx`, `src/components/shipping/ExpeditionDetailsDialog.tsx` (grep) |

## 15. PWA e offline

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| PWA | PWA-01 Instalar o app no celular | INV:18,118; README:41 | navegador | manifesto do `vite-plugin-pwa` | ERRADO | O manifesto aponta ícones PNG que não existem; três cores de tema diferentes | E3 FRONT-169, REL-2; CONS 4.3; `vite.config.ts:84-101` |
| PWA | PWA-02 Convite para instalar na hora certa | UX:338 | global (`InstallPrompt`) | — | PARCIAL | Lembra a dispensa; não espera o usuário usar o app antes de convidar | E1 UX-126; `src/components/pwa/InstallPrompt.tsx:25-30` |
| PWA | PWA-03 Atualizar versão sem perder o que foi digitado | UX:337 | global (`UpdatePrompt`) | service worker | ERRADO | Atualiza e recarrega sozinho. Trocar `autoUpdate` por aviso com botão | A #58; E1 UX-125; `vite.config.ts:71`; `src/components/pwa/UpdatePrompt.tsx:16-20` |
| PWA | PWA-04 Abrir o app sem rede (casca em cache) | INV:118; ficha 01-12 | — | workbox (precache) | IMPLEMENTADO | Build NÃO VERIFICADO | B 01-12 |
| PWA | PWA-05 Consultar dados sem internet | INV:18; PM26:59 | — | workbox `runtimeCaching` (ausente) | NÃO INICIADO | Configurar cache das leituras de API | E3 4.5; `docs/PLANO_MELHORIAS_2026.md:59-63`; `vite.config.ts` sem `runtimeCaching` |
| PWA | PWA-06 Ação feita sem sinal é enviada depois | 11-28 #69 | — | `useOfflineSync` (sem uso) | INICIADO-ABANDONADO | Ligar a fila offline às telas de campo (conferência, ocorrência) | F OLD-1128-15; `src/hooks/common/useOnlineStatus.tsx:100` |
| PWA | PWA-07 Aviso de offline útil | UX:335 | global (`OfflineBanner`) | — | PARCIAL | Dizer o que funciona e o que não funciona sem rede | E1 UX-123; `src/components/common/OfflineBanner.tsx:7` |
| PWA | PWA-08 Tabelas usáveis no celular | PM26:64; ficha 01-09 | listas | `ResponsiveTable` (sem uso) | ERRADO | O plano marca ✅ e o componente não é usado em lugar nenhum | B 01-09; A S2-07; E3 5.1 |
| PWA | PWA-09 Arrastar o mapa no celular sem voltar de tela | UX:382-389 | celular | `useTouchGestures` | INICIADO-ABANDONADO | Marcar os mapas com `data-no-swipe` | A S2-08; E1 UX-158–165 |

## 16. Observabilidade (health, SLO, monitores)

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Observabilidade | OBS-01 Ser avisado se o site cair (monitor externo) | fichas 01-21, 10-01 | — | edge `health` (pronta) | BLOQUEADO | Contratar e ligar monitor externo (custo); corrigir `SLO.md:11` (cron 55 removido) | B 01-21, 10-01; D F16; A O-12 |
| Observabilidade | OBS-02 Sonda de saúde a cada 5 min | ficha 07-13 | `/` (widget de saúde) | `health-probe` → `system_heartbeat` | PARCIAL | A sonda funciona, mas a auto-cura sobrescreve com "operational" fixo (ANA-14) | B 07-13; D F18; F OLD-1128-19; `nexus-auto-healing/index.ts:76-82` |
| Observabilidade | OBS-03 Saúde do sistema na tela | INT:34 | `/`, barra de status, painel de alertas | edge `health-check` | IMPLEMENTADO | — | D F17; B 03-04, 03-08 |
| Observabilidade | OBS-04 Saúde de cada serviço no cabeçalho (SystemPulse) | ficha 03-03 | cabeçalho | `useNexusHealth` | ERRADO | Os 4 serviços (inclusive "Motor de IA") mostram a mesma latência do banco | A #44, A-14; B 03-03; `src/components/layout/SystemPulse.tsx:41-59` |
| Observabilidade | OBS-05 Painel de saúde do banco | P10:32,34,36 | `/admin/db-health` | `db-health-snapshot` (cron 1 h), RPCs `*_fast` | IMPLEMENTADO | — | E3 PER-2, PER-3; D F08; C UI-Demais-01 |
| Observabilidade | OBS-06 Relatório semanal de saúde do banco por e-mail | INT:66 | — | `db-health-weekly-report` | IMPLEMENTADO | Chave Resend NÃO VERIFICADA | D F09 |
| Observabilidade | OBS-07 Alerta de lentidão do banco | P10:33 | notificação aos admins | `db-regression-monitor` (cron 15 min) | ERRADO | Notifica todo admin a cada rodada, sem deduplicar; o log tático não grava (ANA-15) | A #22, A-04; D F10; `db-regression-monitor/index.ts:83-112` |
| Observabilidade | OBS-08 Alerta de rollback e WAL | ficha 10-04 | notificação aos admins | cron 108 | PARCIAL | Funciona ao vivo desde 05/12, mas o cron não está no repositório (recriar o banco perde) | B 10-04, 09-08; A #26, O-10; G |
| Observabilidade | OBS-09 SLO diário do banco | P10:37 | `/admin/db-health` | `db_slo_daily`, cron 03:15 | NÃO VERIFICADO | Depende do banco (ver "Checar no banco") | E3 PER-7 |
| Observabilidade | OBS-10 Metas de disponibilidade do produto (SLO) | ficha 10-01 | — | — | BLOQUEADO | Monitor externo (custo) | B 10-01 |
| Observabilidade | OBS-11 Erros de tela chegam ao Sentry | ficha 10-02; FR:385 | global | Sentry + `WidgetErrorBoundary` | ERRADO | O `WidgetErrorBoundary`, que envolve todas as páginas, só grava em tabela; faltam release e mapa de código; o ID de erro muda a cada render | F OLD-1128-06; E3 FRONT-139, FRONT-174; A #55; `src/components/common/WidgetErrorBoundary.tsx:31-58` |
| Observabilidade | OBS-12 Registrar falha de integração | ficha 10-03 | — | `error_events` | PARCIAL | Nenhuma edge grava; o playbook diz que `user_id` é obrigatório e não é | B 10-03; A #70; G |
| Observabilidade | OBS-13 Medir desempenho real das telas (Web Vitals) | 11-28 #77; FR:431 | — | `usePerformanceMonitor` | ERRADO | Mede FID (substituído por INP) e roda duas vezes | F OLD-1128-07; E3 FRONT-175 |
| Observabilidade | OBS-14 Telemetria de consultas | não planejada (menu admin) | `/admin/telemetria` | `query_telemetry` | PARCIAL | "Limpar" apaga sem confirmar | C UI-AdminTelemetria-01; `src/pages/AdminTelemetria.tsx:60-64,136` |
| Observabilidade | OBS-15 Métricas DORA | ficha 03-01 | `/admin/telemetria` | — | ERRADO | "Frequência de deploy" mostra % de entregas | A #41; B 03-01; `src/components/admin/DORAMetrics.tsx:122-127` |
| Observabilidade | OBS-16 Quality gate atualizado | ficha 03-29 | `/admin/quality-gate` | `public/quality-gate-report.json` | PARCIAL | Arquivo regerado à mão; checar frescor na CI e tirar do acesso público | B 03-29; C UI-QualityGate-01; E3 FRONT-173 |
| Observabilidade | OBS-17 Monitor de integrações | não planejada (cron no banco) | — | cron | PARCIAL | 1 de 8 integrações aparece sempre fora do ar; identificar e corrigir | G (monitor de integrações) |
| Observabilidade | OBS-18 Agendamentos (crons) sob controle de versão | ficha 09-08 | — | `cron.job` | PARCIAL | Versionar os jobs 108 e 109; uma só retenção (46 e 106); desligar os crons 44 e 45 do banco antigo | B 09-08; G; CONS §5 |
| Observabilidade | OBS-19 Log estruturado com identificador de requisição | fichas 10-02, 10-09 | edges | `_shared/logger.ts` | IMPLEMENTADO | DSN do Sentry NÃO VERIFICADO | B 10-02, 10-09 |
| Observabilidade | OBS-20 Documentação da API | INV:117; PM26:84 | `/api-docs` (admin) | — | PARCIAL | É interna; API pública para parceiros depende de decisão (ficha 01-07) | E3 6.4; B 01-07, 04-04 |
| Observabilidade | OBS-21 Registro de decisões técnicas (ADR) | P10:28 | `/admin/adr` | `architecture_decisions` | PARCIAL | Exclusão física em 1 clique | C UI-AdminADR-01; A #52; `AdminADR.tsx:100-104,290` |
| Observabilidade | OBS-22 Aviso de falha do deploy da `main` | 11-28:2399 | CI | `notifica-falha-main.yml` | PARCIAL | Avisar também quando cancela ou estoura tempo | F OLD-1128-13; `.github/workflows/notifica-falha-main.yml:30` |

## 17. Bitrix24 (descomissionar: decisão do dono de 2026-11-28)

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Bitrix24 | BTX-01 Sincronizar negócios e contatos com o Bitrix24 | INV:74; PM26:31 | `/bitrix24` (admin) e menu | edge `bitrix24-integration` | DESCOMISSIONAR | Remover edge, rota, menu e tabelas `bitrix_sync_*` (DDL: chamar o dono) | D F04; E3 INV-6, 2.5; C UI-IntegracaoBitrix-01; `App.tsx:199`; `AppSidebar.tsx:161` |
| Bitrix24 | BTX-02 Testar conexão com o Bitrix | RN:36; ficha 02-12 | `/configuracoes`, `/bitrix24` | `test-connection` | DESCOMISSIONAR | Remover cartão e chamada | B 02-12; C UI-Configuracoes-02; `useIntegrationValidation.tsx:65` |
| Bitrix24 | BTX-03 Receber webhook do Bitrix | FR:269 | — | ação `webhook` (atrás de login: nunca funcionou) | DESCOMISSIONAR | Remover | E3 FRONT-045; D EDGE-bitrix24-integration-02 |
| Bitrix24 | BTX-04 Importar entregas do Bitrix (única entrada automática de pedidos) | ficha 05-12 | — | `bitrix24-integration/index.ts:439-478` | DESCOMISSIONAR | **Decisão do dono:** sem o Bitrix, entregas entram só por cadastro manual; não há outra porta planejada | B 05-12; CONS §6 |
| Bitrix24 | BTX-05 Sincronizar entrega com o Bitrix pelo app | — | — | `useBitrixEntregaSync` (sem uso) | DESCOMISSIONAR | Apagar o hook | A M-04; C UI-IntegracaoBitrix-01 |
| Bitrix24 | BTX-06 Alerta crítico do BIOSYNC no Bitrix | — | — | `ingest-biosync/index.ts:140` | DESCOMISSIONAR | Remover ou mandar para notificação interna (ver ANA-19) | D F19 |
| Bitrix24 | BTX-07 Botão Bitrix no dossiê da entrega | — | `/` | — | DESCOMISSIONAR | Remover | C UI-Index-07; `LogisticsMapWidget.tsx:1119-1127`; `MissionDetail.tsx:205` |
| Bitrix24 | BTX-08 Textos que citam o Bitrix (cotação "IA + Bitrix", login, clientes, BioSync) | ficha 03-16 | `/cotacao-frete`, `/auth`, `/clientes` | — | DESCOMISSIONAR | Remover os textos | A O-06, A-28; B 03-16; C UI-CotacaoFrete-02; `src/pages/CotacaoFrete.tsx:266-270`; `AuthHeroSection.tsx:79`; `Clientes.tsx:391`; `BioSyncConfig.tsx:149` |
| Bitrix24 | BTX-09 Revogar o token antigo do webhook do Bitrix | ficha 05-14 | — | `VITE_BITRIX24_WEBHOOK` (já apagada do Vercel) | DESCOMISSIONAR | Revogar no portal do Bitrix (ação do dono) | B 05-14 |
| Bitrix24 | BTX-10 IDs de SPA, alertas e chaves Bitrix na doc e na configuração | `docs/INTEGRACAO_CONFIG.md:160-161` | — | `business_rules_config` (`bitrix_spa_*`) | DESCOMISSIONAR | Apagar a doc e as chaves | A O-17, O-28 |
| Bitrix24 | BTX-11 Etapas de plano ligadas ao Bitrix | RTE 169–171, 2 BRP, 1 FRONT, 1 MELHORIAS | — | — | DESCOMISSIONAR | Marcar como canceladas nos planos | CONS §6; E2; E3 |
| Bitrix24 | BTX-12 Flag `VITE_ENABLE_BITRIX24_SYNC` citada na doc | RD:48 | — | — | DESCOMISSIONAR | Corrigir a doc (as flags não existem mais) | A #68, A-10 |

---

## Divergências entre anexos resolvidas aqui

| Item | O que um anexo diz | O que o outro diz | Decisão (com prova) |
|---|---|---|---|
| REG-08 (ficha 05-11) | B: IMPLEMENTADO (`mapCarrierStatus`) | CONS 4.2: "saiu para entrega" vira entregue | ERRADO: `carrier-webhook-receiver/index.ts:20-24,426-458` |
| GAM-09 (ficha 08-04) | B: IMPLEMENTADO | E3 3.4/INV-4: ERRADO | PARCIAL: a troca funciona; a moeda é forjável (GAM-02) |
| CFG-02 (densidade) | B 10-10: IMPLEMENTADO | E3 INV-8: NÃO INICIADO | PARCIAL: `useUserPreferences.ts:67-72` aplica; E1 UX-190 mostra que o menu fica de fora |
| ANA-12 (OCR) | B 03-11: IMPLEMENTADO (a tela é honesta) | D F32: PARCIAL (esqueleto) | NÃO INICIADO: a função de ler comprovante não existe (`ocr-receipt-processor/index.ts:46-68`) |
| NOT-07 (ficha 05-05) | B: BLOQUEADO (credencial) | D F31: ERRADO | ERRADO: há defeito de código independente da credencial (gatilho sem `Authorization`) |
| DSH-15 (relatório agendado) | `PLANO_MELHORIAS_2026.md:43`: "o agendado não funciona" | B 06-03, E3 3.5, G: cron 105 ativo | IMPLEMENTADO: o documento está desatualizado |

## Checar no banco

Projeto oficial `jvfhclubfpxrtrrazrgr`, só leitura. Itens que este catálogo não pôde provar sem o banco ao vivo:

| Item do catálogo | Objeto | O que conferir |
|---|---|---|
| GAM-01 (NOVO) | `pg_trigger` em `coletas`, `entregas`, `fretes_internos` | Existe algum gatilho vivo que chame `add_user_xp` ao finalizar coleta, entregar ou concluir frete interno? (o repo apagou os três em `20260831120100`) |
| GAM-02 | `public.add_user_xp`; policies de `user_levels` | Corpo sem `auth.uid()`/teto; `GRANT EXECUTE` para `authenticated` (G já confirmou; reconferir após correção) |
| GAM-04 (NOVO) | funções e gatilhos que inserem em `user_achievements`; policy INSERT | Alguma regra no servidor concede conquista? INSERT segue aberto a qualquer logado? |
| GAM-07 | `public.get_leaderboard(period_filter)` | Se passou a usar o período |
| GAM-09, GAM-10 | `reward_items`, `reward_purchases`, `purchase_reward` | Quantos prêmios cadastrados e quem os cadastra; existe coluna de status de entrega do resgate? |
| ANA-17 | `user_levels.nexus_score` × `profiles.nexus_score` | Qual coluna existe, se está preenchida e quem calcula |
| ANA-01 | `cron.job` 99; `net._http_response`; `vault.secrets` (`service_role_key`) | 401 "Conflicting API keys" seguem? A chave do vault é deste projeto? |
| ANA-13 | `cron.job` 111; `risk_zones` | Linhas novas? Qual job dá 500 "[object Object]" às :37? |
| ANA-14 | `cron.job` 110; `entregas`/`coletas` com data efetiva igual a `updated_at`; `system_heartbeat` | Job ainda ativo; linhas fabricadas (hoje 0 entregas) |
| ANA-16 | `public.execute_nexus_protocol` | Faz algo além de registrar? |
| AUT-03, AUT-04 | configuração de signup do Auth; `auth.identities`; gatilho `handle_new_user` | Autocadastro ligado? Papel padrão `user`? Restrição de domínio no Google? |
| AUT-05 | policy INSERT de `password_reset_requests` | O visitante sem login (anon) consegue gravar o pedido? |
| MFA-02, MFA-03 | `pg_policies` com `exigir_aal2()`; `auth.mfa_factors` | Alguma policy passou a exigir aal2? Algum admin cadastrou fator? |
| SES-01 | sessões em `auth.sessions` | Encerrar um aparelho revoga só aquele refresh token? |
| PAP-04, PAP-07, DSH-10 | policies UPDATE de `entregas`, `coletas`, `fretes_internos`, `ocorrencias`, `cotacoes_frete`, `logistica_reversa`, `notificacoes_custo` | Quem pode atualizar |
| PAP-08 | policy UPDATE de `profiles` | `WITH CHECK` ou restrição de coluna em `organization_id` |
| USR-02 | constraints de `user_roles` | Só `UNIQUE (user_id, role)` |
| SEG-04, NOT-03, SEG-07 | policies INSERT de `security_events`, `notifications`, `audit_logs`; volume de `page_view` | Gravação só pelo servidor? Quanto ruído de navegação há |
| SEG-07 | `information_schema.triggers` | Tabelas com `audit_log_trigger` contra o total (hoje 57 de 126) |
| SEG-09 | policy SELECT de `transportadoras`; coluna `credentials` | Ainda legível por `authenticated` |
| SEG-11 | policies de `storage.objects` no bucket `ocorrencias-fotos` | Quem apaga e troca |
| SEG-13, OBS-18 | `cron.job` 46 e 106 | Duas retenções de `rate_limit_logs` |
| DSH-02 | `public.get_dashboard_metrics` | Filtro de `deleted_at` e base zero no OTIF |
| DSH-04, NOT-10 | `sla_alerts`; funções e crons que fazem INSERT; job 109 | Existe produtor? |
| DSH-09 (NOVO) | gatilhos ou crons que inserem em `notificacoes_custo` | Existe avaliação de alerta de custo fora do navegador? |
| NOT-04 | corpo das funções `notify_*` | Leem `user_notification_preferences`? |
| NOT-07 | `net._http_response` para `notify-client-status`; flag `whatsapp_notifications_enabled` | 401 na primeira entrega real |
| REG-01, REG-02, REG-04 | `fn_regras_executar`, gatilhos `tr_regras_*`; operadores e ações em `business_rules` | Ativos? Quais regras usam ações que o servidor não executa |
| REG-09 | colunas `deleted_at` em `conciliacoes`, `tabelas_frete`, `transportadora_rotas`, `alertas_custo`, `business_rules`, `cotacoes_frete`, `architecture_decisions`, `notifications` | Quais têm e quais o app apaga de vez |
| REG-12 | gatilhos de versão em `entregas` | Dois gatilhos somando +1 cada |
| REG-16 | `pg_constraint` (CHECK) e gatilhos de valor em tabelas financeiras | Bloqueiam valor negativo ou inconsistente? |
| OBS-08, OBS-18 | `cron.job` 108, 109, 44, 45 | Fora do repo; 44/45 ainda falhando "Couldn't resolve host name" |
| OBS-09 | `db_slo_daily`, `compute_db_slo_for`, cron 03:15 | Existem e gravam |
| OBS-12 | `error_events` | Volume e origem das linhas |
| OBS-17 | resposta do cron do monitor de integrações | Qual das 8 está sempre offline |
| LGP-01 | FKs para `auth.users`/`profiles` com `ON DELETE RESTRICT`; tabelas com PII | O que impede ou escapa da exclusão do titular |
| BTX-01, BTX-10 | `bitrix_sync_config`, `bitrix_sync_logs`, `business_rules_config` (`bitrix_spa_*`) | Inventário para remover com segurança |

## Resumo — contagem por status por módulo

(gerado a partir das tabelas acima; ver bloco seguinte)
