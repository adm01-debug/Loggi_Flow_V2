/**
 * Funcao de borda nao renova sessao: usa a chave de servico, ou o token que veio no pedido.
 *
 * Sem `autoRefreshToken: false`, cada `createClient` liga um setInterval de 30 s que nunca termina.
 * O teste da funcao fica com um temporizador aberto, o portao do deploy (Deno 1.x) reprova, e nada
 * e publicado: aconteceu de 26 a 27/12/2026. O Deno 2 da CI nao acusa, entao a trava e pelo codigo.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const FUNCOES = new URL("../../", import.meta.url);

/** Os textos de cada `createClient(...)`, do nome ate o parentese que fecha. */
export function chamadasDeCliente(codigo: string): string[] {
  const achadas: string[] = [];
  for (const m of codigo.matchAll(/(?<![\w.])createClient(?:<[^>(]*>)?\(/g)) {
    let i = m.index! + m[0].length;
    for (let abertos = 1; abertos > 0 && i < codigo.length; i++) {
      if (codigo[i] === "(") abertos++;
      else if (codigo[i] === ")") abertos--;
    }
    achadas.push(codigo.slice(m.index!, i));
  }
  return achadas;
}

async function semAOpcao(pasta: URL): Promise<string[]> {
  const achados: string[] = [];
  for await (const e of Deno.readDir(pasta)) {
    if (e.isDirectory) achados.push(...await semAOpcao(new URL(`${e.name}/`, pasta)));
    if (!e.isFile || !e.name.endsWith(".ts") || /[._]test\.ts$/.test(e.name)) continue;
    const arquivo = new URL(e.name, pasta);
    const chamadas = chamadasDeCliente(await Deno.readTextFile(arquivo));
    if (chamadas.some((c) => !/autoRefreshToken:\s*false/.test(c))) achados.push(arquivo.href.slice(FUNCOES.href.length));
  }
  return achados;
}

Deno.test("nenhuma funcao cria cliente do Supabase com renovacao automatica de sessao", async () => {
  assertEquals(await semAOpcao(FUNCOES), []);
});

Deno.test("a leitura das chamadas enxerga varias linhas, tipo generico e parenteses dentro", () => {
  assertEquals(
    chamadasDeCliente('createClient<Database>(Deno.env.get("A")!,\n b, { auth: { autoRefreshToken: false } }); x.createClient(1); createClient(a, b)').map((c) => /autoRefreshToken/.test(c)),
    [true, false],
  );
});
