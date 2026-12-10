# 3.7 — BiometricConsentModal scan falso

- **Origem**: seção 3 (SIMULADO) da auditoria 2026-11-20.
- **O que é falso**: `src/components/dashboard/BiometricConsentModal.tsx` 'Scan biométrico' era `setTimeout(2500)` falso.
- **Estado real**: NÃO VERIFICADO (na Fase 1); o sistema já tinha infra WebAuthn real (`src/hooks/auth/useWebAuthn.tsx`, tabela `webauthn_credentials`) que a UI não usava.
- **Camadas**: front (modal de dashboard).
- **Aceite**: autenticar de verdade (WebAuthn) ou sinalizar honestamente indisponibilidade; sem timer falso; zero warnings novos.
- **Status**: CONCLUÍDO em 2026-11-21 via PR #231 (commit `24dbf919`).
- **Resolução**: o modal agora usa `useWebAuthn` (`authenticateWithPasskey`) em vez de simular. Detecta suporte do dispositivo via `isUserVerifyingPlatformAuthenticatorAvailable`; sem suporte, desabilita o botão e mostra aviso (sem falsa simulação). Rótulo extraído em função pura `scanButtonLabel` (0 warnings eslint).
- **Evidência**: `npx tsc --noEmit` limpo; eslint dos 2 arquivos com 0 erros/0 warnings novos; `npm run lint:budget` OK (104/105); CI completa verde; deploy de produção confirmado em `24dbf919` ("Deployment has completed").

## Execução (2026-12-10) — a autenticação virou real, mas a "autorização" continuava decorativa

A re-auditoria de 2026-12-05 achou o resto do problema: `BiometricConsentModal.tsx` passou a usar WebAuthn
de verdade (correção acima), mas quem o chama — `IntelligentLogisticsWidget.tsx:296-300` — só usava o
resultado para `setIsBiometricAuthorized(true)`, que **não destravava nada**: o próprio componente já
mostra `optimizations` (de `useLogisticsIntelligence`) incondicionalmente, antes e depois de "autorizar".
O footer prometia "autorizar otimizações neurais de alta performance" e "IA desbloqueada em tempo real" —
nenhuma das duas era verdade; só o rótulo do botão mudava de "SINCRONIZAR AGORA" para "SINCRONIZADO".

Checado contra a decisão já tomada pelo dono na ficha `07-02-passkeys.md` (2026-12-02): passkey **não
pode virar gate de autorização** sem edge function com challenge e verificação de assinatura no servidor
— "meia-implementação aqui é pior que nenhuma". Inventar um gate real atrás deste botão contrariaria essa
decisão. A opção correta era parar de prometer um efeito que não existe, não fabricar um.

**Feito:**

- `IntelligentLogisticsWidget.tsx` — removidos o footer "IA Consciência Ativa" (CTA de sincronizar
  biometria), o estado `isBiometricOpen`/`isBiometricAuthorized` e a invocação do modal. `optimizations`
  continua visível do mesmo jeito que já estava (nunca dependeu disso).
- `BiometricConsentModal.tsx` — deletado: ficou sem nenhum chamador.
- `src/components/dashboard/index.ts` — removido o export do componente deletado.
- `src/hooks/auth/useWebAuthn.tsx` — `confirmPasskeyPresence` **não foi removida**: é infraestrutura
  correta (exige sessão, restrita ao próprio usuário, sem retorno de identidade de outra pessoa) para uma
  futura confirmação de presença de verdade, se o dono decidir construir uma. Comentário atualizado para
  não citar mais o componente deletado.

**Verificado**: `npx tsc --noEmit` e `npx eslint` dos 3 arquivos tocados limpos; nenhum teste existia para
`BiometricConsentModal` ou para o footer removido.

**Status**: RESOLVIDO (2026-12-10) — a UI não promete mais autorização de IA que não existe.
