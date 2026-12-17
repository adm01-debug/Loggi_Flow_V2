import { fileURLToPath } from "node:url";
import path from "node:path";
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
const alvo = path.join(raiz, "supabase/functions/_shared/contracts");
export default function () {
  return {
    name: "forca-resolucao-fora-do-vitest",
    enforce: "pre" as const,
    resolveId(source: string, importer?: string) {
      if (!importer || !source.startsWith(".")) return null;
      const destino = path.resolve(path.dirname(importer), source);
      if (destino.startsWith(alvo)) return destino;
      return null;
    },
  };
}