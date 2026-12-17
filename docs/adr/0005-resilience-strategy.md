# ADR 0005: Estratégia de Resiliência e Circuit Breakers

**Status:** Aceito
**Data:** 13 de Maio de 2026
**Decisor:** Claude (AI Agent)

## Contexto

O sistema depende de múltiplas APIs externas (Lalamove, Rodonaves, WhatsApp, AI Gateway). Falhas ou lentidões nessas APIs podem causar indisponibilidade em cascata no LogiFlow.

## Decisão

Implementamos o padrão **Circuit Breaker** (Disjuntor) utilizando o utilitário compartilhado `_shared/circuitBreaker.ts` em todas as Edge Functions que realizam chamadas externas.

## Configuração

- **Threshold de Falha:** 3 falhas — **acumuladas na instância, não consecutivas**. Medido em
  `_shared/circuitBreaker.ts:56-59`: `registry.failures = 0` só roda quando o estado **não** é CLOSED, então
  com o disjuntor fechado um sucesso **não** zera o contador. Três falhas espalhadas na vida da instância
  abrem o disjuntor igual a três falhas seguidas.
- **Timeout de Reset:** 30 segundos (transição para HALF-OPEN).
- **Estado Inicial:** CLOSED (Normal).

## Consequências

- **Vantagem:** O sistema "falha rápido" sem travar recursos de backend ao detectar que um serviço de terceiro está fora do ar.
- **UX:** O frontend captura o erro de Circuit Breaker e exibe uma mensagem amigável de "Serviço Temporariamente Indisponível", em vez de ficar em loading infinito.

## Limitação real: o disjuntor é por isolate (medido em 2026-12-02)

O estado do disjuntor vive **só na memória da instância que está atendendo** a chamada:
`supabase/functions/_shared/circuitBreaker.ts:23-28` guarda tudo num `const registries = new Map(...)`,
com o próprio comentário "in-memory ... (transient)". Não há banco, Redis nem nada compartilhado.
Cada instância (isolate) da plataforma Supabase tem a sua contagem, começando do zero.

O que os números acima significam na prática:

- **Por instância**, e não para o sistema todo: 3 falhas (`circuitBreaker.ts:19`) para abrir o disjuntor,
  30 segundos de recusa imediata (`circuitBreaker.ts:20`) e depois **uma** chamada de teste; se ela falhar,
  outros 30 segundos. Em pleno incidente, cada instância manda **no máximo ~2 chamadas por minuto** à API
  externa. É teto, não média: `lastFailureTime` só é estampado depois que a chamada falha
  (`circuitBreaker.ts:64-65`), então uma falha lenta (timeout) estica a janela e o ritmo real cai.
- Com N instâncias no ar, o teto real é **3 × N falhas** antes de todas abrirem e **~2 × N chamadas por minuto**
  enquanto o problema durar. Quem decide N é a plataforma (ela cria instâncias conforme o volume e recicla as
  ociosas) — não temos esse número nem controle sobre ele.
- Instância nova começa sempre fechada (operando normal): não tem memória do incidente e gasta de novo as suas
  3 falhas. Então o disjuntor **nunca** "fica aberto" para o sistema inteiro.
- Cada chamada externa espera até 10 segundos antes de contar como falha (`_shared/safeFetch.ts:110`), então uma
  instância leva até ~30 segundos para abrir o disjuntor.

**Consequência para capacidade/SLA:** o limite de 3 falhas protege o nosso backend de travar (o "falha rápido"
continua valendo por instância), mas **não é um teto de chamadas contra o parceiro**. Em contrato ou acordo de
limite de requisições com Lalamove, Rodonaves, WhatsApp ou AI Gateway, não se pode prometer "no máximo 3 falhas":
o número correto é "3 por instância, mais 1 tentativa de teste a cada 30 segundos por instância".

**Caminho para um disjuntor de verdade (estado compartilhado):** mover a contagem para o Upstash Redis, que já tem
cliente no projeto (`supabase/functions/_shared/redis.ts`), com uma chave por nome de disjuntor e contador atômico.
Custo: 1 a 2 idas e voltas de rede a mais em **toda** chamada externa, inclusive as saudáveis (latência para o
usuário); cobrança por comando no Upstash; e um ponto de falha novo — se o Redis ficar indisponível, é preciso
decidir se o sistema passa a bloquear ou a liberar tudo. **Isso é custo e arquitetura: decisão do dono**, não foi
feito. Até que seja decidido, vale o que está documentado aqui: disjuntor por isolate.
