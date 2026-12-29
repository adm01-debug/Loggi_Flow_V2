/** Mensagem da tela publica de rastreio quando a busca nao devolve entrega. */
export type AvisoRastreioPublico = {
  titulo: string;
  descricao: string;
  permiteNovaBusca: boolean;
};

/**
 * `habilitado` vem do RPC `is_public_tracking_enabled`. Enquanto nao se sabe (undefined),
 * mostra o aviso normal de codigo nao encontrado.
 *
 * E050 / UI-RastreamentoPublico-01: `falhouCarregar` separa "a consulta deu erro"
 * de "nao achei esse codigo". Antes, uma queda de rede caira no mesmo "Código não
 * encontrado" e o cliente achava que tinha digitado errado.
 */
export function avisoRastreioPublico(
  habilitado: boolean | undefined,
  falhouCarregar = false,
): AvisoRastreioPublico {
  if (falhouCarregar) {
    return {
      titulo: "Não foi possível consultar agora",
      descricao:
        "Tivemos uma falha ao buscar sua entrega. Tente de novo em alguns instantes.",
      permiteNovaBusca: true,
    };
  }
  if (habilitado === false) {
    return {
      titulo: "Consulta pública desativada",
      descricao:
        "O acompanhamento online está temporariamente indisponível. Fale com quem enviou sua entrega.",
      permiteNovaBusca: false,
    };
  }
  return {
    titulo: "Código não encontrado",
    descricao:
      "Verifique o número da NF ou código de rastreio e tente novamente.",
    permiteNovaBusca: true,
  };
}
