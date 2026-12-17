# O que mudou desde a auditoria de 2026-12-05, até 2026-12-14

Base da auditoria: `ac9d6bb`. Código reconferido em `origin/main` = `b71d7af`, que soma 385 commits depois da base.
O banco foi reconferido ao vivo em 12-14 (anexo `G2_banco_producao_ao_vivo_1412.md`). O detalhe, commit por commit, está em
`J_delta_pos_0512_parte_00.md` a `_03.md`.

## Anexos novos desta rodada

| Anexo | Conteúdo |
|---|---|
| `H1_catalogo_funcionalidades_operacao.md` | 243 funcionalidades de operação, frete, transportadoras, rastreio, financeiro e relatórios, cada uma com status, o que falta e a prova (base `ac9d6bb`) |
| `H2_catalogo_funcionalidades_plataforma.md` | 212 funcionalidades de plataforma: auth, papéis, segurança, LGPD, painéis, IA, mapas, gamificação, notificações, regras, PWA e observabilidade |
| `I1`–`I3_front_reconferido_linha_a_linha.md` | As 106 etapas do plano Front que herdavam o status de 11-29, reconferidas uma a uma |
| `J_delta_pos_0512_parte_00`–`03.md` | Os 385 commits mergeados depois da auditoria, cruzados com os itens dela |
| `G2_banco_producao_ao_vivo_1412.md` | Reconferência do banco de produção em 12-14 |

### Totais dos catálogos (base `ac9d6bb`)

| Catálogo | Completa | Parcial | Com erro | Abandonada | Não iniciada | Bloqueada | Bitrix24 (sai) | Não verificada | Total |
|---|---|---|---|---|---|---|---|---|---|
| Operação (H1) | 25 | 69 | 72 | 7 | 41 | 21 | 6 | 2 | 243 |
| Plataforma (H2) | 38 | 47 | 69 | 10 | 18 | 15 | 12 | 3 | 212 |
| **Total** | **63** | **116** | **141** | **17** | **59** | **36** | **18** | **5** | **455** |

### Reconferência das 106 etapas Front (I1–I3)

- 7 completas, 40 parciais, 59 não iniciadas e 1 linha de Bitrix24 a descomissionar.
- 10 etapas mudaram de status em relação ao herdado de 11-29:
  - pioraram: 012, 015, 046 e 149;
  - melhoraram: 042, 056, 102, 109 e 123;
  - a parte Bitrix24 da 093 passou a descomissionar.
- A camada de "contrato único" das edges (020–024, 031–036, 113–124) não começou.

## Resultado do delta (385 commits, de 05/12 a 14/12)

- **Resolvidos, segundo as 4 fatias:** cerca de 260 IDs da auditoria (51 + 105 + 38 + 68). O mesmo defeito aparece em várias fontes, então são bem menos problemas distintos; a maioria é etapa do plano UX. Os principais:
  - edges fechadas com login ou segredo interno (S2, 786e307);
  - XSS do mapa;
  - Lalamove cotada em 0,0;
  - preço real na seleção de transportadora;
  - ranking por período;
  - bucket de fotos de ocorrência (S9);
  - previsão de atraso rodando de novo (job 113);
  - workflow de migration sem ".sql";
  - uma busca só, filtrada por papel;
  - aviso ao sair de formulário preenchido.
- **Melhoraram, mas continuam parciais:** cerca de 120 itens. Entre eles:
  - S4 (XP): só bloqueia creditar outra pessoa;
  - S1, S10;
  - camada única de transportadoras: pronta no servidor, mas Lalamove, Rodonaves e Melhor Envio ainda não passam por ela;
  - cotação Rodonaves: pedido no formato v3, mas a resposta ainda sai sem `success`.
- **Continuam como estavam, mesmo com commit no assunto:**
  - S1 (credenciais legíveis), S5 (`profiles`), S6 (reversa), S8 (2FA no servidor), S11 (WhatsApp com texto livre);
  - #14 (conciliação casa só pelo valor), #24 (troca de papel);
  - partilha `?id=`;
  - auto-cura gravando `updated_at` como data de entrega;
  - cron do cutover Lovable;
  - `.gitleaks.toml` ignorando `.env`.

## Defeitos novos que entraram depois da auditoria

| Defeito | Evidência | Efeito |
|---|---|---|
| Webhook genérico grava "não entregue" como **ENTREGUE** | `fab4ddc`; `supabase/functions/_shared/carrierStatusCanonico.ts:291-302,338-341`. Rodado isolado: `"nao entregue - ausente" -> entregue` | Entrega não feita aparece como concluída, com data |
| Rastreio automático Rodonaves recebe 401 em toda rodada | `c873e74`; `20261212220000_rte_cron_sync_ocorrencia.sql:30,38,46` sem segredo; ao vivo, jobs 116–118 recebem `UNAUTHORIZED_NO_AUTH_HEADER` (G2, DB-NEW-09) | Status RTE não atualiza sozinho |
| Duas migrations com a mesma versão `20261207023000` | `f2b5b16` | Reabre o problema do histórico de migrations (seção 5) |
| Investimento novo em Bitrix24 | `7e286dd`, `5c277a8`, `cb8dc25` | Contra a decisão de descomissionar (seção 6) |
| CORS fecha se o secret `ALLOWED_ORIGINS` faltar | `383eba1` | NÃO VERIFICADO em produção: se faltar, toda chamada de edge cai |
| Fila offline com tela, mas sem nada que a alimente | `queueOperation` (`useOnlineStatus.tsx:138`) sem chamador | Tela sempre vazia |
| Geobloqueio novo grava regras que nenhum servidor lê | SEG-02 (parte 01) | O bloqueio não acontece |
