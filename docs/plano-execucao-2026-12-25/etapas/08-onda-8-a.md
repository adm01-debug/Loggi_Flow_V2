# Onda 8: base estável: sessão, celular, LGPD, testes, monitoramento e limpeza

Leia antes as regras globais (seção 4) em [PLANO_200_ETAPAS.md](../PLANO_200_ETAPAS.md).

### E165 — Renovar a sessão sem perder o que foi digitado

- **Rastreio:** #62, A-15 (A) · H2-014 (H2)
- **Onda / ordem:** Onda 8 · depois de E001 · paralelizável com E167, E168, E169, E170
- **Objetivo de negócio:** formulário aberto não some quando a sessão acaba.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #62, H2-014: Rota volta após o login e coleta/cotação têm rascunho; signOut ao expirar ainda perde os demais formulários [useSessionTimeout.ts:48-53,81-83; authService.ts rememberCurrentRoute]
  - A-15: Aviso abre 5 min antes do fim do access token de cada hora, embora o cliente renove sozinho [useSessionTimeout.ts:11,67-78 e client.ts:31 (autoRefreshToken: true)]
- **Escopo — fazer:**
  1. Mostrar o aviso só quando a renovação falhar; guardar rascunho dos formulários principais antes de sair.
- **Escopo — NÃO fazer:** não aumentar a duração da sessão.
- **Arquivos/objetos esperados:** `src/hooks/auth/useSessionTimeout.ts`; `src/components/security/SessionTimeoutWarning.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: renovação normal não mostra aviso
  - [ ] Teste: sessão expirada devolve à tela com o rascunho
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: deixar um formulário aberto por 65 min e salvar (captura ou log)
  - [ ] Inventário atualizado: #62, A-15, H2-014 → resolvido (E165)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E166 — Atualizar e abrir sem rede sem perder dado

- **Rastreio:** #58 (A) · H2-172, H2-174 (H2) · INV-2, 4.5 (E3)
- **Onda / ordem:** Onda 8 · depois de E165 · paralelizável com E167, E168, E169, E170
- **Objetivo de negócio:** na rua, a lista abre mesmo sem sinal.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #58, H2-172: Guarda só vê diálogo aberto ou campo em foco: marcarEdicao() não tem chamador, então formulário de página sem foco ainda perde dado [momentoSeguro.ts:45 sem uso em src; UpdatePrompt.tsx:21 usa a guarda; vite.config.ts:81 autoUpdate]
  - INV-2: Só há precache do build; sem runtimeCaching nem cache persistente, consulta sem rede fica vazia ao recarregar. offline.html não é usado [vite.config.ts: bloco workbox só com importScripts; grep runtimeCaching e offline.html = 0]
  - H2-174: Leituras da API não são guardadas; sem rede, recarregar a página deixa as listas vazias. Definir cache sem dado sensível [vite.config.ts sem runtimeCaching; sem persistência do react-query em src]
  - 4.5: Ícones corrigidos; workbox segue sem runtimeCaching (dados e imagens não ficam offline) [vite.config.ts:88-95 só importScripts; public/manifest.json:16-30 ícones reais]
- **Escopo — fazer:**
  1. Chamar `marcarEdicao()` nos formulários de página; cache de leitura para listas de trabalho e imagens em `vite.config.ts`, limpo ao sair; usar `offline.html`.
- **Escopo — NÃO fazer:** não guardar credencial, trilha de auditoria nem dado financeiro.
- **Arquivos/objetos esperados:** `vite.config.ts`; `src/lib/momentoSeguro.ts`; `src/components/pwa/UpdatePrompt.tsx`; `public/offline.html`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: atualização espera formulário sujo
  - [ ] Sem rede, recarregar mostra a última lista com a data
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: repetir no celular em modo avião (captura ou log)
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E166)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E167 — Abrir a ficha certa pelo link e pela busca

- **Rastreio:** #61 (A) · UI-RotasTransportadoras-01 (C) · H2-167 (H2)
- **Onda / ordem:** Onda 8 · depois de E001 · paralelizável com E165, E166, E168, E169
- **Objetivo de negócio:** clicar no resultado abre o cliente, não a lista.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #61: Envio e coleta já abrem a ficha; cliente, fornecedor e transportadora ainda abrem só a lista. Abrir o registro pelo id na URL [src/hooks/common/useGlobalSearch.tsx: /envios/${id} e /coletas/${id}, mas url "/clientes", "/fornecedores"]
  - UI-RotasTransportadoras-01: Botão já navega com o id, mas o destino abre 'Editar' vazio: ninguém lê o valor da URL e selected fica null. Carregar o registro [src/pages/RotasTransportadoras.tsx:71; src/pages/Transportadoras.tsx:168-172 pega só isOpen/open/close]
  - H2-167: Uma busca só, com telas do registro e filtro de papel; cliente, fornecedor e transportadora abrem só a lista [useGlobalSearch.tsx:139,172,186 vs :198,210,223; GlobalSearch.tsx:71 é o único Ctrl+K]
- **Escopo — fazer:**
  1. Ler o id da URL em Clientes, Fornecedores e Transportadoras e usá-lo em `useGlobalSearch.tsx` e `RotasTransportadoras.tsx`.
- **Escopo — NÃO fazer:** não criar rota nova.
- **Arquivos/objetos esperados:** `src/hooks/common/useGlobalSearch.tsx`; `src/pages/Transportadoras.tsx`; `src/pages/Clientes.tsx`; `src/pages/Fornecedores.tsx`; `src/hooks/common/useDialogQueryParam.ts`; `src/pages/RotasTransportadoras.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: abrir com id carrega o registro nas 3 telas
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: buscar 1 cliente e abrir a ficha (captura ou log)
  - [ ] Inventário atualizado: #61, UI-RotasTransportadoras-01, H2-167 → resolvido (E167)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E168 — Conferir o arquivo antes de ler planilha e validar igual ao cadastro

- **Rastreio:** H1-195 (H1) · 11-12 (B) · UI-Morto-04 (C)
- **Onda / ordem:** Onda 8 · depois de E001 · paralelizável com E165, E166, E167, E170
- **Objetivo de negócio:** planilha errada ou CNPJ inválido não entra em massa.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - H1-195: Boleto e vencimento prontos; XLSX.read abre qualquer arquivo sem conferir a assinatura [FaturasTransportadora.tsx:101-103; conciliacaoImport.ts:23; excelImporter.ts:19,80]
  - 11-12: readSheetRows (conciliação e faturas) chama XLSX.read sem assertSpreadsheetFile [conciliacaoImport.ts:17-23; excelImporter.ts:10 e CSVImporter.tsx:98 já checam]
  - UI-Morto-04: Formulários já usam validations.ts; ImportacaoMassa ainda define schemas próprios e aceita CNPJ sem dígito verificador [src/pages/ImportacaoMassa.tsx:37-60; src/pages/ImportacaoMassa.tsx:86,99 cnpj: z.string().optional()]
- **Escopo — fazer:**
  1. Chamar `assertSpreadsheetFile` em toda leitura (`conciliacaoImport.ts`, `CSVImporter.tsx`).
  2. `ImportacaoMassa.tsx` usa `src/lib/validations.ts`.
- **Escopo — NÃO fazer:** não trocar a biblioteca.
- **Arquivos/objetos esperados:** `src/lib/conciliacaoImport.ts`; `src/lib/excelImporter.ts`; `src/components/common/CSVImporter.tsx`; `src/pages/ImportacaoMassa.tsx`; `src/lib/validations.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Teste: arquivo renomeado para .xlsx → recusado
  - [ ] Teste: CNPJ com dígito errado → linha recusada
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: importar 1 planilha boa e 1 ruim (captura ou log)
  - [ ] Inventário atualizado: H1-195, 11-12, UI-Morto-04 → resolvido (E168)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E169 — Usar o mesmo contrato na tela e na função

- **Rastreio:** #69, O-23 (A) · 09-11 (B) · D08 (D) · 7.2 (E3)
- **Onda / ordem:** Onda 8 · depois de E001 · paralelizável com E166, E167, E170, E171
- **Objetivo de negócio:** tela e servidor recusam a mesma coisa, com a mesma mensagem.
- **Tipo:** edge function · **Risco:** R2 · **Esforço:** G · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - #69, 09-11: Alias @contracts já existe, mas só um teste do front o usa; formulários seguem em src/lib/validations.ts. Zod v3 na edge e v4 no front [src/contratos/primitivas.test.ts é o único uso de @contracts no front; import_map.json:6 v3.22.4]
  - D08: _shared/schemas/common.ts segue sem uso por edge e duplica contracts/schemas/common.ts; doc ainda aponta para o antigo [Só tests/contracts/nexus-contracts.spec.ts:12 importa; docs/agentes/integracoes.md:19]
  - O-23: schemas/common.ts segue sem consumidor nas edges; whatsapp-notification, notify-client-status e send-password-reset leem o corpo sem schema [whatsapp-notification/index.ts:148; send-password-reset/index.ts:125; grep schemas/common só em teste]
  - 7.2: Cadastros validam com Zod; nas edges a validação é artesanal e desigual, sem schema comum [Clientes.tsx:347, Transportadoras.tsx:278; schemas/common.ts sem consumidor nas edges]
- **Escopo — fazer:**
  1. Alinhar a versão do Zod; formulários leem de `@contracts`; remover `_shared/schemas/common.ts`.
  2. Validar o corpo em `whatsapp-notification`, `notify-client-status` e `send-password-reset`.
- **Escopo — NÃO fazer:** não mudar regra de negócio.
- **Arquivos/objetos esperados:** `supabase/functions/_shared/schemas/common.ts`; `src/lib/validations.ts`; `supabase/functions/import_map.json`; `package.json`; `supabase/functions/_shared/contracts/schemas/common.ts`; `supabase/functions/whatsapp-notification/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] `ls supabase/functions/_shared/schemas/common.ts` → arquivo não existe
  - [ ] Corpo inválido nas 3 edges → 422
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E169)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E170 — Trocar os avisos "Erro ao…" por mensagens que ajudam

- **Rastreio:** UX-108–110 (E1)
- **Onda / ordem:** Onda 8 · depois de E079 · paralelizável com E168, E169, E171, E172
- **Objetivo de negócio:** o usuário sabe o que fazer quando falha.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - UX-108–110: Catálogo existe e erro de rede é tratado; restam 176 avisos 'Erro ao...' fora do catálogo em src/. Migrar em lotes [src/lib/mensagensErro.ts:80-130; grep "Erro ao fora de testes = 176]
- **Escopo — fazer:**
  1. Migrar em lotes por pasta para o catálogo `mensagensErro.ts`.
- **Escopo — NÃO fazer:** não mudar o tratamento do erro.
- **Arquivos/objetos esperados:** `src/lib/mensagensErro.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] `grep -rn "Erro ao" src --include=*.tsx --include=*.ts` → só o catálogo e testes (em 25/12 eram 261 linhas no total)
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: provocar 1 erro em cada área e ver a mensagem nova (captura ou log)
  - [ ] Inventário atualizado: UX-108–110 → resolvido (E170)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E171 — Terminar o carregamento e as tabelas no celular

- **Rastreio:** UX-114–115 (E1) · 5.1 (E3)
- **Onda / ordem:** Onda 8 · depois de E001 · paralelizável com E169, E170, E172, E173
- **Objetivo de negócio:** tela não parece travada, e tabela cabe no celular.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** M · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - UX-114–115: Listas principais têm esqueleto e botões travam; cerca de 30 telas/painéis ainda mostram spinner solto na carga. Trocar por esqueleto [#1199 nas listas; spinner em KanbanEntregas, PainelOTIF, Relatorios, GerenciamentoUsuarios, MapaRotas]
  - 5.1: Linhas já são navegáveis por teclado; 3 páginas ainda usam Table crua sem visão de celular [ResponsiveTable.tsx:145-150; Table crua em MatrizCapacidades, FaturasTransportadora e admin/BancoExterno]
- **Escopo — fazer:**
  1. Esqueleto nas telas que ainda têm spinner solto; `ResponsiveTable` em `MatrizCapacidades.tsx`, `FaturasTransportadora.tsx` e `BancoExterno.tsx`.
- **Escopo — NÃO fazer:** não redesenhar.
- **Arquivos/objetos esperados:** `src/components/ui/skeletons.tsx`; `src/pages/KanbanEntregas.tsx`; `src/pages/PainelOTIF.tsx`; `src/pages/Relatorios.tsx`; `src/pages/MatrizCapacidades.tsx`; `src/pages/FaturasTransportadora.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Lista das telas migradas registrada
  - [ ] E2E em 390 px sem rolagem lateral nas 3 páginas
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: abrir as 3 páginas no celular (captura ou log)
  - [ ] Inventário atualizado: UX-114–115, 5.1 → resolvido (E171)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E172 — Apagar componentes e código sem uso e tirar o relatório interno do público

- **Rastreio:** UI-Morto-05 (C) · F01 (D) · H2-194 (H2) · OBS-D-06 (documento-mestre/README 14/12)
- **Onda / ordem:** Onda 8 · depois de E001 · paralelizável com E170, E171, E173, E174
- **Objetivo de negócio:** menos código para manter e menos informação interna exposta.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** nenhuma
- **Contexto mínimo:**
  - UI-Morto-05: Saíram breadcrumb, pagination, sidebar e use-toast; ainda há 14 componentes ui sem uso (accordion, carousel, chart, drawer, form...) [grep de import de ui/<nome>: 0 usos em 14 arquivos de src/components/ui]
  - F01: Autenticação e erro genérico prontos; resta simulator.ts, que só os testes importam [accuracy-meta-monitor/index.ts:51-60 e :333; simulator só em simulator_test.ts]
  - H2-194: Retrato é refeito toda semana por PR com checagem de frescor; o JSON continua público em /quality-gate-report.json, sem login [quality-report-semanal.yml; public/quality-gate-report.json; QualityGate.tsx:65]
  - OBS-D-06: Simulador do monitor de acurácia só usado por teste
- **Escopo — fazer:**
  1. Remover os componentes de `src/components/ui` sem importador e o simulador usado só por teste.
  2. Servir o relatório de qualidade só a admin.
- **Escopo — NÃO fazer:** não remover componente com importador.
- **Arquivos/objetos esperados:** `src/components/ui`; `supabase/functions/accuracy-meta-monitor/simulator.ts`; `public/quality-gate-report.json`; `src/pages/admin/QualityGate.tsx`; `scripts/generate-quality-report.mjs`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] `npm run build` verde
  - [ ] `/quality-gate-report.json` sem login → não devolve o relatório
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: tela Quality Gate segue abrindo para admin (captura ou log)
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E172)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E173 — Tirar do produto o login por passkey pela metade

- **Rastreio:** O-22 (A) · INV-7 (E3) · H2-012 (H2) · UI-Seguranca-04 (C)
- **Onda / ordem:** Onda 8 · depois de E016 · paralelizável com E171, E172, E174, E175
- **Objetivo de negócio:** ninguém acha que está protegido por algo que não funciona.
- **Tipo:** código-front · **Risco:** R1 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D23 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - O-22, INV-7, H2-012: Passkey só cadastra: falta edge com challenge no servidor, conferência de assinatura e sessão, e botão no login [useWebAuthn.tsx:248-250 diz que login exige edge inexistente; só PasskeyManager.tsx usa o hook]
  - UI-Seguranca-04: Passkey só confirma presença, e sem chamador. Falta edge com challenge no servidor, verificação da assinatura e emissão de sessão [src/hooks/auth/useWebAuthn.tsx:228-250 "NÃO é login"]
- **Escopo — fazer:**
  1. Com D23 = retirar: remover cadastro e textos, apagar as chaves cadastradas em etapa de banco própria.
  2. Se D23 = fazer: abrir plano próprio com verificação no servidor.
- **Escopo — NÃO fazer:** não mexer no 2FA por aplicativo.
- **Arquivos/objetos esperados:** `src/hooks/auth/useWebAuthn.tsx`; `src/pages/Auth.tsx`; `supabase/functions`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] `grep -rln "useWebAuthn" src` → 0 arquivos
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: tela de segurança sem a opção (captura ou log)
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E173)
- **Evidência a anexar no fechamento:** link da PR, id do deploy, saída dos comandos e captura da tela.
- **Rollback:** reverter a PR; a Vercel publica a reversão.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E174 — Decidir o uso da cifra de campos

- **Rastreio:** H2-046 (H2)
- **Onda / ordem:** Onda 8 · depois de E008 · paralelizável com E171, E172, E173, E176
- **Objetivo de negócio:** não sobra ferramenta de segurança que não protege nada.
- **Tipo:** documentação · **Risco:** R0 · **Esforço:** P · **Aprovação humana:** não
- **Decisão pendente:** D29 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - H2-046: Painel só de admin e edge com requireRole; nenhum campo real do sistema é cifrado por ela [secure-store/index.ts:60; Seguranca.tsx:177]
- **Escopo — fazer:**
  1. Se nenhum campo for escolhido em D29, remover painel e edge `secure-store`; se houver, listar os campos e abrir a etapa de banco.
- **Escopo — NÃO fazer:** não cifrar campo usado em busca.
- **Arquivos/objetos esperados:** `supabase/functions/secure-store/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Decisão registrada em ADR
  - [ ] Painel removido ou lista de campos aprovada
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Inventário atualizado: H2-046 → resolvido (E174)
- **Evidência a anexar no fechamento:** link da PR e saída dos comandos.
- **Rollback:** reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E175 — Apagar por completo os dados de quem pede (LGPD)

- **Rastreio:** F23 (D) · H2-051 (H2)
- **Onda / ordem:** Onda 8 · depois de E087 · paralelizável com E171, E172, E173, E178
- **Objetivo de negócio:** pedido de titular é atendido de verdade.
- **Tipo:** edge function · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D29 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - F23, H2-051: Botão já existe; a edge apaga só profiles e auth.users, sem tratar outras tabelas com dado pessoal [useLgpdErase.ts:24; lgpd-erase-user/index.ts:103-126]
- **Escopo — fazer:**
  1. `lgpd-erase-user` anonimiza ou apaga em todas as tabelas com dado pessoal, conforme o mapa de D29, e emite comprovante.
- **Escopo — NÃO fazer:** não apagar registro fiscal ou de auditoria obrigatório: anonimizar.
- **Arquivos/objetos esperados:** `supabase/functions/lgpd-erase-user/index.ts`; `src/pages/GerenciamentoUsuarios.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] Estado anterior registrado (nunca valor de segredo)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar ou mergear
  - [ ] Usuário de teste: 0 ocorrências do e-mail nas tabelas do mapa
  - [ ] Comprovante registrado
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: F23, H2-051 → resolvido (E175)
- **Evidência a anexar no fechamento:** link da PR, id do run de deploy, saída dos testes e resposta real.
- **Rollback:** reverter a PR; o `deploy-functions.yml` publica a versão anterior.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E176 — Registrar quem consultou dado pessoal e nomear o encarregado

- **Rastreio:** 01-20 (B) · H2-038, H2-052 (H2) · O-18 (A)
- **Onda / ordem:** Onda 8 · depois de E014 · paralelizável com E173, E174, E178, E179
- **Objetivo de negócio:** a empresa responde quem viu o quê.
- **Tipo:** banco (DDL/RLS/job) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D29 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - 01-20, H2-038: Só a trilha de auditoria registra leitura de dado pessoal; clientes, usuários e motorista não registram [AuditTrailViewer.tsx:101 é o único chamador de fn_registrar_leitura_pii em src]
  - O-18, H2-052: DPO no documento segue sendo 'Claude (Virtual SRE)' com e-mail example.com [docs/LGPD_COMPLIANCE.md:31-32]
- **Escopo — fazer:**
  1. Registro de leitura nas telas de D29, sem guardar o conteúdo.
  2. Trocar o encarregado fictício em `docs/LGPD_COMPLIANCE.md` pelo indicado.
- **Escopo — NÃO fazer:** não registrar cada rolagem de lista: 1 por abertura.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/components/audit/AuditTrailViewer.tsx`; `src/pages/Clientes.tsx`; `src/pages/GerenciamentoUsuarios.tsx`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] Abrir a ficha de um cliente gera 1 registro
  - [ ] `grep -n "example.com" docs/LGPD_COMPLIANCE.md` → 0 ocorrências
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E176)
- **Evidência a anexar no fechamento:** link da PR, aprovação, consultas de antes e depois, versão aplicada.
- **Rollback:** aplicar o SQL de rollback da PR, com a mesma aprovação, e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.

### E177 — Apagar de vez o que passou do prazo de guarda

- **Rastreio:** H2-054, H2-146 (H2) · 01-18 (B) · RTE-195–197 (E2)
- **Onda / ordem:** Onda 8 · depois de E031, E088 · paralelizável com E173, E178, E179, E181
- **Objetivo de negócio:** a lixeira não cresce para sempre, e a LGPD é cumprida.
- **Tipo:** banco (dado) · **Risco:** R3 · **Esforço:** M · **Aprovação humana:** sim
- **Decisão pendente:** D29 (seção 3) — bloqueada até a resposta
- **Contexto mínimo:**
  - H2-054: Não há expurgo automático do que foi excluído; falta definir o prazo e então criar o job [docs/SOFT_DELETE_POLICY.md:72-75]
  - 01-18: Purge de registros excluídos não existe; documento já é honesto [docs/SOFT_DELETE_POLICY.md, seção Purge Policy ("Não há purge automático hoje")]
  - H2-146: Lixeira só restaura; não há exclusão definitiva nem purge [ficha 01-18: purge é decisão do dono; Lixeira.tsx só restaura]
  - RTE-195–197: Painel de cobertura pronto; falta retenção e LGPD do destinatário e EXPLAIN registrado [RTECoberturaDadosPanel; lgpd-erase-user/index.ts:70,109,145 só user_roles, profiles e audit_logs]
- **Escopo — fazer:**
  1. Job com os prazos de D29 por tipo de dado, começando em modo de contagem por 30 dias.
  2. Exclusão definitiva manual só para admin.
- **Escopo — NÃO fazer:** não ligar o apagamento antes do backup ensaiado.
- **Arquivos/objetos esperados:** `supabase/migrations/<timestamp>_<slug>.sql` (novo); `src/pages/Lixeira.tsx`; `supabase/functions/lgpd-erase-user/index.ts`
- **Checklist de conclusão:**
  - [ ] 🔄 Lacuna reconfirmada na `main` do dia (já resolvida → fechar com a prova)
  - [ ] PR aberta com migration e rollback, sem mergear
  - [ ] Estado anterior registrado (consulta; backup se mudar dado)
  - [ ] Aprovação humana registrada (quem/quando) **antes** de aplicar
  - [ ] 30 dias de contagem registrados antes de ligar
  - [ ] Registro dentro do prazo não é apagado no teste
  - [ ] Versão em `schema_migrations` e objeto conferido em produção com SELECT
  - [ ] PR mergeada na `main`, checks verdes
  - [ ] Vercel `READY` em produção com o SHA (id registrado)
  - [ ] Run do `deploy-functions.yml` verde (id registrado)
  - [ ] Em produção: primeiro item de comportamento acima repetido, com log ou consulta anexados
  - [ ] Inventário atualizado: todos os IDs do Rastreio → resolvido (E177)
- **Evidência a anexar no fechamento:** link da PR, aprovação, backup e consultas de antes e depois.
- **Rollback:** restaurar as linhas do backup registrado e reverter a PR.
- **Se travar:** marcar `⛔ bloqueada — motivo` no CSV e parar; não ampliar o escopo.
