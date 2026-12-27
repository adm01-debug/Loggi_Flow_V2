/**
 * Convite, desativacao e reativacao de usuarios pelo administrador.
 *
 * So a API de administracao do Auth (service_role) convida e bane: do navegador
 * nada disso e possivel. Desativar e um `ban_duration` — nada e apagado e
 * `reativar` desfaz. O banimento barra login e renovacao da sessao; o token ja
 * emitido continua valendo ate expirar.
 *
 * Auth: `requireRole(req, ["admin"])` (inclui o segundo fator) e, alem disso, o
 * chamador precisa ser uma pessoa com a conta ativa.
 */
import {
  createClient,
  type SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2";
import { requireRole } from "../_shared/auth.ts";
import { log, redact } from "../_shared/logger.ts";
import { invokeFunction } from "../_shared/invokeFunction.ts";
import { checkRateLimitSafe } from "../_shared/rateLimiter.ts";
import { withContract } from "../_shared/contracts/withContract.ts";
import {
  comoJson,
  lerCorpoCru,
  validarCom,
} from "../_shared/contracts/parseBody.ts";
import { fail, ok } from "../_shared/contracts/respond.ts";
import { ContractFailure } from "../_shared/contracts/errors.ts";
import { origemDeReset } from "../send-password-reset/index.ts";
import { type Input, v1 as contratoDeEntrada } from "./contract.ts";

/** O Auth nao tem banimento sem prazo: cem anos fazem esse papel. */
const BANIMENTO = "876000h";
const POR_PAGINA = 1000;

interface Conta {
  id: string;
  banned_until?: string | null;
  email_confirmed_at?: string | null;
  invited_at?: string | null;
}

const desativada = (c: Conta) =>
  !!c.banned_until && Date.parse(c.banned_until) > Date.now();

async function buscarConta(
  admin: SupabaseClient,
  id: string,
): Promise<Conta | null> {
  const { data, error } = await admin.auth.admin.getUserById(id);
  if (error && error.status !== 404) throw error;
  return (data?.user as Conta | null) ?? null;
}

async function ehAdmin(admin: SupabaseClient, id: string): Promise<boolean> {
  const { data, error } = await admin.rpc("has_role", {
    _role: "admin",
    _user_id: id,
  });
  if (error) throw error;
  return data === true;
}

/** Admin que consegue entrar: e-mail confirmado (convite aceito) e sem banimento. */
async function existeOutroAdminAtivo(
  admin: SupabaseClient,
  alvoId: string,
): Promise<boolean> {
  const { data, error } = await admin
    .from("user_roles")
    .select("user_id")
    .eq("role", "admin")
    .neq("user_id", alvoId);
  if (error) throw error;
  for (const { user_id } of data ?? []) {
    const conta = await buscarConta(admin, user_id);
    if (conta && conta.email_confirmed_at && !desativada(conta)) return true;
  }
  return false;
}

async function banir(admin: SupabaseClient, id: string, duracao: string) {
  const { error } = await admin.auth.admin.updateUserById(id, {
    ban_duration: duracao,
  });
  if (error) throw error;
}

async function auditar(
  admin: SupabaseClient,
  autor: { sub?: string; email?: unknown },
  action: string,
  alvoId: string,
  dados: Record<string, unknown> = {},
) {
  const { error } = await admin.from("audit_logs").insert({
    action,
    table_name: "auth.users",
    record_id: alvoId,
    user_id: autor.sub,
    user_email: typeof autor.email === "string" ? autor.email : null,
    new_data: dados,
  });
  // A acao ja aconteceu: responder erro faria o admin repetir o que ja foi feito.
  if (error) {
    log.error("[gerenciar-usuarios] auditoria falhou", {
      action,
      erro: error.message,
    });
  }
}

async function listar(admin: SupabaseClient) {
  const usuarios = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: POR_PAGINA,
    });
    if (error) throw error;
    for (const conta of data.users as Conta[]) {
      usuarios.push({
        id: conta.id,
        desativado: desativada(conta),
        convitePendente: !!conta.invited_at && !conta.email_confirmed_at,
      });
    }
    if (data.users.length < POR_PAGINA) return { usuarios };
  }
}

/**
 * Cria a conta e manda o link pelo Resend (mesmo caminho do reset de senha).
 * Repetir o convite de quem ainda nao aceitou gera um link novo.
 */
async function convidar(
  admin: SupabaseClient,
  req: Request,
  autor: { sub?: string; email?: unknown },
  { email, nome, papel }: Extract<Input, { acao: "convidar" }>,
) {
  const limite = await checkRateLimitSafe(req, "gerenciar-usuarios", {
    maxRequests: 10,
    windowMs: 60000,
  });
  if (!limite.allowed) {
    throw new ContractFailure(
      "RATE_LIMITED",
      "Muitos convites seguidos. Tente novamente em alguns instantes.",
      [],
      60,
    );
  }

  const { data, error } = await admin.auth.admin.generateLink({
    type: "invite",
    email,
    options: {
      data: { full_name: nome },
      redirectTo: `${origemDeReset(req.headers.get("origin"))}/reset-password`,
    },
  });
  if (error) {
    if (
      error.code === "email_exists" ||
      /already been registered/i.test(error.message)
    ) {
      throw new ContractFailure(
        "CONFLICT",
        "Já existe uma conta com este e-mail.",
      );
    }
    throw error;
  }
  // O Auth gera o link mesmo para conta banida, mas depois o recusa no clique.
  if (desativada(data.user as Conta)) {
    throw new ContractFailure(
      "CONFLICT",
      "Esta conta está desativada. Reative antes de convidar de novo.",
    );
  }
  const userId = data.user!.id;

  // O gatilho `on_auth_user_created` ja deu `user`; grava o escolhido e tira o resto.
  const { error: erroPapel } = await admin
    .from("user_roles")
    .insert({ user_id: userId, role: papel });
  if (erroPapel && erroPapel.code !== "23505") throw erroPapel;
  const { error: erroLimpeza } = await admin
    .from("user_roles")
    .delete()
    .eq("user_id", userId)
    .neq("role", papel);
  if (erroLimpeza) throw erroLimpeza;

  await auditar(admin, autor, "usuario_convidado", userId, { papel });

  log.info(`[gerenciar-usuarios] convite para ${redact(email)}`);
  const envio = await invokeFunction(
    "resend-email",
    {
      to: email,
      subject: "Convite — Loggi Flow",
      html: `<p>Você foi convidado para o Loggi Flow.</p>
<p><a href="${data.properties!.action_link}">Clique aqui para definir sua senha</a>.</p>
<p>Se você não esperava este convite, ignore este e-mail.</p>`,
    },
    { timeoutMs: 8000 },
  );
  // `resend-email` responde 200 mesmo quando o Resend recusa: so o `id` prova o envio.
  if (!envio.ok || !(envio.data as { id?: string } | null)?.id) {
    throw new ContractFailure(
      "UPSTREAM_ERROR",
      "A conta foi criada, mas o e-mail do convite não saiu. Convide o mesmo e-mail de novo para reenviar.",
    );
  }
  return { userId };
}

async function desativar(
  admin: SupabaseClient,
  autor: { sub?: string; email?: unknown },
  userId: string,
) {
  if (userId === autor.sub) {
    throw new ContractFailure(
      "CONFLICT",
      "Você não pode desativar a própria conta.",
    );
  }
  if (!(await buscarConta(admin, userId))) {
    throw new ContractFailure("NOT_FOUND", "Usuário não encontrado.");
  }
  const alvoAdmin = await ehAdmin(admin, userId);
  await banir(admin, userId, BANIMENTO);
  // Quem chama e um admin ativo e nao pode ser o alvo, entao so sobra zero admin
  // se dois se desativarem ao mesmo tempo. Conferir depois de banir pega os dois.
  if (alvoAdmin && !(await existeOutroAdminAtivo(admin, userId))) {
    await banir(admin, userId, "none");
    throw new ContractFailure(
      "CONFLICT",
      "Este é o último administrador ativo e não pode ser desativado.",
    );
  }
  await auditar(admin, autor, "usuario_desativado", userId);
  return { userId };
}

export const handler = withContract(
  { name: "gerenciar-usuarios" },
  async (ctx) => {
    const { req } = ctx;
    const auth = await requireRole(req, ["admin"]);
    if (!auth.ok) {
      return fail(
        new ContractFailure(
          "UNAUTHORIZED",
          auth.status === 403
            ? "Apenas administradores podem gerenciar usuários."
            : "Sessão inválida ou sem o segundo fator.",
        ),
        req,
        ctx,
        auth.status,
      );
    }
    const corpo = validarCom<Input>(
      contratoDeEntrada,
      comoJson(await lerCorpoCru(req, { maxBytes: 4096 })),
    );

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    // Token de admin desativado continua valido ate expirar: sem isto ele se
    // reativaria. `service_role` nao tem `sub` e tambem nao passa.
    const autor = auth.claims.sub
      ? await buscarConta(admin, auth.claims.sub)
      : null;
    if (!autor || desativada(autor)) {
      return fail(
        new ContractFailure(
          "UNAUTHORIZED",
          "A ação exige um administrador com a conta ativa.",
        ),
        req,
        ctx,
        403,
      );
    }

    switch (corpo.acao) {
      case "listar":
        return ok(await listar(admin), req, ctx);
      case "convidar":
        return ok(await convidar(admin, req, auth.claims, corpo), req, ctx);
      case "desativar":
        return ok(await desativar(admin, auth.claims, corpo.userId), req, ctx);
      case "reativar": {
        if (!(await buscarConta(admin, corpo.userId))) {
          throw new ContractFailure("NOT_FOUND", "Usuário não encontrado.");
        }
        await banir(admin, corpo.userId, "none");
        await auditar(admin, auth.claims, "usuario_reativado", corpo.userId);
        return ok({ userId: corpo.userId }, req, ctx);
      }
    }
  },
);

if (import.meta.main) Deno.serve(handler);
