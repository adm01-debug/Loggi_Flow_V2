# Reauditoria técnica em 20 dimensões, 25/12/2026

> Retrato datado, não fonte de verdade. Commit auditado: `e7c8a510` (`main`, 24/12/2026 22:47 UTC). Banco `jvfhclubfpxrtrrazrgr`, só leitura.
> Continua [2026-11-28_auditoria_tecnica_20_dimensoes.md](../2026-11-28_auditoria_tecnica_20_dimensoes.md), linha de base com 78 achados. O roteiro pede 22 dimensões e descreve 20; foram auditadas as 20.
> Só auditoria: nada foi corrigido, no código ou no banco.

## Nota geral ponderada: **4,8 / 10** (28/11: 4,2)

**Em uma frase:** a base melhorou de verdade em um mês, mas o sistema ainda não está pronto para a operação real, porque os pontos por onde entram dados e dinheiro (webhooks, importação, conciliação, permissões) têm defeitos que só não causaram prejuízo por falta de uso. As tabelas de clientes, coletas, entregas e cotações estão com 0 linha.

| Parte | Dimensões |
| --- | --- |
| [1. Arquitetura, código e performance](1_arquitetura_codigo_performance.md) | 1, 12, 14, 15, 18 |
| [2. Segurança, acesso e dados](2_seguranca_acesso_dados.md) | 2, 3, 4, 6, 16 |
| [3. Negócio, validação e testes](3_negocio_validacao_testes.md) | 11, 17, 19 |
| [4. Operação, infraestrutura e processos](4_operacao_infra_processos.md) | 5, 7, 8, 9, 10, 13, 20 |

## 1. Inventário (Fase 0)

| Item | Valor em 25/12 | 28/11 |
| --- | --- | --- |
| Repositório | público, 3.888 arquivos, 745 commits desde 28/11 | 1.653 arquivos |
| Stack | React 18, TypeScript, Vite 6, Tailwind/shadcn, TanStack Query, Supabase (Postgres 17.6, Auth, Storage, Edge Functions em Deno), PWA | igual |
| Front | 905 arquivos, 159.929 linhas (sem testes); 95 rotas em `src/lib/routes.ts` | 646, 117.392 |
| Edge functions | 55 funções, 41.022 linhas | 43, 13.554 |
| Integrações | Rodonaves, Braspress, Lalamove, Melhor Envio, Evolution (WhatsApp), OpenWeather, Resend, IA, Upstash, malha de eventos do ecossistema | + Bitrix24, retirado |
| Banco | 161 tabelas em `public`, 364 policies, 174 funções, 153 triggers, 645 índices, 355 MB | 126 tabelas |
| Dados de negócio | 0 cliente, 0 coleta, 0 entrega, 0 cotação; 5 transportadoras, 53 faixas de frete, 8 conciliações sem item | 0 |
| Contas | 8, sendo 3 administradores | |
| Automação | 40 cron jobs ativos, 19 workflows | 29 e 18 |
| Migrations | 380 no repositório, 374 aplicadas | 272 |
| Ambientes | só produção: Vercel `loggi-flow-v2` (time `promo-brindes-2027`) e Supabase; sem ambiente de teste | igual |
| Último deploy bom do front | 24/12 21:17 UTC, `895f9bac`; os 2 commits seguintes estão bloqueados na Vercel | 26/11 |
| Último deploy das edges | 24/12 11:56 UTC, sucesso | |

### Gates do HEAD (lidos no log da CI, não reexecutados)

| Gate | Resultado |
| --- | --- |
| 10 checks obrigatórios | todos verdes |
| ESLint | 0 erro, 0 aviso, com 157 supressões |
| Vitest | 668 arquivos, 5.081 testes, 0 falha |
| Deno | 1.257 passaram, 0 falha, 47 ignorados |
| Cobertura | 50,96% linhas, 49,63% instruções, 43,49% ramos, 45,01% funções |
| Bundle | 299 KiB gz em toda rota (eram 581); home 891 KiB |
| Alertas do GitHub | 1 de dependência (médio, só desenvolvimento), 3 do CodeQL |

## 2. Dimensões

As 20 dimensões, cada uma com nota, justificativa, evidências, checklist, gaps e ações, estão nas quatro partes acima.

## 3. Scorecard

| # | Dimensão | Peso | 28/11 | 25/12 | Gap principal para 10/10 |
| --- | --- | --- | --- | --- | --- |
| 1 | Arquitetura | ×2 | 5,0 | **5,5** | `main` à frente do banco e chaves de cache sem dono |
| 2 | Autenticação | ×3 | 4,5 | **4,5** | Segundo fator e bloqueio de login que não protegem ninguém hoje |
| 3 | Autorização | ×3 | 4,0 | **4,5** | Duas migrations de fechamento sem efeito em produção |
| 4 | Banco de dados | ×2 | 5,0 | **5,5** | 3 migrations pendentes, preço de frete sem regra, cópia antiga ligada |
| 5 | CI/CD | ×1 | 4,5 | **5,0** | Edge publica sem esperar a CI |
| 6 | Data Integrity | ×3 | 4,5 | **4,0** | Webhooks recusam o formato dos parceiros desde 24/12 |
| 7 | Documentação | ×1 | 4,5 | **5,0** | Documentos de emergência se contradizem |
| 8 | Infraestrutura | ×1 | 4,0 | **4,0** | Sem restauração testada e sem ambiente de teste |
| 9 | Logging / Monitoring | ×1 | 3,0 | **4,5** | Falha automática não avisa ninguém |
| 10 | Observabilidade | ×1 | 3,0 | **3,5** | Sentry desligado em produção |
| 11 | Lógica de negócio | ×1 | 3,5 | **4,0** | Economia inventada na home; Rodonaves sem credencial |
| 12 | Manutenibilidade | ×1 | 4,5 | **5,5** | Dívida de tamanho escondida atrás de "0 avisos" |
| 13 | Operacionalidade | ×1 | 3,5 | **4,5** | Disjuntor que não abre; chave de desligar só na tela |
| 14 | Performance | ×1 | 5,5 | **6,0** | Home de 891 KiB e listas cortadas em 500 |
| 15 | Qualidade de código | ×1 | 5,0 | **5,5** | 41 mil linhas de edge sem lint |
| 16 | Segurança | ×3 | 3,0 | **4,5** | Token da conta no E2E e operação paga sem papel |
| 17 | Testes | ×2 | 3,5 | **6,0** | Acesso entre pessoas logadas nunca testado |
| 18 | Tipagem | ×2 | 5,5 | **5,5** | `types.ts` editado à mão esconde quebra |
| 19 | Validação | ×2 | 4,0 | **5,0** | Importação recusa o próprio modelo; "1.500" vira 1,50 |
| 20 | Operações / processos | ×1 | 5,0 | **4,5** | "Pronto" sem prova de efeito em produção |
| | **Nota ponderada** | 33 | **4,2** | **4,8** | 159,5 pontos ÷ 33 |

Conta: ×3 = 17,5 × 3 = 52,5 · ×2 = 27,5 × 2 = 55 · ×1 = 52. Total 159,5.

### O que aconteceu com os 78 achados de 28/11

| Situação | Quantidade | Números |
| --- | --- | --- |
| Resolvido | 21 | 3, 8, 13, 20, 21, 22, 27, 31, 34, 35, 36, 50, 51, 53, 54, 56, 58, 70, 71, 74, 75 |
| Parcial | 36 | 1, 2, 4, 7, 10, 12, 14, 15, 16, 17, 18, 19, 25, 26, 28, 29, 32, 37, 39, 40, 43, 44, 45, 46, 52, 57, 60, 61, 65, 66, 67, 68, 69, 72, 76, 77 |
| Aberto | 21 | 5, 6, 9, 11, 23, 24, 30, 33, 38, 41, 42, 47, 48, 49, 55, 59, 62, 63, 64, 73, 78 |

Pioraram: 6 (webhooks) e 59 (prefetch, hoje com risco de apagar cadastro).

## 4. Top 10 ações por ROI

| # | Ação | Dimensões | Impacto | Esforço | Quem destrava |
| --- | --- | --- | --- | --- | --- |
| 1 | Voltar a aceitar os webhooks das transportadoras | 6 | Alto | Baixo | PR comum |
| 2 | Fechar as permissões que ficaram abertas e aplicar as 3 migrations pendentes | 3, 1, 4 | Alto | Baixo | Dono (banco) |
| 3 | Consertar a importação em massa e o "1.500 vira 1,50" | 19 | Alto | Baixo | PR comum |
| 4 | Tirar o prefetch que pode apagar dados de cliente | 1 | Alto | Baixo | PR comum |
| 5 | Fazer o bloqueio de login bloquear e fechar o cadastro | 2 | Alto | Baixo | Dono (cadastro) |
| 6 | Tirar os números inventados da home | 11 | Alto | Baixo | PR comum |
| 7 | Ligar secret scanning e tirar o token da conta do E2E | 16, 5 | Alto | Baixo a médio | Dono (CI e segredo) |
| 8 | Credencial da Rodonaves e endereço do Sentry em produção | 11, 10 | Alto | Baixo | Dono (acesso) |
| 9 | Deploy da Vercel só para a `main` e das edges só com CI verde | 8, 5 | Alto | Baixo a médio | Dono (CI) |
| 10 | Exigir papel em compra de frete e em webhook de saída | 16, 3 | Alto | Médio | Dono (quem pode comprar) |

## 5. Roadmap em 3 ondas

### Quick wins, 1 a 3 dias

- [ ] Webhooks v1 e v2 aceitos nos 4 receptores, com teste do corpo real (6)
- [ ] Policies de INSERT que sobraram e EXECUTE de `PUBLIC` removidos, com prova no banco (3)
- [ ] 3 migrations pendentes aplicadas (1, 4)
- [ ] Importação em massa e leitor único de dinheiro (19)
- [ ] Prefetch de Clientes e Envios removido; listas de Rotas e Transportadoras separadas (1)
- [ ] Bloqueio de login respeitado, sem travar o escritório (2)
- [ ] Números inventados fora da home (11)
- [ ] `finalizado` contado no painel OTIF (11)
- [ ] Secret scanning e push protection ligados (16)
- [ ] `git.deploymentEnabled` na Vercel (8)
- [ ] Credencial da Rodonaves e DSN do Sentry (11, 10)
- [ ] Regra contra `innerHTML` religada (15)
- [ ] Rastreio público só por código (16)

### Sprint 1, 1 a 2 semanas

- [ ] E2E sem token da conta Supabase (16, 5)
- [ ] Papéis de operador e financeiro em edges, policies e rotas (3, 16)
- [ ] Cadastro por convite e segundo fator obrigatório para admin, cobrado no servidor (2)
- [ ] Idempotência com estado nos 5 receptores e chave em operação paga (6)
- [ ] Conciliação em RPC, uma entrega por remessa (6)
- [ ] Deploy de edge após CI, em fila; migration só da `main`; gate de migration pendente (5)
- [ ] Vigia de rotinas com aviso a uma pessoa e monitor externo (9)
- [ ] Disjuntor corrigido e chave de desligar no servidor (13)
- [ ] CHECK e faixa sem sobreposição na tabela de frete (4)
- [ ] Cópia do banco antigo encerrada; credenciais de transportadora cifradas (4, 16)
- [ ] Seleção de transportadora com cotação real; previsão no fuso de São Paulo (11)
- [ ] `types.ts` protegido e resposta de transportadora validada (18)
- [ ] Documentos de emergência corrigidos (7)

### Sprint 2, 2 a 4 semanas

- [ ] Cópia própria diária e restauração mensal medida (8)
- [ ] Banco recriável e testes de acesso por papel em Postgres efêmero (4, 17)
- [ ] E2E de escrita obrigatório, fora de produção (17)
- [ ] Uma fórmula de cotação, um OTIF, parâmetros que valem (11)
- [ ] Paginação e busca no servidor; precache enxuto; home sem mapa estático (14)
- [ ] Lint nas edges, cliente tipado, `complexity` e catraca de supressões (15, 18, 12)
- [ ] Sentry com versão e source map; p95 por edge (10)
- [ ] LGPD de ponta a ponta (16)
- [ ] `service_role` e senha do Postgres trocadas (8)

### Backlog

- [ ] Fatiar `rodonaves-api` e dividir as 4 telas mais alteradas (1, 12)
- [ ] Formatação única, commitlint, Dependabot agrupado, tag por entrega (15, 20)
- [ ] Índices sem uso e `auth.uid()` por linha, após 30 dias de tráfego real (4)
- [ ] Teste de invasão com relatório datado (16)
- [ ] Teste de carga com meta (17)

## 6. Decisões que só o dono pode tomar

1. Autorizar as mudanças no banco de produção: permissões, 3 migrations pendentes e fim da cópia antiga, que apaga dados.
2. Quem pode comprar frete, criar e cancelar coleta, e quem vê custo e fatura.
3. Fechar o cadastro público e exigir segundo fator dos 3 administradores.
4. Fornecer o acesso da Rodonaves e combinar a janela de troca das chaves do banco.
5. Custo: cópia de segurança fora do Supabase, ambiente de teste, monitor externo e, se a mudança de configuração não bastar, plano da Vercel.
6. Encarregado de dados (LGPD), prazo de guarda e quem recebe o alerta quando algo para.
7. Repositório público ou privado: este relatório descreve falhas ainda abertas.

## 7. Não auditável nesta sessão

| O quê | Por quê e onde foi procurado | Como verificar |
| --- | --- | --- |
| Cadastro aberto no servidor, tamanho mínimo de senha, CAPTCHA, prazo de sessão | NÃO AUDITÁVEL, acesso insuficiente: fica na configuração do Supabase Auth, fora do `config.toml` e do banco | Token da Management API ou tela Authentication |
| Plano, PITR, retenção e último backup | NÃO AUDITÁVEL: só o arquivamento de WAL é visível no banco (87.952 arquivos, 0 falha) | Management API ou tela Database, Backups |
| Secrets e versões publicadas das edges, edges órfãs | NÃO AUDITÁVEL: o conector do banco não lista; o 503 da Rodonaves foi visto pela resposta do cron | `supabase functions list` e `secrets list` |
| `max_rows` da API do banco | NÃO AUDITÁVEL: configuração do PostgREST | Tela Settings, API |
| Comportamento no navegador e Web Vitals reais | Não testado: exigiria sessão real, e a telemetria está poluída por testes | Conta de teste e telemetria limpa |
| Desempenho com volume | Sem dado: tabelas de negócio vazias | Ambiente de teste com dados semeados |
| Contratos reais das transportadoras | Não houve chamada às APIs dos parceiros | Ambiente de homologação de cada uma |

## 8. Método e limites

Quatro frentes de leitura de código, com consolidação e conferência das citações mais graves no HEAD. As afirmações sobre banco, GitHub, Vercel e Sentry foram medidas em 25/12 entre 07:20 e 07:30 UTC. Não houve instalação de pacotes: lint, tipos, testes e build vêm do log da CI. "PROVADO" indica reprodução local em Node ou Postgres 16 descartável. Notas comparáveis às de 28/11 com ressalva: mesma escala, auditoria diferente. Segredos aparecem por nome ou arquivo, nunca por valor; dados de pessoas não aparecem.

## 9. Nota final: 4,8 / 10

O Loggi Flow V2 está em nível **intermediário inicial**: tem estrutura, testes e disciplina de um sistema maduro, e ainda não tem a confiabilidade de um. Em 27 dias a segurança subiu de 3,0 para 4,5 e os testes de 3,5 para 6,0, com gates que agora dizem a verdade. O que segura a nota é outro padrão: mudanças dadas como prontas sem prova de efeito em produção. Duas migrations de segurança não fecharam nada, a conciliação automática nunca gravou uma linha e a atualização dos webhooks de 24/12 parou de aceitar os parceiros, tudo com a CI verde. Os 13 quick wins custam dias, não meses, e quase todos são de baixo esforço; feitos com prova em produção, tiram o risco do primeiro dia de operação real. Chegar perto de 10 depende do que não se resolve só com código: ambiente de teste, restauração comprovada, papéis definidos pela direção e um mês de uso real medido.
