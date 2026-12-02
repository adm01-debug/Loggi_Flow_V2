# 11.4 — .size-limit.json

- **Origem**: seção 11 (QUALIDADE/CI) da auditoria 2026-11-20.
- **Estado real**: verificar na execução.
- **Status**: RESOLVIDO (2026-12-02)
- **Evidência (2026-11-29)**: .size-limit.json existe na raiz com limites 250 KB (JS) / 50 KB (CSS); scripts/ci/check-root-files.mjs:29 lista `".size-limit.json"` no allowlist de raiz. `grep -rn size-limit package.json` e `.github/workflows/*.yml` não acham script 'size' nem passo de workflow; `ls node_modules/size-limit` não existe (pacote não instalado). O único gate de tamanho real é .github/workflows/ci.yml:116-117 (`du -sk dist/assets` > 8192 KB). docs/PLANO_FRONTEND_CONTRATOS_190_ETAPAS.md:426 (etapa 170) ainda lista '`size-limit` e ciclos no CI [CI → dono]: instalar size-limit (dep dev nova — o .size-limit.json existe mas o pacote não)' como pendente. ESTADO_ATUAL.md (~linha 477, bloco 'Limite de bundle') mostra '🟦 NV — `.size-limit.json` (250 KB JS / 50 KB CSS); job build nunca chega a rodar' — ainda classificado NV (não verificado/não vigente), não corrigido para dizer que o arquivo é morto.
- **Falta (2026-11-29)**: Duas saídas possíveis, nenhuma tomada: (1) instalar size-limit como dep dev nova, criar `npm run size` e chamá-lo no ci.yml (PR fica para o dono, por envolver dependência + workflow); ou (2) apagar .size-limit.json e removê-lo de check-root-files.mjs:29 e do texto do ESTADO_ATUAL.md, deixando só o gate `du -sk`.
- **Decisão (2026-12-02)**: caminho (2) da ficha. `.size-limit.json` **apagado**, removido do allowlist
  de `scripts/ci/check-root-files.mjs` e o texto de `ESTADO_ATUAL.md` corrigido. Motivo: o pacote
  `size-limit` nunca foi instalado, nenhum script do `package.json` ou passo de workflow o chamava, e o
  arquivo só servia para parecer que havia um gate. O gate de tamanho real continua sendo
  `du -sk dist/assets` > 8192 KB (`.github/workflows/ci.yml:116-117`). Instalar `size-limit` seria
  dependência nova — se o dono quiser o gate por entrypoint, é PR própria.
- **Verificado**: `node scripts/ci/check-root-files.mjs` → OK, 36 arquivos na raiz, todos declarados.
