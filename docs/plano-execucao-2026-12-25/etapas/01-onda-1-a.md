# Onda 1: a produção volta a receber correções e só entra, vê e mexe quem pode

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E006 — Parar de gastar a cota de deploys com branch de agente

- **Rastreio:** OBS-1412-01 (documento-mestre/README 14/12)
- **Onda / ordem:** Onda 1 · depois de E002 · paralelizável com E007, E008, E009, E010
- **Objetivo de negócio:** cada correção mergeada chega ao site no mesmo dia.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D01 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - OBS-1412-01: Produção na Vercel deixando de receber merges por cota (README 14/12)
- **Escopo — fazer:**
  1. Com D01 = B: declarar em `vercel.json` `git.deploymentEnabled` ligado só para `main`.
  2. Corrigir em `docs/agentes/deploy.md` o trecho "produção congelada desde 07/12" com o estado medido.
- **Escopo — NÃO fazer:** não mexer em domínio, proteção ou variáveis do projeto.
- **Arquivos/objetos esperados:** `vercel.json`; `docs/agentes/deploy.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Push numa branch de teste não cria deploy novo na lista da Vercel
  - [ ] Próximo merge na `main` aparece como `READY`
  - [ ] Inventário atualizado: OBS-1412-01 → resolvido (E006)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E007 — Conferir e completar o fechamento das credenciais das transportadoras

- **Rastreio:** H1-063 (H1) · H2-039 (H2) · RTE-031 (E2) · S1 (documento-mestre/README 14/12)
- **Onda / ordem:** Onda 1 · depois de E004 · paralelizável com E006, E010, E011, E012
- **Objetivo de negócio:** senha de transportadora deixa de ser um dado consultável.
- **Tipo:** banco (preparação, sem aplicar) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D06 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:** o detalhe técnico fica fora deste arquivo porque o repositório é público: ler os IDs acima no anexo indicado e o registro privado da verificação E004.
- **Escopo — fazer:**
  1. Partir do resultado registrado em particular na E004; se estiver tudo fechado, encerrar aqui e na etapa seguinte com a prova.
  2. Se faltar algo, escrever a migration corretiva idempotente e o SQL de rollback, provando antes em banco local que as telas e edges leem só pela RPC de admin.
- **Escopo — NÃO fazer:** não aplicar nada em produção nesta etapa; não registrar valor nem formato de credencial.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/components/transportadoras/CredenciaisTransportadora.tsx`; `supabase/migrations/20261215190000_credenciais_transportadora_cifradas.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Aprovação humana registrada (quem/quando) antes de seguir à aplicação
  - [ ] PR aberta com migration e rollback
  - [ ] Teste em banco local: usuário comum não lê nenhum campo de credencial; admin lê só a lista de chaves pela RPC
- **Evidência a anexar no fechamento:** link da PR, aprovação e saída do teste local.
- **Rollback:** fechar a PR (nada foi aplicado).
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E008 — Aplicar o fechamento das credenciais e conferir ao vivo

- **Rastreio:** H1-063 (H1) · H2-039 (H2) · RTE-031 (E2) · S1 (documento-mestre/README 14/12)
- **Onda / ordem:** Onda 1 · depois de E007 · paralelizável com E006, E010, E011, E012
- **Objetivo de negócio:** nenhum funcionário ou conta nova consegue copiar a senha das transportadoras.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D06 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:** o detalhe técnico fica fora deste arquivo porque o repositório é público: ler os IDs acima no anexo indicado e o registro privado da verificação E004.
- **Escopo — fazer:**
  1. Aplicar a migration aprovada, se houver.
  2. Repetir a medição da E004 com um usuário comum.
- **Escopo — NÃO fazer:** não apagar coluna antes de provar que cotação e rastreio continuam lendo pela RPC.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/components/transportadoras/CredenciaisTransportadora.tsx`; `supabase/migrations/20261215190000_credenciais_transportadora_cifradas.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Leitura de credencial com usuário comum → negada
  - [ ] Edge que usa credencial responde igual a antes
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E008)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E009 — Trocar as senhas e tokens que já circularam

- **Rastreio:** RTE-187 (E2) · 05-14 (B) · H2-209 (H2) · BRP-001 (E3) · H1-155 (H1)
- **Onda / ordem:** Onda 1 · depois de E008 · paralelizável com E006, E010, E011, E012
- **Objetivo de negócio:** quem copiou uma senha antiga perde o acesso.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D06 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:** o detalhe técnico fica fora deste arquivo porque o repositório é público: ler os IDs acima no anexo indicado e o registro privado da verificação E004.
- **Escopo — fazer:**
  1. Montar a lista de serviços a trocar (Rodonaves e portal, Braspress, Lalamove, Melhor Envio, Cloudflare, Evolution, webhook antigo do Bitrix24).
  2. O dono troca em cada portal; o agente grava a nova só em secret da edge e registra a data em `docs/pendencias/05-13-secrets.md`.
- **Escopo — NÃO fazer:** nunca escrever senha em chat, commit ou PR; não reativar o Bitrix24.
- **Arquivos/objetos esperados:** `docs/pendencias/05-14-vite-bitrix24-webhook.md`; `docs/pendencias/05-13-secrets.md`; `docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Para cada serviço: data da troca registrada
  - [ ] Para cada serviço: a credencial antiga responde 401
  - [ ] Inventário atualizado: RTE-187, 05-14, H2-209, H1-155 → resolvido (E009)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E010 — Fechar o cadastro aberto e o login Google a contas de fora

- **Rastreio:** OLD-1128-03, OLD-1128-25 (F) · H1-225 (H1) · H2-003, H2-004 (H2) · S5 (documento-mestre/README 14/12)
- **Onda / ordem:** Onda 1 · depois de E004 · paralelizável com E007, E008, E009, E013
- **Objetivo de negócio:** estranho não cria conta e não lê a base.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D04 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:** o detalhe técnico fica fora deste arquivo porque o repositório é público: ler os IDs acima no anexo indicado e o registro privado da verificação E004.
- **Escopo — fazer:**
  1. Desligar o cadastro público no Auth do Supabase e tirar a aba "Criar Conta".
  2. Restringir o login Google ao domínio aprovado, com recusa clara para conta de fora.
- **Escopo — NÃO fazer:** não apagar contas existentes; não mudar o login por e-mail e senha.
- **Arquivos/objetos esperados:** `src/pages/auth/AuthFormPanel.tsx`; `src/pages/Auth.tsx`; `src/pages/auth/SocialLoginButtons.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Tentativa de cadastro direto na API de Auth → recusada
  - [ ] `grep -n "Criar Conta" src/pages/auth/AuthFormPanel.tsx` → 0 ocorrências
  - [ ] Conta Google fora do domínio → recusada; conta do domínio → entra
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E010)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E011 — Criar o convite e a desativação de usuário no servidor

- **Rastreio:** H2-028, H2-029 (H2) · UI-GerenciamentoUsuarios-02 (C)
- **Onda / ordem:** Onda 1 · depois de E010 · paralelizável com E008, E009, E013, E014
- **Objetivo de negócio:** com o cadastro fechado, o admin precisa de outro jeito de pôr e tirar gente.
- **Tipo:** edge function · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D04 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - H2-028: Não há tela nem edge de convite; admin não convida ninguém [grep convite/invite em GerenciamentoUsuarios.tsx e pages/admin = 0]
  - H2-029: Só existe apagar de vez (LGPD); falta desativar/reativar conta sem excluir [GerenciamentoUsuarios.tsx:172 chama lgpd-erase-user; nenhuma ação de desativar]
  - UI-GerenciamentoUsuarios-02: Tela troca papel e apaga dados (LGPD), mas não convida nem bloqueia usuário. Criar edge admin com convite e desativação [grep inviteUserByEmail|createUser|ban_duration em src/ e supabase/functions vazio]
- **Escopo — fazer:**
  1. Edge nova, só para admin, com as ações convidar, desativar e reativar, usando a API de administração do Auth.
  2. Registrar cada ação em `security_events`.
- **Escopo — NÃO fazer:** não criar papel novo; não apagar usuário (isso é a rotina LGPD).
- **Arquivos/objetos esperados:** `src/pages/GerenciamentoUsuarios.tsx`; `supabase/functions`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Chamada com usuário comum → 403
  - [ ] Convite cria usuário pendente; desativar bloqueia o login; reativar devolve
  - [ ] Teste de contrato da edge no CI
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E012 — Pôr convite e desativação na tela de usuários

- **Rastreio:** H2-028, H2-029 (H2) · UI-GerenciamentoUsuarios-02 (C)
- **Onda / ordem:** Onda 1 · depois de E011 · paralelizável com E009, E013, E014, E015
- **Objetivo de negócio:** o admin resolve entrada e saída de pessoas sem pedir a ninguém.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H2-028: Não há tela nem edge de convite; admin não convida ninguém [grep convite/invite em GerenciamentoUsuarios.tsx e pages/admin = 0]
  - H2-029: Só existe apagar de vez (LGPD); falta desativar/reativar conta sem excluir [GerenciamentoUsuarios.tsx:172 chama lgpd-erase-user; nenhuma ação de desativar]
  - UI-GerenciamentoUsuarios-02: Tela troca papel e apaga dados (LGPD), mas não convida nem bloqueia usuário. Criar edge admin com convite e desativação [grep inviteUserByEmail|createUser|ban_duration em src/ e supabase/functions vazio]
- **Escopo — fazer:**
  1. Botões Convidar, Desativar e Reativar em `GerenciamentoUsuarios.tsx`, com confirmação e estado de erro.
- **Escopo — NÃO fazer:** não mexer na exclusão LGPD que já existe na tela.
- **Arquivos/objetos esperados:** `src/pages/GerenciamentoUsuarios.tsx`; `supabase/functions`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste de componente cobre os três botões e a recusa do servidor
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: convidar um e-mail da empresa e ver o usuário como pendente na lista (captura ou log)
  - [ ] Inventário atualizado: H2-028, H2-029, UI-GerenciamentoUsuarios-02 → resolvido (E012)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E013 — Deixar só quem tem alçada aprovar devolução

- **Rastreio:** H1-046 (H1) · H2-024 (H2) · UI-LogisticaReversa-01 (C) · #3 (A) · S6 (documento-mestre/README 14/12)
- **Onda / ordem:** Onda 1 · depois de E004 · paralelizável com E010, E011, E012, E016
- **Objetivo de negócio:** ninguém aprova o próprio estorno.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** P · **Aprovação humana:** sim
- **Decisão pendente:** D11 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:** o detalhe técnico fica fora deste arquivo porque o repositório é público: ler os IDs acima no anexo indicado e o registro privado da verificação E004.
- **Escopo — fazer:**
  1. Migration trocando a regra de UPDATE de `logistica_reversa` pela alçada definida em D11.
  2. Esconder Aprovar, Em trânsito e Recebido de quem não pode, em `LogisticaReversa.tsx`.
- **Escopo — NÃO fazer:** não mudar quem pode abrir devolução.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/pages/LogisticaReversa.tsx`; `src/hooks/logistics/useLogisticaReversaReal.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] UPDATE com usuário sem alçada → 0 linhas
  - [ ] Admin aprova normalmente
  - [ ] Botões não aparecem para usuário comum
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E013)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E014 — Impedir registro falso em auditoria, login e avisos

- **Rastreio:** 1.5, 7.3 (E3) · H2-033, H2-128 (H2) · S10 (documento-mestre/README 14/12)
- **Onda / ordem:** Onda 1 · depois de E004 · paralelizável com E010, E011, E012, E016
- **Objetivo de negócio:** a trilha de auditoria volta a servir como prova.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** o detalhe técnico fica fora deste arquivo porque o repositório é público: ler os IDs acima no anexo indicado e o registro privado da verificação E004.
- **Escopo — fazer:**
  1. Migration que deixa a gravação dessas tabelas só para o servidor ou para o próprio dono do registro, removendo todas as regras permissivas pelo nome real que está no banco.
  2. Restringir a leitura de `fretes_internos` conforme D12.
- **Escopo — NÃO fazer:** não mexer em `security_events`, já corrigido; não alterar retenção.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `supabase/functions/log-login-attempt/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Inserção direta com usuário comum em cada tabela → recusada
  - [ ] Login, limite de chamadas e avisos seguem gravando pelo servidor
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E014)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E015 — Pagar XP, moeda e conquista só por regra do servidor

- **Rastreio:** #1 (A) · 02-13 (B) · 3.4, INV-4 (E3) · H2-118, H2-116, H2-123 (H2) · H1-236 (H1) · UI-LojaRecompensas-01 (C) · S4 (documento-mestre/README 14/12)
- **Onda / ordem:** Onda 1 · depois de E004 · paralelizável com E011, E012, E016, E018
- **Objetivo de negócio:** a loja de prêmios não pode ser esvaziada por quem se dá pontos.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D13 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:** o detalhe técnico fica fora deste arquivo porque o repositório é público: ler os IDs acima no anexo indicado e o registro privado da verificação E004.
- **Escopo — fazer:**
  1. RPC que recebe o evento (não o valor) e lê a recompensa no servidor; tirar do usuário a permissão nas RPCs que aceitam valor livre.
  2. Ajustar `useGamification.ts` e `useOnboarding.tsx` para a nova RPC.
- **Escopo — NÃO fazer:** não zerar saldo de ninguém; não criar regra de XP por entrega (é da Onda 7).
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/hooks/gamification/useGamification.ts`; `src/hooks/ui/useOnboarding.tsx`; `supabase/migrations/20261215180000_gamificacao_xp_so_do_proprio_usuario.sql`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Chamada direta com valor escolhido pelo usuário → recusada
  - [ ] Tour de boas-vindas concluído credita uma vez só
  - [ ] Teste SQL cobre os dois casos
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E015)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E016 — Obrigar o admin a cadastrar o 2FA ao entrar

- **Rastreio:** H2-011 (H2)
- **Onda / ordem:** Onda 1 · depois de E004 · paralelizável com E013, E014, E015, E018
- **Objetivo de negócio:** os admins ficam protegidos antes de a regra valer no banco.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D05 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - H2-011: Admin sem fator entra normalmente; falta exigir cadastro de 2FA para quem é admin [useMfaGate.tsx:68,85 libera conta sem fator; banco com 0 fatores MFA]
- **Escopo — fazer:**
  1. Em `useMfaGate.tsx` e `ProtectedRoute.tsx`, levar admin sem fator para a tela de ativação.
- **Escopo — NÃO fazer:** não obrigar usuário comum; não aplicar regra no banco nesta etapa.
- **Arquivos/objetos esperados:** `src/hooks/auth/useMfaGate.tsx`; `src/components/auth/ProtectedRoute.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: admin sem fator é levado à ativação; com fator, entra
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: cada admin com fator cadastrado (contagem em `auth.mfa_factors` ≥ número de admins) (captura ou log)
  - [ ] Inventário atualizado: H2-011 → resolvido (E016)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E017 — Exigir segunda etapa no banco para dados sensíveis

- **Rastreio:** O-08, A-25 (A) · 07-01 (B) · H1-238 (H1) · H2-010 (H2) · DB-NEW-05 (G) · S8 (documento-mestre/README 14/12)
- **Onda / ordem:** Onda 1 · depois de E016 · paralelizável com E018, E019, E020, E021
- **Objetivo de negócio:** senha vazada de admin deixa de dar acesso total.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D05 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:** o detalhe técnico fica fora deste arquivo porque o repositório é público: ler os IDs acima no anexo indicado e o registro privado da verificação E004.
- **Escopo — fazer:**
  1. Migration que aplica `exigir_aal2` nas tabelas escolhidas em D05.
- **Escopo — NÃO fazer:** não aplicar antes de os admins terem o fator cadastrado, senão eles ficam de fora.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/hooks/auth/useMfaGate.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Sessão de admin sem segunda etapa → recusada nas tabelas escolhidas
  - [ ] Sessão com segunda etapa → funciona
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E017)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E018 — Fazer o bloqueio de login valer no servidor

- **Rastreio:** F44 (D) · OLD-1128-05 (F) · H2-031, H2-032 (H2) · UI-Seguranca-01 (C) · S7, OBS-D-08 (documento-mestre/README 14/12)
- **Onda / ordem:** Onda 1 · depois de E010 · paralelizável com E015, E016, E017, E020
- **Objetivo de negócio:** tentativa em massa de senha é barrada de verdade.
- **Tipo:** segredo/configuração · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D05 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:** o detalhe técnico fica fora deste arquivo porque o repositório é público: ler os IDs acima no anexo indicado e o registro privado da verificação E004.
- **Escopo — fazer:**
  1. Ligar a verificação no gancho de senha do Auth do Supabase, reaproveitando as regras de `validate-login`.
  2. No front, falha da checagem deixa de liberar em silêncio (`authUtils.ts`).
  3. Trocar a consulta de país por um endereço com criptografia ou pelo cabeçalho da plataforma.
- **Escopo — NÃO fazer:** não reescrever o painel de geobloqueio; ⚠ confirmar que o plano do Supabase oferece o gancho.
- **Arquivos/objetos esperados:** `src/pages/auth/authUtils.ts`; `supabase/functions/validate-login/index.ts`; `src/pages/Auth.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Login direto na API de Auth após o limite de tentativas → recusado
  - [ ] Queda da edge de checagem mostra aviso e não libera sozinha
  - [ ] `grep -n "http://" supabase/functions/validate-login/index.ts` → 0 ocorrências
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E018)
- **Evidência a anexar no fechamento:** aprovação, estado antes e depois (sem valor de segredo) e prova do comportamento.
- **Rollback:** voltar ao estado anterior registrado.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E019 — Restringir quem dispara IA, mensagens e reescrita de cotação

- **Rastreio:** F46, F33, F30 (D) · H2-134, H2-078 (H2) · GMAPS-119 (E1) · S11, OBS-D-03 (documento-mestre/README 14/12)
- **Onda / ordem:** Onda 1 · depois de E001 · paralelizável com E015, E016, E017, E020
- **Objetivo de negócio:** conta comum não gasta IA, não escreve no WhatsApp da equipe e não altera cotação alheia.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:** o detalhe técnico fica fora deste arquivo porque o repositório é público: ler os IDs acima no anexo indicado e o registro privado da verificação E004.
- **Escopo — fazer:**
  1. Exigir admin ou segredo interno para `force` em `predict-delays` e para texto livre em `whatsapp-notification`.
  2. Em `normalize-freight-response`, conferir a dona da cotação e parar de avisar todos quando a leitura falha.
  3. Tirar `distancia` da lista de fatores do prompt de `predict-delays`, que não recebe esse dado.
  4. Não repetir o alerta de atraso da mesma entrega no mesmo dia em `predict-delays`.
- **Escopo — NÃO fazer:** não mexer na regra de aviso ao cliente final.
- **Arquivos/objetos esperados:** `supabase/functions/predict-delays/index.ts`; `supabase/functions/whatsapp-notification/index.ts`; `supabase/functions/_shared/avisoAoCliente.ts`; `supabase/functions/normalize-freight-response/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Usuário comum → 403 nas três ações; cron e admin → 200
  - [ ] Testes Deno das três edges verdes
  - [ ] Teste: duas rodadas no mesmo dia → 1 alerta por entrega
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E019)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.
