// Infraestrutura comum dos seeders: conexao com o banco, insercao idempotente e
// resumo por tabela. Separado de seed-database.ts (max-lines 400).
import type { SupabaseClient } from "@supabase/supabase-js";
import { SENHA_PADRAO } from "./seed-fixtures";

export type Row = Record<string, unknown>;
const SEED_PASSWORD = process.env.SEED_PASSWORD || SENHA_PADRAO;

export let clienteSeed: SupabaseClient | null = null;
let modoDryRun = false;
export function definirClienteSeed(
  c: SupabaseClient | null,
  dryRun: boolean,
): void {
  clienteSeed = c;
  modoDryRun = dryRun;
}
export function db(): SupabaseClient {
  if (!clienteSeed) throw new Error("dry-run nao acessa o banco");
  return clienteSeed;
}

export const resumo = new Map<string, { novos: number; existentes: number }>();
export function registrar(
  tabela: string,
  novos: number,
  existentes: number,
): void {
  const r = resumo.get(tabela) ?? { novos: 0, existentes: 0 };
  resumo.set(tabela, {
    novos: r.novos + novos,
    existentes: r.existentes + existentes,
  });
}

/**
 * Insere só as linhas cuja `chave` ainda não existe e devolve, na ordem de `rows`,
 * o valor de `idCol` de cada uma (nova ou já existente). Não depende de UNIQUE no
 * banco e nunca altera linha existente.
 */
export async function inserirFaltantes(
  tabela: string,
  chave: string[],
  rows: Row[],
  idCol = "id",
): Promise<string[]> {
  if (modoDryRun) {
    console.log(
      `  [dry-run] ${tabela}: ${rows.length} linha(s), chave (${chave.join(", ")})`,
    );
    registrar(tabela, rows.length, 0);
    return rows.map((_, i) => `dry-run-${tabela}-${i + 1}`);
  }
  const assinatura = (r: Row) => JSON.stringify(chave.map((k) => String(r[k])));
  const colunas = [...new Set([idCol, ...chave])].join(",");

  let consulta = db().from(tabela).select(colunas);
  for (const k of chave) {
    consulta = consulta.in(k, [...new Set(rows.map((r) => r[k]))]);
  }
  const { data: existentes, error: selErr } = await consulta;
  if (selErr) throw new Error(`${tabela} (consulta): ${selErr.message}`);

  const ids = new Map<string, string>();
  for (const e of (existentes ?? []) as unknown as Row[]) {
    if (!ids.has(assinatura(e))) ids.set(assinatura(e), String(e[idCol]));
  }
  const novos = rows.filter((r) => !ids.has(assinatura(r)));
  if (novos.length > 0) {
    const { data: inseridos, error: insErr } = await db()
      .from(tabela)
      .insert(novos)
      .select(colunas);
    if (insErr) throw new Error(`${tabela} (insert): ${insErr.message}`);
    for (const r of (inseridos ?? []) as unknown as Row[]) {
      ids.set(assinatura(r), String(r[idCol]));
    }
  }
  registrar(tabela, novos.length, rows.length - novos.length);
  return rows.map((r) => {
    const id = ids.get(assinatura(r));
    if (id === undefined) {
      throw new Error(
        `${tabela}: o banco não devolveu a linha ${assinatura(r)}`,
      );
    }
    return id;
  });
}

/** Upsert das tabelas por usuário de seed, onde a linha já nasce por trigger no signup. */
export async function upsertRows(
  tabela: string,
  onConflict: string,
  rows: Row[],
): Promise<void> {
  registrar(tabela, rows.length, 0);
  if (modoDryRun) {
    console.log(
      `  [dry-run] ${tabela}: ${rows.length} linha(s), upsert por (${onConflict})`,
    );
    return;
  }
  const { error } = await db().from(tabela).upsert(rows, { onConflict });
  if (error) throw new Error(`${tabela} (upsert): ${error.message}`);
}

// E-mail → id de todos os usuários do Auth (todas as páginas, uma vez só).
let usuariosPorEmail: Map<string, string> | null = null;
export const usuariosCriados: string[] = [];

export async function carregarUsuarios(): Promise<Map<string, string>> {
  if (usuariosPorEmail) return usuariosPorEmail;
  const mapa = new Map<string, string>();
  const perPage = 200;
  for (let page = 1; page <= 500; page++) {
    const { data, error } = await db().auth.admin.listUsers({ page, perPage });
    if (error) throw new Error(`auth (listar usuários): ${error.message}`);
    for (const u of data.users) {
      if (u.email) mapa.set(u.email.toLowerCase(), u.id);
    }
    if (data.users.length === 0) break;
  }
  usuariosPorEmail = mapa;
  return mapa;
}

export async function garantirUsuario(
  email: string,
  fullName: string,
): Promise<string> {
  if (modoDryRun) {
    console.log(`  [dry-run] auth.users: ${email} (cria se não existir)`);
    return `dry-run-user-${email}`;
  }
  const usuarios = await carregarUsuarios();
  const existente = usuarios.get(email);
  if (existente) return existente;

  const { data, error } = await db().auth.admin.createUser({
    email,
    password: SEED_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error || !data.user) {
    throw new Error(
      `auth (criar ${email}): ${error?.message ?? "resposta sem usuário"}`,
    );
  }
  usuarios.set(email, data.user.id);
  usuariosCriados.push(email);
  return data.user.id;
}
