/**
 * Seed script — popula um banco Supabase com dados fictícios realistas
 * para desenvolvimento, demos e o usuário de teste do E2E.
 *
 * Uso:
 *   SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=... npm run seed -- --apply
 *   npm run seed -- --dry-run     (mostra o plano; não exige chave e não faz nenhuma requisição)
 *
 * Flags:
 *   --dry-run              imprime o que seria semeado, sem tocar no banco.
 *   --apply                obrigatória para gravar: sem ela (e sem --dry-run) o script recusa.
 *   --confirmar-producao   obrigatória quando a URL é o projeto de PRODUÇÃO
 *                          (jvfhclubfpxrtrrazrgr); exige também SEED_PASSWORD própria.
 *
 * Env: SUPABASE_URL (ou VITE_SUPABASE_URL), SUPABASE_SERVICE_ROLE_KEY,
 *      SEED_PASSWORD (senha dos usuários de seed), SEED_TIMEOUT_MS (por requisição; padrão 30000).
 *
 * IMPORTANTE: usa SERVICE ROLE KEY (admin). NUNCA exponha essa chave no
 * frontend nem commit ela no repositório. Use .env.local ou variável
 * de ambiente temporária. Não há URL padrão: sem SUPABASE_URL o script não roda.
 *
 * Reproduzível: os valores fictícios saem de um gerador com semente fixa, então dois bancos
 * semeados recebem exatamente os mesmos dados.
 *
 * Idempotente: só acrescenta o que falta. Cada linha tem chave fixa (cnpj, numero_*,
 * code, name…) e só é inserida se ainda não existir; nada é apagado e linha já existente
 * não é alterada — exceto profiles/user_roles/user_levels dos usuários de seed (upsert).
 * Não há transação (PostgREST): se falhar no meio, o que já entrou fica; reexecute.
 */

import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { seedAchievementsAndRewards } from "./seed-gameificacao";
import {
  definirClienteSeed,
  inserirFaltantes,
  resumo,
  usuariosCriados,
} from "./seed-infra";
import {
  seedProfilesAndUsers,
  seedClientes,
  seedFornecedores,
  seedTransportadoras,
  seedColetas,
  seedEntregas,
  seedOcorrencias,
  seedCotacoes,
} from "./seed-catalogo";
import {
  seedConciliacoes,
  seedNotifications,
  seedOcorrenciasCatalog,
  seedAuditAndLogs,
} from "./seed-operacional";

// --- Configuração -----------------------------------------------------------

const PRODUCAO_REF = "jvfhclubfpxrtrrazrgr";
// Lovable Cloud, origem do cutover: AGENTS.md proíbe escrita nele.
const ORIGEM_REF = "hgicfqjayrjurivtygqf";
// Credencial de seed local, nao de producao.
const SENHA_PADRAO = "LoggiFlow@2026";

const FLAGS = new Set([
  "--dry-run",
  "--apply",
  "--confirmar-producao",
  "--help",
  "-h",
]);
const args = process.argv.slice(2);

function abortar(...linhas: string[]): never {
  for (const l of linhas) console.error(l);
  process.exit(1);
}

if (args.includes("--help") || args.includes("-h")) {
  console.log(
    "Uso: SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=... npm run seed -- (--dry-run | --apply) [--confirmar-producao]",
  );
  process.exit(0);
}
const desconhecidas = args.filter((a) => !FLAGS.has(a));
if (desconhecidas.length > 0) {
  // Flag digitada errada (ex.: --dryrun) não pode virar escrita de verdade.
  abortar(
    `❌ Argumento desconhecido: ${desconhecidas.join(" ")}`,
    "   Aceitos: --dry-run, --apply, --confirmar-producao, --help",
  );
}
const DRY_RUN = args.includes("--dry-run");

const semBarraFinal = (u: string): string =>
  u.endsWith("/") ? semBarraFinal(u.slice(0, -1)) : u;
const urlsDefinidas = [
  ...new Set(
    [process.env.SUPABASE_URL, process.env.VITE_SUPABASE_URL]
      .map((u) => semBarraFinal((u ?? "").trim()))
      .filter(Boolean),
  ),
];
if (urlsDefinidas.length > 1) {
  abortar(
    "❌ SUPABASE_URL e VITE_SUPABASE_URL apontam para lugares diferentes.",
    "   Deixe só uma definida para não semear o banco errado.",
  );
}
const SUPABASE_URL = urlsDefinidas[0] ?? "";

const SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
// Senha dos usuarios de seed (somente ambiente de dev); sobrescreva com SEED_PASSWORD.
const SEED_PASSWORD = process.env.SEED_PASSWORD || SENHA_PADRAO;
const TIMEOUT_MS = Number(process.env.SEED_TIMEOUT_MS || 30000);

const EH_PRODUCAO = SUPABASE_URL.toLowerCase().includes(PRODUCAO_REF);

function validarAlvo(): void {
  if (!SUPABASE_URL) {
    abortar(
      "❌ Defina SUPABASE_URL (o banco que vai receber o seed) antes de rodar.",
      "   Ex: SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=... npm run seed",
    );
  }
  if (!/^https?:\/\/[^/\s]+$/i.test(SUPABASE_URL)) {
    abortar(
      `❌ SUPABASE_URL inválida: ${SUPABASE_URL} (esperado https://<ref>.supabase.co)`,
    );
  }
  if (SUPABASE_URL.toLowerCase().includes(ORIGEM_REF)) {
    abortar(
      `🚫 ${ORIGEM_REF} é a origem do cutover (Lovable Cloud): não se escreve nela.`,
    );
  }
  if (!Number.isFinite(TIMEOUT_MS) || TIMEOUT_MS <= 0) {
    abortar(
      "❌ SEED_TIMEOUT_MS precisa ser um número de milissegundos maior que zero.",
    );
  }
  if (!EH_PRODUCAO) return;
  if (!args.includes("--confirmar-producao")) {
    abortar(
      `🚫 A URL aponta para PRODUÇÃO (${PRODUCAO_REF}).`,
      "   O seed grava clientes, entregas e usuários FICTÍCIOS, com um usuário admin.",
      "   Se é isso mesmo que você quer: npm run seed -- --apply --confirmar-producao",
    );
  }
  if (SEED_PASSWORD === SENHA_PADRAO) {
    abortar(
      "🚫 Em produção, defina SEED_PASSWORD com uma senha própria:",
      "   a senha padrão está escrita no repositório e criaria um admin com senha conhecida.",
    );
  }
}

if (!DRY_RUN) {
  validarAlvo();
  if (!SERVICE_ROLE_KEY) {
    abortar(
      "❌ Defina SUPABASE_SERVICE_ROLE_KEY antes de rodar.",
      "   Ex: SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=... npm run seed -- --apply",
    );
  }
  // Gravar exige pedido explícito: rodar sem flag nenhuma não pode virar escrita num banco.
  if (!args.includes("--apply")) {
    abortar(
      "❌ Nada foi gravado: para gravar, confirme com --apply.",
      "   Para só ver o plano: npm run seed -- --dry-run",
    );
  }
}

// Em dry-run não existe cliente: qualquer acesso ao banco vira erro em vez de requisição.
const supabase: SupabaseClient | null = DRY_RUN
  ? null
  : createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: {
        fetch: (input, init) =>
          fetch(input, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) }),
      },
    });

// O acesso ao banco (db()) vive em seed-infra.ts; aqui so apontamos o cliente.
definirClienteSeed(supabase, DRY_RUN);

type Row = Record<string, unknown>;

// Contagem real do que entrou, para o resumo final (tabela → novos/já existentes).
// --- Orquestração -----------------------------------------------------------

// A chave nunca vai para o log, nem embutida em mensagem de erro de terceiros.
function semSegredo(texto: string): string {
  let limpo = texto;
  for (const segredo of [SERVICE_ROLE_KEY, process.env.SEED_PASSWORD ?? ""]) {
    if (segredo) limpo = limpo.split(segredo).join("***");
  }
  return limpo;
}

async function main() {
  console.log(
    DRY_RUN
      ? "🧪 Dry-run do seed do banco Loggi Flow — nenhuma requisição será feita.\n"
      : "🚀 Iniciando seed do banco Loggi Flow…\n",
  );
  console.log(`📡 URL: ${SUPABASE_URL || "(SUPABASE_URL não definida)"}`);
  if (EH_PRODUCAO) console.log("⚠️  Alvo: PRODUÇÃO");

  try {
    const userId = await seedProfilesAndUsers();
    const clienteIds = await seedClientes();
    const fornecedorIds = await seedFornecedores();
    const transportadoraIds = await seedTransportadoras();
    await seedColetas(fornecedorIds);
    const entregaIds = await seedEntregas(clienteIds, transportadoraIds);
    await seedOcorrencias(entregaIds);
    await seedCotacoes(entregaIds, transportadoraIds);
    await seedAchievementsAndRewards(inserirFaltantes);
    await seedConciliacoes(userId);
    await seedNotifications(userId);
    await seedAuditAndLogs(userId);
    // Por último: o vocabulário de geo_blocking_rules.rule_type não está em nenhuma
    // migration do repo; se o banco recusar, o restante já entrou.
    await seedOcorrenciasCatalog();

    console.log(
      DRY_RUN
        ? "\n🧪 Dry-run concluído: nada foi gravado."
        : "\n✅ Seed concluído com sucesso!",
    );
    console.log(DRY_RUN ? "\n📊 Plano:" : "\n📊 Resumo:");
    for (const [tabela, r] of resumo) {
      console.log(
        DRY_RUN
          ? `   - ${tabela}: ${r.novos}`
          : `   - ${tabela}: ${r.novos} novo(s), ${r.existentes} já existia(m)`,
      );
    }
    if (DRY_RUN) return;
    if (usuariosCriados.includes("admin@loggiflow.com.br")) {
      const senha =
        SEED_PASSWORD === SENHA_PADRAO
          ? SENHA_PADRAO
          : "(valor de SEED_PASSWORD)";
      console.log(`\n🔐 Login admin: admin@loggiflow.com.br / ${senha}`);
    } else {
      console.log(
        "\n🔐 Login admin: admin@loggiflow.com.br (já existia — senha não alterada)",
      );
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("\n❌ Erro durante seed:", semSegredo(msg));
    console.error(
      "   Nada é desfeito: o que entrou antes do erro continua no banco. Corrija e reexecute.",
    );
    process.exit(1);
  }
}

main();
