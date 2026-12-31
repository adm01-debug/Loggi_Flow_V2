/**
 * E107 — a credencial que a tela salva passa a valer no rastreio.
 *
 * Antes: Configuracoes de Frete gravava a credencial cifrada em
 * `transportadoras.credentials_cifradas`, mas as edges so olhavam
 * `Deno.env` — salvar na tela nao mudava nada, e a ficha pedia exatamente
 * "rastreio usando o que foi salvo".
 *
 * Ordem: o que esta gravado na transportadora vence; o `Deno.env` fica como
 * reserva para quem nunca salvou nada pela tela. Assim nada que hoje funciona
 * (segredo de ambiente) quebra, e quem salvar pela tela passa a mandar.
 */
import { chavesDaTela } from "./carrierCredentials.ts";
import { isSecretConfigured } from "./secretConfig.ts";

// `Cliente` descreve o que este modulo usa do cliente Supabase, e nao o
// cliente inteiro: assim o `createClient` das edges (tipado por versao) passa
// sem conversao, e os testes de mesa passam um objeto de mentira.
type Cliente = {
  rpc: (
    nome: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: unknown }>;
  // O builder do postgrest muda de tipo a cada passo; aqui so interessa que a
  // cadeia termine num `maybeSingle`.
  // deno-lint-ignore no-explicit-any
  from: (tabela: string) => any;
};

export interface OrigemDaCredencial {
  valor: string | null;
  /** De onde veio — vai para o log da chamada, nunca para a resposta ao cliente. */
  origem: "banco" | "ambiente" | "ausente";
}

/**
 * Valor de uma credencial de transportadora, ja resolvido. Nunca logue
 * `valor`: o retorno existe para virar cabecalho de chamada ao parceiro.
 */
export async function credencialDaTransportadora(
  supabase: Cliente,
  transportadoraId: string | null | undefined,
  chaveDeAmbiente: string,
): Promise<OrigemDaCredencial> {
  if (transportadoraId) {
    const { data, error } = await supabase.rpc(
      "transportadora_credencial_para_servidor",
      {
        p_transportadora_id: transportadoraId,
        p_chave: chaveDeAmbiente,
      },
    );
    // Banco fora ou funcao ausente nao pode derrubar o rastreio: cai na reserva.
    if (!error && typeof data === "string" && isSecretConfigured(data)) {
      return { valor: data, origem: "banco" };
    }
  }

  const doAmbiente = Deno.env.get(chaveDeAmbiente);
  if (isSecretConfigured(doAmbiente)) {
    return { valor: doAmbiente as string, origem: "ambiente" };
  }
  return { valor: null, origem: "ausente" };
}

/**
 * Id da transportadora a partir do slug do gateway (`rodonaves`, `lalamove`...).
 * `codigo_integracao` e unico e e o vinculo oficial com o slug. O gateway escreve
 * `melhor-envio` e o banco guarda `melhor_envio`: o hifen vira sublinhado aqui. Devolve null
 * quando nao ha linha — e ai a credencial vem do `Deno.env`, como antes.
 */
export async function idDaTransportadoraPorSlug(
  supabase: Cliente,
  slug: string | null | undefined,
): Promise<string | null> {
  const limpo = String(slug ?? "").trim().toLowerCase().replaceAll("-", "_");
  if (!limpo) return null;
  const { data, error } = await supabase
    .from("transportadoras")
    .select("id")
    .eq("codigo_integracao", limpo)
    .is("deleted_at", null)
    .maybeSingle();
  if (error || !data) return null;
  const id = (data as { id?: unknown }).id;
  return typeof id === "string" && id ? id : null;
}

/**
 * Resolve pelo slug: descobre a linha da transportadora e busca a credencial
 * dela (banco primeiro, ambiente depois).
 */
export async function credencialDoSlug(
  supabase: Cliente,
  slug: string,
  chaveDeAmbiente: string,
): Promise<OrigemDaCredencial> {
  const id = await idDaTransportadoraPorSlug(supabase, slug);
  if (!id) {
    const doAmbiente = Deno.env.get(chaveDeAmbiente);
    return isSecretConfigured(doAmbiente)
      ? { valor: doAmbiente as string, origem: "ambiente" }
      : { valor: null, origem: "ausente" };
  }
  return credencialDaTransportadora(supabase, id, chaveDeAmbiente);
}

/** Atalho para quando so o valor importa (e o `null` decide o erro). */
export async function valorDaCredencial(
  supabase: Cliente,
  transportadoraId: string | null | undefined,
  chaveDeAmbiente: string,
): Promise<string | null> {
  const achado = await credencialDaTransportadora(
    supabase,
    transportadoraId,
    chaveDeAmbiente,
  );
  return achado.valor;
}

/**
 * So o que foi salvo na tela para esta transportadora, por nome de chave. Quem
 * decide "configurado" ou monta a chamada sobrepoe isto ao `Deno.env`. Banco
 * fora do ar devolve vazio e o ambiente continua valendo.
 */
export async function credenciaisDaTela(
  supabase: Cliente,
  slug: string,
): Promise<Record<string, string>> {
  const chaves = chavesDaTela(slug);
  if (chaves.length === 0) return {};
  const id = await idDaTransportadoraPorSlug(supabase, slug);
  if (!id) return {};
  const pares = await Promise.all(
    chaves.map(async (chave) => {
      const { data, error } = await supabase.rpc(
        "transportadora_credencial_para_servidor",
        { p_transportadora_id: id, p_chave: chave },
      );
      return !error && typeof data === "string" && isSecretConfigured(data)
        ? [chave, data] as const
        : null;
    }),
  );
  return Object.fromEntries(pares.filter((par) => par !== null));
}
