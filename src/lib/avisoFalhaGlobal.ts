/**
 * Etapa 125: o aviso unico para falha que nenhum `onError` local pegou.
 *
 * Fica fora do `App.tsx` para ser testavel sem subir rotas, auth e provider.
 * Deduplicacao por 5 s: uma tela com tres consultas que quebram juntas nao
 * dispara tres avisos iguais.
 */
import { toast } from "sonner";
import { mensagemDeFalha } from "@/lib/mensagensErro";

const JANELA_AVISO_MS = 5_000;

export function criarAvisoFalhaGlobal(
  mostrar: (titulo: string, texto: string) => void = (titulo, texto) =>
    toast.error(titulo, { description: texto, duration: 8000 }),
  agora: () => number = () => Date.now(),
) {
  const ultimo = new Map<string, number>();
  return function avisar(acao: string, erro: unknown): void {
    const { titulo, explicacao, oQueFazer } = mensagemDeFalha(acao, erro);
    const chave = `${titulo}|${explicacao}`;
    const t = agora();
    const anterior = ultimo.get(chave);
    if (anterior !== undefined && t - anterior < JANELA_AVISO_MS) return;
    ultimo.set(chave, t);
    mostrar(titulo, `${explicacao} ${oQueFazer}`);
  };
}

export const avisarFalhaGlobal = criarAvisoFalhaGlobal();
