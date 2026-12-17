# Auditoria — Plano Transportadoras, etapas 181–190 (RTE)

- **Escopo:** `docs/PLANO_TRANSPORTADORAS_200_ETAPAS.md`, etapas 181 a 190 (Fase 16/17 — EDI, documentos fiscais, segredos e qualidade).
- **Base:** `main` @ `2850362` (2026-11-27), snapshot do banco ao vivo em `origin/contexto` (índice gerado 2026-11-27 00:37 UTC, HEAD `285036298f`).
- **Método:** leitura do código (`src/`, `supabase/`), do snapshot do banco em `origin/contexto/docs/contexto/supabase/`, `git log` por termo/arquivo, e checagem do estado real de CI via `gh api`. O cabeçalho do plano ("Estado: plano. Nenhuma etapa executada.") foi tratado como hipótese e confirmado de forma independente abaixo.
- **Conclusão geral:** nenhuma das 10 etapas foi executada sob este plano. 6 estão `NAO_IMPLEMENTADO`, 1 é `DEPENDE_DONO`, 2 são `PARCIAL` (cobertas por trabalho pré-existente, não por este plano) e 0 estão `IMPLEMENTADO`/`DESCARTADO`.

## RTE-181 — EDI OCOREN `[AVALIAR]`

**Veredito: NAO_IMPLEMENTADO**

- `grep -rn "OCOREN" docs/ src/ supabase/` só retorna a própria etapa (`docs/PLANO_TRANSPORTADORAS_200_ETAPAS.md:1603-1609`) e a etapa equivalente de outro plano (`docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:306,366`, transportadora diferente).
- Nenhum parser para `eventos_rastreio` por arquivo, nenhuma comparação de latência registrada.
- Regra do plano: etapa `[AVALIAR]` sem decisão registrada = `NAO_IMPLEMENTADO`. Não há decisão em nenhuma fonte lida.

## RTE-182 — Leitura do XML da NF-e

**Veredito: NAO_IMPLEMENTADO**

- Nenhum componente ou hook de upload/parse de XML de NF-e em `src/` (`grep -rli "chave_nfe\|xml_nfe\|XML da NF" src/ supabase/` sem resultado).
- Tabela `entregas` no banco ao vivo (`origin/contexto/docs/contexto/supabase/tables/public/entregas.md`, 33 colunas) só tem `comprovante_entrega_url` (linha 38) e `comprovante_audit_info` (linha 51) relacionados a documento; não existe chave de NF-e, peso, volumes ou destinatário fiscal.
- O próprio diagnóstico do plano já apontava isso (R15, `docs/PLANO_TRANSPORTADORAS_200_ETAPAS.md:75`): "`entregas` não tem protocolo, CT-e, chave NF-e, peso, volumes, dimensões, valor NF, cubagem" — confirmado no banco ao vivo de 2026-11-27, não só no catálogo citado.

## RTE-183 — EDI CONEMB `[AVALIAR]`

**Veredito: NAO_IMPLEMENTADO**

- `grep -rn "CONEMB" docs/ src/ supabase/` só retorna a própria etapa e a etapa equivalente da Braspress (`docs/PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.md:305`).
- Sem decisão registrada → `NAO_IMPLEMENTADO` pela regra do plano para `[AVALIAR]`.

## RTE-184 — EDI DOCCOB/PREFAT `[AVALIAR]`

**Veredito: NAO_IMPLEMENTADO**

- `grep -rn "DOCCOB\|PREFAT" docs/ src/ supabase/` só retorna a própria etapa.
- A tabela que o checklist cita como destino (`faturas_transportadora`) não existe no banco ao vivo: `origin/contexto/docs/contexto/supabase/tables.md` não lista nenhuma tabela com "fatura" ou "cobr" no nome.
- Sem decisão registrada → `NAO_IMPLEMENTADO`.

## RTE-185 — XML do CT-e

**Veredito: NAO_IMPLEMENTADO**

- Mesma checagem de RTE-182: nenhum campo de CT-e/XML/chave em `entregas` no banco ao vivo (`origin/contexto/docs/contexto/supabase/tables/public/entregas.md`), nenhum código em `src/`/`supabase/functions/` que grave ou leia XML de CT-e.
- Nenhuma tabela nova para isso foi criada (nenhuma migration ou tabela com "cte" no nome no snapshot do banco).

## RTE-186 — Pacote de documentos do envio

**Veredito: NAO_IMPLEMENTADO**

- Nenhuma função de exportação/pacote em `supabase/functions/` (`ls supabase/functions/ | grep -i "export\|download\|package\|pacote"` sem resultado).
- Nenhuma lib de ZIP no projeto (`grep -rli "JSZip\|zipFile" src/ supabase/` sem resultado real; os únicos acertos de "zip" são `zipcode`/CEP, falso positivo).
- Sem tabela nem função que agregue NF-e + CT-e + etiqueta + comprovante + ocorrências em um único artefato.

## RTE-187 — Trocar credenciais expostas `[SEGREDO]`

**Veredito: DEPENDE_DONO**

- A varredura com gitleaks **já existe** na CI, mas não foi criada por este plano: `.github/workflows/security.yml:28` (`uses: gitleaks/gitleaks-action@v3`), introduzida no PR #147 (`git log -- .github/workflows/security.yml` → `a49bf31 docs: fecha prod-readiness com inventario e evidencia (#147)`), bem antes da criação deste plano (2026-11-22). Esse subitem do checklist já está coberto, mas por trabalho anterior, não por execução desta etapa.
- A troca efetiva das credenciais (senha da API Rodonaves, senha do portal, token de deploy Cloudflare, credencial Evolution) não tem nenhuma evidência de ter ocorrido: `git log --all --grep="rotac\|revoga\|Cloudflare" -i` só traz a revogação do token **Mapbox** (PR #180/#516, assunto não relacionado); não há commit, PR ou nota em `docs/agentes/integracoes.md` sobre rotação das credenciais da RTE/Cloudflare/Evolution citadas em R22.
- Os documentos que continham as credenciais em texto aberto (`RODONAVES_MCP_DOCUMENTACAO_COMPLETA.md`, citado em R22) não estão no repositório — são arquivos externos enviados à sessão que gerou o plano, não um arquivo versionado — então não há como provar pelo código se eles ainda funcionam.
- **Decisão do dono:** trocar a senha da API Rodonaves, a senha do portal, revogar/reemitir o token de deploy Cloudflare e a credencial Evolution. Nenhuma dessas quatro ações é executável via MCP desta sessão.

## RTE-188 — Documentação sem segredos

**Veredito: PARCIAL**

- A pasta `docs/integracoes/rodonaves/` pedida pelo checklist **não existe** (`ls docs/integracoes/` → "No such file or directory").
- Das 5 specs OpenAPI citadas na criação do plano (tracking 1.27.3, quotation 1.19.10, customer 1.24.7, pickup 1.17.12, selfattendance 1.99.4), só a de tracking está versionada, e fora do caminho do checklist: `docs/rodonaves_tracking_openapi_v1.27.3.json`. As outras 4 não estão no repositório.
- Existe uma análise de referência já versionada, `docs/ANALISE_API_RODONAVES.md`, que cobre boa parte do que o item pede (uma "referência da RTE no repositório" que qualquer agente acha), mas sem índice com data de cada fonte.
- Verificado que nem a spec nem a análise expõem credencial real: os únicos termos "password"/"token"/"apiKey" em `docs/rodonaves_tracking_openapi_v1.27.3.json` são nomes de campo de schema OpenAPI (`:23,33,38,53,2068,2511`), não valores de segredo.
- **Falta para "pronto":** criar `docs/integracoes/rodonaves/`, mover/versionar as 4 specs OpenAPI que faltam, e montar o índice com a data de cada fonte.

## RTE-189 — Pipeline verde antes de tudo

**Veredito: NAO_IMPLEMENTADO**

- O próprio plano nunca foi executado: `docs/PLANO_TRANSPORTADORAS_200_ETAPAS.md:12` — "**Estado:** plano. Nenhuma etapa executada." Confirmado de forma independente: `git log --all --grep` por OCOREN/CONEMB/DOCCOB/PREFAT/"pacote de documentos"/"XML da NF"/"XML do CT" não encontra nenhum commit; os commits que citam "etapa NNN" no histórico (ex. etapas 104-114, 170, 171, 176, 267-269) pertencem a outros planos/numerações, não a este.
- Não existe, portanto, nenhum registro do "estado do CI no início da execução" deste plano (nem nesta Fase 16/17, nem em etapa anterior do mesmo documento) — o critério de pronto da etapa exige exatamente esse registro.
- Estado de CI hoje, à parte (não é o que a etapa pede, mas contextualiza): `gh api repos/adm01-debug/Loggi_Flow_V2/commits/2850362/status` → `"state": "success"`.

## RTE-190 — Testes unitários dos adaptadores

**Veredito: PARCIAL**

- Normalizador + dicionário + detector de exceções do RTE já existem e têm teste, mas de trabalho anterior a este plano, não desta etapa: `src/lib/rodonaves/eventCodes.ts` (dicionário canônico de eventos/exceções RTE, comentário de topo `:1-13`) com `src/lib/rodonaves/eventCodes.test.ts` (283 linhas); `src/lib/rodonaves/occurrencePhase.ts` com `occurrencePhase.test.ts` (215 linhas); `src/lib/rodonaves/freightHealth.ts` com `freightHealth.test.ts`; `src/lib/rodonaves/taxableWeight.ts` com `taxableWeight.test.ts`.
- "Piso de cobertura do CI" existe e é ratchet, não é desta etapa: `vitest.config.ts:36-41` (`thresholds: { lines: 77, functions: 73, branches: 68, statements: 74 }`, com nota de revisão 2026-11-24).
- **Falta para "pronto":** não existe nenhum adaptador de "cálculo de dias úteis" para a RTE (`grep -rli "diasUteis\|businessDays\|dias_uteis" src/lib supabase/functions` sem resultado específico de RTE); os testes existentes usam entradas sintéticas, não "respostas gravadas" (fixtures de resposta real da API) — nenhum teste de `src/lib/rodonaves/*.test.ts` referencia fixture/cassette/resposta gravada.
- O critério literal "os checks obrigatórios passam" está satisfeito hoje (`gh api .../commits/2850362/status` → `success`), mas por não ser produto desta etapa, o veredito fica `PARCIAL`.

---

*Auditoria gerada por agente de IA (sessão `claude/code/session_014nTibSgntCDYLxodzVuy21`), somente leitura sobre o código e o banco; nenhum arquivo de produção foi alterado.*
