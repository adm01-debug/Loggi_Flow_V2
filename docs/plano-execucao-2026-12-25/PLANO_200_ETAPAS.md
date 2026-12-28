# Plano de 200 etapas — Loggi Flow V2

## 1. Cabeçalho

| Campo | Valor |
|---|---|
| Sistema | Loggi Flow V2 (`adm01-debug/Loggi_Flow_V2`, base `main`) |
| Auditoria | `docs/audit/2026-12-05_auditoria_exaustiva_planejado_vs_implementado.md`, anexos A a J em `docs/audit/2026-12-05_auditoria_exaustiva/` e consolidado `docs/audit/2026-12-14_o_que_falta/` |
| HEAD auditado | `ac9d6bb` (05/12), reconferido em `b71d7af` (14/12) |
| HEAD atual | `e7c8a510` (24/12), 237 commits depois de `b71d7af` |
| Data do plano | 25/12/2026 |
| Itens abertos na auditoria em 14/12 | 1330 |
| Fechados desde então | 604: 314 marcados como concluídos nos planos do repositório, 264 conferidos como resolvidos no código ou no banco, 26 obsoletos |
| Itens em aberto hoje, todos cobertos | **726** (350 parciais, 182 abertos, 173 bloqueados, 21 não verificados) |
| Etapas | **200** (5 de preparação, 185 em 8 ondas, 10 de fechamento) |
| Risco | R0: 35, R1: 50, R2: 36, R3: 79. As 79 etapas R3 pedem aprovação humana |
| Decisões pendentes | 39, que seguram diretamente 84 etapas |

**Como a auditoria foi lida.** O documento-mestre, os textos fora de tabela dos anexos, o consolidado de 14/12 e o banco ao vivo foram lidos inteiros. As tabelas dos anexos entraram pelo `itens.csv` do consolidado (1.778 linhas, 618 KB), que as reúne linha a linha; as 1.330 linhas abertas foram revalidadas uma a uma contra o código de `e7c8a510`, em 8 lotes. Os 314 itens marcados como concluídos nos planos foram aceitos pela marcação, sem nova conferência. Tamanho dos arquivos: mestre 21 KB; anexos A 48, B 91, C 35 e 5, D 43, E1 48, E2 40, E3 95, F 21, G 12 e 3, H1 65, H2 71, I1 a I3 66, J 126 KB; consolidado: README 10, itens 618, órfãos 13 KB.

**O que não foi verificado.** Segredos das edge functions, configuração do Auth, servidor Braspress por chamada real e telas no navegador. Isso virou etapa de verificação (E003, E005, E010) e está marcado onde importa. O banco foi lido só com SELECT em 25/12, por volta das 07h20 UTC.

**Convenção dos IDs.** ID igual ao da auditoria. `H1-NNN` e `H2-NNN` são a ordem da linha no anexo, que não tem ID próprio. `·I` é a reconferência I1 a I3 da mesma etapa. `~2` é repetição do mesmo ID no anexo. `OBS-…` são itens fora das tabelas: `M41` a `M8` são as seções do documento-mestre, `D` e `J` são os textos dos anexos.

**Arquivos.** Este plano; as 200 etapas por onda em `etapas/` e a matriz em `matriz_rastreabilidade.md`, separadas para o arquivo principal continuar legível no GitHub; `plano_200_etapas.csv` (rastreador); e `itens_fechados.csv` (prova de cada item conferido como resolvido ou obsoleto).

## 2. Resumo para o dono

1. **Onda 1 (E006–E033):** o site volta a receber toda correção, e só entra, vê e mexe quem pode.
2. **Onda 2 (E034–E055):** some da tela o que é inventado ou promete o que não faz.
3. **Onda 3 (E056–E077):** avisos, alertas, regras e rastreio passam a rodar sozinhos, com aviso quando falham.
4. **Onda 4 (E078–E098):** o operador trabalha sem depender de admin, e entra o primeiro piloto com pedido real.
5. **Ondas 5 e 6 (E099–E116, E117–E136):** Rodonaves completa; depois Braspress, Lalamove e Melhor Envio.
6. **Onda 7 (E137–E164):** cadastros, conferência de fatura, contestação, indenização, devolução e mapa.
7. **Onda 8 (E165–E190):** celular, sessão, LGPD, testes, monitoramento e limpeza. O fechamento (E191–E200) corrige documentos e zera o inventário.
8. **Depende de você:** 39 decisões na seção 3. As que mais destravam são D30 (pedidos), D02 (operador), D07 (Rodonaves), D08 (banco) e D01 (cota da Vercel).
9. **Hoje a produção está sem operação:** 0 envios, 0 coletas e 0 clientes. O piloto (E084) é o que prova o resto.

## 3. Decisões pendentes

Todas dependem do dono. Dá para responder numa mensagem só, no formato "D01 B, D02 A". Custos citados são a confirmar na data da contratação. Quando "se não houver resposta" descreve um caminho seguro, a etapa pode executar só esse caminho; o resto fica bloqueado.

**D01 — Como parar de travar o site por excesso de deploys?**

- Itens afetados: OBS-1412-01
- Opções: (A) subir o plano da Vercel: custo mensal novo, resolve no dia. (B) deixar de gerar prévia para branch de agente: sem custo, resolve no dia, perde-se a prévia dessas branches. (C) não mexer: correções aprovadas ficam sem chegar ao site em dias de muito trabalho.
- Recomendação: B, porque as prévias quase não são usadas e a trava já segurou dois merges em 24/12.
- Etapas bloqueadas: E006
- Esperam junto, por dependência: E178, E184
- Se não houver resposta: seguir mergeando e, a cada merge, conferir se a produção recebeu; o que ficar preso espera a cota virar.

**D02 — O operador pode atualizar os envios, coletas e ocorrências que ele opera?**

- Itens afetados: H1-002, H1-015, H1-016, H1-017, H1-027, H1-222, H2-021, #15, H1-033, H1-039, H1-040, H1-079, H1-042
- Opções: (A) sim, com registro de quem mudou: libera a rotina sem admin. (B) não: tudo passa por um dos admins.
- Recomendação: A. Sem isso o sistema não roda no dia a dia.
- Etapas bloqueadas: E078, E080
- Esperam junto, por dependência: E079, E081, E082, E084, E087, E088, E090, E091, E093–E097, E109, E120, E133, E134, E137–E140, E144–E147, E150–E152, E154–E156, E158–E160, E170, E175, E177, E186, E188, E189
- Se não houver resposta: só a mensagem clara de falta de permissão (E079) é feita.

**D03 — Quantos papéis o sistema terá?**

- Itens afetados: 07-03, H1-223, H2-022, H2-023, DB-NEW-06, UI-Seguranca-03
- Opções: (A) só admin e operador, retirando a matriz de permissões que ninguém aplica: rápido. (B) criar gestor, motorista e financeiro com regra no banco: semanas de trabalho.
- Recomendação: A por enquanto; B quando houver equipe que precise.
- Etapas bloqueadas: E081
- Se não houver resposta: manter os dois papéis e a matriz marcada como informativa.

**D04 — Quem pode criar conta?**

- Itens afetados: OLD-1128-03, OLD-1128-25, H1-225, H2-003, H2-004, S5, H2-028, H2-029, UI-GerenciamentoUsuarios-02
- Opções: (A) só por convite, e Google só com e-mail da empresa. (B) manter cadastro aberto com aprovação de um admin.
- Recomendação: A: menos risco e menos trabalho.
- Etapas bloqueadas: E010, E011
- Esperam junto, por dependência: E012, E018, E032
- Se não houver resposta: nada muda; o cadastro segue aberto.

**D05 — A segunda etapa de login será obrigatória para admins, e as sessões poderão ser encerradas à distância?**

- Itens afetados: H2-011, O-08, A-25, 07-01, H1-238, H2-010, DB-NEW-05, S8, F44, OLD-1128-05, H2-031, H2-032, UI-Seguranca-01, S7 e mais 5 (matriz)
- Opções: (A) sim, com 7 dias para cada admin cadastrar o aplicativo. (B) opcional, como hoje.
- Recomendação: A. Hoje nenhum admin tem segunda etapa.
- Etapas bloqueadas: E016–E018, E032
- Esperam junto, por dependência: E173
- Se não houver resposta: deixar a tela pedir, sem obrigar.

**D06 — Trocar agora as senhas e tokens de transportadora que já circularam?**

- Itens afetados: H1-063, H2-039, RTE-031, S1, RTE-187, 05-14, H2-209, BRP-001, H1-155
- Opções: (A) trocar todos numa janela de 1 a 2 horas, com cotação automática parada nesse tempo. (B) só fechar o acesso e trocar depois.
- Recomendação: A, na mesma semana do fechamento.
- Etapas bloqueadas: E007–E009
- Esperam junto, por dependência: E060, E061, E100, E103, E105–E111, E113, E118–E123, E140, E148, E174, E180
- Se não houver resposta: preparar o script e deixar pronto para aplicar no dia do sim.

**D07 — Autoriza gravar a credencial da Rodonaves no servidor das funções?**

- Itens afetados: RTE-192, RTE-199, 200, H1-083, H1-089, H1-103, H1-105, H1-106, H1-107, H1-108
- Opções: (A) sim: rastreio e cotação passam a rodar. (B) não: Rodonaves continua manual.
- Recomendação: A. Hoje as rotinas rodam e respondem "não configurado".
- Etapas bloqueadas: E060, E061
- Esperam junto, por dependência: E100, E103, E105–E111, E113, E140, E148, E180
- Se não houver resposta: manter o canal manual.

**D08 — Autoriza aplicar as 6 mudanças de banco já revisadas que não chegaram à produção?**

- Itens afetados: A-24, FRONT-120, FRONT-123, FRONT-123·I, BRP-088, H1-175
- Opções: (A) aplicar uma a uma, com conferência e volta pronta. (B) descartar as que não fazem mais sentido.
- Recomendação: A. A do rastreio público e a da idempotência destravam outras etapas; a do rastreio Braspress espera D15.
- Etapas bloqueadas: E056
- Esperam junto, por dependência: E057–E059, E075, E083, E084, E115, E127, E129, E132, E158, E179, E188
- Se não houver resposta: nenhuma mudança de banco nova entra na frente delas.

**D09 — Pode encerrar de vez a cópia do banco antigo do Lovable?**

- Itens afetados: S2-01, DB-NEW-08
- Opções: (A) desligar as rotinas, apagar as tabelas de cópia e a chave antiga. (B) manter.
- Recomendação: A. O banco de origem não responde mais. A exclusão não tem volta, por isso há exportação antes.
- Etapas bloqueadas: E028
- Esperam junto, por dependência: E057, E058
- Se não houver resposta: só desligar as rotinas, sem apagar.

**D10 — Onde fica o backup diário e quanto tempo guardar?**

- Itens afetados: H2-047, OLD-1128-16, H2-048, 10-06
- Opções: (A) armazenamento da Cloudflare já usado pela empresa, 30 dias: custo baixo, a confirmar. (B) plano pago do Supabase com recuperação por horário: custo maior, restauração mais rápida.
- Recomendação: A agora; reavaliar B quando a operação começar.
- Etapas bloqueadas: E030, E031
- Esperam junto, por dependência: E177
- Se não houver resposta: fica sem cópia própria; risco registrado.

**D11 — Quem aprova devolução, estorno e indenização, e a partir de que valor precisa de duas pessoas?**

- Itens afetados: H1-046, H2-024, UI-LogisticaReversa-01, #3, S6, H1-038, RTE-173, 174, H1-049, H1-047
- Opções: (A) admin aprova; acima de um valor a definir, dois admins. (B) um financeiro nomeado aprova tudo.
- Recomendação: A, com limite inicial sugerido pelo dono.
- Etapas bloqueadas: E013, E144, E145
- Esperam junto, por dependência: E025, E078–E082, E084, E087, E088, E090, E091, E093–E097, E109, E120, E133, E134, E137–E140, E146, E147, E150–E152, E154–E156, E158–E160, E170, E175, E177, E186, E188, E189
- Se não houver resposta: só admin aprova, sem segundo passo.

**D12 — O sistema vai atender mais de uma empresa separada?**

- Itens afetados: S2-03, H1-031, H2-025
- Opções: (A) não: retirar a parte pela metade. (B) sim: cada empresa só vê o seu, com trabalho grande no banco.
- Recomendação: A, a menos que a empresa de Goiás precise de base separada.
- Etapas bloqueadas: E082
- Se não houver resposta: manter como está e não vender como multiempresa.

**D13 — Quanto vale cada tarefa em pontos e quais prêmios existem?**

- Itens afetados: #1, 02-13, 3.4, INV-4, H2-118, H1-236, H2-116, H2-123, UI-LojaRecompensas-01, S4, H1-029, H1-235, #36, H2-115 e mais 2 (matriz)
- Opções: (A) tabela simples definida pelo dono. (B) desligar a loja até haver tabela.
- Recomendação: B agora, A quando a operação começar.
- Etapas bloqueadas: E015, E152, E153
- Esperam junto, por dependência: E186
- Se não houver resposta: XP só conta, não compra.

**D14 — Autoriza um pedido único à Rodonaves?**

- Itens afetados: RTE-109, RTE-111, RTE-114, H1-132, RTE-188, RTE-191, RTE-098, RTE-115, 116, RTE-013–023, RTE-042, 1.1–1.2, BRP-014 a 015, RTE-076, RTE-079 e mais 23 (matriz)
- Opções: (A) enviar uma lista só: liberações recusadas hoje, tabelas de código, etiqueta e arquivo eletrônico. (B) seguir pedindo aos poucos.
- Recomendação: A, pelo contato comercial da empresa. Portal e Pix da Rodonaves ficam de fora.
- Etapas bloqueadas: E099, E104, E107, E111, E112
- Esperam junto, por dependência: E110
- Se não houver resposta: manter escondidos os botões que a Rodonaves recusa.

**D15 — Braspress entra agora?**

- Itens afetados: BRP-010, BRP-012, BRP-017, BRP-041 a 042, H1-157, H1-159, BRP-001, BRP-004, BRP-005, BRP-006, BRP-022, BRP-065, BRP-189 a 200, BRP-071 a 086 e mais 15 (matriz)
- Opções: (A) sim: confirmar CNPJ pagador, autorizar a credencial e levar as perguntas à filial. (B) depois da Rodonaves estável.
- Recomendação: A para rastreio, porque o código já existe; cotação em seguida.
- Etapas bloqueadas: E117–E119, E124
- Esperam junto, por dependência: E120–E123
- Se não houver resposta: nada de Braspress entra; a segurança do servidor dela é tratada à parte, na E020.

**D16 — Quais outras transportadoras terão integração?**

- Itens afetados: DB-NEW-04, H1-092, BRP-144, H1-064, #38, H1-071, F29, H1-094, H1-166, F05, H1-093, BRP-171, BRP-145, BRP-146 a 150 e mais 16 (matriz)
- Opções: (A) nenhuma por enquanto: e-mail e registro manual. (B) assinar contrato de API com Total Express ou outra.
- Recomendação: A, até o volume justificar.
- Etapas bloqueadas: E045, E102, E135
- Esperam junto, por dependência: E117–E123, E149
- Se não houver resposta: cadastro corrigido para não prometer integração.

**D17 — Contratar mapas e rotas pagos?**

- Itens afetados: GMAPS-001, GMAPS-002–005, GMAPS-010, GMAPS-017, GMAPS-031, GMAPS-033, GMAPS-035–037, GMAPS-041–044, GMAPS-047–050, GMAPS-082–083, GMAPS-084, 086, 087, GMAPS-090, GMAPS-094, GMAPS-099 e mais 25 (matriz)
- Opções: (A) não agora: usar o serviço gratuito e o link para Maps e Waze. (B) contratar Google ou Mapbox com teto mensal.
- Recomendação: A. A maior parte do plano de mapas depende disso e ainda não há volume.
- Etapas bloqueadas: E162
- Se não houver resposta: segue o gratuito; os itens pagos ficam adiados.

**D18 — Autoriza criar a chave gratuita de previsão do tempo?**

- Itens afetados: 03-24, 03-25, 05-09, GMAPS-111, GMAPS-113, H1-179, H2-079, H2-081, H2-089, DB-NEW-03, GMAPS-112, H2-101, GMAPS-120, H1-178
- Opções: (A) sim, no limite gratuito. (B) retirar o clima da tela.
- Recomendação: A.
- Etapas bloqueadas: E062
- Se não houver resposta: clima escondido.

**D19 — O cliente final será avisado por WhatsApp?**

- Itens afetados: H1-190, H2-132, 05-05, 2.7, H1-191, F31, RTE-166, GMAPS-107, H2-133, GMAPS-108, H1-193, RTE-167, 168
- Opções: (A) sim, pelo Zapp, com texto aprovado e registro do consentimento. (B) só pelo link de rastreio.
- Recomendação: A. O Zapp hoje recusa esse envio de propósito, até haver regra.
- Etapas bloqueadas: E076, E159
- Se não houver resposta: cliente acompanha pelo link.

**D20 — Ler comprovante automaticamente?**

- Itens afetados: H1-008, RTE-067, F32, H2-088
- Opções: (A) manter digitação e retirar a promessa. (B) contratar leitura por IA, com custo por imagem.
- Recomendação: A.
- Etapas bloqueadas: E180
- Se não houver resposta: digitação.

**D21 — Haverá frota própria com localização do motorista?**

- Itens afetados: GMAPS-071, GMAPS-078–080, GMAPS-081, GMAPS-088, H1-183, GMAPS-146, GMAPS-089, OBS-J-02
- Opções: (A) não agora. (B) sim, com base legal, aviso ao motorista e página própria.
- Recomendação: A.
- Etapas bloqueadas: E161
- Se não houver resposta: nenhuma localização de pessoa é coletada.

**D22 — Remover o BIOSYNC e os botões de comando de veículo?**

- Itens afetados: H1-186, UI-Index-06, H2-092, UI-Index-04, H1-182, H2-103, F19, H1-185, H2-095, OLD-QA-A09, UI-MapaRotas-03, GMAPS-070
- Opções: (A) remover: não há aparelho por trás. (B) comprar aparelho e contratar telemetria.
- Recomendação: A.
- Etapas bloqueadas: E041, E042
- Se não houver resposta: esconder os botões, sem apagar tabela.

**D23 — O login por digital ou rosto (passkey) fica?**

- Itens afetados: O-22, INV-7, H2-012, UI-Seguranca-04
- Opções: (A) retirar o cadastro pela metade. (B) terminar, com trabalho no servidor.
- Recomendação: A; a segunda etapa por aplicativo cobre a necessidade.
- Etapas bloqueadas: E173
- Se não houver resposta: esconder a opção.

**D24 — A aba de robô de cotação (RPA) fica?**

- Itens afetados: UI-ConfiguracoesFrete-01, H1-077
- Opções: (A) tirar. (B) desenvolver robô para sites sem API, com manutenção constante.
- Recomendação: A.
- Etapas bloqueadas: E053
- Se não houver resposta: tirar só o texto que promete.

**D25 — Abrir API para parceiros e reorganizar o código por módulos?**

- Itens afetados: 01-07, D03, 6.4, H2-198, OLD-ADR-0008
- Opções: (A) não: registrar como descartado. (B) fazer, com custo de meses.
- Recomendação: A.
- Etapas bloqueadas: E181
- Se não houver resposta: nada muda.

**D26 — Autoriza um monitor externo e a chave do Sentry?**

- Itens afetados: 01-21, H2-179, H2-188, 10-01, FRONT-174, H2-189
- Opções: (A) monitor gratuito com aviso por e-mail e chave só para os mapas de erro. (B) sem monitor.
- Recomendação: A.
- Etapas bloqueadas: E178, E184
- Se não houver resposta: quedas continuam descobertas por quem usa.

**D27 — Criar um ambiente de testes separado?**

- Itens afetados: 10-07
- Opções: (A) projeto Supabase extra: custo mensal a confirmar. (B) só banco local nos testes.
- Recomendação: B agora, A antes de abrir para mais usuários.
- Etapas bloqueadas: E179
- Se não houver resposta: testes só em banco local.

**D28 — Fechar o repositório ao público?**

- Itens afetados: H2-049, OLD-0902-01
- Opções: (A) sim: esconde o código e as auditorias de segurança; conferir antes o limite de minutos de CI do plano. (B) manter público e deixar de publicar detalhe de falha.
- Recomendação: A.
- Etapas bloqueadas: E029
- Se não houver resposta: nenhum detalhe novo de falha é publicado.

**D29 — LGPD: quem é o encarregado, por quanto tempo guardar cada dado e quais campos cifrar?**

- Itens afetados: H2-046, F23, H2-051, 01-20, H2-038, O-18, H2-052, H2-054, 01-18, H2-146, RTE-195–197
- Opções: (A) nomear uma pessoa e usar prazos padrão por tipo, com parecer do contador ou advogado. (B) deixar para depois.
- Recomendação: A.
- Etapas bloqueadas: E174–E177
- Se não houver resposta: nenhuma exclusão definitiva é feita.

**D30 — De onde vêm os pedidos, quando o frete é fechado e quando a operação começa?**

- Itens afetados: 05-12, H1-009, PRD-8, H2-084, RTE-041, RTE-154, H1-104, H1-101, REL-3, PER-5, H2-085, UX-167
- Opções: (A) Promo Gifts como fonte, frete fechado na liberação para despacho, piloto de 1 semana com 10 pedidos. (B) cadastro manual.
- Recomendação: A. É a decisão que tira o sistema do zero.
- Etapas bloqueadas: E083, E084, E109, E188
- Se não houver resposta: piloto com cadastro manual de poucos pedidos.

**D31 — Quem pode comprar frete pago e até quanto?**

- Itens afetados: H1-141, H1-143, F37, M-08, H1-023, H1-133, H1-134, RTE-121, RTE-127, H1-144, H1-147, H1-148, RTE-135, RTE-137 e mais 5 (matriz)
- Opções: (A) só pessoas autorizadas, com teto por compra; compra automática desligada. (B) qualquer usuário. (C) compra automática no despacho.
- Recomendação: A.
- Etapas bloqueadas: E021, E127, E131–E133
- Esperam junto, por dependência: E125, E126, E128, E129, E134
- Se não houver resposta: só admin compra.

**D32 — O prazo da transportadora vira a previsão de entrega?**

- Itens afetados: 01-17, 2.3, H2-072, H1-011
- Opções: (A) sim, editável. (B) digitar sempre.
- Recomendação: A: sem previsão não há como medir atraso.
- Etapas bloqueadas: E096
- Se não houver resposta: campo segue manual.

**D33 — Quando um envio ou coleta pode ser cancelado, e por quem?**

- Itens afetados: H1-005, H1-021
- Opções: (A) operador antes da coleta, admin depois, sempre com motivo. (B) só admin.
- Recomendação: A.
- Etapas bloqueadas: E093, E094
- Esperam junto, por dependência: E097, E120, E133, E134, E144, E145, E189
- Se não houver resposta: ninguém cancela; continua "excluir".

**D34 — Aprovar e mergear as melhorias de CI que já têm PR aberta?**

- Itens afetados: 07-19, OLD-1128-08, H2-045, FRONT-172, S12, FRONT-110, FRONT-110·I, FRONT-111, FRONT-160, FRONT-160·I, 5.3, FRONT-170, 11-05, FRONT-181 e mais 7 (matriz)
- Opções: (A) sim, uma por vez (PRs 1305, 1309, 1310, 1314, 1315, 1316, 1317 e 1318), e exigir aprovação sua só para deploy de função. (B) fechar as PRs.
- Recomendação: A.
- Etapas bloqueadas: E026, E182, E183
- Esperam junto, por dependência: E185
- Se não houver resposta: as PRs ficam abertas e a CI segue como está.

**D35 — O Nexus Score sai da tela?**

- Itens afetados: UI-Index-03, H2-093
- Opções: (A) retirar. (B) definir uma fórmula com dado real.
- Recomendação: A, até haver operação.
- Etapas bloqueadas: E043
- Se não houver resposta: mostrar "sem dados".

**D36 — Como a fatura de frete conversa com o Promo Finance?**

- Itens afetados: RTE-102, BRP-124 a 128, H1-163, RTE-103, 104, H1-203
- Opções: (A) Loggi confere e envia a fatura aprovada; o Finance paga. (B) Loggi controla tudo.
- Recomendação: A.
- Etapas bloqueadas: E142, E143
- Se não houver resposta: conferência só dentro do Loggi.

**D37 — Em que data a versão antiga do webhook deixa de ser aceita?**

- Itens afetados: FRONT-038, FRONT-038·I, FRONT-124, FRONT-124·I
- Opções: (A) 60 dias depois do aviso aos parceiros. (B) sem data.
- Recomendação: A.
- Etapas bloqueadas: E075
- Se não houver resposta: as duas versões continuam aceitas.

**D38 — Pode informar os dados reais da operação?**

- Itens afetados: H1-025, H1-074, H1-230, RTE-046, RTE-120, RTE-122, 123, RTE-128, RTE-130, H1-139, RTE-043, BRP-016, GMAPS-021, H2-105, RTE-040 e mais 9 (matriz)
- Opções: (A) enviar numa mensagem: CEP e CNPJ de cada origem, tamanhos de caixa, custo por km, raio e peso do motoboy, telefone da expedição. (B) usar valores de exemplo.
- Recomendação: A. Valor de exemplo gera preço errado.
- Etapas bloqueadas: E071, E103, E129, E137, E138, E140, E160
- Se não houver resposta: as telas pedem o dado em vez de supor.

**D39 — Que acontecimentos geram aviso no celular?**

- Itens afetados: O-01, 05-06, F35, H2-130
- Opções: (A) coleta não feita, entrega recusada e atraso crítico. (B) tudo.
- Recomendação: A.
- Etapas bloqueadas: E067
- Esperam junto, por dependência: E071
- Se não houver resposta: só o aviso dentro do sistema.

## 4. Regras globais de execução

Estas regras valem para todos os executores. Quem executa lê esta seção e a própria etapa.

1. Uma etapa por vez por agente. Marque a etapa como "em andamento — <agente> — <data/hora>" antes de começar; não pegue etapa já marcada por outro.
2. Antes de começar, liste as PRs abertas no repositório. Se existir PR aberta tocando os mesmos arquivos, **pare e reporte**; não trabalhe em cima dela.
3. Branch nova a partir da base atualizada, com nome único. Nunca commit na branch base. Nunca escreva em branch de outro agente. **Padrão neste repositório:** `claude/<tipo>-p200-E<NNN>-<slug>-<AAMMDD-HHMM>`. O `p200` é obrigatório porque outros planos daqui (design, UX, Braspress, RTE) também numeram etapas a partir de E001.
4. Diff mínimo: só o que a etapa pede. Achou outro problema? Anote em "Achados fora de escopo" (seção 9). Não corrija.
5. Commits curtos com prefixo do tipo. PR com: etapa (`P200 E<NNN>`), IDs da auditoria, o que mudou e o que foi verificado de verdade.
6. Risco R3 (DDL, deleção, RLS, segredo, CI, infra, custo, arquitetura): abrir PR e **não mergear** sem aprovação humana registrada.
7. Nunca afirmar que testou ou validou algo que não rodou. Se não conseguiu verificar, marque o item como `não verificado — motivo`.
8. Ao concluir: marque os checkboxes, anexe evidências, atualize o inventário e o status da etapa (`✅ concluída` / `⛔ bloqueada — motivo` / `↩️ revertida`).
9. Respeite as RESTRIÇÕES DO DONO; elas prevalecem sobre este plano.

**Restrições do dono**

- Nunca commitar em `main`; branch nova criada na sessão; PR sempre.
- Merge aqui publica o site e as edge functions: é produção.
- DDL ou migration em produção, CI/workflows, segredos, Dockerfile/stack, deleção de dado e mudança de arquitetura ou de custo só com aprovação dele.
- Segredo nunca entra em código, commit ou resposta.
- Pronto = PR mergeada + deploy confirmado + comportamento verificado em produção. Faltou um, a etapa não está concluída.

**Particularidades deste repositório**

- O repositório é público: nada de detalhe de falha aberta em PR, commit ou neste plano; cite o ID.
- Checks obrigatórios: Security Scan, Lint, Type Check, Warning Budget Gate, Unit & Integration Tests, Build Artifact, quality-gate, Security Audits, Agents Docs Integrity, Contratos da automacao local.
- Depois do merge, confira na Vercel se a produção ficou `READY` com o SHA. Se vier `BLOCKED` por cota, a etapa fica como "mergeada, sem deploy" até publicar (E002 e E006).
- Edge function: o merge dispara `deploy-functions.yml`; registre o id do run.
- Banco: migration nova em `supabase/migrations/` com rollback em `supabase/rollbacks/`. Duas etapas de banco nunca andam juntas, para não disputar a ordem das migrations.
- Os arquivos de contratos, tipos e contexto gerados por robô não são editados à mão.
- O inventário é a `matriz_rastreabilidade.md`. Ela e o `plano_200_etapas.csv` são atualizados na mesma PR da etapa, só nas linhas dela.

## 5. Mapa de ondas

| Onda | Objetivo | Etapas | Depende de | Paralelismo |
|---|---|---|---|---|
| Preparação | confirmar o ponto de partida antes de mexer em qualquer coisa | E001–E005 (5) | — | sequencial |
| Onda 1 | a produção volta a receber correções e só entra, vê e mexe quem pode | E006–E033 (28) | E001–E005 | 27 com par indicado na etapa; sequenciais: E033 |
| Onda 2 | a tela só mostra o que é verdade | E034–E055 (22) | E001, E004 | 21 com par indicado na etapa; sequenciais: E055 |
| Onda 3 | o que deveria rodar sozinho passa a rodar, e alguém fica sabendo quando falha | E056–E077 (22) | E001, E003, E009, E022, E028 | 21 com par indicado na etapa; sequenciais: E077 |
| Onda 4 | o operador trabalha do pedido à conferência sem depender de um admin | E078–E098 (21) | E001, E014, E025, E038, E056 | 20 com par indicado na etapa; sequenciais: E098 |
| Onda 5 | cotar, coletar e rastrear pela Rodonaves funciona nas bordas, e o motor de frete usa dado real | E099–E116 (18) | E001, E019, E056, E060, E061, E080 | 17 com par indicado na etapa; sequenciais: E116 |
| Onda 6 | Braspress, Lalamove e Melhor Envio saem do meio do caminho | E117–E136 (20) | E001, E003, E009, E021, E045, E086, E097, E115 | 19 com par indicado na etapa; sequenciais: E136 |
| Onda 7 | cadastros, financeiro, devolução e mapa ganham o que falta para o dia a dia | E137–E164 (28) | E001, E013, E015, E023, E038, E040, E051, E056, E076, E078, E080, E086, E087, E089, E095, E097, E100, E102, E108, E114 | 27 com par indicado na etapa; sequenciais: E164 |
| Onda 8 | base estável: sessão, celular, LGPD, testes, monitoramento e limpeza | E165–E190 (26) | E001, E006, E008, E014–E016, E031, E056, E079, E084, E087, E088, E095, E097, E108 | 25 com par indicado na etapa; sequenciais: E190 |
| Fechamento | documentação verdadeira, inventário zerado e prova do que foi entregue | E191–E200 (10) | E009, E031, E033, E055, E077, E098, E116, E136, E164, E178, E190 | sequencial |

Uma onda só começa quando as dependências listadas fecharam. A última etapa das ondas 1 a 8 é a verificação da onda.

### Dependências por onda

**Preparação**

```mermaid
graph LR
  E001["E001 Reconferir HEAD, PRs abertas e migrations p…"]
  E002["E002 Confirmar se a produção está recebendo os m…"]
  E003["E003 Conferir quais segredos as edge functions t…"]
  E004["E004 Medir de novo no banco os itens de acesso, …"]
  E005["E005 Verificar quem consegue chamar o servidor B…"]
  E001 --> E002
  E001 --> E003
  E001 --> E004
  E001 --> E005
```

**Onda 1**

```mermaid
graph LR
  E006["E006 Parar de gastar a cota de deploys com branc…"]
  E007["E007 Conferir e completar o fechamento das crede…"]
  E008["E008 Aplicar o fechamento das credenciais e conf…"]
  E009["E009 Trocar as senhas e tokens que já circularam"]
  E010["E010 Fechar o cadastro aberto e o login Google a…"]
  E011["E011 Criar o convite e a desativação de usuário …"]
  E012["E012 Pôr convite e desativação na tela de usuári…"]
  E013["E013 Deixar só quem tem alçada aprovar devolução"]
  E014["E014 Impedir registro falso em auditoria, login …"]
  E015["E015 Pagar XP, moeda e conquista só por regra do…"]
  E016["E016 Obrigar o admin a cadastrar o 2FA ao entrar"]
  E017["E017 Exigir segunda etapa no banco para dados se…"]
  E018["E018 Fazer o bloqueio de login valer no servidor"]
  E019["E019 Restringir quem dispara IA, mensagens e ree…"]
  E020["E020 Corrigir segurança e qualidade do MCP Brasp…"]
  E021["E021 Limitar compra e pedido pago de frete a que…"]
  E022["E022 Parar de devolver erro interno de parceiro …"]
  E023["E023 Limitar chamadas pelo IP real e avisar quan…"]
  E024["E024 Fazer o CI cobrar autenticação em toda edge…"]
  E025["E025 Tornar o teste de permissões capaz de falhar"]
  E026["E026 Publicar a política de conteúdo completa e …"]
  E027["E027 Fazer o detector de segredos olhar arquivos…"]
  E028["E028 Encerrar a cópia do banco antigo do Lovable"]
  E029["E029 Decidir e aplicar a visibilidade do reposit…"]
  E030["E030 Criar o backup diário do banco de produção"]
  E031["E031 Ensaiar a restauração do backup"]
  E032["E032 Permitir encerrar um aparelho ou todas as s…"]
  E033["E033 Verificar a Onda 1 em produção"]
  E002 -.-> E006
  E004 -.-> E007
  E007 --> E008
  E008 --> E009
  E004 -.-> E010
  E010 --> E011
  E011 --> E012
  E004 -.-> E013
  E004 -.-> E014
  E004 -.-> E015
  E004 -.-> E016
  E016 --> E017
  E010 --> E018
  E001 -.-> E019
  E005 -.-> E020
  E001 -.-> E021
  E001 -.-> E022
  E001 -.-> E023
  E001 -.-> E024
  E013 --> E025
  E014 --> E025
  E001 -.-> E026
  E001 -.-> E027
  E004 -.-> E028
  E001 -.-> E029
  E003 -.-> E030
  E030 --> E031
  E011 --> E032
  E006 --> E033
  E009 --> E033
  E012 --> E033
  E015 --> E033
  E017 --> E033
  E018 --> E033
  E019 --> E033
  E020 --> E033
  E021 --> E033
  E022 --> E033
  E023 --> E033
  E024 --> E033
  E025 --> E033
  E026 --> E033
  E027 --> E033
  E028 --> E033
  E029 --> E033
  E031 --> E033
  E032 --> E033
```

**Onda 2**

```mermaid
graph LR
  E034["E034 Tirar do painel as recomendações com texto …"]
  E035["E035 Parar de mostrar economia inventada (5% e 3…"]
  E036["E036 Mostrar 'sem dados' em vez de 0% ou 100%"]
  E037["E037 Ler do banco as metas do painel executivo"]
  E038["E038 Usar uma conta só de OTIF, contando entrega…"]
  E039["E039 Corrigir a latência sem número e o gráfico …"]
  E040["E040 Remover selos fixos do mapa"]
  E041["E041 Tirar os botões que dizem ter feito algo e …"]
  E042["E042 Remover o BIOSYNC, que não tem aparelho por…"]
  E043["E043 Retirar o Nexus Score que mostra 0% para to…"]
  E044["E044 Chamar regra de regra e parar de prometer o…"]
  E045["E045 Corrigir quais transportadoras têm integraç…"]
  E046["E046 Fazer o status das integrações refletir um …"]
  E047["E047 Impedir a auto-cura de inventar data de ent…"]
  E048["E048 Só dizer 'Excluído!' quando excluiu"]
  E049["E049 Gravar o histórico do Kanban pelo banco"]
  E050["E050 Separar 'não achei' de 'falhou ao carregar'"]
  E051["E051 Não desenhar posição que não se conhece"]
  E052["E052 Mostrar a linha do tempo real também para c…"]
  E053["E053 Tirar a aba RPA, que é só um aviso"]
  E054["E054 Tirar registros excluídos dos relatórios po…"]
  E055["E055 Verificar a Onda 2 em produção"]
  E001 -.-> E034
  E001 -.-> E035
  E035 --> E036
  E036 --> E037
  E036 --> E038
  E001 -.-> E039
  E039 --> E040
  E040 --> E041
  E041 --> E042
  E001 -.-> E043
  E001 -.-> E044
  E004 -.-> E045
  E001 -.-> E046
  E001 -.-> E047
  E001 -.-> E048
  E004 -.-> E049
  E001 -.-> E050
  E040 --> E051
  E049 --> E052
  E001 -.-> E053
  E038 --> E054
  E034 --> E055
  E037 --> E055
  E042 --> E055
  E043 --> E055
  E044 --> E055
  E045 --> E055
  E046 --> E055
  E047 --> E055
  E048 --> E055
  E050 --> E055
  E051 --> E055
  E052 --> E055
  E053 --> E055
  E054 --> E055
```

**Onda 3**

```mermaid
graph LR
  E056["E056 Aplicar as migrations já revisadas que não …"]
  E057["E057 Trazer para o repositório os jobs que só ex…"]
  E058["E058 Versionar o alerta de rollback que funciona…"]
  E059["E059 Provar que a ferramenta oficial reconhece o…"]
  E060["E060 Cadastrar as credenciais da Rodonaves nas e…"]
  E061["E061 Comprovar a Rodonaves com um pedido real"]
  E062["E062 Ligar o clima com chave válida e conferir a…"]
  E063["E063 Rodar 'quando o status mudar' no servidor"]
  E064["E064 Fazer a ação 'enviar e-mail' das regras fun…"]
  E065["E065 Disparar os webhooks de saída a partir do s…"]
  E066["E066 Tentar de novo os webhooks que falham e ali…"]
  E067["E067 Mandar aviso no celular mesmo com o sistema…"]
  E068["E068 Respeitar as preferências de aviso no banco…"]
  E069["E069 Salvar o alerta de custo como foi configura…"]
  E070["E070 Avaliar os alertas de custo no servidor"]
  E071["E071 Avisar sozinho quando a coleta não aconteceu"]
  E072["E072 Atualizar a lista de coletas na hora"]
  E073["E073 Registrar toda falha de integração num luga…"]
  E074["E074 Corrigir o disjuntor que soma falhas antigas"]
  E075["E075 Validar o webhook genérico com o contrato p…"]
  E076["E076 Avisar o cliente final e a equipe pelo cana…"]
  E077["E077 Verificar a Onda 3 em produção"]
  E001 -.-> E056
  E028 -.-> E057
  E056 --> E057
  E057 --> E058
  E056 --> E059
  E003 -.-> E060
  E009 -.-> E060
  E060 --> E061
  E003 -.-> E062
  E001 -.-> E063
  E063 --> E064
  E063 --> E065
  E065 --> E066
  E003 -.-> E067
  E063 --> E067
  E001 -.-> E068
  E001 -.-> E069
  E069 --> E070
  E067 --> E071
  E001 -.-> E072
  E022 -.-> E073
  E001 -.-> E074
  E056 --> E075
  E003 -.-> E076
  E058 --> E077
  E059 --> E077
  E061 --> E077
  E062 --> E077
  E064 --> E077
  E066 --> E077
  E068 --> E077
  E070 --> E077
  E071 --> E077
  E072 --> E077
  E073 --> E077
  E074 --> E077
  E075 --> E077
  E076 --> E077
```

**Onda 4**

```mermaid
graph LR
  E078["E078 Dar ao operador permissão para atualizar o …"]
  E079["E079 Explicar na tela quando é falta de permissão"]
  E080["E080 Levar a transportadora escolhida para a ent…"]
  E081["E081 Definir papéis e dar uso (ou fim) à matriz …"]
  E082["E082 Resolver o 'multiempresa' que está pela met…"]
  E083["E083 Ligar a fonte oficial dos pedidos"]
  E084["E084 Rodar um piloto com pedidos reais de ponta …"]
  E085["E085 Fazer a conciliação automática salvar"]
  E086["E086 Casar fatura e entrega pelo que identifica,…"]
  E087["E087 Passar a guardar o que é excluído também em…"]
  E088["E088 Trocar o apagar pelo arquivar nas telas e i…"]
  E089["E089 Somar dinheiro sem erro de centavos"]
  E090["E090 Impedir que duas pessoas sobrescrevam a mes…"]
  E091["E091 Barrar valor negativo e criar os índices qu…"]
  E092["E092 Registrar quem mudou envio, fatura e decisã…"]
  E093["E093 Criar o status 'cancelada' para entrega e c…"]
  E094["E094 Pôr o cancelamento nas telas de envio e col…"]
  E095["E095 Gravar a transportadora que a pessoa escolh…"]
  E096["E096 Preencher a previsão de entrega com o prazo…"]
  E097["E097 Usar um dicionário só de status de transpor…"]
  E098["E098 Verificar a Onda 4 com o piloto"]
  E025 -.-> E078
  E078 --> E079
  E078 --> E080
  E078 --> E081
  E078 --> E082
  E056 -.-> E083
  E080 --> E084
  E083 --> E084
  E001 -.-> E085
  E085 --> E086
  E078 --> E087
  E087 --> E088
  E086 --> E089
  E087 --> E090
  E087 --> E091
  E014 -.-> E092
  E078 --> E093
  E038 -.-> E094
  E093 --> E094
  E080 --> E095
  E080 --> E096
  E093 --> E097
  E079 --> E098
  E081 --> E098
  E082 --> E098
  E084 --> E098
  E088 --> E098
  E089 --> E098
  E090 --> E098
  E091 --> E098
  E092 --> E098
  E094 --> E098
  E095 --> E098
  E096 --> E098
  E097 --> E098
```

**Onda 5**

```mermaid
graph LR
  E099["E099 Enviar à Rodonaves um pedido único de liber…"]
  E100["E100 Mandar ao motor de frete os dados que a cot…"]
  E101["E101 Cotar o Melhor Envio com as medidas e o val…"]
  E102["E102 Preparar a entrada de cotação por parceiro …"]
  E103["E103 Enviar volumes e fator corretos na cotação …"]
  E104["E104 Carregar as tabelas oficiais de códigos e c…"]
  E105["E105 Corrigir os campos da tela Coletas Avançadas"]
  E106["E106 Só recarregar depois da resposta e desligar…"]
  E107["E107 Gravar toda coleta Rodonaves e traduzir o s…"]
  E108["E108 Mostrar o comprovante que já foi baixado"]
  E109["E109 Gerar o protocolo só da cotação escolhida, …"]
  E110["E110 Descobrir sozinho quando a Rodonaves libera…"]
  E111["E111 Ligar as funções da Rodonaves conforme a li…"]
  E112["E112 Gerar a etiqueta padrão Rodonaves"]
  E113["E113 Abrir ocorrência sem repetir, fechar sozinh…"]
  E114["E114 Registrar e poder desligar todas as chamada…"]
  E115["E115 Impedir coleta ou pedido em dobro por cliqu…"]
  E116["E116 Verificar a Onda 5 em produção"]
  E001 -.-> E099
  E060 -.-> E100
  E001 -.-> E101
  E019 -.-> E102
  E061 -.-> E103
  E099 --> E104
  E061 -.-> E105
  E105 --> E106
  E104 --> E107
  E106 --> E107
  E061 -.-> E108
  E061 -.-> E109
  E080 -.-> E109
  E060 -.-> E110
  E099 --> E110
  E110 --> E111
  E099 --> E112
  E061 -.-> E113
  E001 -.-> E114
  E056 -.-> E115
  E114 --> E115
  E100 --> E116
  E101 --> E116
  E102 --> E116
  E103 --> E116
  E107 --> E116
  E108 --> E116
  E109 --> E116
  E111 --> E116
  E112 --> E116
  E113 --> E116
  E115 --> E116
```

**Onda 6**

```mermaid
graph LR
  E117["E117 Cadastrar a Braspress e suas chaves de liga…"]
  E118["E118 Cadastrar a credencial da Braspress e compl…"]
  E119["E119 Ligar o rastreio automático da Braspress"]
  E120["E120 Fechar a entrega quando a Braspress entrega"]
  E121["E121 Guardar a cotação Braspress completa, com v…"]
  E122["E122 Recotar, reaproveitar e cotar em lote na Br…"]
  E123["E123 Comparar o preço da API com a tabela e apon…"]
  E124["E124 Levar à filial Braspress todas as perguntas…"]
  E125["E125 Alinhar a Lalamove ao contrato v3"]
  E126["E126 Guardar cada pedido Lalamove"]
  E127["E127 Criar e cancelar pedido Lalamove pela tela"]
  E128["E128 Trazer posição, motorista e comprovante da …"]
  E129["E129 Sugerir veículo, agendar e somar o custo re…"]
  E130["E130 Guardar compras, estornos e reversas do Mel…"]
  E131["E131 Completar a compra e a etiqueta no Melhor E…"]
  E132["E132 Comprar a etiqueta sozinho no despacho, se …"]
  E133["E133 Receber o rastreio do Melhor Envio"]
  E134["E134 Ligar a devolução do Melhor Envio à logísti…"]
  E135["E135 Manter as demais transportadoras no canal m…"]
  E136["E136 Verificar a Onda 6 em produção"]
  E045 -.-> E117
  E003 -.-> E118
  E009 -.-> E118
  E117 --> E118
  E118 --> E119
  E097 -.-> E120
  E119 --> E120
  E118 --> E121
  E121 --> E122
  E121 --> E123
  E001 -.-> E124
  E021 -.-> E125
  E125 --> E126
  E115 -.-> E127
  E126 --> E127
  E126 --> E128
  E127 --> E129
  E086 -.-> E130
  E021 -.-> E131
  E130 --> E131
  E115 -.-> E132
  E131 --> E132
  E097 -.-> E133
  E130 --> E134
  E133 --> E134
  E045 -.-> E135
  E120 --> E136
  E122 --> E136
  E123 --> E136
  E124 --> E136
  E128 --> E136
  E129 --> E136
  E132 --> E136
  E134 --> E136
  E135 --> E136
```

**Onda 7**

```mermaid
graph LR
  E137["E137 Cadastrar as origens de despacho no banco"]
  E138["E138 Cadastrar as caixas padrão"]
  E139["E139 Guardar no banco histórico, favoritos e reg…"]
  E140["E140 Fazer o motor comparar custo por km, histór…"]
  E141["E141 Processar em fila rastreio, comprovante e c…"]
  E142["E142 Conferir peso cobrado e fechar a fatura por…"]
  E143["E143 Acompanhar a contestação até recuperar o va…"]
  E144["E144 Abrir e acompanhar processo de indenização"]
  E145["E145 Levar a devolução até o fim, com alçada no …"]
  E146["E146 Pôr um responsável em cada ocorrência"]
  E147["E147 Comparar transportadoras por rota, UF e mês"]
  E148["E148 Baixar todos os documentos do envio de uma …"]
  E149["E149 Reenviar de verdade o pedido de cotação"]
  E150["E150 Responder quem atende um CEP"]
  E151["E151 Reagendar coleta e mover box arrastando, ta…"]
  E152["E152 Pagar XP por coleta, entrega e frete conclu…"]
  E153["E153 Administrar prêmios e estoque da loja"]
  E154["E154 Guardar a coordenada de clientes, fornecedo…"]
  E155["E155 Procurar endereço e CEP uma vez só, no serv…"]
  E156["E156 Mostrar endereço impreciso e deixar corrigi…"]
  E157["E157 Abrir o endereço no Maps ou no Waze"]
  E158["E158 Pôr mapa na página pública de rastreio"]
  E159["E159 Deixar o cliente confirmar o endereço por u…"]
  E160["E160 Calcular o custo do frete interno e o modal…"]
  E161["E161 Registrar a decisão sobre frota própria e l…"]
  E162["E162 Registrar a decisão sobre mapas e rotas pag…"]
  E163["E163 Deixar o mapa seguro, leve e com plano para…"]
  E164["E164 Verificar a Onda 7 em produção"]
  E078 -.-> E137
  E078 -.-> E138
  E078 -.-> E139
  E100 -.-> E140
  E137 --> E140
  E114 -.-> E141
  E086 -.-> E142
  E089 -.-> E142
  E142 --> E143
  E078 -.-> E144
  E097 -.-> E144
  E013 -.-> E145
  E144 --> E145
  E078 -.-> E146
  E038 -.-> E147
  E095 -.-> E147
  E108 -.-> E148
  E102 -.-> E149
  E087 -.-> E150
  E080 -.-> E151
  E015 -.-> E152
  E078 -.-> E152
  E015 -.-> E153
  E078 -.-> E154
  E023 -.-> E155
  E154 --> E155
  E051 -.-> E156
  E155 --> E156
  E001 -.-> E157
  E056 -.-> E158
  E155 --> E158
  E076 -.-> E159
  E156 --> E159
  E154 --> E160
  E001 -.-> E161
  E001 -.-> E162
  E040 -.-> E163
  E138 --> E164
  E139 --> E164
  E140 --> E164
  E141 --> E164
  E143 --> E164
  E145 --> E164
  E146 --> E164
  E147 --> E164
  E148 --> E164
  E149 --> E164
  E150 --> E164
  E151 --> E164
  E152 --> E164
  E153 --> E164
  E157 --> E164
  E158 --> E164
  E159 --> E164
  E160 --> E164
  E161 --> E164
  E162 --> E164
  E163 --> E164
```

**Onda 8**

```mermaid
graph LR
  E165["E165 Renovar a sessão sem perder o que foi digit…"]
  E166["E166 Atualizar e abrir sem rede sem perder dado"]
  E167["E167 Abrir a ficha certa pelo link e pela busca"]
  E168["E168 Conferir o arquivo antes de ler planilha e …"]
  E169["E169 Usar o mesmo contrato na tela e na função"]
  E170["E170 Trocar os avisos 'Erro ao…' por mensagens q…"]
  E171["E171 Terminar o carregamento e as tabelas no cel…"]
  E172["E172 Apagar componentes e código sem uso e tirar…"]
  E173["E173 Tirar do produto o login por passkey pela m…"]
  E174["E174 Decidir o uso da cifra de campos"]
  E175["E175 Apagar por completo os dados de quem pede (…"]
  E176["E176 Registrar quem consultou dado pessoal e nom…"]
  E177["E177 Apagar de vez o que passou do prazo de guar…"]
  E178["E178 Avisar alguém quando o site cair"]
  E179["E179 Criar um ambiente de testes separado"]
  E180["E180 Resolver a leitura automática de comprovante"]
  E181["E181 Encerrar as ideias em aberto: API para parc…"]
  E182["E182 Aprovar e mergear as melhorias de CI que já…"]
  E183["E183 Travar o deploy das funções e a branch prin…"]
  E184["E184 Ligar o erro do navegador à linha do código"]
  E185["E185 Avisar também quando a CI da main é cancela…"]
  E186["E186 Testar as regras que mexem com dinheiro, XP…"]
  E187["E187 Padronizar imports e corrigir o gerador de …"]
  E188["E188 Medir com carga real o que hoje não dá para…"]
  E189["E189 Oferecer o link de rastreio da própria tran…"]
  E190["E190 Verificar a Onda 8 em produção"]
  E001 -.-> E165
  E165 --> E166
  E001 -.-> E167
  E001 -.-> E168
  E001 -.-> E169
  E079 -.-> E170
  E001 -.-> E171
  E001 -.-> E172
  E016 -.-> E173
  E008 -.-> E174
  E087 -.-> E175
  E014 -.-> E176
  E031 -.-> E177
  E088 -.-> E177
  E006 -.-> E178
  E056 -.-> E179
  E108 -.-> E180
  E001 -.-> E181
  E001 -.-> E182
  E182 --> E183
  E006 -.-> E184
  E182 --> E185
  E015 -.-> E186
  E095 -.-> E186
  E001 -.-> E187
  E084 -.-> E188
  E097 -.-> E189
  E166 --> E190
  E167 --> E190
  E168 --> E190
  E169 --> E190
  E170 --> E190
  E171 --> E190
  E172 --> E190
  E173 --> E190
  E174 --> E190
  E175 --> E190
  E176 --> E190
  E177 --> E190
  E178 --> E190
  E179 --> E190
  E180 --> E190
  E181 --> E190
  E183 --> E190
  E184 --> E190
  E185 --> E190
  E186 --> E190
  E187 --> E190
  E188 --> E190
  E189 --> E190
```

**Fechamento**

```mermaid
graph LR
  E191["E191 Corrigir os documentos de segurança e LGPD"]
  E192["E192 Corrigir as regras de negócio e as referênc…"]
  E193["E193 Atualizar ou arquivar os retratos antigos"]
  E194["E194 Corrigir arquitetura, disponibilidade e des…"]
  E195["E195 Encerrar o Bitrix24 nos documentos e planos"]
  E196["E196 Corrigir README, changelog e inventário de …"]
  E197["E197 Reconciliar o inventário: todo ID com desti…"]
  E198["E198 Reauditar só os itens tocados pelo plano"]
  E199["E199 Publicar o relatório final de cobertura"]
  E200["E200 Arquivar os planos concluídos e deixar uma …"]
  E033 -.-> E191
  E190 -.-> E191
  E098 -.-> E192
  E190 -.-> E193
  E031 -.-> E194
  E178 -.-> E194
  E009 -.-> E195
  E190 -.-> E196
  E033 -.-> E197
  E055 -.-> E197
  E077 -.-> E197
  E098 -.-> E197
  E116 -.-> E197
  E136 -.-> E197
  E164 -.-> E197
  E190 -.-> E197
  E197 --> E198
  E198 --> E199
  E199 --> E200
```

## 6. As 200 etapas

Cada arquivo traz as etapas completas da onda, na ordem de execução. Entre colchetes, no contexto, está a prova conferida em 25/12.

| Arquivo | Etapas | Título |
|---|---|---|
| [etapas/00-preparacao.md](etapas/00-preparacao.md) | E001–E005 | Preparação: confirmar o ponto de partida antes de mexer em qualquer coisa |
| [etapas/01-onda-1-a.md](etapas/01-onda-1-a.md) | E006–E019 | Onda 1: a produção volta a receber correções e só entra, vê e mexe quem pode |
| [etapas/01-onda-1-b.md](etapas/01-onda-1-b.md) | E020–E033 | Onda 1: a produção volta a receber correções e só entra, vê e mexe quem pode |
| [etapas/02-onda-2-a.md](etapas/02-onda-2-a.md) | E034–E044 | Onda 2: a tela só mostra o que é verdade |
| [etapas/02-onda-2-b.md](etapas/02-onda-2-b.md) | E045–E055 | Onda 2: a tela só mostra o que é verdade |
| [etapas/03-onda-3-a.md](etapas/03-onda-3-a.md) | E056–E066 | Onda 3: o que deveria rodar sozinho passa a rodar, e alguém fica sabendo quando falha |
| [etapas/03-onda-3-b.md](etapas/03-onda-3-b.md) | E067–E077 | Onda 3: o que deveria rodar sozinho passa a rodar, e alguém fica sabendo quando falha |
| [etapas/04-onda-4-a.md](etapas/04-onda-4-a.md) | E078–E088 | Onda 4: o operador trabalha do pedido à conferência sem depender de um admin |
| [etapas/04-onda-4-b.md](etapas/04-onda-4-b.md) | E089–E098 | Onda 4: o operador trabalha do pedido à conferência sem depender de um admin |
| [etapas/05-onda-5-a.md](etapas/05-onda-5-a.md) | E099–E107 | Onda 5: cotar, coletar e rastrear pela Rodonaves funciona nas bordas, e o motor de frete usa dado real |
| [etapas/05-onda-5-b.md](etapas/05-onda-5-b.md) | E108–E116 | Onda 5: cotar, coletar e rastrear pela Rodonaves funciona nas bordas, e o motor de frete usa dado real |
| [etapas/06-onda-6-a.md](etapas/06-onda-6-a.md) | E117–E126 | Onda 6: Braspress, Lalamove e Melhor Envio saem do meio do caminho |
| [etapas/06-onda-6-b.md](etapas/06-onda-6-b.md) | E127–E136 | Onda 6: Braspress, Lalamove e Melhor Envio saem do meio do caminho |
| [etapas/07-onda-7-a.md](etapas/07-onda-7-a.md) | E137–E150 | Onda 7: cadastros, financeiro, devolução e mapa ganham o que falta para o dia a dia |
| [etapas/07-onda-7-b.md](etapas/07-onda-7-b.md) | E151–E164 | Onda 7: cadastros, financeiro, devolução e mapa ganham o que falta para o dia a dia |
| [etapas/08-onda-8-a.md](etapas/08-onda-8-a.md) | E165–E177 | Onda 8: base estável: sessão, celular, LGPD, testes, monitoramento e limpeza |
| [etapas/08-onda-8-b.md](etapas/08-onda-8-b.md) | E178–E190 | Onda 8: base estável: sessão, celular, LGPD, testes, monitoramento e limpeza |
| [etapas/09-fechamento.md](etapas/09-fechamento.md) | E191–E200 | Fechamento: documentação verdadeira, inventário zerado e prova do que foi entregue |

## 7. Matriz de rastreabilidade

Em [matriz_rastreabilidade.md](matriz_rastreabilidade.md): cada ID aberto, o estado de hoje e as etapas que o fecham, mais os itens do documento-mestre e dos textos dos anexos.

## 8. Apêndice "Excluídos"

604 dos 1330 itens abertos em 14/12 já não precisam de etapa, mais os itens que a própria auditoria dava como completos (448 linhas do `itens.csv`), que nunca entraram na conta. Nenhuma função abandonada foi ressuscitada: as que restam têm etapa de remoção ou decisão (D13, D22, D23, D24, D35).
- **Marcado como concluído no plano UX (15):** UX-017, UX-025, UX-032–038, UX-040, UX-041–044, UX-051, UX-070, UX-080, UX-081, UX-085, UX-095–096, UX-097–098, UX-105, UX-148, UX-181
- **Marcado como concluído no plano RTE (56):** RTE-001, RTE-008, RTE-011, RTE-012, RTE-025, RTE-030, RTE-034, RTE-035, RTE-038, RTE-039, RTE-044, RTE-045, RTE-049, RTE-051, RTE-052, RTE-053, RTE-054, RTE-055, RTE-056, RTE-058, RTE-059, RTE-060, RTE-061, RTE-062, RTE-063, RTE-064, RTE-065, RTE-066, RTE-068, RTE-069, RTE-074, RTE-077, RTE-078, RTE-083, RTE-084, RTE-087, RTE-088, RTE-089, RTE-096, RTE-100, RTE-105, RTE-106, RTE-107, RTE-113, RTE-118, RTE-132, RTE-153, RTE-156, RTE-157, RTE-164, RTE-165, RTE-172, RTE-175, RTE-176, RTE-190, RTE-198
- **Marcado como concluído no plano BRP (12):** BRP-018, BRP-021, BRP-023 a 027, BRP-031, BRP-032, BRP-033 a 040, BRP-066, BRP-067 a 069, BRP-099, BRP-104, BRP-105, BRP-117 a 121
- **Marcado como concluído no plano FRONT (231):** FRONT-010, FRONT-016, FRONT-018, FRONT-019, FRONT-020, FRONT-021, FRONT-022, FRONT-023, FRONT-024, FRONT-026, FRONT-027, FRONT-028, FRONT-029, FRONT-030, FRONT-031, FRONT-032, FRONT-033, FRONT-034, FRONT-035, FRONT-036, FRONT-037, FRONT-039, FRONT-040, FRONT-041, FRONT-042, FRONT-043, FRONT-044, FRONT-047, FRONT-048, FRONT-049, FRONT-050, FRONT-052, FRONT-053, FRONT-054, FRONT-055, FRONT-056, FRONT-058, FRONT-059, FRONT-060, FRONT-061, FRONT-062, FRONT-065, FRONT-066, FRONT-067, FRONT-068, FRONT-070, FRONT-071, FRONT-072, FRONT-074, FRONT-075, FRONT-076, FRONT-077, FRONT-078, FRONT-079, FRONT-080, FRONT-081, FRONT-082, FRONT-083, FRONT-084, FRONT-085, FRONT-086, FRONT-087, FRONT-088, FRONT-089, FRONT-090, FRONT-091, FRONT-092, FRONT-093, FRONT-094, FRONT-095, FRONT-096, FRONT-097, FRONT-098, FRONT-099, FRONT-100, FRONT-101, FRONT-102, FRONT-103, FRONT-104, FRONT-105, FRONT-106, FRONT-107, FRONT-108, FRONT-109, FRONT-112, FRONT-113, FRONT-114, FRONT-115, FRONT-116, FRONT-117, FRONT-118, FRONT-119, FRONT-121, FRONT-122, FRONT-125, FRONT-126, FRONT-129, FRONT-130, FRONT-131, FRONT-132, FRONT-133, FRONT-134, FRONT-135, FRONT-136, FRONT-137, FRONT-138, FRONT-139, FRONT-140, FRONT-141, FRONT-142, FRONT-144, FRONT-145, FRONT-146, FRONT-147, FRONT-148, FRONT-149, FRONT-150, FRONT-151, FRONT-152, FRONT-153, FRONT-154, FRONT-156, FRONT-157, FRONT-158, FRONT-159, FRONT-161, FRONT-162, FRONT-163, FRONT-164, FRONT-165, FRONT-166, FRONT-167, FRONT-168, FRONT-169, FRONT-171, FRONT-173, FRONT-175, FRONT-178, FRONT-179, FRONT-187, FRONT-188, FRONT-189, FRONT-020·I, FRONT-021·I, FRONT-022·I, FRONT-023·I, FRONT-024·I, FRONT-031·I, FRONT-032·I, FRONT-033·I, FRONT-034·I, FRONT-035·I, FRONT-036·I, FRONT-037·I, FRONT-039·I, FRONT-040·I, FRONT-041·I, FRONT-042·I, FRONT-043·I, FRONT-047·I, FRONT-052·I, FRONT-053·I, FRONT-054·I, FRONT-055·I, FRONT-056·I, FRONT-058·I, FRONT-059·I, FRONT-060·I, FRONT-061·I, FRONT-062·I, FRONT-065·I, FRONT-066·I, FRONT-067·I, FRONT-068·I, FRONT-071·I, FRONT-072·I, FRONT-074·I, FRONT-075·I, FRONT-077·I, FRONT-078·I, FRONT-080·I, FRONT-081·I, FRONT-082·I, FRONT-083·I, FRONT-084·I, FRONT-085·I, FRONT-086·I, FRONT-087·I, FRONT-088·I, FRONT-089·I, FRONT-090·I, FRONT-091·I, FRONT-092·I, FRONT-093·I, FRONT-093 (parte Bitrix)·I, FRONT-094·I, FRONT-095·I, FRONT-096·I, FRONT-097·I, FRONT-098·I, FRONT-099·I, FRONT-100·I, FRONT-101·I, FRONT-102·I, FRONT-103·I, FRONT-104·I, FRONT-106·I, FRONT-108·I, FRONT-109·I, FRONT-112·I, FRONT-113·I, FRONT-114·I, FRONT-115·I, FRONT-116·I, FRONT-117·I, FRONT-118·I, FRONT-119·I, FRONT-121·I, FRONT-122·I, FRONT-126·I, FRONT-131·I, FRONT-132·I, FRONT-149·I, FRONT-150·I, FRONT-152·I, FRONT-153·I, FRONT-157·I, FRONT-159·I, FRONT-164·I, FRONT-168·I, FRONT-187·I
- **Resolvido, conferido no código ou no banco em 25/12 (264):** #7, #8, A-29, RTE-027, RTE-085, RTE-091–094, RTE-099, RTE-182, 2.2, H1-120, H1-127, H2-143, #13, #20, F21, D02, BRP-011, BRP-013, BRP-019 a 020, BRP-063 a 064, BRP-087, BRP-090 a 091, BRP-170, H1-052, H1-062, H1-066, H1-068, H1-086, H1-087, H1-090, H1-138, H1-158, H1-173, H1-206, H1-213, H2-058, H2-067, H2-082, H2-109, #24, #40, O-11, O-24, S2-02, S2-04, S2-05, S2-06, S2-07, A-22, A-27, F25, 1.6, 7.4, PER-6, OLD-1128-02, OLD-1128-09, OLD-1128-12, H1-001, H1-032, H1-067, H1-128, H1-129, H1-151, H1-168, H1-188, H1-189, H1-224, H2-002, H2-008, H2-015, H2-017, H2-020, H2-027, H2-034, H2-036, H2-041, H2-042, H2-053, H2-064, H2-077, H2-108, H2-141, REG-02, REG-05, REG-07, #19, #22, #39, M-09, A-30, 03-22, F11, F15, F27, GMAPS-007, GMAPS-091, GMAPS-123, H1-037, H1-177, H1-184, H1-194, H2-099, H2-100, H2-102, H2-111, H2-135, #21, #27, #41, #43, #68, #76, O-26, M-01..M-06, M-11, M-12, A-04, A-06, A-07, A-10, 03-13, PER-7, REL-2, OLD-1128-06, OLD-1128-15, H1-180, H1-181, H2-170, H2-171, H2-175, H2-176, H2-177, H2-180, H2-182, H2-185, H2-187, H2-191, H2-192, H2-193, H2-195, REG-01, REG-03, REG-06, #23, #30, #57, #60, #73, O-03, O-04, O-09, O-13, M-13, A-05, A-16, A-17, A-18, 09-03, UI-Rotas-10, UI-Index-01, UI-MapaRotas-01, UI-MapaRotas-02, UI-RastreamentoRealTime-01, UI-RastreamentoRealTime-02, UI-CotacaoMultiCanal-01, UI-CotacaoMultiCanal-02, UI-CotacaoMultiCanal-03, UI-Configuracoes-01, UI-Configuracoes-03, UI-ConciliacaoAutomatica-01, UI-GerenciamentoUsuarios-01, UI-Seguranca-02, UI-GestaoRodonaves-01, UI-Transportadoras-01, UI-Cadastros-01, UI-AuditTrail-02, UI-AdminTelemetria-01, UI-QualityGate-01, UI-GestaoBox-01, UI-Profile-01, UI-LGPD-01, UI-Morto-01, UI-Morto-03, UI-Morto-06, UI-Morto-07, UI-Morto-08, 4.1, 5.2, OLD-1128-07, H1-096, H1-232, H2-059, H2-137, H2-145, H2-156, H2-160, H2-164, H2-166, #9, #17, #37, #55, O-02, M-07, A-01, A-02, A-03, 03-29, 04-SECAO4-geral, 3.7, INV-8, PRD-6, OLD-1128-01, OLD-1128-18, OLD-1128-19, H1-012, H1-020, H1-028, H1-035, H1-043, H1-051, H1-053, H1-057, H1-058, H1-088, H1-098, H1-200, H1-204, H1-210, H1-211, H1-216, H1-231, H2-087, H2-149, H2-155, H2-168, O-15, O-28, A-28, 09-02, UI-Index-07, UI-Configuracoes-02, UI-IntegracaoBitrix-01, F04, F13, MEL-2, H1-004, H1-056, H1-085, H1-097, H1-237, H2-019, H2-056, H2-121, H2-154, H2-157, H2-201, H2-203, H2-205, H2-206, H2-207, H2-208, H2-212, REG-04.
- **Obsoleto: a função saiu do sistema (na maioria, Bitrix24 descomissionado) (26):** F38, H1-109, A-08, #47, D05, H2-094, D04, H2-161, H2-162, #75, M-10, A-12, 02-12, 05-01, RTE-169–171, BRP-056, BRP-182, FRONT-045, 2.5, INV-6, OLD-1128-24, H1-240, H1-241, H1-242, H2-202, H2-204.

## 9. Achados fora de escopo

Espaço dos executores. Registrar aqui o que for encontrado e não estiver em nenhum ID; não corrigir dentro da etapa.

| Data | Agente | Etapa em que apareceu | Achado | Arquivo ou evidência |
|---|---|---|---|---|
|  |  |  |  |  |
