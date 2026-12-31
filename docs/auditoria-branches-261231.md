# Auditoria de branches (31/12/2026)

Objetivo: excluir só branch remota provadamente incorporada à `main` ou obsoleta, sem perder trabalho de outro agente.

- Inventário inicial: 31/12/2026, 11:42 UTC, `main` em `952c0d06` (árvore `e4d8dd32`), 31 branches além da `main`.
- Reconferência: 31/12/2026, 12:26 UTC, `main` em `31a61df0` (árvore `7c10dad2`). As pontas das tabelas são dessa hora.
- Última conferência: 31/12/2026, 13:36 UTC, `main` em `7888878e`. Entraram duas branches novas. Branches ATIVAS seguem recebendo commits, então a ponta delas pode ter avançado depois disso.
- Protegida: só a `main`.
- Resultado: **5 branches alheias excluídas**, 2 de bot mantidas, 26 ativas não tocadas. Mais 3 branches criadas por esta sessão.

## Como foi provado

1. `git rev-list --count main..B` igual a 0: incorporada.
2. `git merge-tree --write-tree main B` devolve a mesma árvore de `main^{tree}`: incorporada, mesmo com squash.
3. Fora disso, o resíduo foi lido arquivo por arquivo e classificado com arquivo:linha ou commit da `main`.

ATIVA = commit nas últimas 24 h. Nessas só se registrou o resultado mecânico; nada foi escrito nem excluído.
"+a/-b" = commits à frente/atrás da `main`.

## EXCLUÍDAS

| Branch | SHA da ponta | +a/-b | Prova | PR |
|---|---|---|---|---|
| `claude/chore-prova-braspress-291229-2350` | `02230eb3efc6e2c73be2a4b23fff86be4ddd101b` | +3/-31 | merge-tree = `e4d8dd32` = árvore da `main` | [1509](https://github.com/adm01-debug/Loggi_Flow_V2/pull/1509) fechada |
| `claude/chore-prova-braspress2-291229-2355` | `0e4b80ba89df4012598f903eb5dfa9b10c5834d9` | +4/-31 | merge-tree = `e4d8dd32` = árvore da `main` | [1510](https://github.com/adm01-debug/Loggi_Flow_V2/pull/1510) mergeada |
| `claude/docs-adr-mapas-291229-1330` | `0fea696db1d32391a3cec4fbbf5aeccbad32c83f` | +3/-40 | merge-tree = `e4d8dd32` = árvore da `main` | [1496](https://github.com/adm01-debug/Loggi_Flow_V2/pull/1496) mergeada |
| `claude/fix-conciliacao-nao-paga-duas-vezes-291229-2010` | `6b094b66993202d773b869b8607d9fd511996067` | +2/-36 | merge-tree = `e4d8dd32` = árvore da `main` | [1503](https://github.com/adm01-debug/Loggi_Flow_V2/pull/1503) mergeada |
| `claude/fix-e107-volta-e-cifra-291229-2342` | `5c10a120db9b272006ca81f16bbba0528d6cc909` | +4/-33 | resíduo classificado abaixo | sem PR; o que faltava entrou pela [1556](https://github.com/adm01-debug/Loggi_Flow_V2/pull/1556) |

Nenhuma das cinco tinha PR aberta. A ponta foi reconferida logo antes de cada exclusão.

### Resíduo da `fix-e107-volta-e-cifra`

| Arquivo | Classe | Evidência na `main` |
|---|---|---|
| `src/pages/Transportadoras.tsx` | OBSOLETO | linha 222 lê `transportadoras_publicas` (`10ced7a1`) |
| `supabase/migrations/20261229200000_*.sql`, seção 6 | OBSOLETO | linhas 215-252 (`10ced7a1`): revogar por coluna não vence o acesso dado à tabela, então a `main` revoga a tabela e expõe a view. Conferido em produção: view existe, migration registrada, `anon` e `authenticated` sem leitura de `credentials` |
| `supabase/rollbacks/20261229200000_*.sql` | OBSOLETO | linhas 7-11 (`10ced7a1`) |
| `supabase/functions/melhor-envio-api/index.ts` | era PENDENTE, hoje INCORPORADO | a leitura da credencial salva na tela entrou em `10ced7a1` e se perdeu em `4cc815ef`; voltou em `31a61df0`, linhas 112-125 |

Os demais arquivos da branch já eram iguais ou estavam absorvidos na `main`.

## Reauditoria das excluídas

Feita depois das exclusões, commit por commit, incluindo os intermediários: cada linha adicionada foi procurada na `main`.

| Branch | Linhas que faltam na `main` | Conclusão |
|---|---|---|
| `chore-prova-braspress` | 0 (só um `# vazio` temporário) | nada perdido |
| `chore-prova-braspress2` | 0 (`consulta.sql` foi movido dentro da própria branch) | nada perdido |
| `docs-adr-mapas` | 0 | nada perdido |
| `fix-conciliacao-nao-paga-duas-vezes` | 0 | nada perdido |
| `fix-e107-volta-e-cifra` | só as versões substituídas da tabela acima | nada perdido, mas a etapa E107 estava pela metade |

Também foram cruzadas as 42 PRs mergeadas desde a base dessas branches, em busca de linhas de uma apagadas por outra. Também foi lido o que essas PRs removeram de código anterior a elas. Perdas involuntárias encontradas:

| O que se perdeu | Onde | Situação |
|---|---|---|
| token do Melhor Envio salvo na tela | PR 1542 apagou o que a 1536 fez | devolvido na PR 1556 |
| prazo médio em Configurações de Frete aparecia vazio | `b5945ca5` tirou a coluna da consulta | devolvido na PR 1561 |
| resolver ocorrência sem internet | PR 1553 trocou o botão e deixou a fila do aparelho de fora | devolvido na PR 1561 |
| `MELHOR_ENVIO_TOKEN` no catálogo de secrets | PR 1536 | devolvido na PR 1561 |

O que faltava na E107 foi terminado na [PR 1561](https://github.com/adm01-debug/Loggi_Flow_V2/pull/1561): a tela gravava a credencial com nomes que nenhuma função lia, parte das funções ignorava a tela e o papel `dev` não podia ser concedido.

As cinco pontas continuam recuperáveis: quatro em `refs/pull/{1509,1510,1496,1503}/head` e a `e107` na tag `arquivo/2026-12-31/e107-volta-e-cifra`.

## Criadas nesta sessão

| Branch | SHA da ponta | Veredito | Prova | PR |
|---|---|---|---|---|
| `claude/fix-melhor-envio-credencial-tela-261231-0843` | `872cee3d14b686356fd63403a66d94647a9ad4c5` | EXCLUÍDA | squash `31a61df0` | [1556](https://github.com/adm01-debug/Loggi_Flow_V2/pull/1556) mergeada |
| `claude/fix-credencial-tela-ponta-a-ponta-261231-1257` | ponta da PR 1561 | EXCLUÍDA após o merge | squash na `main` | [1561](https://github.com/adm01-debug/Loggi_Flow_V2/pull/1561) |
| `claude/docs-auditoria-branches-261231-1227` | ponta da PR deste relatório | EXCLUÍDA após o merge | este arquivo na `main` | a PR que trouxe este arquivo |

## MANTIDAS (bot)

| Branch | SHA da ponta | +a/-b | Prova | PR |
|---|---|---|---|---|
| `dependabot/npm_and_yarn/radix-ui/react-slider-1.7.3` | `a2551e0a223eeb18434046e27ac141f99a27f922` | +1/-28 | merge-tree limpo, resíduo de 2 arquivo(s) | [1522](https://github.com/adm01-debug/Loggi_Flow_V2/pull/1522) aberta |
| `dependabot/npm_and_yarn/typescript-7.1.2` | `5d108a525b2c08f1c38097883100a37ae9b5e383` | +1/-31 | merge-tree limpo, resíduo de 2 arquivo(s) | [1521](https://github.com/adm01-debug/Loggi_Flow_V2/pull/1521) aberta |

## ATIVAS (não tocadas)

Resultado de `git merge-tree --write-tree main B`: INCORPORADA = mesma árvore da `main`, pode sair quando fizer 24 h sem commit;
CONFLITO = rc=1, resíduo não classificado porque a branch está ATIVA; rc=128 = branch gerada, sem histórico comum.

| Branch | SHA da ponta | Último commit | +a/-b | Resultado mecânico | PR |
|---|---|---|---|---|---|
| `automation/types-sync` | `2cc25f2d2c0f05d3dc2871fb97c5b77368da2eeb` | 2026-12-30 19:31 +00 | +1/-24 | INCORPORADA | 1529 mergeada |
| `claude/feat-cadastro-fechado-301230-1155` | `b785220bea5baed598e1041ca6d33f17a07904cd` | 2026-12-30 15:32 -03 | +1/-28 | INCORPORADA | 1515 mergeada |
| `claude/feat-e284-corrida-lalamove-291229-1620` | `809c4732a2edcad3702b632c4a8bbd3c84371b38` | 2026-12-30 18:29 -03 | +28/-24 | CONFLITO | 1504 mergeada |
| `claude/feat-e284-pedir-corrida-311230-2300` | `1403685ae32125d83e03deb2e2200d6ade6f5459` | 2026-12-30 20:58 -03 | +3/-20 | INCORPORADA | 1533 mergeada |
| `claude/feat-e365-operador-cancelamento-301230-1215` | `5d8f05d08cff6c7332e00c69a459e6541715352f` | 2026-12-30 16:25 -03 | +3/-24 | CONFLITO | 1516 fechada |
| `claude/feat-e699-ocorrencia-vira-tarefa-311231-0430` | `193bd82093b8602ac85d66d2c6f6e359a90c63f7` | 2026-12-31 11:07 +00 | +9/-6 | CONFLITO | 1549 fechada |
| `claude/feat-fecha-leitura-tabelas-sensiveis-311231-0939` | `e43b63d64381f5d8f2814531f68dff33a5d54579` | 2026-12-31 09:51 -03 | +1/-1 | resíduo de 2 arquivo(s) | 1559 aberta |
| `claude/feat-retira-regras-originais-logistica-reversa-311231-0955` | `36c3dfcb7e6dd095fd1a7e8104bac96d797f44ee` | 2026-12-31 10:30 -03 | +1/-0 | resíduo de 2 arquivo(s) | 1560 aberta |
| `claude/feat-kit-0234-banco-261229-1306` | `3675bc6a4319b72b0c7b2a7a2ec034e50cc71607` | 2026-12-30 21:26 -03 | +4/-18 | INCORPORADA | 1528 mergeada |
| `claude/fix-1504-publicar-sem-parametro-liberador-311230-1840` | `9f3821439803fc2d0f80e1f5bdb6a5a07b322420` | 2026-12-30 16:08 -03 | +26/-38 | CONFLITO | sem PR |
| `claude/fix-1505-globalsearch-view-311231-0900` | `ea10dbfd3a7234b0bdf2581b33d3e75b9ea5daef` | 2026-12-30 23:26 -03 | +10/-35 | CONFLITO | 1536 mergeada |
| `claude/fix-1514-rollback-anon-transportadoras-311230-1815` | `f1c74bff0d7697152e0db85cf8c7ce4aaceda60c` | 2026-12-30 15:38 -03 | +3/-31 | CONFLITO | sem PR |
| `claude/fix-1514-subs-311230-1900` | `7a8f2ff492a07f736ad76e38baace74adeeb2c55` | 2026-12-30 16:25 -03 | +3/-24 | CONFLITO | sem PR |
| `claude/fix-1516-e365-audit-logs-colunas-311230-1820` | `ece54f6d9a42e8bb920fcf179884240c429e6f96` | 2026-12-30 16:11 -03 | +3/-31 | CONFLITO | sem PR |
| `claude/fix-1516-subs-311230-1900` | `5d8f05d08cff6c7332e00c69a459e6541715352f` | 2026-12-30 16:25 -03 | +3/-24 | CONFLITO | sem PR |
| `claude/fix-cifra-credenciais-sem-apagar-310112-0905` | `811ebd5cc0ae42b6ae608de62d1da088dd49bf27` | 2026-12-31 09:08 -03 | +2/-4 | INCORPORADA | 1555 mergeada |
| `claude/fix-corrida-valor-nao-cai-311230-2100` | `0903fd9e84eacca3c8c3738fa805a211b73e1553` | 2026-12-30 17:14 -03 | +27/-24 | CONFLITO | sem PR |
| `claude/fix-desfazer-com-transacao-320101-0000` | `e23b0b860836347fc710807282d628ba12079e9f` | 2026-12-31 07:06 -03 | +1/-5 | INCORPORADA | 1551 mergeada |
| `claude/fix-e107-colunas-sem-segredo-311230-0210` | `6e6a414bc72f729bfbd2b68103134938ec0c9057` | 2026-12-31 04:16 -03 | +2/-8 | INCORPORADA | 1548 mergeada |
| `claude/fix-e168-pula-sem-cadastro-311231-0115` | `835c521f051ac39019b2ad99720466a4d9b96692` | 2026-12-30 22:58 -03 | +2/-17 | INCORPORADA | 1535 mergeada |
| `claude/fix-e170-revoga-anon-301230-2135` | `5780130413bd3d88564cef2b0ece6f47dd619d6b` | 2026-12-30 18:41 -03 | +2/-30 | CONFLITO | 1532 mergeada |
| `claude/fix-e364-prova-valor-gravado-301230-1400` | `f4347a561cd54b36efa066ee6fbf52bb32645de6` | 2026-12-30 13:42 -03 | +10/-34 | CONFLITO | 1523 mergeada |
| `claude/fix-e365-desfazer-9227-311230-0230` | `6a7fb589628840853ba08bc3cf1c4a824c060172` | 2026-12-31 04:00 -03 | +5/-8 | CONFLITO | sem PR |
| `claude/fix-e590-milhar-vira-centavos-311230-1930` | `19354b1b768e3f04e97a961eb46752beae715402` | 2026-12-30 16:38 -03 | +3/-38 | INCORPORADA | 1530 mergeada |
| `claude/fix-rollback-alcada-nao-abre-tabela-310112-0920` | `5b73b3a0b5432560f55ea3f311f5bd08e9a4f9d0` | 2026-12-31 09:18 -03 | +1/-2 | INCORPORADA | 1557 mergeada |
| `contexto` | `ce97563775d8e74edfba61afee807d52c797aa01` | 2026-12-31 12:05 +00 | +1/-5516 | rc=128 | sem PR |

`contexto` é regerada por automação a cada poucos minutos, então o SHA muda sozinho.
As branches `fix-cifra-credenciais-sem-apagar`, `fix-rollback-alcada-nao-abre-tabela`, `feat-fecha-leitura-tabelas-sensiveis` e `feat-retira-regras-originais-logistica-reversa` surgiram durante a auditoria.

## Excluídas por outra sessão durante a auditoria

| Branch | SHA da ponta | Onde está o conteúdo |
|---|---|---|
| `claude/fix-conciliacao-pagina-e-indice-unico-311231-0620` | `471686843478191bf14a43adde89ca26e982c63b` | [1550](https://github.com/adm01-debug/Loggi_Flow_V2/pull/1550) fechada; ponta guardada na tag `arquivo/2026-12-31/pr1550` |
| `claude/fix-rebase-1550-320101-0835` | `66c3933b3f72637a4812eff51a2a98cf13244dd1` | [1554](https://github.com/adm01-debug/Loggi_Flow_V2/pull/1554) mergeada (`79621174`) |

## Achados fora do escopo (não corrigidos)

- **Token do Melhor Envio salvo na tela:** nenhuma transportadora tem credencial cifrada em produção, então hoje vale o token do ambiente. Cotação real com token salvo pela tela: NÃO VERIFICADO.
- **Melhor Envio fora da seleção inteligente:** `supabase/functions/smart-carrier-selection/index.ts:299` usa o código do banco (`melhor_envio`), mas as credenciais e o gateway usam `melhor-envio` (`_shared/carrierCredentials.ts`, `_shared/carrierRegistry.ts:146`). Ela nunca é cotada ao vivo ali, só pela tabela. NÃO VERIFICADO com cotação real.
- **Migrations na `main` e fora do banco:** às 13:35 UTC de 31/12/2026 não constavam em `schema_migrations`: `20261229120000`, `20261230090000`, `20261230100000`, `20261230121500`, `20261231070000`, `20261231150000`, `20270101010000`, `20270101020000` e `20270101030000`. Estão sendo aplicadas fora desta sessão, em ordem, pelo workflow `aplicar-migration.yml` (`20261229180000` e `20261231010000` entraram durante a auditoria). Esta sessão não aplicou nenhuma.
- **Site publicado parado em 07/12/2026:** a Vercel recusa os deploys (`Deployment was blocked`), então nenhuma tela mergeada depois disso chegou ao usuário.
