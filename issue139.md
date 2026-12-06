Investigado: a falha foi do incidente de provisionamento de runner do GitHub, não de código.

Evidência:
- Run 43210828394 (commit 5f05479): 4 jobs falharam com **0 steps executados e `runner=""`** (Warning Budget Gate, Type Check, Security Scan, Agents Docs Integrity) — assinatura de runner que nunca foi provisionado, não bug de CI.
- Os 3 runs do mesmo commit falharam em **jobs diferentes** em cada tentativa (quality-gate, Security Audits, etc.) — instabilidade intermitente de runner.
- O merge seguinte (#128, commit 0c0d48c — **head atual da main**) passou 100%: `43210864320` conclusion=success.
- Logs dos jobs falhos retornam `BlobNotFound` — log nunca foi gerado, compatível com runner que não iniciou.

Conclusão: main atual está verde. Nenhuma correção de código necessária. Fecho como incidente de infraestrutura já resolvido.
