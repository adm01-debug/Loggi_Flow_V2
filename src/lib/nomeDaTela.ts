import { menuSections } from "@/components/layout/menuSections";

/** Itens do menu, em ordem, para casar rotas com o nome que o usuario ve. */
const itens = menuSections.flatMap((secao) => secao.items);

/**
 * Etapa 121: nome da tela para o leitor de tela anunciar ("Navegou para
 * Clientes"). Casamento exato, depois por prefixo — `/envios/123` herda o nome
 * de `/envios`. Devolve `null` quando a rota nao esta no menu.
 */
export function nomeDaTela(rota: string): string | null {
  const semParametros = rota.split("?")[0];
  const semBarras = semParametros.endsWith("/")
    ? semParametros.slice(0, semParametros.length - 1)
    : semParametros;
  const caminho = semBarras || "/";
  const exato = itens.find((item) => item.url === caminho);
  if (exato) return exato.title;

  const porPrefixo = itens
    .filter((item) => item.url !== "/" && caminho.startsWith(`${item.url}/`))
    .sort((a, b) => b.url.length - a.url.length)[0];
  return porPrefixo?.title ?? null;
}
