// Handler real com um Auth/PostgREST de mentira no `fetch`: sem rede e sem banco.
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler } from "./index.ts";

Deno.env.set("ALLOWED_ORIGINS", "https://loggi.gift.app.br");
Deno.env.set("SUPABASE_URL", "https://teste.supabase.co");
Deno.env.set("SUPABASE_ANON_KEY", "anon-de-teste");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-de-teste");

const ADMIN = "00000000-0000-4000-8000-00000000000a";
const OUTRO_ADMIN = "00000000-0000-4000-8000-00000000000b";
const COMUM = "00000000-0000-4000-8000-00000000000c";
const NOVO = "00000000-0000-4000-8000-00000000000d";
const FUTURO = "2126-01-01T00:00:00Z";
const CONFIRMADO = "2026-01-01T00:00:00Z";

interface Cenario {
  banidos?: string[];
  admins?: string[];
  /** Admins que somem (banidos) depois do primeiro banimento: corrida. */
  banidoNaCorrida?: string;
  emailExiste?: boolean;
  envioFalha?: boolean;
  /** `resend-email` responde 200 sem `id`: o Resend recusou o envio. */
  envioSemId?: boolean;
}

interface Chamada {
  metodo: string;
  caminho: string;
  busca: URLSearchParams;
  corpo: any;
}

function backend(c: Cenario = {}) {
  const admins = c.admins ?? [ADMIN, OUTRO_ADMIN];
  const banidos = new Set(c.banidos ?? []);
  const chamadas: Chamada[] = [];
  const conta = (id: string) => ({
    id,
    email: `${id}@exemplo.com`,
    email_confirmed_at: id === NOVO ? null : CONFIRMADO,
    invited_at: id === NOVO ? CONFIRMADO : null,
    banned_until: banidos.has(id) ? FUTURO : null,
  });
  const json = (corpo: unknown, status = 200) =>
    new Response(JSON.stringify(corpo), {
      status,
      headers: { "content-type": "application/json", "content-range": "0-0/0" },
    });

  const original = globalThis.fetch;
  globalThis.fetch = (async (
    entrada: RequestInfo | URL,
    init?: RequestInit,
  ) => {
    const req = new Request(entrada, init);
    const url = new URL(req.url);
    const texto = await req.text();
    const corpo = texto ? JSON.parse(texto) : null;
    const metodo = req.method;
    const caminho = url.pathname;
    chamadas.push({ metodo, caminho, busca: url.searchParams, corpo });

    if (caminho === "/auth/v1/user") {
      const token = req.headers.get("authorization")!.split(" ")[1];
      const { sub } = JSON.parse(atob(token.split(".")[1]));
      return json(conta(sub));
    }
    if (caminho === "/rest/v1/rpc/exigir_aal2") return json(false);
    if (caminho === "/rest/v1/rpc/has_role") {
      return json(admins.includes(corpo._user_id));
    }
    if (caminho === "/auth/v1/admin/users") {
      return json({ users: [ADMIN, COMUM, NOVO].map(conta), aud: "" });
    }
    if (caminho.startsWith("/auth/v1/admin/users/")) {
      const id = caminho.split("/").pop()!;
      if (metodo === "PUT") {
        if (corpo.ban_duration === "none") banidos.delete(id);
        else {
          banidos.add(id);
          if (c.banidoNaCorrida) banidos.add(c.banidoNaCorrida);
        }
      }
      return json(conta(id));
    }
    if (caminho === "/auth/v1/admin/generate_link") {
      if (c.emailExiste) {
        return json(
          {
            code: 422,
            error_code: "email_exists",
            msg: "A user with this email address has already been registered",
          },
          422,
        );
      }
      return json({
        ...conta(NOVO),
        action_link: "https://teste.local/convite",
      });
    }
    if (caminho === "/rest/v1/user_roles" && metodo === "GET") {
      const fora = url.searchParams.get("user_id")!.replace("neq.", "");
      return json(
        admins.filter((a) => a !== fora).map((user_id) => ({ user_id })),
      );
    }
    if (caminho === "/functions/v1/resend-email") {
      if (c.envioFalha) return json({ error: "x" }, 500);
      return json(
        c.envioSemId ? { success: true } : { success: true, id: "email-1" },
      );
    }
    return json([]);
  }) as typeof fetch;

  return {
    chamadas,
    banidos,
    banimentos: () => chamadas.filter((x) => x.metodo === "PUT"),
    restaurar: () => {
      globalThis.fetch = original;
    },
  };
}

function token(sub: string, aal = "aal2") {
  const b64 = (o: unknown) =>
    btoa(JSON.stringify(o))
      .replace(/=+$/, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64({
    sub,
    role: "authenticated",
    aal,
    exp,
  })}.assinatura`;
}

async function chamar(
  corpo: Record<string, unknown>,
  cenario: Cenario = {},
  jwt = token(ADMIN),
) {
  const falso = backend(cenario);
  try {
    const res = await handler(
      new Request("https://teste.local/gerenciar-usuarios", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${jwt}`,
          "content-type": "application/json",
          origin: "https://loggi.gift.app.br",
        },
        body: JSON.stringify(corpo),
      }),
    );
    return { status: res.status, corpo: await res.json(), falso };
  } finally {
    falso.restaurar();
  }
}

const convite = {
  acao: "convidar",
  email: "Nova@Exemplo.com",
  nome: "Pessoa Nova",
  papel: "admin",
};

Deno.test("quem não é admin recebe 403 e nada acontece", async () => {
  const r = await chamar(
    { acao: "desativar", userId: OUTRO_ADMIN },
    {},
    token(COMUM),
  );
  assertEquals(r.status, 403);
  assertEquals(r.falso.banimentos().length, 0);
});

Deno.test("sessão sem o segundo fator recebe 401", async () => {
  const r = await chamar({ acao: "listar" }, {}, token(ADMIN, "aal1"));
  assertEquals(r.status, 401);
});

Deno.test(
  "admin desativado com token ainda válido não consegue se reativar",
  async () => {
    const r = await chamar(
      { acao: "reativar", userId: ADMIN },
      { banidos: [ADMIN] },
    );
    assertEquals(r.status, 403);
    assertEquals(r.falso.banimentos().length, 0);
  },
);

Deno.test("desativar bane a conta, audita e não apaga nada", async () => {
  const r = await chamar({ acao: "desativar", userId: COMUM });
  assertEquals(r.status, 200);
  assertEquals(
    r.falso.banimentos().map((x) => x.corpo),
    [{ ban_duration: "876000h" }],
  );
  assert(!r.falso.chamadas.some((x) => x.metodo === "DELETE"));
  const audit = r.falso.chamadas.find(
    (x) => x.caminho === "/rest/v1/audit_logs",
  );
  assertEquals(audit?.corpo.action, "usuario_desativado");
  assertEquals(audit?.corpo.user_id, ADMIN);
});

Deno.test("não desativa a própria conta", async () => {
  const r = await chamar({ acao: "desativar", userId: ADMIN });
  assertEquals(r.status, 409);
  assertEquals(r.falso.banimentos().length, 0);
});

// A corrida: enquanto ADMIN desativa OUTRO_ADMIN, o outro desativa o ADMIN.
Deno.test(
  "não deixa o sistema sem admin ativo: o banimento é desfeito",
  async () => {
    const r = await chamar(
      { acao: "desativar", userId: OUTRO_ADMIN },
      {
        banidoNaCorrida: ADMIN,
      },
    );
    assertEquals(r.status, 409);
    assertEquals(
      r.falso.banimentos().map((x) => x.corpo.ban_duration),
      ["876000h", "none"],
    );
    assert(!r.falso.banidos.has(OUTRO_ADMIN));
  },
);

Deno.test("admin com convite pendente não conta como admin ativo", async () => {
  const r = await chamar(
    { acao: "desativar", userId: OUTRO_ADMIN },
    {
      admins: [ADMIN, OUTRO_ADMIN, NOVO],
      banidoNaCorrida: ADMIN,
    },
  );
  assertEquals(r.status, 409);
});

Deno.test("desativa outro admin quando sobra um ativo", async () => {
  const r = await chamar({ acao: "desativar", userId: OUTRO_ADMIN });
  assertEquals(r.status, 200);
  assert(r.falso.banidos.has(OUTRO_ADMIN));
});

Deno.test("reativar tira o banimento", async () => {
  const r = await chamar(
    { acao: "reativar", userId: COMUM },
    { banidos: [COMUM] },
  );
  assertEquals(r.status, 200);
  assert(!r.falso.banidos.has(COMUM));
});

Deno.test("listar devolve só id e situação de cada conta", async () => {
  const r = await chamar({ acao: "listar" }, { banidos: [COMUM] });
  assertEquals(r.status, 200);
  assertEquals(r.corpo.data.usuarios, [
    { id: ADMIN, desativado: false, convitePendente: false },
    { id: COMUM, desativado: true, convitePendente: false },
    { id: NOVO, desativado: false, convitePendente: true },
  ]);
});

Deno.test("convidar cria o link, aplica o papel e manda o e-mail", async () => {
  const r = await chamar(convite);
  assertEquals(r.status, 200);
  const acha = (caminho: string, metodo = "POST") =>
    r.falso.chamadas.find((x) => x.caminho === caminho && x.metodo === metodo)!;

  const link = acha("/auth/v1/admin/generate_link");
  assertEquals(link.corpo.type, "invite");
  assertEquals(link.corpo.email, "nova@exemplo.com");
  assertEquals(link.corpo.data, { full_name: "Pessoa Nova" });
  assertEquals(
    link.busca.get("redirect_to"),
    "https://loggi.gift.app.br/reset-password",
  );
  assertEquals(acha("/rest/v1/user_roles").corpo, {
    user_id: NOVO,
    role: "admin",
  });
  assertEquals(
    acha("/rest/v1/user_roles", "DELETE").busca.get("role"),
    "neq.admin",
  );
  const email = acha("/functions/v1/resend-email").corpo;
  assertEquals(email.to, "nova@exemplo.com");
  const linkDoConvite = email.html.match(/href="([^"]+)"/);
  assert(linkDoConvite, "o e-mail de convite tem um link");
  assertEquals(new URL(linkDoConvite[1]).hostname, "teste.local");
});

Deno.test("e-mail que já tem conta vira 409 sem mexer no papel", async () => {
  const r = await chamar(convite, { emailExiste: true });
  assertEquals(r.status, 409);
  assert(!r.falso.chamadas.some((x) => x.caminho === "/rest/v1/user_roles"));
});

Deno.test("falha no envio do convite é avisada ao admin", async () => {
  const r = await chamar(convite, { envioFalha: true });
  assertEquals(r.status, 502);
  assert(r.corpo.message.includes("reenviar"));
});

Deno.test("recusa do Resend com resposta 200 não vira sucesso", async () => {
  const r = await chamar(convite, { envioSemId: true });
  assertEquals(r.status, 502);
  assert(r.corpo.message.includes("reenviar"));
});

Deno.test("não reconvida conta desativada nem mexe no papel dela", async () => {
  const r = await chamar(convite, { banidos: [NOVO] });
  assertEquals(r.status, 409);
  assert(r.corpo.message.includes("Reative"));
  assert(
    !r.falso.chamadas.some(
      (x) =>
        x.caminho === "/rest/v1/user_roles" ||
        x.caminho === "/functions/v1/resend-email",
    ),
  );
});
