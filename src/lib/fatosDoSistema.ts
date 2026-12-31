import { rotas } from "@/lib/routes";

/**
 * Números sobre o próprio sistema que a tela de login exibe.
 *
 * Antes eles eram literais dentro de `AuthHeroSection.tsx` e envelheceram em
 * silêncio: a tela anunciava 43 edge functions (são 54), 161 tabelas com RLS e
 * 17 pipelines. Número errado na primeira tela que o cliente vê é promessa
 * errada, e ninguém percebe porque nada compara o literal com a realidade.
 *
 * Agora cada fato tem uma fonte: o que dá para derivar em tempo de execução é
 * derivado aqui; o que só existe fora do bundle (pastas do repositório) fica
 * neste arquivo e é reconferido no disco por
 * `tests/contracts/fatos-do-sistema.spec.ts`, que quebra a CI quando o número
 * e a realidade divergirem de novo.
 */

/**
 * Edge functions publicadas, isto é, pastas em `supabase/functions/` sem
 * contar `_shared` (que é biblioteca, não function). Não dá para contar pasta
 * de dentro do navegador, então o valor mora aqui e o teste de contrato
 * reconta no disco.
 */
export const EDGE_FUNCTIONS = 56;

/**
 * Pipelines de CI/CD, isto é, workflows em `.github/workflows/`. Mesma
 * situação do número acima: fixado aqui, reconferido pelo teste.
 */
// Etapa 190: `warning-budget-ratchet.yml` entrou no repositorio junto do commit
// que sobe o teto de avisos sozinho em push na main.
// Etapa Braspress: `prova-banco.yml` (prova de leitura no banco oficial) e
// `prova-braspress.yml` entram junto das duas entregas de prova.
export const PIPELINES_CI_CD = 22;

/**
 * Telas com rota própria, derivado do registro de rotas (`src/lib/routes.ts`).
 * Endereço descontinuado não conta: `redirecionaPara` só reencaminha para
 * outra tela, não é tela.
 */
export const TELAS_DE_GESTAO = rotas.filter(
  (rota) => !rota.redirecionaPara,
).length;

/**
 * Cobertura de RLS em porcentagem, e não a contagem de tabelas que a tela
 * trazia antes. A contagem envelhece a cada migration (eram 124 em
 * 2026-12-02, são 159 hoje) e a tela de login é pública, então não há sessão
 * para consultar o catálogo e conferir. A porcentagem, ao contrário, é um
 * invariante que a CI garante: `npm run test:rls` é required check e reprova
 * tabela sem RLS ou com RLS sem policy.
 */
export const COBERTURA_RLS_PORCENTO = 100;
