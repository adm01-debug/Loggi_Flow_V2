/**
 * Destinos oferecidos na tela de 404 (etapa 182 do plano de UX).
 *
 * O 404 era um beco: "Ir para o Início" ou "Voltar". Quem chegava por um link
 * velho sabia o que queria (clientes, coletas, custos) mas nao sabia o endereco.
 * A lista abaixo alimenta a busca da tela; `termos` inclui apelidos para achar
 * a tela pelo nome que a pessoa usa, nao pelo nome da rota.
 */
export interface Destino404 {
  rotulo: string;
  caminho: string;
  termos: string[];
}

export const DESTINOS_404: Destino404[] = [
  { rotulo: "Início", caminho: "/", termos: ["home", "painel", "dashboard"] },
  { rotulo: "Envios", caminho: "/envios", termos: ["pedidos", "remessas", "expedicao"] },
  { rotulo: "Coletas", caminho: "/coletas", termos: ["pickup", "retirada", "coleta"] },
  {
    rotulo: "Central de Rastreamento",
    caminho: "/central-rastreamento",
    termos: ["entregas", "rastreio", "tracking", "trackeamento", "status"],
  },
  { rotulo: "Clientes", caminho: "/clientes", termos: ["cadastro", "empresas", "contatos"] },
  { rotulo: "Fornecedores", caminho: "/fornecedores", termos: ["cadastro", "empresas"] },
  { rotulo: "Transportadoras", caminho: "/transportadoras", termos: ["carriers", "frete", "cadastro"] },
  { rotulo: "Ocorrências", caminho: "/ocorrencias", termos: ["problemas", "sinistros", "alertas"] },
  { rotulo: "Despachos", caminho: "/despachos", termos: ["expedicao", "saida"] },
  { rotulo: "Dashboard de Cotações", caminho: "/dashboard-cotacoes", termos: ["cotacao", "orcamento", "frete"] },
  { rotulo: "Custos", caminho: "/custos", termos: ["financeiro", "despesas", "frete"] },
  { rotulo: "Relatórios", caminho: "/relatorios", termos: ["pdf", "exportar", "relatorio"] },
  { rotulo: "Configurações", caminho: "/configuracoes", termos: ["ajustes", "preferencias", "settings"] },
];

const MAXIMO_SEM_BUSCA = 6;

/**
 * Remove acento e caixa: "ocorrencias" precisa achar "Ocorrências", e
 * "Cotacoes" precisa achar "Dashboard de Cotações".
 */
function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Sem termo, devolve os mais usados (o topo da lista). Com termo, filtra por
 * rotulo ou apelido e mantem a ordem de uso como desempate.
 */
export function filtrarDestinos(termo: string): Destino404[] {
  const busca = normalizar(termo);
  if (!busca) return DESTINOS_404.slice(0, MAXIMO_SEM_BUSCA);
  return DESTINOS_404.filter(
    (destino) =>
      normalizar(destino.rotulo).includes(busca) ||
      destino.termos.some((apelido) => normalizar(apelido).includes(busca)),
  );
}
