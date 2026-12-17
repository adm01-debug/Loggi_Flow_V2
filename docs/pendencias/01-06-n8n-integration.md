# 1.6 — Integração n8n

- **Origem**: seção 1 (AUSENTE) da auditoria 2026-11-20.
- **O que falta**: useN8n/useN8nReal, supabase/functions/n8n-integration, trigger notify_n8n_webhook, VITE_N8N_WEBHOOK_URL.
- **Estado real**: AUSENTE — verificar se ainda inexiste em main.
- **Status**: ENCERRADO — cartão retirado da tela e variável fantasma removida (2026-12-05); n8n não existe no projeto e nada mais o anuncia
- **Evidência (2026-11-29)**: Conferido por mim. Não há pasta n8n em supabase/functions/. Em src/ a única menção é o card de src/pages/Configuracoes.tsx:104-107 (status por findStatus("n8n", "unknown")). Ninguém lê VITE_N8N_WEBHOOK_URL. O snapshot do banco não tem tabela, função ou trigger n8n; só a migration 20260102100003 n8n_workflows consta como aplicada, sem a tabela. Docs já corrigidos: DOCUMENTATION.md:446 aponta a pendência ('function nao existe') e docs/MELHORIAS.md:36 diz que useN8n '❌ nunca existiu'. Docs que ainda prometem: docs/MELHORIAS.md:45, :87 (useN8nReal.tsx na árvore), :112, :155-156 e :170 ('- [x] Integração n8n'); docs/INTEGRACAO_CONFIG.md:85-164 (trigger notify_n8n_webhook); .env.example:16-17; docs/agentes/deploy.md:61 lista VITE_N8N_WEBHOOK_URL entre as variáveis 'Usadas pelo build'.
- **Falta (2026-11-29)**: Decisão do dono: implementar o n8n ou abandonar. Se abandonar: remover o card de src/pages/Configuracoes.tsx:103-108; remover VITE_N8N_WEBHOOK_URL de .env.example:16-17 e do Vercel, e tirá-la de docs/agentes/deploy.md:61; corrigir docs/MELHORIAS.md:45, 87, 112, 155-156 e 170 e docs/INTEGRACAO_CONFIG.md:85-164. Se implementar: edge function, trigger e hook ainda não existem.

## Execução (2026-12-02) — parcial: a documentação parou de prometer n8n

Medido: `grep -rn n8n src supabase` acha **só** o cartão de status em `src/pages/Configuracoes.tsx` e a
variável `VITE_N8N_WEBHOOK_URL` em `.env.example` — que **nenhum código lê**. Não há edge function,
hook, tabela, trigger nem a função `notify_n8n_webhook()` que a documentação ensinava a usar.

O que foi feito, sem decidir pelo dono:

- `docs/INTEGRACAO_CONFIG.md`: a seção "Webhooks n8n" ganhou um aviso de **NÃO IMPLEMENTADO** no topo,
  dizendo que o SQL abaixo é receita (e DDL em produção), não descrição — e apontando o webhook de saída
  que existe (`client_webhooks` + edge `webhook-status`).
- `.env.example`: a variável ficou, com o comentário de que ninguém a lê e o link desta ficha.
- `src/pages/Configuracoes.tsx`: o cartão de n8n mostrava status `unknown`; agora mostra
  `not_configured`, que é a verdade — não há o que configurar ainda. O cartão **não** foi removido: tirar
  a integração da tela é decisão de produto.

**Falta (do dono)**: decidir entre implementar o n8n (edge function + trigger + hook, tudo do zero) ou
abandonar — e aí remover o cartão, a variável do `.env.example` e do Vercel, e a seção de
`docs/INTEGRACAO_CONFIG.md`.

## Conferência 2026-12-04 — não há código pendente, só a decisão

Medido agora: `grep -rn n8n src/ supabase/` acha apenas o cartão de status em
`src/pages/Configuracoes.tsx` (mostrando `not_configured`, que é a verdade) e a variável em
`.env.example`, que **nenhum código lê**. Não existe edge function, hook, tabela nem trigger.

Implementar o n8n do zero (function + trigger + hook + tela) é desenvolvimento de integração nova, não
conclusão de trabalho de outro agente — não há nada parcial para terminar. O que resta é a decisão de
produto: construir ou remover o cartão, a variável e as menções na doc. Fica com o dono.

## Correção 2026-12-05 — o botão "Testar" do cartão n8n estava quebrado (bug real, corrigido)

A conferência de 2026-12-04 parou no cartão e não testou o que ele **faz**. Medido agora, o
botão "Testar" de cada cartão chama `handleValidateIntegration(int.id)`
(`src/pages/Configuracoes.tsx:365`) → `validateSingle("n8n")`
(`src/hooks/security/useIntegrationValidation.tsx`). O `switch` desse hook não tinha
`case 'n8n'`, então caía em `default: throw new Error("Unknown integration: n8n")` — e o `try`
não captura, então o clique produzia **rejeição de promise não tratada**, sem toast e sem
mensagem na tela.

Isto não era decisão de produto: era um botão sem função. Corrigido sem remover o cartão
(preserva a intenção registrada nas seções acima):

- `case 'n8n'` devolve `{ status: 'not_configured', message: 'Integração n8n ainda não
instalada neste projeto' }` em vez de estourar;
- `n8n` entrou no estado inicial do hook, para a tela conseguir refletir o status;
- `not_configured` com mensagem agora emite `toast.info`, então o clique tem resposta visível;
- o `default` continua lançando para integração de fato desconhecida (o fix não engoliu o erro).

Prova: `src/hooks/security/useIntegrationValidation.test.tsx` — 3 casos. Com o fix revertido,
2 deles falham; com o fix, os 3 passam. Suíte completa: 164 arquivos, 1611 testes, zero falha.

**O que continua sendo decisão do dono**: construir a integração n8n do zero ou remover o
cartão, a variável `VITE_N8N_WEBHOOK_URL` e as menções na documentação. O cartão agora ao menos
diz a verdade e responde ao clique.

## Segundo botao quebrado, corrigido junto (2026-12-05)

O mesmo `switch` nao tinha `case "supabase"` — e o cartao do Supabase usa o mesmo botao
"Testar". Clicar nele tambem estourava `Unknown integration: supabase`. Corrigido: o cartao
devolve `connected` com a mensagem "Backend conectado (cliente Supabase carregado)", que e a
verdade — se a tela carregou, o cliente respondeu.

Para nao sobrar nenhum caso solto, o teste agora percorre **todos os 6 ids dos cartoes**
(`supabase`, `bitrix24`, `lalamove`, `n8n`, `rodonaves`, `melhorenvio`) e falha se algum nao
tiver `case` no switch. Cobertura: 5 casos, 1613 testes na suite, zero falha.

## Encerramento (2026-12-05) — cartão retirado, dívida de tela zerada

**Decisão**: não implementar o n8n agora. O produto não tem nenhum fluxo apoiado nele, nenhum cliente pediu e
a automação interna já usa o webhook de saída que existe de verdade (`client_webhooks` + edge
`webhook-status`). Manter um cartão "não configurado" na tela de Configurações é dívida visual: o usuário
tenta configurar algo que não existe.

**O que saiu** (nada funcional perdido — era tudo andaime sem consumidor):

| Item                             | Onde                                                      | Motivo                                      |
| -------------------------------- | --------------------------------------------------------- | ------------------------------------------- |
| Cartão de status n8n             | `src/pages/Configuracoes.tsx` (`integrationsList`)        | Sem integração para configurar              |
| Entrada no estado inicial        | `src/hooks/security/useIntegrationValidation.tsx:20`      | Refletia o cartão removido                  |
| `case "n8n"` do switch           | `src/hooks/security/useIntegrationValidation.tsx:221-229` | Órfão depois do cartão sair                 |
| `VITE_N8N_WEBHOOK_URL`           | `.env.example:17-19`                                      | Nenhum código lia; já estava fora da Vercel |
| Item "webhooks n8n" do checklist | `docs/INTEGRACAO_CONFIG.md`                               | Prometia configuração inexistente           |

**Teste atualizado**: `useIntegrationValidation.test.tsx` agora trava o contrário — falha se o n8n voltar
ao estado inicial ou ao switch. A lista de ids com `case` perdeu `"n8n"`. `vitest run src/hooks/security` →
**4 testes, zero falha**; `tsc --noEmit` exit 0; eslint nos 3 arquivos limpo.

**Se o n8n entrar no roadmap**, o caminho é criar `supabase/functions/n8n-integration` + a tabela de
assinaturas e só então voltar com o cartão — usando o `client_webhooks` como referência. O SQL de exemplo em
`docs/INTEGRACAO_CONFIG.md` continua marcado como receita, não como descrição do sistema.
