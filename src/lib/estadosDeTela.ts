/**
 * Etapa 130 do PLANO_UX_NAVEGACAO_200_ETAPAS: cada tela principal tem quatro
 * estados previsiveis — carregando, vazio, erro e cheio. A regra fica aqui, uma
 * vez, para as telas nao divergirem em qual estado mostrar primeiro.
 */
export type EstadoDeTela = "carregando" | "erro" | "vazio" | "cheio";

export function estadoDaTela({
  isLoading,
  isError,
  temItens,
}: {
  isLoading: boolean;
  isError: boolean;
  temItens: boolean;
}): EstadoDeTela {
  // Espera de verdade vem antes do erro: com dados antigos na tela e uma
  // recarga em andamento, mostrar o erro esconderia conteudo valido.
  if (isLoading) return "carregando";
  // Recarga que falhou nao apaga o que ja estava na tela.
  if (isError && !temItens) return "erro";
  if (!temItens) return "vazio";
  return "cheio";
}
