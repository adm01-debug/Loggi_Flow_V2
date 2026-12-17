// Etapa 104: nenhuma funcao nasce sem contrato. Compara o que existe em disco
// com o registro usado pelo harness (088/103); funcao nova sem entrada aqui
// fica sem os casos comuns e sem o envelope de erro, e o teste avisa.
import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { HANDLERS } from "./registroHandlers.ts";

const AQUI = new URL(".", import.meta.url).pathname;
const FUNCOES = AQUI.replace(/\/_shared\/harnessContrato\/$/, "/");

/** Pastas de funcao: cada diretorio com `index.ts`, fora de `_shared`. */
export async function funcoesEmDisco(): Promise<string[]> {
  const nomes: string[] = [];
  for await (const entrada of Deno.readDir(FUNCOES)) {
    if (!entrada.isDirectory || entrada.name.startsWith("_")) continue;
    try {
      await Deno.stat(`${FUNCOES}${entrada.name}/index.ts`);
      nomes.push(entrada.name);
    } catch {
      // Diretorio auxiliar sem index.ts nao e funcao.
    }
  }
  return nomes.sort();
}

Deno.test("toda pasta de funcao esta no registro do harness", async () => {
  const disco = await funcoesEmDisco();
  const registro = new Set(HANDLERS.map((h) => h.nome));
  const faltando = disco.filter((n) => !registro.has(n));
  assertEquals(
    faltando,
    [],
    `funcao sem entrada em registroHandlers.ts: ${faltando.join(", ")}`,
  );
});

Deno.test("o registro nao aponta para funcao inexistente", async () => {
  const disco = new Set(await funcoesEmDisco());
  const fantasmas = HANDLERS.map((h) => h.nome).filter((n) => !disco.has(n));
  assertEquals(fantasmas, [], `registro cita funcao que nao existe: ${fantasmas.join(", ")}`);
});

Deno.test("toda funcao registrada expoe uma chamada utilizavel", () => {
  for (const h of HANDLERS) {
    assert(typeof h.handler === "function", `${h.nome} sem handler invocavel`);
  }
});

Deno.test("todo arquivo index.ts de funcao compila como modulo unico (exporta handler)", async () => {
  const disco = await funcoesEmDisco();
  const semHandler: string[] = [];
  for (const nome of disco) {
    const fonte = await Deno.readTextFile(`${FUNCOES}${nome}/index.ts`);
    if (!/export (const|async function|function) handler/.test(fonte)) {
      semHandler.push(nome);
    }
  }
  assertEquals(
    semHandler,
    [],
    `funcao sem \`export handler\` (nao pode ser testada sem rede): ${semHandler.join(", ")}`,
  );
});
