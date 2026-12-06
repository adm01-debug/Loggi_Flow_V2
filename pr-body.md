**Causa raiz** do run sync-internal-secret 43248390295 (passo 6 "Ler secret do vault" > failure):

- O psql leu `INTERNAL_FN_SECRET` do vault com sucesso (o DESTINO_URL corrigido funcionou).
- A falha foi no passo seguinte, no `set_missing_secrets.sh --apply`: `supabase secrets set` sem `--yes` em CI (stdout nao e terminal) pede confirmacao e aborta:
  `Confirmation required: Set 1 secret (target: project jvfhclubfpxrtrrazrgr). This run can't ask because stdout is not a terminal. Nothing was changed. Re-run with --yes to confirm. Erro: 'supabase secrets set' falhou (codigo 1).`

**Mudanca** (minimal):
- `scripts/ops/set_missing_secrets.sh`: `supabase secrets set --yes "$@" --project-ref "$PROJ"`
- `scripts/ops/set-missing-secrets.unit.mjs`: teste `enviados` exige `--yes` na posicao correta, pares em argv[3..-2).

**Verificado**: teste unit 93/93 verdes em dash/bash/sh (via WSL); diff minimo de 4 linhas.
