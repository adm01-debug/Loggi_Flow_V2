# 5.12 — Ingestão de entregas/coletas parcial

- **Origem**: seção 5 (INTEGRAÇÕES PARCIAIS) da auditoria 2026-11-20.
- **Estado real**: ABERTO — nenhuma edge function faz `insert`/`upsert` em `entregas` ou `coletas`: as 10
  que tocam essas tabelas (`carrier-webhook-receiver`, `lalamove-webhook`, `rodonaves-webhook`,
  `rodonaves-api`, `predict-delays`, `smart-carrier-selection`, `nexus-auto-healing`, `scheduled-reports`,
  `whatsapp-notification`, `ai-logistics-assistant`) só leem/atualizam (confirmado linha a linha: todo
  `.from("entregas"|"coletas")` é seguido de `.select`/`.update`, nunca `.insert`). Nenhuma function SQL do
  banco ao vivo (varredura de `origin/contexto:docs/contexto/supabase/functions/*.sql`, 116 arquivos) faz
  `INSERT INTO entregas`/`coletas`, e `webhooks.md` = "_nenhum_" (sem database webhook). Criação só pela UI:
  `src/pages/Envios.tsx:436` e `src/components/coletas/PickupDialog.tsx:172`. Snapshot
  `origin/contexto:docs/contexto/supabase/stats.md` (2026-11-19): `public.entregas` e `public.coletas` com
  0 linhas vivas.
  **Falta**: definir a fonte oficial dos pedidos (ex.: negócio ganho no Bitrix24 ou ERP) e criar a ingestão
  que insere em `entregas`/`coletas` (edge function ou trigger) a partir dela; sem isso as tabelas só
  enchem por cadastro manual em `Envios.tsx:436` / `PickupDialog.tsx:172`. Decisão do dono.
- **Status**: PARCIAL (2026-12-02) — fonte já decidida no código e leitura deixou de ser descartada; falta o mapa de campos do Bitrix, que só existe na conta do dono
- **Evidência (2026-11-29)**: grep -rln de from("entregas")/from("coletas") em supabase/functions/*/index.ts retornou exatamente as 10 functions citadas (ai-logistics-assistant, carrier-webhook-receiver, lalamove-webhook, nexus-auto-healing, predict-delays, rodonaves-api, rodonaves-webhook, scheduled-reports, smart-carrier-selection, whatsapp-notification); inspecionei as linhas seguintes a cada from() nas 10 e todas são .select ou .update, nenhuma .insert/.upsert. Varredura das 116 arquivos de origin/contexto:docs/contexto/supabase/functions/ (SQL do banco) por 'insert into (public.)?(entregas|coletas)' não achou nada. origin/contexto:docs/contexto/supabase/webhooks.md = '_nenhum_' (sem database webhook). src/pages/Envios.tsx:436 tem supabase.from("entregas").insert(...) e src/components/coletas/PickupDialog.tsx:172 tem .insert(payload as ColetaInsert) — únicas origens de linha nova. origin/contexto:docs/contexto/supabase/stats.md confirma public.coletas e public.entregas com 0 linhas vivas (snapshot de 2026-11-19, dentro da branch contexto regenerada sobre o HEAD atual).
- **Falta (2026-11-29)**: Definir a fonte oficial dos pedidos (ex.: negócio ganho no Bitrix24 ou ERP) e criar a ingestão que insere em entregas/coletas (edge function ou trigger) a partir dela; sem isso as tabelas só enchem por cadastro manual em Envios.tsx:436 / PickupDialog.tsx:172. Escolha da fonte é decisão do dono.
- **Análise (2026-12-02) — a fonte oficial já está decidida no código, não é escolha aberta**:
  `supabase/functions/bitrix24-integration/index.ts`, ação `sync_deals`, lê **três SPAs do Bitrix24**
  (coletas, entregas, ocorrências) cujos `entityTypeId` vêm de `business_rules_config`
  (`bitrix_spa_coletas_id`, `bitrix_spa_entregas_id`, `bitrix_spa_ocorrencias_id`). **Não existe
  nenhuma integração de ERP** em `supabase/functions/` nem em `src/` — então não há segunda fonte para
  escolher. A dúvida da ficha ("Bitrix24 ou ERP?") estava respondida pelo próprio sistema.
- **Trabalho parcial encontrado e corrigido**: o `sync_deals` buscava os itens das 3 SPAs e
  **descartava** — contava `items.length`, devolvia o número e gravava só a contagem em `audit_logs`.
  Nenhum id era guardado, então cada sync perdia o que tinha acabado de ler. Agora:
  - os **ids de cada entidade** são extraídos e gravados em **`public.bitrix_sync_logs`**, que é a
    tabela própria para isso e que a tela `src/pages/IntegracaoBitrix.tsx:96` **já lê** (antes o
    registro ia para `audit_logs`, que a tela não consulta — ela mostrava vazio);
  - o `details` guarda `spa_ids`, os ids por entidade e o marcador `ingestao: "somente_leitura"`, para
    não restar dúvida de que o sync **lê** do Bitrix e ainda **não insere** em `entregas`/`coletas`;
  - falha ao gravar o log não derruba o sync (vai para `log.warn`).
    Com os ids guardados, a ingestão deixa de ser "começar do zero": o que falta é o mapa de campos.
- **O que de fato bloqueia terminar, e não é decisão: é acesso.** Cada item das SPAs vem com
  `ufCrm*` (campos personalizados da conta do dono). Para inserir em `entregas` é preciso saber **qual
  `ufCrm_...` é** endereço de entrega, peso, nota fiscal, cliente, prazo e transportadora — e qual
  `stageId` corresponde a cada `entrega_status`. Esses nomes existem **só no Bitrix do dono**; esta
  sessão não tem o webhook nem alcança o host. Mapear por adivinhação inseriria dado errado em
  `entregas`, que é tabela de produção com efeito financeiro.
- **O que o dono precisa mandar (é rápido, não é projeto)**: a saída de
  `crm.item.fields?entityTypeId=<id da SPA de entregas>` (e a da SPA de coletas) do Bitrix dele, ou
  simplesmente a lista "campo do Bitrix → coluna do sistema". Com isso, a ingestão é uma edge function
  de uma rodada: já existem a leitura, os ids guardados e a tabela de log com tela.
