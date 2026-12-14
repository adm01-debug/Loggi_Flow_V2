#!/usr/bin/env bash
# Decisao de build da Vercel: constroi so producao (main).
#
# Motivo: em 14/12 a conta estourou a cota de deploys e a Vercel passou a
# responder "Deployment was blocked" em todo push, com o deploy de producao
# PAUSADO (site em 503). Cada push de cada agente gerava um preview, entao
# preview de PR e o que consome a cota; producao precisa continuar subindo.
#
# Contrato da Vercel: exit 0 = pular o build, exit diferente de 0 = construir.
set -euo pipefail

if [ "${VERCEL_ENV:-}" = "production" ]; then
  exit 1
fi

exit 0
