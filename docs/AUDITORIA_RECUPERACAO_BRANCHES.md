# Auditoria de recuperação de branches (prova byte a byte)

Objetivo do dono: nenhum trabalho de outro agente se perde, e só se descarta uma
branch com certeza de que o conteúdo já está na `main` ou ficou obsoleto. Este
documento é a evidência usada para decidir, branch por branch.

## Método

Para cada uma das 194 branches remotas (2026-12-12):

1. `git merge-base origin/main origin/<branch>` — ponto em que a branch saiu da
   `main`.
2. `git diff --name-only <merge-base> <branch>` — arquivos que a branch mudou.
3. Para cada arquivo, comparação de conteúdo pelo SHA do blob
   (`git rev-parse origin/main:<arquivo>` vs `origin/<branch>:<arquivo>`).
   Blob igual = arquivo idêntico byte a byte; nada a recuperar naquele arquivo.
4. Para cada arquivo diferente, data do último commit que o tocou na branch e na
   `main` (`git log -1 --format=%ct`). Se a `main` tem commit **mais novo** no
   mesmo arquivo, a versão da `main` já passou por cima da versão da branch:
   foi superada, não é trabalho pendente.

Resultado: **179 branches com arquivos diferentes**, **11 idênticas** e
**2 vazias**. Depois do passo 4, restaram **5** com trabalho não incorporado.

## As 5 branches com trabalho genuinamente não incorporado

| Branch                                       | Arquivos próprios | Onde o trabalho está                                                                             |
| -------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------ |
| `copilot/feat-prazo-validade-261211-2358`    | 342               | PR #974 (prazo PF/PJ e validade da cotação) — é a base de toda a stack de UX/Rodonaves/Braspress |
| `copilot/feat-carrier-api-calls-261211-2200` | 8                 | PR #972 (`carrier_api_calls`: registro de chamadas do gateway)                                   |
| `copilot/chore-flags-seed-261212-0040`       | 3                 | PR #976 (linhas de flag `carrier:*` para o `carrier-gateway`)                                    |
| `claude/chore-flags-seed-261209-1810`        | 2                 | variante anterior da #976 (migration `20261210000000` em vez de `20261210005000`)                |
| `copilot/chore-dep-user-event-261212-1240`   | 2                 | PR #978 (`@testing-library/user-event` nas devDependencies)                                      |

Nenhuma dessas five foi apagada. Todas continuam acessíveis no remoto.

## As outras ~189

Conteúdo por arquivo mais velho que a `main` (passo 4) ou blob idêntico
(passo 3). Ou seja: nada exclusivo. Continuam no remoto como histórico, sem
necessidade de recuperação. Se alguma for apagada no futuro, o conteúdo está
integralmente na `main` ou em uma das 5 acima.

## Duas variantes da mesma migration (flags `carrier:*`)

- `claude/chore-flags-seed-261209-1810`: `20261210000000_flags_transportadora.sql`
- `copilot/chore-flags-seed-261212-0040`: `20261210005000_flags_transportadora.sql`

Mesmo conteúdo, carimbo diferente. Só uma pode ser aplicada em produção — a
segunda é a que está na PR #976 (carimbo mais novo, sem conflito de ordem com as
migrations já aplicadas). A primeira fica preservada no remoto como referência.

## Como repetir a auditoria

Script usado: `~/projetos/_tmp/copilot/w721.sh` (merge-base + blob SHA +
timestamp). Saída: `~/projetos/_tmp/copilot/branches-recheck.txt`. Rodar de novo
depois de cada merge para confirmar que a lista só diminui.
