import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// A ficha lê a NF do fornecedor, mas os selects explícitos não a pediam: o dado
// era gravado na conferência e nunca aparecia.
const fonte = readFileSync(
  join(process.cwd(), "src/pages/Coletas.tsx"),
  "utf8",
);

describe("Coletas — colunas que a ficha exibe", () => {
  it("a lista e o link direto pedem a NF do fornecedor e o anexo", () => {
    expect(fonte.match(/nf_fornecedor, nf_anexo_url/g)).toHaveLength(2);
  });
});
