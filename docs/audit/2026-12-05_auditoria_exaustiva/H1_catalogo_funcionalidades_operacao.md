# Catálogo de funcionalidades planejadas — Operação, frete, transportadoras, rastreio, financeiro e relatórios

Data: 2026-12-05. Código lido: `main` em `749fbfd` (só adiciona os documentos da auditoria por cima de `ac9d6bb`; `git diff --stat ac9d6bb 749fbfd` = 11 arquivos de `docs/`, nenhum de código). Somente leitura. O banco **não** foi consultado nesta rodada: o que depende dele usa o anexo G (conferido ao vivo hoje por outra sessão) ou está na seção final "Checar no banco". Nada foi testado em navegador.

## Como ler

Uma linha = uma coisa que o usuário faz no sistema. "Status" é o consolidado de todas as fontes. Quando o anexo e o código atual discordam, vale o código e a divergência está no fim.

Status usados: IMPLEMENTADO (funciona pelo código lido), PARCIAL (funciona em parte), ERRADO (a tela diz que faz e não faz, ou grava dado errado), INICIADO-ABANDONADO (código pronto sem uso), NÃO INICIADO, BLOQUEADO (depende de contrato, credencial, custo ou decisão do dono), DESCOMISSIONAR (Bitrix24 sai do ecossistema), NÃO VERIFICADO (sem prova possível sem o banco; motivo na linha).

Ponto que vale para quase todo o sistema: **produção não tem nenhuma operação real** (entregas, coletas, clientes, fornecedores, cotações e ocorrências com 0 linhas; anexo G). Vários defeitos abaixo só aparecem no primeiro dia de uso.

Siglas das fontes ("Planejada em"):
- INV = `docs/INVENTARIO_FUNCIONALIDADES.md`; README = `README.md`; PM = `docs/PLANO_MELHORIAS_2026.md`
- RD = `docs/agentes/regras-dominio.md`; RNd = `docs/pendencias/_regras-de-negocio.md`; SDP = `docs/SOFT_DELETE_POLICY.md`; INT = `docs/agentes/integracoes.md`
- PT = `docs/PLANO_TRANSPORTADORAS_200_ETAPAS.md`; PB = `docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md`; PG = `docs/PLANO_GOOGLE_MAPS_150_ETAPAS.md`; PU = `docs/PLANO_UX_NAVEGACAO_200_ETAPAS.md`
- FCH xx-yy = ficha `docs/pendencias/xx-yy-*.md`; REL = `docs/audit/2026-12-05_backlog_docs_vs_realidade.md`

Siglas das provas (anexos em `docs/audit/2026-12-05_auditoria_exaustiva/`): A = `A_relatorio_hoje_reconferido.md` (#n, O-n, A-n, M-n, S2-n); B = `B_fichas_pendencias.md` (número da ficha); C = `C_telas_e_navegacao.md` (UI-…); D = `D_edge_functions.md` (Fnn, EDGE-…); E1 = GMAPS-n / UX-n; E2 = RTE-n; E3 = BRP-n / FRONT-n / PM x.y / INV-n; F = OLD-…; G = `G_banco_producao_ao_vivo.md` (DB-NEW-n ou o item conferido ao vivo); CONS = relatório consolidado `docs/audit/2026-12-05_auditoria_exaustiva_planejado_vs_implementado.md` (S1–S12 = seção 3). "[novo]" = achado desta rodada, sem ID em anexo.

---

## 1. Entregas

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Entregas | Cadastrar entrega manualmente | INV:31; README:15 | `/envios` (`App.tsx:153`) | insert em `entregas` (`Envios.tsx:433-446`) | PARCIAL | Formulário só exige 2 campos (`Envios.tsx:1122-1123`): ligar os schemas prontos de `src/lib/validations.ts:54-190`; número gerado por relógio (`Envios.tsx:435`, `ENT-` + 8 dígitos) pode repetir: gerar no banco; conferir se o papel `user` pode inserir (banco) | C UI-Cadastros-01, UI-Morto-04, UI-Demais-01 |
| Entregas | Mudar status pela lista (unitário e em lote) | RD:19; README:15 | `/envios` | update em `entregas` (`Envios.tsx:477-480`, `:512-516`) | ERRADO | Para o operador (`user`) a tela diz "Status atualizado!" e nada muda: o update não confere `count` e o UPDATE em `entregas` é só de admin. Falta: policy de UPDATE para o papel operacional (migration, decisão do dono) + `count`/`version` no update | G #15; A #15; [novo] `Envios.tsx:477-480,512-516` sem `count` |
| Entregas | Excluir entrega (exclusão lógica) | RD:29; SDP:66 | `/envios` | `deleted_at` (`Envios.tsx:497-502`) | PARCIAL | Exclusão é lógica, mas sem `onError` e sem `count`: falha de permissão some calada (`Envios.tsx:496-510`) | [novo] `Envios.tsx:496-510`; B 09-06 |
| Entregas | Restaurar entrega excluída ("lixeira") | SDP:66; FCH 01-03:6 | nenhuma rota | `bulkRestore` (`useBulkActions.ts:112-143`) sem tela | INICIADO-ABANDONADO | Tela de lixeira que liste `deleted_at` e chame `bulkRestore`; o "Restaurar" da auditoria só cobre DELETE físico | A #32, A-18, A-21, M-13 |
| Entregas | Cancelar entrega | REL:331 (RN-ESTADO-02) | — | enum `entrega_status` sem `cancelada` | NÃO INICIADO | Status novo no enum (migration) + transições + telas; hoje só existe excluir | G (Enums); `statusTransitions.ts:15-26` |
| Entregas | Exigir NF antes de despachar | não planejada (só na migration) | Kanban/Despachos | trigger (`20261124090300_trigger_entrega_nf_obrigatoria.sql:20-23`) | IMPLEMENTADO | Confirmar trigger ativo no banco; documentar a regra em RD | [novo] migration citada |
| Entregas | Anexar NF e comprovante de entrega | PM:41; INV:36 | `/envios`, `/kanban-entregas` | bucket `documents` (`DocumentUploadField`, `DeliveryReceiptUpload`) | IMPLEMENTADO | Comprovante sem localização (GMAPS-089) | E3 PM 3.1–3.3; `KanbanEntregas.tsx:50,233`; E1 GMAPS-089 |
| Entregas | Ler NF/comprovante por OCR | RNd:8; FCH 03-11:8 | upload no Kanban | edge `ocr-receipt-processor` (stub, `index.ts:46-68`) | NÃO INICIADO | O OCR não existe (a edge grava `not_implemented`); a edge também não confere quem chama. Decidir provedor de OCR e implementar; corrigir textos que prometem OCR (`AuthHeroSection.tsx:61`) | D F32, EDGE-ocr-receipt-processor-01/02; B 03-11, 03-27; A A-26 |
| Entregas | Entrada automática de pedidos (sem digitar) | FCH 05-12:132 | — | só existia via `bitrix24-integration` | NÃO INICIADO | Com a saída do Bitrix, não há porta de entrada automática: decidir a nova fonte (ERP, planilha agendada, API) | B 05-12; CONS §6 |
| Entregas | Data efetiva de entrega confiável | FCH 02-06:6; FCH 06-06:6 | — | `nexus-auto-healing` (cron diário 05:22) e `carrier-webhook-receiver` | ERRADO | A auto-cura grava `data_entrega_efetiva = updated_at` em lote (`nexus-auto-healing/index.ts:37-43`) e o webhook genérico marca "saiu para entrega" como entregue (`carrier-webhook-receiver/index.ts:20-24`). Tirar a regra da auto-cura e corrigir a ordem do mapa de status | B 02-06, 06-06, 10-08; D F28; E2 RTE-006; G job 110 |
| Entregas | Previsão de entrega pelo prazo da transportadora | PM:26; FCH 01-17 | `/envios` (campo manual) | `entregas.previsao_entrega` | BLOQUEADO | Decisão do dono (ficha 01-17); hoje o prazo é digitado; o prazo RTE nem calcula (ver Rodonaves) | B 01-17; E3 PM 2.3 |
| Entregas | Localizar entrega por scanner/QR | PU:390 (UX-166) | `/envios` (`ScannerButton`, `Envios.tsx:637`) | — | PARCIAL | Volta ao formulário depois da leitura não verificada | E1 UX-166 |
| Entregas | Lista atualiza sozinha (tempo real) | README:38 | `/envios` | publicação realtime inclui `entregas` | IMPLEMENTADO | — | G (Realtime) |

## 2. Coletas

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Coletas | Criar coleta (fornecedor, previsão, volumes, tipo) | INV:26; README:14 | `/coletas` (`App.tsx:154`), `PickupDialog` | insert em `coletas` (`PickupDialog.tsx:193`) | IMPLEMENTADO | Confirmar INSERT do papel `user` no banco; validação de campos (UI-Cadastros-01) | C UI-Demais-01 |
| Coletas | Editar coleta com trava de versão | FCH 01-05:6; RD:32-38 | `PickupDialog` | update com `version` (`PickupDialog.tsx:177-186`) | ERRADO | Para o operador o UPDATE é bloqueado e a mensagem diz "conflito de versão" (falsa). Falta policy de UPDATE para o papel operacional e mensagem de permissão | B 01-05; A #15; G #15 |
| Coletas | Avançar status (aguardando → solicitada → em trânsito → expedição → conferida → finalizada) | RD:17; RNd:11 | `PickupDetailsDialog` | trigger `fn_valida_transicao_coleta` (migration `20261124090200`) | ERRADO | Mesmo bloqueio de UPDATE para operador; para admin funciona | A #15; G #15; `PickupDetailsDialog.tsx:145-152` |
| Coletas | Conferir volumes e detectar divergência de peso | INV:26-27 | `PickupConference` | `coletas.divergencia_percentual` (`PickupConference.tsx:76-111`) | PARCIAL | Cálculo ok; operador não grava (RLS); leitura por OCR na conferência não existe (a tela avisa) | B 03-11; G #15 |
| Coletas | Data efetiva da coleta confiável | RNd:11 | `PickupDetailsDialog.tsx:83,94` | `nexus-auto-healing` | ERRADO | A auto-cura grava `data_efetiva_coleta = updated_at`; tirar essa regra | D EDGE-nexus-auto-healing-02 |
| Coletas | Registrar custo real da coleta | FCH 03-12:7 | `PickupDetailsDialog` | `coletas.custo_real` | IMPLEMENTADO | — | B 03-12 |
| Coletas | Excluir coleta (lógica) e recuperar da "lixeira" | RD:29; SDP:66 | `/coletas` | `deleted_at` (`Coletas.tsx:180-193`) | PARCIAL | Exclusão lógica ok com aviso de erro; a tela diz "movida para lixeira" e não há lixeira nem restaurar | A #32; B 01-03 |
| Coletas | Cancelar coleta interna | REL:331 (RN-ESTADO-02) | — | enum `coleta_status` sem `cancelada` | NÃO INICIADO | Status no enum (migration) + tela | G (Enums) |
| Coletas | Lista em tempo real | INV:29; README:14 | `/coletas` (`Coletas.tsx:246`) | `coletas` fora da publicação realtime | PARCIAL | Hoje atualiza por polling de 60 s; incluir `coletas` na publicação (DDL, dono) | A O-21; B 09-04; G (Realtime); E3 INV-1 |
| Coletas | Modo Lalamove (on-demand) × transportadora | INV:28; RD:18 | `PickupDialog` | `coleta_tipo` | PARCIAL | O tipo existe, mas a tela não cria pedido Lalamove (hook sem uso) | E2 RTE-121 |
| Coletas | Agenda de coletas no calendário | PT:825 (RTE-086) | `/calendario` | `CalendarioLogistico.tsx:36,204` | PARCIAL | Arrastar para reagendar e capacidade por dia | E2 RTE-086 |
| Coletas | Alerta de coleta não realizada | PT:817 (RTE-085) | — | — | NÃO INICIADO | Regra + notificação; hoje o painel inventa "coletas atrasadas = 10% das pendentes" | E2 RTE-085; A A-02 |

## 3. Fretes internos

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Fretes internos | Criar frete interno entre unidades | README:17 | `/fretes-internos` (`App.tsx:149`) | insert `fretes_internos` (`FretesInternos.tsx:190`) | IMPLEMENTADO | Validação só de 2 campos (`FretesInternos.tsx:618-621`) | C UI-Demais-01, UI-Cadastros-01 |
| Fretes internos | Mudar status / editar | RD:20; REL (RN-PAPEIS-02) | `/fretes-internos` | update sem `count` (`FretesInternos.tsx:243-290`) | ERRADO | Operador vê "Status atualizado!" e nada grava (UPDATE só admin); falta `count` e policy | A #33; G #15 |
| Fretes internos | Excluir frete (lógica) | FCH 02-07:5 | `/fretes-internos` | `deleted_at` (`FretesInternos.tsx:246-247`) | ERRADO | Diz "Frete excluído!" mesmo bloqueado; `deleteMut` sem `onError` | A #33; B 02-07 |
| Fretes internos | Ganhar XP ao concluir frete interno | REL:94 (RN-GAMI-02); RNd:26 | aviso "+XP" | `notify_frete_interno_concluido`; trigger `frete_interno_xp_trigger` (migration `20251220122236:121-125`) | ERRADO | A função ao vivo anuncia XP e não chama `add_user_xp`; ligar ao trigger de XP (checar se o trigger existe no banco) | A #36; G #36 |
| Fretes internos | Custo do frete interno (km × custo) | PG:881 (GMAPS-096) | — | — | NÃO INICIADO | Depende de coordenadas (GMAPS-024, DDL) | E1 GMAPS-096 |
| Fretes internos | Isolamento por empresa (multiempresa) | REL:159 (S2-03) | — | `organization_id` + policies somadas | INICIADO-ABANDONADO | `organizations` vazia e policies permissivas somadas: decidir se há multiempresa; se sim, policies restritivas | A S2-03; G RN-TENANT-01 |

## 4. Ocorrências

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Ocorrências | Registrar ocorrência de entrega/coleta com fotos | README:16 | `/ocorrencias` (`App.tsx:152`) | insert `ocorrencias` (`Ocorrencias.tsx:204`); bucket `ocorrencias-fotos` | PARCIAL | Qualquer logado apaga ou troca foto de outro (prova de avaria some): policies do bucket por dono/papel (DDL) | CONS S9; G (Buckets) |
| Ocorrências | Resolver / editar ocorrência | README:16 | `/ocorrencias` | update sem `count` (`Ocorrencias.tsx:233-276`) | ERRADO | Operador vê "Resolvida!"/"Ocorrência atualizada!" e nada grava (UPDATE só admin) | G #15; [novo] `Ocorrencias.tsx:233-276` sem `count` |
| Ocorrências | Ocorrência criada sozinha a partir do rastreio da transportadora | PT:719 (RTE-073); PB:266 (BRP-093) | — | `rodonaves-api` sync (`:1970-1976`); `carrier-webhook-receiver/index.ts:468` | PARCIAL | Deduplicar (hoje repete a cada sync), definir responsável e fechar sozinha | E2 RTE-073; E3 BRP-093 |
| Ocorrências | NF recusada vira ocorrência | PT:629 (RTE-062) | — | `rodonaves-api/index.ts:177-185` | ERRADO | Código 3 e códigos desconhecidos caem em `em_transito`: mapear para `ocorrencia` | A #9; E2 RTE-062 |
| Ocorrências | Ações sugeridas, responsável e prazo | PT:727 (RTE-074) | — | `ocorrencias` sem colunas de responsável/prazo | NÃO INICIADO | Colunas (DDL) + tela | E2 RTE-074 |
| Ocorrências | Abrir ocorrência por link próprio | PU:270 (UX-070) | — | — | NÃO INICIADO | Rota `/ocorrencias/:id` | E1 UX-070 |
| Ocorrências | Indenização por avaria/extravio | PT:1545 (RTE-174) | — | — | NÃO INICIADO | Fluxo e registro de indenização | E2 RTE-174 |

## 5. Kanban, Despachos e Gestão de Box

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Kanban/Box | Mover entrega no Kanban com regra de transição e versão | INV:33,110 | `/kanban-entregas` (`App.tsx:184`) | update com `version` (`KanbanEntregas.tsx:300-334`) | ERRADO | Para admin funciona; o operador recebe "conflito de versão" porque o UPDATE é só admin | A #15; G #15 |
| Kanban/Box | Avançar despacho na tela "Cotação e Despacho" | README:18 | `/despachos` | update com `count`/`version` (`Despachos.tsx:222-227,278-289`) | ERRADO | Mesma causa (UPDATE só admin) | A #15; G #15 |
| Kanban/Box | Histórico das movimentações do Kanban | FCH 02-10:5 | `/despachos`, Kanban | insert `kanban_history` (`Despachos.tsx:232,294`) | PARCIAL | Falha do insert vira só `console.warn` (`Despachos.tsx:240,302`): avisar ou refazer | B 02-10; C UI-Despachos-01 |
| Kanban/Box | Alocar/liberar entregas nos 16 boxes (arrastar) | INV:34 | `/gestao-box` (`App.tsx:162`) | `useBoxManagement.tsx:152` (com versão) | PARCIAL | Paginação fixa de 16; arrastar sem teclado; operador bloqueado pelo UPDATE só admin | E3 INV-12; G #15 |
| Kanban/Box | Alocar no box pelo leitor de código | INV:34 | `/gestao-box` | `GestaoBox.tsx:183-190` | ERRADO | `d.id.includes(scanValue)`: leitura curta pega a entrega errada; comparar código exato | C UI-GestaoBox-01 |
| Kanban/Box | Contagem de cross-docking nos boxes | não planejada | `/gestao-box` (`GestaoBox.tsx:146,304`) | `entregas.is_cross_docking` | IMPLEMENTADO | Documentar a regra de cross-docking | [novo] `useBoxManagement.tsx:18,60` |

## 6. Logística reversa

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Reversa | Abrir solicitação de devolução | REL:51 (RN-RLS-02) | `/logistica-reversa` (`App.tsx:175`) | insert `logistica_reversa` (`useLogisticaReversaReal.tsx:46`) | IMPLEMENTADO | — | `useLogisticaReversaReal.tsx:46`; G (1 linha) |
| Reversa | Aprovar, marcar em trânsito e receber (só admin) | REL:51 (RN-RLS-02) | `LogisticaReversa.tsx:433-460` | policy UPDATE `auth.uid() IS NOT NULL` | ERRADO | Qualquer usuário aprova e estorna: policy só admin (DDL) + checar papel na tela | CONS S6; A #3; C UI-LogisticaReversa-01; G #3 |
| Reversa | Registrar estorno com alçada | REL:51 (RN-RLS-02) | `LogisticaReversa.tsx:628-637` | `logistica_reversa.valor_estorno` | PARCIAL | Só exibe o valor; sem alçada, aprovação financeira nem ligação com conciliação | [novo] `LogisticaReversa.tsx:628-637`; CONS S6 |
| Reversa | Cancelar solicitação | não planejada | `LogisticaReversa.tsx:677` | status `cancelado` | IMPLEMENTADO | Mesma policy permissiva da linha de aprovação | [novo] `LogisticaReversa.tsx:677` |
| Reversa | Devolução automática a partir de ocorrência | PT:1537 (RTE-173) | — | — | NÃO INICIADO | Regra e fluxo | E2 RTE-173 |
| Reversa | Reversa pelo Melhor Envio ligada à solicitação | PT:1259 (RTE-139) | `/melhor-envio` (carrinho) | `inserirLogisticaReversa` | PARCIAL | Gravar o vínculo em `logistica_reversa` | E2 RTE-139 |

## 7. Clientes

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Clientes | Cadastrar e editar cliente | ADR-0003/0004 (via C); PG:275 | `/clientes` (`App.tsx:151`) | `clientes` (`Clientes.tsx:220,250`) | PARCIAL | Só 2 campos obrigatórios (`Clientes.tsx:739-744`); CNPJ e e-mail inválidos entram | C UI-Cadastros-01 |
| Clientes | Validar CNPJ pelo dígito verificador | PM:49 | todos os cadastros | `validateCNPJDigits` só em teste | ERRADO | Ligar `src/lib/validations.ts:54-190` aos formulários de Clientes, Fornecedores e Transportadoras; corrigir comentário falso `validations.test.ts:58` | E3 PM 3.7, FRONT-133/134; C UI-Morto-04 |
| Clientes | Excluir (lógica) e restaurar | SDP:66; FCH 01-03:6 | `/clientes` | `deleted_at` (`Clientes.tsx:280-298`) | PARCIAL | A tela promete lixeira (`Clientes.tsx:289,305`) que não existe | A #32; B 01-03 |
| Clientes | Importar clientes de planilha | PM:40 | `/clientes` (`Clientes.tsx:904`), `/importacao-massa` | insert em lote | IMPLEMENTADO | — | F OLD-QA-R07 |
| Clientes | Coordenadas do endereço do cliente | PG:275 (GMAPS-022) | — | — | NÃO INICIADO | Colunas (DDL) + geocodificação | E1 GMAPS-022–026 |
| Clientes | Texto "Bitrix" na tela de clientes | — | `Clientes.tsx:391` | — | DESCOMISSIONAR | Remover junto com o Bitrix | C UI-IntegracaoBitrix-01 |

## 8. Fornecedores

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Fornecedores | Cadastrar e editar fornecedor | ADR-0003/0004 (via C) | `/fornecedores` (`App.tsx:150`) | `fornecedores` (`Fornecedores.tsx:211,237`) | PARCIAL | Só 2 campos obrigatórios (`Fornecedores.tsx:659-664`); validar CNPJ/e-mail | C UI-Cadastros-01 |
| Fornecedores | Excluir (lógica) e restaurar | SDP:66 | `/fornecedores` | `deleted_at` (`Fornecedores.tsx:265-283`) | PARCIAL | Promete lixeira (`Fornecedores.tsx:274,291`) que não existe | A #32 |
| Fornecedores | Importar fornecedores de planilha | PM:40 | `/importacao-massa` | insert dinâmico (`ImportacaoMassa.tsx:259`) | IMPLEMENTADO | — | F OLD-QA-R07 |
| Fornecedores | Coordenadas do endereço de coleta | PG:275 (GMAPS-022) | — | — | NÃO INICIADO | Colunas (DDL) + geocodificação | E1 GMAPS-022–026 |

## 9. Transportadoras (cadastro e rede)

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Transportadoras | Cadastrar e editar com trava de versão | FCH 01-05:6 | `/transportadoras` (`App.tsx:155`) | `transportadoras` + `version` (`Transportadoras.tsx:269-294`) | IMPLEMENTADO | CNPJ sem validação (linha seguinte) | B 01-05 |
| Transportadoras | Validar CNPJ da transportadora | PM:49; FRONT-133/134 | `Transportadoras.tsx:229-240` | — | ERRADO | Usar `validateCNPJDigits` no submit | E3 PM 3.7, FRONT-133/134 |
| Transportadoras | Guardar credenciais de API só no servidor | PT:377 (RTE-031) | `/transportadoras`, `/config-frete` | `transportadoras.credentials` | ERRADO | Qualquer logado lê login e token das 5 transportadoras: tirar a coluna do SELECT (ou mover para secret), rotacionar as credenciais | CONS S1; G 1128-29; E2 RTE-031 |
| Transportadoras | Marcar "API disponível"/"homologada" com verdade | PB:337 (BRP-144) | `Transportadoras.tsx:340-341` | `api_disponivel`, `homologada` | ERRADO | As 5 estão com API e homologação = sim, inclusive Total Express e Correios, que não têm integração; corrigir dados e seed (`supabase/seed.sql:33-42`) | G DB-NEW-04; E3 BRP-144 |
| Transportadoras | Ver desempenho da transportadora | FCH 09-09:5 | `/transportadoras` | RPC `get_carrier_performance_stats` | IMPLEMENTADO | — | B 09-09 |
| Transportadoras | Ranking de transportadoras | PT:1455 (RTE-163) | `/sla-dashboard`, `/cotacao-frete` | `carrier_rankings` (só leitura) | PARCIAL | Ninguém alimenta a tabela: criar produtor (cron/função) | E2 RTE-163; B 09-02 |
| Transportadoras | Webhooks de frete por transportadora | FCH 06-02:6 | aba em `TransportadorasForm.tsx:352` | `freight_webhooks` | PARCIAL | Cadastro grava; nada dispara nem confere `secret_key` | A #79, A-22; C UI-Transportadoras-01; G #79 |
| Transportadoras | Link de rastreio da transportadora para o cliente | PB:365 (BRP-172) | `Transportadoras.tsx:98,239` | `url_rastreamento` | PARCIAL | Mostrar o link na página pública `/rastrear` | E3 BRP-172 |
| Transportadoras | Rotas/faixas de CEP por transportadora usadas na escolha | PG:852 | `/rotas-transportadoras` (`App.tsx:174`) | `transportadora_rotas` | PARCIAL | "Selecionar" só mostra toast (`RotasTransportadoras.tsx:58-63`); exclusão física (`useTransportadoraRotas.tsx:247`); motor de escolha não usa as rotas | C UI-RotasTransportadoras-01; E1 GMAPS-092 |
| Transportadoras | Excluir transportadora (lógica) | RD:29 | `Transportadoras.tsx:311-312` | `deleted_at` | IMPLEMENTADO | — | `Transportadoras.tsx:311-312` |
| Transportadoras | Mensagem de WhatsApp da transportadora reconhecida | REL:96 (RN-WPP-01) | — | `nexus-webhook-receiver/index.ts:288-293` | ERRADO | Lê `contato_whatsapp`, que não existe; usar `whatsapp_operacional` | A #38 |

## 10. Tabelas de frete

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Tabelas de frete | Cadastrar e editar tabela (UF, faixa de peso, taxa fixa, R$/kg) | INV:40 (base da cotação) | `/cotacao-frete` aba "Tabelas" (`CotacaoFrete.tsx:204`) | `tabelas_frete` (`useFreightQuotation.tsx:233-258`) | IMPLEMENTADO | — | [novo] `useFreightQuotation.tsx:233-258` |
| Tabelas de frete | Excluir tabela sem perder histórico | RD:29 | aba "Tabelas" | delete físico (`useFreightQuotation.tsx:276-280`); `tabelas_frete` sem `deleted_at` | ERRADO | Contraria a regra de exclusão lógica: coluna `deleted_at` (DDL) + update | C (Checar no banco); `types.ts` (`tabelas_frete` sem `deleted_at`) |
| Tabelas de frete | Peso cubado e dimensões | PT:443 (RTE-039) | `RodonavesQuotation.tsx:62-84` | — | PARCIAL | Dimensões não vão para as APIs; sem alerta de cubagem | E2 RTE-039 |
| Tabelas de frete | Biblioteca de embalagens | PT:451 (RTE-040) | — | — | NÃO INICIADO | Tabela de caixas (DDL) + tela | E2 RTE-040 |
| Tabelas de frete | Regras de restrição e preferência (por cliente/produto) | PT:1399,1407 (RTE-156/157) | — | `freight_selection_rules` (`useFreightQuotation.tsx:129`) | PARCIAL | Só peso, homologação e SLA; falta regra por cliente e produto | E2 RTE-156, RTE-157 |
| Tabelas de frete | Fluxo RPA de cotação (retentativa, captura de PDF) | `ConfiguracoesFrete.tsx:1233-1242` (plano na tela) | `/config-frete` | — | NÃO INICIADO | A tela diz "ainda não implementada" | C UI-ConfiguracoesFrete-01 |

## 11. Cotação de frete simples

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Cotação simples | Calcular frete por tabela em várias transportadoras | INV:40 | `/cotacao-frete` (`App.tsx:165`) | `useFreightQuotation.tsx:154-158` | IMPLEMENTADO | Sem teste automático do cálculo | A #13 (cálculo do front certo); F OLD-1128-10 |
| Cotação simples | Selecionar a cotação e seguir para o despacho | PU:291 (UX-085–089) | `CotacaoFrete.tsx:195,246` | `useQuotationFlow.tsx:236-239` | ERRADO | "Selecionar" só muda um passo que nenhuma tela lê: gravar a escolha na entrega e abrir o despacho | A #17; C UI-CotacaoFrete-01 |
| Cotação simples | Histórico, favoritos e modelos de carga | PU:294-300 | abas da `/cotacao-frete` | `localStorage` (`useQuotationFlow.tsx:42-55`) | PARCIAL | Guardar no banco (some ao trocar de máquina) | C UI-CotacaoFrete-03 |
| Cotação simples | Cotações salvas | PT:427 (RTE-037) | aba "Cotações salvas" (`CotacoesFreteManager.tsx:108`) | `cotacoes_frete`; delete físico (`services/api/logisticsService.ts:55`) | PARCIAL | Exclusão física e sem versão; UPDATE só admin | C (Checar no banco); G #15 |
| Cotação simples | Simulador de cenários | INV:42; PT:1463 (RTE-164) | aba "Cenários" (`CotacaoFrete.tsx:231`) | `simulateScenario` (tabela) | PARCIAL | Compara cenários por tabela; não usa volume histórico como o INV promete | [novo] `CotacaoFrete.tsx:231-234`; E2 RTE-164 |
| Cotação simples | Cotar Rodonaves na aba própria | PM:25 | aba "Rodonaves" (`CotacaoFrete.tsx:24,200`) | `rodonaves-api` `quotation` | ERRADO | Ver Rodonaves (cotação sempre falha) | E2 RTE-001; [novo] componente está montado (diverge de E3 PM 2.2) |
| Cotação simples | Texto "Economia garantida / IA / histórico do Bitrix24" | FCH 03-16:7 | `CotacaoFrete.tsx:266-270` | — | DESCOMISSIONAR | Remover o texto | A O-06, A-28; B 03-16; C UI-CotacaoFrete-02 |
| Cotação simples | Não perder a cotação ao fechar a aba (rascunho) | PU:294-300 (UX-088–094) | — | — | NÃO INICIADO | Rascunho local ou no banco | E1 UX-088–094 |

## 12. Cotação multicanal e motor de escolha

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Multicanal | "Nexus Blast": cotar via API em todas as transportadoras | FCH 03-19:15; PT:1375 | `/cotacao-multicanal` (`App.tsx:180`) | cálculo local (`CotacaoMultiCanal.tsx:415-441`) | ERRADO | Grava `canal:"api"` sem chamar API: chamar as integrações reais | A #5; B 03-19; C UI-CotacaoMultiCanal-01 |
| Multicanal | Enviar pedido de cotação por e-mail à transportadora sem API | PB:363 (BRP-170); FCH 03-19 | idem | — | ERRADO | Grava "Email Automático Enviado" sem enviar (`:364-370`): enviar via `resend-email` | A #5; C UI-CotacaoMultiCanal-02; E3 BRP-170 |
| Multicanal | Resumo honesto do Blast ("X responderam") | FCH 03-19:15 | `CotacaoMultiCanal.tsx:66-70` | `mutate` sem await (`:336`) | ERRADO | Contar só respostas reais e falhas | A A-01; C UI-CotacaoMultiCanal-03 |
| Multicanal | Cotar Rodonaves no multicanal | PT:133,427 | `CotacaoMultiCanal.tsx:234-254` | `rodonaves-api` | ERRADO | Payload v3 + resposta com `success` + tirar `catch` vazio (`:252-254`) | E2 RTE-001, RTE-037, RTE-159; A A-29 |
| Multicanal | Cotar Lalamove com coordenada real | PT:1097 (RTE-119); PG:841 | `CotacaoMultiCanal.tsx:293-298` | `lalamove-api` | ERRADO | Geocodificar origem/destino antes; não engolir o erro (`:310-312`) | A #6; E2 RTE-119; E1 GMAPS-091 |
| Multicanal | Cotar Melhor Envio com medidas reais | PT:1211 (RTE-133) | `CotacaoMultiCanal.tsx:261` | `melhor-envio-api` | ERRADO | Usar as dimensões da carga (hoje 20×20×20 fixo) | A #10; E2 RTE-133 |
| Multicanal | Canal "API" só para quem tem API | PB:337 (BRP-144) | `CotacaoMultiCanal.tsx:210-214` | `transportadoras.api_disponivel` | ERRADO | Corrigir cadastro (DB-NEW-04) e a regra da tela | E3 BRP-144; G DB-NEW-04 |
| Multicanal | Ler resposta de transportadora sem API (texto → preço/prazo) | PB:364 (BRP-171); INT:47 | `/config-frete` (`ResponseConsole.tsx:79`, `NormalizationMapping.tsx:94`) | `normalize-freight-response` | ERRADO | "R$ 1.500" vira R$ 1,50 no servidor (`_shared/number.ts:18-19`); sem auth reescreve cotação (`:150-158`); erro dispara WhatsApp para todos (`:166-200`) | F OLD-1128-01, OLD-1128-02; D F30; E3 BRP-171 |
| Multicanal | Receber cotação por webhook assinado da transportadora | INT:29 | endereço em `ConfiguracoesFrete.tsx:279` | `nexus-webhook-receiver` (HMAC) | BLOQUEADO | Depende de transportadora enviar; corrigir também a coluna de WhatsApp (#38) | D F29; A #38 |
| Multicanal | Painel de cotações e "Forçar retentativa" | FCH 03-20:14 | `/dashboard-cotacoes` (`App.tsx:181`) | `cotacoes_multicanal.retry_count` | ERRADO | Só soma contador (`DashboardCotacoes.tsx:635-657`); nenhuma edge reenvia | A #42; B 03-20 |
| Multicanal | Assistente de negociação | FCH 03-10:8 | `CotacaoMultiCanal.tsx:851` (`NegotiationAssistant`) | cálculo local | PARCIAL | Botões "Argumentos" e "Aceitar oferta" sem ação (`NegotiationAssistant.tsx:66,69`) | B 03-10, 04-05 |
| Multicanal | Escolha automática "melhor custo-benefício" (custo × prazo × desempenho) | PT:1391 (RTE-155); INV:57 | `/cotacao-frete` aba IA (`useSmartCarrierSelection.tsx:57`) | `smart-carrier-selection` | ERRADO | Lê coluna inexistente `valor_total` (`index.ts:176-181,197,219`): a nota de preço vira NaN | A #13; D F42; E2 RTE-155 |
| Multicanal | Cotação real em paralelo dentro do motor | PT:1375 (RTE-153) | — | só `tabelas_frete` (`smart-carrier-selection/index.ts:73-90`) | NÃO INICIADO | Chamar as APIs reais no motor | E2 RTE-153 |
| Multicanal | Registrar a decisão de frete | PT:1415 (RTE-158) | — | `freight_decisions` | PARCIAL | `selected_carrier_id` nunca gravado pelo app | E2 RTE-158 |
| Multicanal | Escolha com distância real | PG:849 (GMAPS-092) | — | — | BLOQUEADO | Matriz de distância (Google/Mapbox, custo) | E1 GMAPS-092 |
| Multicanal | Simulação na venda e protocolo no fechamento | PT:1383 (RTE-154) | — | — | NÃO INICIADO | — | E2 RTE-154 |
| Multicanal | Várias origens, frota própria e aprendizado | PT:1431-1447 (RTE-160–162) | — | — | NÃO INICIADO | — | E2 RTE-160–162 |

## 13. Integração Rodonaves (RTE)

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Rodonaves | Cotar frete (simulação) | PT:133,427 | `/cotacao-frete`, `/gestao-rodonaves` | `rodonaves-api` `quotation` | ERRADO | Duas falhas: payload antigo (`:856-865`) e sucesso sem `success` (`:1635,1655` × `useRodonavesTracking.tsx:101`); corrigir as duas | E2 RTE-001, RTE-037; CONS §4.2 |
| Rodonaves | Cotação TMS com protocolo (fechamento) | PT:459 (RTE-041) | `RTEAdvancedQuotation.tsx:174-189` | `rodonaves-api` | PARCIAL | Sem `OriginCityId`, sem trava/flag; payload NÃO VERIFICADO (spec fora do repo) | E2 RTE-041, RTE-042 |
| Rodonaves | Calcular prazo de entrega | PT:149 (RTE-003); PM:26 | `RodonavesQuotation.tsx:44` | ação `deadline` no domínio desligado `01wapi` (`:27,934-939`) | ERRADO | "Calcular prazo" sempre falha (404): trocar o domínio. (E2 deu PARCIAL à etapa; a função do usuário nunca funciona) | E2 RTE-003; B 01-17 |
| Rodonaves | Verificar se a RTE atende o CEP | PT:157,515 (RTE-004, RTE-048) | sem chamador no front | `check-coverage` (`:398-431`) | ERRADO | Caminho antigo; todo erro vira "indeterminado"; ligar antes da cotação | A #8; E2 RTE-004, RTE-048 |
| Rodonaves | Rastrear frete por NF/protocolo | PT:165 (RTE-005) | `RTETrackingPanel.tsx:102-103` | `rodonaves-api` `track` | PARCIAL | A edge lê campos fora do spec (data e cidade vazias); NÃO VERIFICADO em chamada real | E2 RTE-005 |
| Rodonaves | Atualizar status das entregas RTE sozinho | PT:541 (RTE-051), PT:141 (RTE-002) | botão em `GestaoRodonaves.tsx:67` | `sync-tracking` (`:1917-1987`) | NÃO INICIADO | Cron de sync; ordenar `Events` por data (`:1950`); buscar pela chave NF-e; deduplicar ocorrência | E2 RTE-051, RTE-002, RTE-053, RTE-073 |
| Rodonaves | Receber eventos por webhook da RTE | INT:27; PT:173 | — | `rodonaves-webhook` (HMAC) | BLOQUEADO | Depende de a RTE enviar webhook assinado | D F38; E2 RTE-006 |
| Rodonaves | Consultar comprovante de entrega | PM:30; PT:655 (RTE-065) | `RTEDeliveryReceipts.tsx:37-41` | `rodonaves-api` | PARCIAL | Tela lê `ImageBase64` e o spec traz `image` (NÃO VERIFICADO); nada grava `comprovante_entrega_url` | E2 RTE-065; E3 PM 2.4 |
| Rodonaves | Baixar comprovantes em lote | PT:695 (RTE-070) | `RTEDeliveryReceipts.tsx:137` | `rodonaves-api` (`:691`) | ERRADO | Tela manda `protocolNumber`, edge lê `protocols`: alinhar; endpoint de lote ainda 403 | E2 RTE-070; CONS §4.2 |
| Rodonaves | Agendar coleta manual | PT:761 (RTE-078) | `RTEAdvancedPickup.tsx:34-48` | `pickup-create` | PARCIAL | Validação local, flag; nada grava em `coletas` | E2 RTE-078, RTE-076 |
| Rodonaves | Ver datas disponíveis para coleta | PT:737 (RTE-075) | `RTEPickupActions.tsx:38-41`, `RTEAdvancedPickup.tsx:71-77` | `rodonaves-api` (`:1115-1140`) | PARCIAL | Por protocolo funciona; por endereço manda campos errados | E2 RTE-075 |
| Rodonaves | Consultar coleta | PT:769 (RTE-079) | `RTEPickupActions.tsx:44-47` | `rodonaves-api` | PARCIAL | Cron e atualização de `coletas` | E2 RTE-079 |
| Rodonaves | Reagendar coleta | PT:777 (RTE-080) | botão ativo (`RTEPickupActions.tsx:31-34`) | 403 na RTE | BLOQUEADO | Liberação de escopo RTE; desligar o botão pela matriz | E2 RTE-080 |
| Rodonaves | Cancelar coleta com confirmação e motivo | PT:785 (RTE-081); FCH 05-03:5 | `PickupDetailsDialog.tsx:685` → `RTEPickupActions.tsx:25-29,76` | `pickup-cancel` | ERRADO | Cancela coleta real em 1 clique; `onActionComplete` antes da resposta; diálogo + motivo + flag | A #4, A-20; B 05-03; C UI-GestaoRodonaves-01/02 |
| Rodonaves | Ocorrência e finalização de coleta | PT:793 (RTE-082) | `RTEAdvancedPickup.tsx:79-85` | `rodonaves-api` (`:1187-1199`) | ERRADO | Campos trocados: ação sempre falha | A #31; E2 RTE-082 |
| Rodonaves | Reenvio Express e coleta automática | PT:801,809 (RTE-083/084) | abas expostas (`RTEAdvancedPickup.tsx:51-64,102`) | — | BLOQUEADO | Decisão do dono; até lá esconder (escrita real exposta) | E2 RTE-083, RTE-084 |
| Rodonaves | Cadastrar cliente e endereço na RTE | PT:843,859; FCH 02-11:12 | `RTECustomerManager.tsx:245-318` | 403 "gestão interna da RTE" | BLOQUEADO | Liberação comercial da RTE | A O-27; B 02-11; E2 RTE-088, RTE-090 |
| Rodonaves | Conferir se o destinatário está cadastrado na RTE | PT:835 (RTE-087) | `RTECustomerSync.tsx:39-46` (em `/clientes`) | `customer-*` | PARCIAL | Rodar antes da cotação e guardar o id | E2 RTE-087 |
| Rodonaves | Autoatendimento RTE | PT:899 (RTE-095) | `RTESelfAttendance.tsx:137-407` | 403 | BLOQUEADO | Escopo RTE; esconder sem flag | E2 RTE-095 |
| Rodonaves | Pedidos com frete cobrado | PT:917 (RTE-097) | `RTEOrdersPanel.tsx:19` | 403, fallback `track-batch` | BLOQUEADO | Escopo RTE | E2 RTE-097 |
| Rodonaves | Detectar atrasos em dias úteis e exceções | PT:613,637 (RTE-060/063) | `RTEFreightAnomalies.tsx:73-91` | `freightHealth.ts:60-104` | PARCIAL | Feriado do destino, gravação e execução automática | E2 RTE-060, RTE-063 |
| Rodonaves | Monitor de saúde e SLO dos gateways | PT:181,1023 (RTE-007/110) | `RTEGatewaySLOPanel` | `rte_gateway_health`, cron | PARCIAL | 404 conta como "online" (`:506-509`); quotation/customer no caminho errado | E2 RTE-007, RTE-110 |
| Rodonaves | Testar conexão em Configurações | PT:409 (RTE-035) | `/configuracoes` | `useIntegrationValidation.tsx:78` | ERRADO | Manda CNPJ `'test'`, a edge recusa: sempre mostra erro | E2 RTE-035 |
| Rodonaves | Desligar botões de ação sem escopo (matriz) | PT:213 (RTE-011) | só `RTECustomerManager.tsx:205,393-516` | `capabilities.ts` | PARCIAL | Aplicar a matriz em coleta, comprovante, pedidos e autoatendimento | E2 RTE-011 |
| Rodonaves | Guardar protocolo, CT-e, eventos e fatura RTE | PT:231-311 (RTE-013–023) | — | tabelas novas (DDL) | NÃO INICIADO | Modelo de dados (decisão do dono) | E2 RTE-013–023 |
| Rodonaves | Proteger a edge (usuário/papel; cron com segredo) | PT:337 (RTE-026); FCH 07-06:6 | — | `rodonaves-api` (`:1360-1415`) | ERRADO | Qualquer um com a chave pública lê clientes e cria/cancela coleta | CONS S2; D F37; B 07-06 |
| Rodonaves | Token de acesso válido e compartilhado | PT:197 (RTE-009) | — | `rodonaves-api/index.ts:163-173` | PARCIAL | Validar token antes de guardar; cache entre instâncias; renovar em 401 | E2 RTE-009; F OLD-1128-09 |
| Rodonaves | Etiqueta CODE-128 | PT:1571,1579 (RTE-177/178) | — | — | NÃO INICIADO | — | E2 RTE-177, RTE-178 |
| Rodonaves | EDI (NOTFIS, OCOREN, CONEMB, DOCCOB/PREFAT) | PT:1595-1627 | — | — | BLOQUEADO | Contrato EDI com a RTE | E2 RTE-180, 181, 183, 184 |
| Rodonaves | Pedido formal de escopo à RTE | PT:1015 (RTE-109) | — | — | BLOQUEADO | Ação do dono; destrava 22 etapas | E2 RTE-109 |

## 14. Integração Lalamove

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Lalamove | Criar pedido a partir da cotação | PT:1113 (RTE-121); INV:72 | nenhuma tela | `createOrder` (`useLalamoveOrders.tsx:50`) | INICIADO-ABANDONADO | Botão de pedido + idempotência (`lalamove-api/index.ts:144-151`) | E2 RTE-121 |
| Lalamove | Cancelar pedido pelo sistema | PT:1161 (RTE-127) | nenhuma tela | `cancelOrder` (`useLalamoveOrders.tsx:106,126`) | INICIADO-ABANDONADO | Botão com confirmação | E2 RTE-127; A M-08 |
| Lalamove | Acompanhar motorista no mapa | PM:32; INV:72,111 | `/rastreamento-motorista` (`App.tsx:169`) | `lalamove-tracking` | PARCIAL | Cai em 0,0 sem dado; edge sem auth e devolve erro do parceiro | E2 RTE-125; D F21 |
| Lalamove | Receber status por webhook | PT:1137 (RTE-124) | — | `lalamove-webhook` | PARCIAL | Formato da assinatura v3 NÃO VERIFICADO; corpo inválido dá 500 | D F22; E2 RTE-124 |
| Lalamove | Registro próprio de pedidos | PT:1081 (RTE-117) | — | só `rastreamento_historico` | NÃO INICIADO | Tabela `lalamove_orders` (DDL) | E2 RTE-117 |
| Lalamove | Distância real no Analytics | PT:1081 (via REL #30) | `/analytics` | `useTrackingAnalytics.tsx:57-83` | ERRADO | Pedido gravado com 0,0 (`useLalamoveOrders.tsx:72-73`) infla km | A #30 |
| Lalamove | Pedido agendado, várias paradas, veículo, gorjeta, comprovante, regra de uso | PT:1105-1185 (RTE-120,122,123,126,128,130) | — | — | NÃO INICIADO | — | E2 RTE-120–130 |
| Lalamove | Conciliação Lalamove | PT:1177 (RTE-129) | `/conciliacao` | genérica | PARCIAL | Ver Financeiro | E2 RTE-129 |
| Lalamove | Proteger a edge de pedido pago | FCH 07-06:6; PT:337 | — | `lalamove-api/index.ts:78-170` | ERRADO | Qualquer um com a chave pública cria e cancela pedido pago; headers v2 × v3 NÃO VERIFICADO | CONS S2; D F20; B 05-02 |

## 15. Integração Melhor Envio

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Melhor Envio | Cotar no painel ME | INV:73 | `/melhor-envio` (`App.tsx:177`) | `melhor-envio-api` | PARCIAL | Seguro fixo em 100 (`MECotacaoPanel.tsx:57,79`) | E2 RTE-133 |
| Melhor Envio | Carrinho, compra e etiqueta | INV:73; PT:1219 (RTE-134) | `MECarrinhoPanel`, `MEEtiquetasPanel` | `melhor-envio-api` | PARCIAL | Passos manuais; compra liberada a qualquer usuário (gasta saldo); não confere saldo antes | E2 RTE-134, RTE-137; D EDGE-melhor-envio-api-02 |
| Melhor Envio | Imprimir etiquetas em lote | PT:1227 (RTE-135) | `MEEtiquetasPanel` | — | PARCIAL | Seleção manual, sem ZPL | E2 RTE-135 |
| Melhor Envio | Rastreio automático (webhook ME) | PT:1235 (RTE-136) | `MEWebhookPanel.tsx:33-71` | só `localStorage` | ERRADO | Diz "Webhook configurado!" e não registra nada no ME | E2 RTE-136; C UI-GestaoMelhorEnvio-01 |
| Melhor Envio | Cancelar etiqueta com estorno registrado | PT:1251 (RTE-138) | painel ME | — | PARCIAL | Gravar o estorno | E2 RTE-138 |
| Melhor Envio | Escolher agência | PT:1267 (RTE-140) | `METransportadorasPanel` | `listarAgencias` | PARCIAL | Agência padrão | E2 RTE-140 |
| Melhor Envio | NF-e na etiqueta | PT:1275 (RTE-141) | `MECartValidation.ts:26-32` | — | NÃO INICIADO | Chave NF-e (Correios pode recusar PJ) | E2 RTE-141 |
| Melhor Envio | Conciliação ME | PT:1283 (RTE-142) | — | — | NÃO INICIADO | — | E2 RTE-142 |
| Melhor Envio | Ambiente produção/sandbox decidido no servidor | PT:1195 (RTE-131) | `GestaoMelhorEnvio.tsx:21-42` | `melhor-envio-api/ambiente.ts:21-27` | IMPLEMENTADO | Valor do secret NÃO VERIFICADO | E2 RTE-131 |
| Melhor Envio | Preencher endereço pelo CEP | PG:405 (via REL #20) | `MECepAutoFill.tsx:27` (4 painéis) | ViaCEP no navegador | ERRADO | CSP não libera `viacep.com.br` (`index.html:6`); usar a consulta do servidor. Bloqueio no navegador NÃO VERIFICADO | A #20; E1 GMAPS-007/038 |

## 16. Integração Total Express

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Total Express | Credenciais, CEP, cotação, coleta, rastreio, link, ocorrências, comprovante, conciliação | PT:1293-1365 (RTE-143–152) | — | nenhum código (grep `totalexpress` vazio) | BLOQUEADO | Contrato e credencial; enquanto isso, desmarcar "API homologada" no cadastro (G DB-NEW-04) | E2 RTE-143–152; G DB-NEW-04 |

## 17. Integração Correios

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Correios | Contrato e acesso à API | PB:338 (BRP-145) | — | — | BLOQUEADO | Contrato | E3 BRP-145 |
| Correios | Preço e prazo, etiqueta, rastreio e faturas | PB:339-343 (BRP-146–150) | — | nenhum código | NÃO INICIADO | Depende do contrato; hoje Correios só via Melhor Envio | E3 BRP-146–150 |

## 18. Integração Braspress

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Braspress | Trocar senha, credencial de homologação, segredos no Supabase, confirmar conta | PB:149,153,154,162 (BRP-001,005,006,009) | — | — | BLOQUEADO | Ações do dono com a Braspress | E3 BRP-001, 005, 006, 009 |
| Braspress | Proteger o servidor MCP Braspress (senha de entrada) | PB:155,328 (BRP-007, BRP-140) | Cloudflare `braspress-mcp` | `worker.js` (`handleMcp` sem Bearer) | ERRADO | Hoje quem tem a URL usa a conta de produção: exigir Bearer | CONS S3; E3 BRP-007, BRP-140; G (Worker) |
| Braspress | Cadastro real da Braspress | PB:163-164 (BRP-010/011) | — | só `supabase/seed.sql:37` (CNPJ falso) | BLOQUEADO | Decisão do dono (DDL); seed com CNPJ real | E3 BRP-010, BRP-011; G (sem linha) |
| Braspress | Edge `braspress-api` no app | PB:177-198 (BRP-019–040) | — | inexistente | NÃO INICIADO | Criar a edge | E3 BRP-019–040; D D02 |
| Braspress | Cotação Braspress no multicanal e gravada | PB:204-227 (BRP-041–064) | `/cotacao-multicanal` (canal manual) | — | NÃO INICIADO | Depende da edge | E3 BRP-041–064 |
| Braspress | Rastreio Braspress (sync, tela, público) | PB:235-260 (BRP-067–092) | — | — | NÃO INICIADO | Depende da edge | E3 BRP-067–092 |
| Braspress | Ocorrência, SAC e comprovante Braspress | PB:266-279 (BRP-093–106) | — | — | NÃO INICIADO | Parte depende de API da Braspress (BRP-106 BLOQUEADO) | E3 BRP-094–106 |
| Braspress | Coleta e etiqueta Braspress | PB:285-294 (BRP-107–116) | — | — | BLOQUEADO | Braspress informar canal de coleta e etiqueta | E3 BRP-107, 115, 116 |
| Braspress | Faturas e conciliação Braspress | PB:300-311 (BRP-117–128) | — | — | NÃO INICIADO | EDI de cobrança BLOQUEADO (BRP-122/123) | E3 BRP-117–128 |
| Braspress | Braspress no motor de escolha | PB:373-377 (BRP-175–179) | — | `smart-carrier-selection` | NÃO INICIADO | — | E3 BRP-175–179 |
| Braspress | Cotação pelo MCP externo sem perder zeros à esquerda | PB:318 (BRP-130) | MCP externo | `bp_cotacao_rapida` | PARCIAL | `parseInt` em CNPJ/CEP (B4) e cache em dia UTC (B6) | E3 BRP-130, BRP-050 |

## 19. Camada comum de transportadoras, webhooks e transportadoras sem API

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Camada comum | Webhook genérico de transportadora atualiza a entrega | INT:28; FCH 05-11:15 | — | `carrier-webhook-receiver` (HMAC) | ERRADO | `includes("entreg")` antes de `saiu_entrega` (`:20-24`) marca entregue cedo; nenhum parceiro configurado (BLOQUEADO) | E2 RTE-006, item 9; D F05; B 05-11 |
| Camada comum | Status canônico único entre transportadoras | PT:353 (RTE-028) | — | 3 mapas divergentes | NÃO INICIADO | Um mapa único | E2 RTE-028 |
| Camada comum | Camada única (adaptador/gateway com auth) | PT:329-417 (RTE-025–036) | — | — | NÃO INICIADO | — | E2 RTE-025, 026, 027, 036 |
| Camada comum | Não criar duas coletas/pedidos no clique duplo | PT:361 (RTE-029) | — | `_shared/idempotency.ts` só em webhooks | NÃO INICIADO | Chave de idempotência nas escritas | E2 RTE-029 |
| Camada comum | Saber por que uma chamada à transportadora falhou | PT:385 (RTE-032) | — | `carrier_api_calls` inexistente | NÃO INICIADO | Tabela (DDL) + registro | E2 RTE-032 |
| Camada comum | Desligar automação por transportadora sem deploy | PT:401 (RTE-034) | — | `feature_flags` sem flag de transportadora | NÃO INICIADO | Flags | E2 RTE-034 |
| Camada comum | Jadlog, Jamef, Azul Cargo e Loggi | PB:344-362 (BRP-151–169) | — | nenhum código | BLOQUEADO | Contratos | E3 BRP-151, 157, 162, 166 |

## 20. Rastreamento interno

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Rastreio interno | Central de rastreamento com link direto | FCH 04-08:7; PT:645 (RTE-064) | `/central-rastreamento` (`App.tsx:189`) | — | PARCIAL | Deep link ok (`CentralRastreamento.tsx:92-103`); faltam fase, exceção e linha do tempo da transportadora | B 04-08; E2 RTE-064 |
| Rastreio interno | Mapa em tempo real de uma entrega | PG:471 (GMAPS-046) | `/rastreamento/:id` (`App.tsx:190`) | — | ERRADO | Balão monta HTML sem escape (`RastreamentoRealTime.tsx:139,142,172`); rumo 45° fixo (`:164`); "LIVE_STATUS: NOMINAL" fixo; botão sem ação (`:739`) | A #2, A-08; C UI-RastreamentoRealTime-01/03; B 03-21, 04-05 |
| Rastreio interno | Linha do tempo de eventos da entrega | FCH 03-06:8 | `MissionDetail` | `useUnifiedTracking.tsx:254,306` (sempre `events: []`) | PARCIAL | Ligar a eventos reais | B 03-06 |
| Rastreio interno | Mapa de rotas com entrega no lugar certo | PG:421 (GMAPS-040) | `/mapa-rotas` (`App.tsx:168`) | `geocode-address`; `useDeliveryRoutes.tsx:195-204` | ERRADO | Sem coordenada vira pino no centro do estado | A #46; C UI-MapaRotas-04; E1 GMAPS-040 |
| Rastreio interno | Anomalias e "último sync" reais no mapa de rotas | PG:667 (GMAPS-070); FCH 03-13, 03-22 | `/mapa-rotas` | — | ERRADO | Anomalia a cada 5º ponto (`MapaRotas.tsx:290-292`); "último sync" = hora em que a tela abriu (`:76`) | A #19, #43; B 03-13, 03-22; C UI-MapaRotas-01/02 |
| Rastreio interno | Trânsito e clima no mapa | PG:463 (GMAPS-045/112) | `/mapa-rotas` | `MapboxMap.tsx:245-262,272-293` | ERRADO | Estilo não tem camada de trânsito; "clima" é retângulo fixo SP–RJ | A #47; E1 itens 5 |
| Rastreio interno | Zonas de risco por clima | FCH 05-09:11 | mapa | `sync-risk-zones` (cron 30 min), `risk_zones` | BLOQUEADO | Chave OpenWeather é de exemplo; `risk_zones` nunca teve linha; edge fora do `config.toml` | B 05-09; G DB-NEW-03; D F43 |
| Rastreio interno | Previsão de atraso com IA e aviso à equipe | INV:58; README:30; FCH 02-05:6 | widgets (`useDelayPrediction.tsx:72`) | `predict-delays` + cron 30 min | ERRADO | Cron recebe 401 em toda rodada (job 99 com chave de outro projeto); 0 previsões; edge aceita `force:true` de qualquer um | G DB-NEW-01, DB-NEW-08; D F33; B 06-08 |
| Rastreio interno | Alertas de SLA gravados | FCH 09-03:66 | `SLADashboard`, painel | `sla_alerts` (só leitura) | INICIADO-ABANDONADO | Produtor (função/cron) | A O-09; B 09-03; G 09-03 |
| Rastreio interno | Roteirização / otimizar rotas | FCH 01-16:6; PG:685-725 | botão em `LogisticsMapWidget.tsx:271-276` | — | BLOQUEADO | Custo de provedor (Google/Mapbox); "biometria" que autoriza é só estado local | B 01-16; C UI-Index-04; A #40 |
| Rastreio interno | Página do motorista com GPS | PG:759 (GMAPS-081) | — | — | NÃO INICIADO | Tela com `watchPosition` | E1 GMAPS-081 |
| Rastreio interno | Detalhe de entrega/coleta com rota própria | PU:268-269 (UX-068/069) | `/rastreamento/:id`; `?entrega=`/`?coleta=` | — | PARCIAL | `/entregas/:id` e `/coletas/:id` com Voltar | E1 UX-068, UX-069 |
| Rastreio interno | Telemetria BIOSYNC do motorista | não planejada (fora de INT) | `/mapa-rotas` (`MapaRotas.tsx:155-192`) | `ingest-biosync`, `bio_sync_telemetry` | INICIADO-ABANDONADO | Ninguém chama a edge; alerta crítico vai para o Bitrix (`ingest-biosync/index.ts:140`) | D F19; F OLD-QA-A09; C UI-MapaRotas-03 |
| Rastreio interno | Protocolo "REBOOT_OBD_GATEWAY" no veículo | não planejada (INT:66 só cita a edge) | painel (`LogisticsMapWidget.tsx:1063-1082`) | `execute-protocol` → `execute_nexus_protocol` | ERRADO | Mostra "executado com sucesso" e só registra log | C UI-Index-06; D F12 |

## 21. Rastreamento público e aviso ao cliente

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Rastreio público | Cliente consulta por código, NF ou número sem login | INV:35; PM:48 | `/rastrear` (`App.tsx:205`) | RPC `get_public_tracking` (anon) | PARCIAL | Falha técnica aparece como "código não encontrado" (`RastreamentoPublico.tsx:142-145`); sem mapa nem ETA | E3 PM 3.6; C UI-RastreamentoPublico-01; E1 GMAPS-101 |
| Rastreio público | Link/QR "Partilha Segura" enviado ao cliente | INV:35 | `RastreamentoRealTime.tsx:336,348,356` | `get_public_tracking` busca por código/NF/número | ERRADO | Link gera `?id=` e a página lê `?code=`: abre vazia. Gerar `?code=<codigo_rastreamento>` | C UI-RastreamentoRealTime-02; G (Partilha) |
| Rastreio público | Comprovante visível ao cliente com link seguro | PT:679 (RTE-068) | `RastreamentoPublico.tsx:404-426` | `comprovante_entrega_url` | PARCIAL | URL assinada com validade; RTE nunca preenche | E2 RTE-068 |
| Rastreio público | WhatsApp ao cliente na mudança de status | PM:33; INV:75; PT:1473 (RTE-165) | — | trigger em `entregas` → `notify-client-status` → `whatsapp-notification` | ERRADO | Trigger chama sem `Authorization` e a função não está no `config.toml` (provável 401); credencial Evolution pendente (05-05); sem tráfego para confirmar | D F31; B 05-05; E3 PM 2.7; G (notify-client-status) |
| Rastreio público | Aviso de atraso ao cliente | PT:1481 (RTE-166) | — | `predict-delays` avisa só a equipe | PARCIAL | Mensagem ao cliente; depende da previsão funcionar | E2 RTE-166 |
| Rastreio público | Webhook de status para o sistema do cliente | PT:1561 (RTE-176); INT:33 | `/webhooks` (admin) | trigger → `webhook-status` (HMAC) | PARCIAL | Reenvio de falha; status canônico (RTE-028) | D F45, EDGE-webhook-status-01; E2 RTE-176 |
| Rastreio público | Cliente confirma o endereço | PG:979 (GMAPS-108); PT:1489 (RTE-167) | — | — | NÃO INICIADO | — | E1 GMAPS-108; E2 RTE-167 |
| Rastreio público | Abrir `/rastrear/<código>` direto pelo caminho | não planejada | `RastreamentoPublico.tsx:130` | — | INICIADO-ABANDONADO | A rota não tem parâmetro (`App.tsx:205`) | C UI-Rotas-10 |

## 22. Conciliação e financeiro

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Financeiro | Importar fatura da transportadora (CSV/Excel) | INV:41; PT:933 (RTE-099) | `/conciliacao` (`App.tsx:173`) | `conciliacaoImport.ts` | PARCIAL | Conferir assinatura do arquivo antes do `XLSX.read`; boleto e vencimento | B 11-12; E2 RTE-099 |
| Financeiro | Casar fatura × entrega (cotado × cobrado) | INV:41; PT:949 (RTE-101) | `/conciliacao` | `useConciliacao.tsx:255-263` | ERRADO | Casa só pelo valor, sem transportadora e reusando a mesma entrega: risco de pagar duas vezes | A #14; C UI-ConciliacaoFinanceira-01; E2 RTE-101 |
| Financeiro | Gravar a conciliação com segurança | REL:93 (RN-CONC-01/02) | `/conciliacao` | `upsert` sem checar erro (`:283-286`); update sem `version` (`:302-309`) | ERRADO | Tratar erro e usar versão | A A-03, O-29 |
| Financeiro | Excluir conciliação sem perder registro | RD:29 | `/conciliacao` | delete físico (`useConciliacao.tsx:413-416`) | ERRADO | Exclusão lógica (coluna `deleted_at`, DDL) | C UI-ConciliacaoFinanceira-02 |
| Financeiro | Conciliação automática | REL:93 (RN-CONC-01) | `/conciliacao-automatica` (`App.tsx:186`) | só memória (`ConciliacaoAutomatica.tsx:105-188`) | ERRADO | Diz "concluída" e não grava; casa pelas 5 primeiras letras (nome vazio casa com tudo) | A #35; C UI-ConciliacaoAutomatica-01/02 |
| Financeiro | Auditoria de um frete (cotado × cobrado, manual) | INV:41 | `/inteligencia-frete` (`InteligenciaFrete.tsx:281`, `FreightAudit`) | tabela + `Decimal` (`FreightAudit.tsx:69-90`) | PARCIAL | Um frete por vez, digitado; o INV promete cruzamento automático por importação | [novo] `FreightAudit.tsx:39-90` |
| Financeiro | Painel de custos por transportadora | PT:989 (RTE-106) | `/custos` (`App.tsx:166`) | `useLogisticsCosts` | PARCIAL | Custo/kg e custo/km; `valor_frete` nunca alimentado pelas APIs | E2 RTE-105, RTE-106; C UI-Demais-01 |
| Financeiro | Economia potencial por consolidação | FCH 03-18:7 | `/inteligencia-frete` | `useFreightIntelligence.tsx:190-192` | ERRADO | Usa 30% fixo; botão "PDF Detalhado" sem ação (`InteligenciaFrete.tsx:721`) | C UI-InteligenciaFrete-01; B 03-18 |
| Financeiro | Contestar cobrança e exportar ao financeiro | PT:965,973 (RTE-103/104) | — | — | NÃO INICIADO | — | E2 RTE-103, RTE-104 |
| Financeiro | Frete × valor da NF | PT:941 (RTE-100) | — | — | NÃO INICIADO | — | E2 RTE-100 |
| Financeiro | Conta em decimal exato (sem erro de centavos) | `docs/adr/0001-strict-ts-financial-integrity.md:9` | — | `Decimal` só em 2 arquivos | PARCIAL | Conciliação e edges usam float | F OLD-ADR-0001 |
| Financeiro | Relatório para renegociar com transportadora | PT:997 (RTE-107) | `/relatorio-pdf` (`RelatorioPDF.tsx:53,224`) | — | PARCIAL | Comparar rota e transportadora | E2 RTE-107 |
| Financeiro | Previsão de custo de frete | não planejada (só `docs/prod-readiness.md:69-70`) | `AIFreightForecasting.tsx:13-21` | `@/lib/freightForecast` | IMPLEMENTADO | — | E3 PRD-4 |

## 23. Alertas de custo

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Alertas de custo | Criar alerta (valor máximo/mínimo/variação, por origem) | não planejada (só rota em `docs/prod-readiness.md:13`) | `/alertas-custo` (`App.tsx:167`) | `alertas_custo` (`AlertasCusto.tsx:169-185`) | ERRADO | Tipo vira sempre "global", nome e UF de origem são descartados, valor vai para "limite mensal" | C UI-AlertasCusto-01 |
| Alertas de custo | Notificar quando o custo passa do limite | não planejada | — | `notificacoes_custo` | NÃO VERIFICADO | Nenhuma edge grava; trigger ou cron só no banco (ver "Checar no banco") | C (Checar no banco) |
| Alertas de custo | Marcar alerta como lido | REL:92 (RN-RLS-01) | `/alertas-custo` | `useCostAlerts.tsx:293-320` | ERRADO | Sem `count`; UPDATE só admin: mostra sucesso e não grava | A #34; G #34 |
| Alertas de custo | Excluir alerta com confirmação | PU:271-272 (UX-071/072) | `AlertasCusto.tsx:538` | delete físico (`useCostAlerts.tsx:278`) | ERRADO | 1 clique e exclusão física; montar `ConfirmProvider` | E1 item 8; A S2-05 |

## 24. Relatórios agendados, relatórios, exportação e importação

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Relatórios | Agendar relatório por e-mail (entregas, coletas, custos, SLA) | PM:43; FCH 06-03:6 | `/relatorios` (`Relatorios.tsx:870`, `ScheduledReportsManager`) | `scheduled-reports` + cron 105 | PARCIAL | Roda no horário, mas as consultas não filtram `deleted_at` (0 ocorrências no arquivo; `scheduled-reports/index.ts:288-294`): entrega excluída entra no e-mail. Excluir agendamento em 1 clique (`ScheduledReportsManager.tsx:339`). 500 intermitente às :37 a confirmar | B 06-03; D F39; E3 PM 3.5; G DB-NEW-02; [novo] filtro ausente |
| Relatórios | Resumo diário automático da operação | PT:1529 (RTE-172) | — | `scheduled-reports` | PARCIAL | Dá para agendar diário pelo `run_due`; sem conteúdo de transportadora. E2 diz "nenhum cron chama": desatualizado (cron 105 existe) | E2 RTE-172; G (cron 105) |
| Relatórios | Relatórios customizáveis na tela | README:29 | `/relatorios` (`App.tsx:157`) | consultas com `deleted_at` (`Relatorios.tsx:94,113,132`) | IMPLEMENTADO | — | C UI-Demais-01 |
| Relatórios | Relatório em PDF | README:29 | `/relatorio-pdf` (`App.tsx:185`) | `RelatorioPDF.tsx:97` | IMPLEMENTADO | — | C UI-Demais-01 |
| Relatórios | Exportação de dados (CSV/PDF) por período | README:39 | `/exportacao` (`App.tsx:204`) | `ExportacaoDados.tsx:86-184` | PARCIAL | A tela fica fora do layout (sem menu nem Voltar) | C UI-Demais-01; E1 UX-011 |
| Relatórios | Exportar listas em CSV/JSON | README:39 | listas (`DataExporter`) | — | IMPLEMENTADO | — | `docs/MELHORIAS.md:46-47`; C UI-Demais-01 |
| Relatórios | Importação em massa com erro por linha e histórico | PM:40 | `/importacao-massa` (`App.tsx:187`) | insert dinâmico (`ImportacaoMassa.tsx:144-161,259`) | IMPLEMENTADO | Usa validação própria (`ImportacaoMassa.tsx:30-60`), não a compartilhada | F OLD-QA-R07; C UI-Morto-04 |
| Relatórios | Dashboard executivo com metas configuráveis | FCH 03-15:7 | `/dashboard-executivo` (`App.tsx:178`) | metas fixas no código | PARCIAL | Ler metas de `useSLAMetas` | C UI-DashboardExecutivo-01 |

## 25. Regras de negócio transversais

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Regras | Transições de status de entrega válidas | RD:19 | Kanban, Envios, Despachos | `fn_valida_transicao_entrega` + trigger (migrations `20261124090000/090100`); `statusTransitions.ts:15-26` | IMPLEMENTADO | O banco aceita atalhos que a tela não oferece (`statusTransitions.ts:8-13`); corrigir o gerador de contexto que diz "sem mapa" | B 09-05; A #66 |
| Regras | Transições de status de coleta válidas | RD:17 | Coletas | `fn_valida_transicao_coleta` (migration `20261124090200`); `statusTransitions.ts:32-40` | IMPLEMENTADO | Confirmar trigger ativo (banco) | B 09-05 |
| Regras | Operador muda status operacional | REL:63 (RN-PAPEIS-01); RD:7 | todas as telas de operação | policies UPDATE só admin em `entregas`, `coletas`, `fretes_internos`, `ocorrencias`, `cotacoes_frete` | ERRADO | Policy de UPDATE para o papel operacional (migration, decisão do dono); trocar a mensagem "conflito de versão" | G #15; A #15 |
| Regras | Papéis de domínio (operador, motorista, gestor) e matriz de permissões | FCH 07-03:6; RD:7 | `/seguranca` (`PermissionMatrix.tsx:185-195`) | `role_permissions` sem leitor; enum só admin/user | BLOQUEADO | Decisão do dono sobre papéis | B 07-03; C UI-Seguranca-03; G DB-NEW-06 |
| Regras | Admin troca o papel de um usuário | 11-28 #36 (REL:77) | `/gerenciamento-usuarios` | `upsert onConflict user_id` × UNIQUE `(user_id, role)` | ERRADO | Corrigir o upsert (`GerenciamentoUsuarios.tsx:127-129`) | A #24; G #24 |
| Regras | Só conta autorizada acessa a base operacional | 11-28 #24 (via F) | `/auth` (`AuthFormPanel.tsx:147-150`) | Auth com autocadastro e Google; `profiles` sem WITH CHECK | ERRADO | Fechar autocadastro/limitar domínio; WITH CHECK em `profiles` | CONS S5; F OLD-1128-03; G (Autocadastro, profiles) |
| Regras | Exclusão lógica em tudo que tem histórico | RD:29; SDP | — | `deleted_at` em entregas, coletas, clientes, fornecedores, transportadoras, fretes internos; ausente em `tabelas_frete`, `conciliacoes`, `alertas_custo`, `transportadora_rotas`, `cotacoes_frete`, `ocorrencias`, `logistica_reversa` | PARCIAL | Coluna nas tabelas que hoje apagam de vez (DDL) | `types.ts` (colunas); C (Checar no banco) |
| Regras | Registro excluído não entra em KPI nem relatório | RD:29-31 | painel, relatório agendado | `get_dashboard_metrics` sem filtro; `scheduled-reports` sem filtro | ERRADO | Filtro `deleted_at IS NULL` na RPC (migration) e na edge | G #23; [novo] `scheduled-reports/index.ts:288-294` |
| Regras | Edição concorrente (quem salva por último não apaga o outro) | RD:32-38; FCH 01-05:6 | — | `version` + trigger | PARCIAL | Usado em Kanban, Despachos, Box, Coletas e Transportadoras; falta em Envios, cotações, reversa e conciliação; `entregas` tem dois triggers que somam +2 | B 01-05; E1 UX-181; G VAL-12-02-A; [novo] `Envios.tsx:477-480` |
| Regras | Cálculo de frete por tabela (taxa fixa + R$/kg × peso) | INV:40 | `/cotacao-frete` | `useFreightQuotation.tsx:154-158` | IMPLEMENTADO | Teste automático do cálculo | A #13; F OLD-1128-10 |
| Regras | Fator de cubagem da transportadora | PT:499 (RTE-046) | `RodonavesQuotation.tsx:265` | fallback 300 (`rodonaves-api/index.ts:912-932`) | BLOQUEADO | RTE liberar o fator (403); hoje usa o de mercado, com aviso | E2 RTE-046 |
| Regras | SLA não acusa entrega já encerrada | REL:95 (RN-SLA-01) | alertas de SLA | `useSLANotifications.tsx:213` | ERRADO | Excluir `finalizado` (usa `cancelada`, que não existe) | A #37, A-30 |
| Regras | Metas de SLA configuráveis e salvas | FCH 03-28:8 | `/painel-sla` (`App.tsx:183`) | `useSLAMetas.ts:85-110` | ERRADO | Esperar a gravação e tratar erro (`PainelSLA.tsx:241-245`) | A O-03; B 03-28 |
| Regras | OTIF correto | REL:76 (11-28 #58); FCH 03-17:14 | `/painel-otif` (`App.tsx:182`), painel | `get_dashboard_metrics`; `PainelOTIF.tsx` | ERRADO | RPC soma excluídas; o painel OTIF ignora entregas `finalizado` (`PainelOTIF.tsx:77,119-121`) e mede só prazo, sem "in full"; painel inicial põe 92% quando falta dado | G #23; A #12; [novo] `PainelOTIF.tsx:77,119-121` |
| Regras | Painel sem número inventado | FCH 03-23:14; REL:60 | `/` (`App.tsx:148`) | `useDashboardMetrics.tsx:105-112`; `useLogisticsIntelligence.tsx:47,58,68` | ERRADO | Mostrar "sem dado" em vez de 92%, 36 h, "Box 12", "12% Curitiba" | A #11, #12, A-02; C UI-Index-01/02/03 |
| Regras | XP por coleta, entrega e frete interno concluídos | RNd:26; README:21 | — | triggers `coleta_xp_trigger`, `entrega_xp_trigger`, `frete_interno_xp_trigger` (`20251220122236:109-125`) | NÃO VERIFICADO | Sem dado em produção para provar; só o frete interno foi conferido ao vivo (e não dá XP). Ver "Checar no banco" | G #36; migration citada |
| Regras | XP e moedas só pelo servidor (sem crédito livre) | FCH 02-13:8 | `/loja` | `add_user_xp` sem `auth.uid()`, EXECUTE para `authenticated` | ERRADO | Tirar o EXECUTE do usuário ou checar `auth.uid()` + teto (DDL) | CONS S4; A #1; G #1 |
| Regras | Ranking da semana e do mês | FCH 02-08:6 | `/ranking` | `get_leaderboard` ignora período | ERRADO | Filtrar e somar XP do período (RPC) | A #39; B 02-08; G #39 |
| Regras | 2FA exigido no servidor | FCH 07-01:185; RNd:42 | — | `exigir_aal2()` sem uso; 0 fatores MFA | PARCIAL | Usar `exigir_aal2()` nas policies sensíveis | A O-08; B 07-01; G 07-01, DB-NEW-05 |
| Regras | Regras automáticas "se X então Y" | INV:62; FCH 06-01:6 | `/automacao-regras` (`App.tsx:188`) | gatilhos no servidor (`20261203180000`), motor no navegador | PARCIAL | A tela esconde `on_create`/`on_update` que o servidor já suporta; ação "enviar e-mail" dá 401 (`useBusinessRuleEngine.tsx:31`); nomes de operador fora do que o motor entende | A #80; B 06-01; D EDGE-resend-email-01; F OLD-1128-14 |

## 26. Bitrix24 — sai do ecossistema (decisão do dono de 2026-11-28)

| Módulo | Funcionalidade | Planejada em | Tela/rota | Back-end | Status | O que falta | Prova |
|---|---|---|---|---|---|---|---|
| Bitrix24 | Importar entregas e negócios do Bitrix | FCH 05-12:132; PM:31; INV:74 | `/bitrix24` (`App.tsx:199`) | `bitrix24-integration` (`index.ts:439-478`) | DESCOMISSIONAR | Remover; antes, decidir a nova entrada de pedidos (linha "Entrada automática" em Entregas) | B 05-12; CONS §6 |
| Bitrix24 | Status, comprovante e pedido no Bitrix | PT:1505-1521 (RTE-169–171) | — | — | DESCOMISSIONAR | Não fazer | E2 RTE-169–171 |
| Bitrix24 | Frete no card do Bitrix | PB:219,380 (BRP-056, BRP-182) | — | — | DESCOMISSIONAR | Não fazer | E3 BRP-056, BRP-182 |
| Bitrix24 | Tela, menu, cartão de configuração e botão "Sincronizar" no dossiê | `docs/INTEGRACAO_CONFIG.md:160-161` | `AppSidebar.tsx:161`; `Configuracoes.tsx:93-96`; `LogisticsMapWidget.tsx:1119-1127` | `useBitrixEntregaSync`, tabelas `bitrix_sync_*` | DESCOMISSIONAR | Remover em bloco; revogar o token antigo (ficha 05-14) | C UI-IntegracaoBitrix-01, UI-Index-07, UI-Configuracoes-02; B 05-14; A O-17 |
