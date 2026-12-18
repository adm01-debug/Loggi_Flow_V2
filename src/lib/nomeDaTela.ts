import { rotas } from "@/lib/routes";

/**
 * Rotas que podem dar nome a uma tela. A fonte e o registro de `routes.ts`
 * (etapa 005), e nao a sidebar: fora dela ficavam as 22 telas de administracao
 * e gamificacao (`/seguranca`, `/ranking`, ...) e as listas `/entregas` e
 * `/rastreamento`. Sem nome, o anuncio caia no titulo da aba — que numa SPA
 * ainda e o da tela anterior, entao o leitor de tela anunciava a tela errada.
 *
 * Endereco descontinuado fica de fora: quem cai nele e redirecionado, e o
 * destino e que anuncia. Padrao com parametro (`/envios/:id`) tambem: o
 * casamento por prefixo abaixo ja da a esses o nome da lista.
 */
const itens = rotas
  .filter((rota) => !rota.redirecionaPara && !rota.path.includes(":"))
  .map((rota) => ({ url: rota.path, title: rota.label }));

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
