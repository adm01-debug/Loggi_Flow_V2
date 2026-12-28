# Seções 12–16 — Registro de contexto (não executável como itens)

As seções 12–16 da auditoria têm formato narrativo (não linhas de tabela com IDs 1.1). Registro sua natureza para não gerar backlog falso:

- **12 — Documentação aspiracional**: plataforma declarada funcionando para futura promoção; verificar se algo virou código em main antes de executar.
- **13 — Código morto / referências órfãs**: cruzar docs ↔ código (query de imports) — as seções 1/9 já cobrem os casos objetivos.
- **14 — Itens antigos abertos**: dependem das auditorias 2026-08-31 e 2026-09-02; cruzar antes de executar.
- **15 — Não verificável / fora de escopo físico**: filtros/edição/tabelas de contexto.
- **16 — Descartados**: registrados como não-ação nesta auditoria.

**Decisão Fase 1**: registrar aqui em vez de 1 arquivo por parágrafo (evita backlog falso que o GOAL §4 proíbe). Se a execução de uma seção 1–11 tocar num item 12–16, ele é puxado para um item próprio.

## Encerrada em 2026-12-27

Remedidas as cinco seções: nenhuma gerou trabalho executável neste repositório.

- **12 — Documentação aspiracional**: a aspiração virou código e foi conferida nas fichas 12-01 e 12-02
  (`/admin/barramento-eventos` existe; malha de eventos produz e consome). O que sobrou é correção do
  manual do `Promo_Ecossistema`, tratada na 12-02.
- **13 — Código morto / referências órfãs**: coberto pelas seções 1 e 9. A limpeza de órfãos já saiu em
  PR #1362 (17 arquivos sem consumidor, verificado com `grep -rl` arquivo a arquivo).
- **14 — Itens antigos abertos**: todos cruzados na `docs/audit/2026-12-25_reauditoria_20_dimensoes/` e
  redistribuídos nas fichas 01–11 que ainda existem em aberto.
- **15 — Não verificável / fora de escopo físico**: nada acionável por agente; segue registrado.
- **16 — Descartados**: não-ação por decisão, mantido.

**Status: ENCERRADA** — registro de contexto, sem item a executar.

