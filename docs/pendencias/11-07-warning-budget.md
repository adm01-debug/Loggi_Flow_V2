# 11.7 — Warning budget

- **Origem**: seção 11 (QUALIDADE/CI) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: PARCIAL — divergência documental já resolvida; pagar os 78 avisos segue em aberto
- **Evidência (2026-11-29)**: .warning-budget.json confirma `lintWarnings: 80`, `lintErrors: 0`, `tsErrors: 0`, com $comment detalhando o histórico: baseline 46 → 105 (eslint-plugin-react-hooks 7 expôs 97 violações do React Compiler) → 86 em c08b86b (#295, etapas 267-269, SortIcon extraído) → 80 em e8ad814 (#464, ratchet da etapa 299). O gate está ativo: .github/workflows/ci.yml:61 (`name: Warning Budget Gate`) e :71 (`run: npm run lint:budget`), executado por scripts/check-warning-budget.mjs. eslint.config.js linhas 38-44 confirmam as 7 regras do React Compiler (set-state-in-effect, static-components, refs, immutability, preserve-manual-memoization, purity, globals) ainda em "warn". AGENTS.md:33 de fato ainda diz `lintWarnings: 105`, desatualizado desde pelo menos #295. Não reexecutei o eslint completo (custo alto); confio na contagem documentada no próprio $comment do arquivo de budget, que é a fonte que o CI usa.
- **Falta (2026-11-29)**: 1) Pagar os 80 avisos congelados (majoritariamente React Compiler), rodando `npm run lint:budget:ratchet` a cada lote pago. 2) Corrigir AGENTS.md:33 de 105 para 80 (a CI 'Agents Docs Integrity' confere fatos do AGENTS.md, então isso hoje é uma divergência documental ativa).
- **Verificado em 2026-12-02 (item 2 já estava feito)**: `AGENTS.md:45` já diz `lintWarnings: 80`, igual
  ao `.warning-budget.json:3` — a divergência documental de "105" que a ficha apontava foi corrigida
  antes desta sessão. Não há nada a mudar aí.
- **Medido nesta sessão**: o orçamento **não subiu** em nenhuma das 54 pendências executadas:
  `npm run lint:budget` fecha em **78 avisos / 0 erros**, o mesmo número da `main`. Quando uma mudança
  minha acrescentou aviso (o prettier do lint-staged expandindo `RuleEditor.tsx` acima de 400 linhas, e
  um regex com backtracking num teste), o aviso foi pago na hora em vez de consumir o orçamento.
- **Falta**: item 1 — pagar os 78 avisos congelados (maioria do React Compiler, sobre memoização
  manual que não casa com a inferida). É trabalho por arquivo, com `npm run lint:budget:ratchet` a cada
  lote; não cabia junto das correções de comportamento desta rodada, porque mexer em memoização muda
  render de tela que está funcionando.
