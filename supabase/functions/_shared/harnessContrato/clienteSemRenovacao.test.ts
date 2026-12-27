/**
 * Funcao de borda nao renova sessao: usa a chave de servico, ou o token que veio no pedido.
 *
 * Sem `autoRefreshToken: false`, cada `createClient` liga um setInterval de 30 s que nunca termina.
 * O teste da funcao fica com um temporizador aberto, o portao do deploy (Deno 1.x) reprova, e nada
 * e publicado: aconteceu de 26 a 27/12/2026. O Deno 2 da CI nao acusa, entao a trava e pelo codigo.
 * Vale para toda funcao que entra no teste de contrato e para o que e comum a todas.
 */
import "./envDeTeste.ts";
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { CONTRATOS_DE_ENTRADA } from "./contratoDeEntrada.ts";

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

async function semAOpcao(arquivo: string): Promise<string[]> {
  const codigo = await Deno.readTextFile(new URL(arquivo, FUNCOES));
  return chamadasDeCliente(codigo).filter((c) => !/autoRefreshToken:\s*false/.test(c)).map(() => arquivo);
}

Deno.test("cliente do Supabase nas funcoes com contrato e nos modulos comuns nao renova sessao", async () => {
  const arquivos = [...new Set(CONTRATOS_DE_ENTRADA.map((c) => `${c.nome}/index.ts`))];
  for await (const e of Deno.readDir(new URL("_shared/", FUNCOES))) {
    if (e.isFile && e.name.endsWith(".ts") && !/[._]test\.ts$/.test(e.name)) arquivos.push(`_shared/${e.name}`);
  }
  assertEquals((await Promise.all(arquivos.map(semAOpcao))).flat(), []);
});

Deno.test("a leitura das chamadas enxerga varias linhas, tipo generico e parenteses dentro", () => {
  assertEquals(
    chamadasDeCliente('createClient<Database>(Deno.env.get("A")!,\n b, { auth: { autoRefreshToken: false } }); x.createClient(1); createClient(a, b)').map((c) => /autoRefreshToken/.test(c)),
    [true, false],
  );
});
