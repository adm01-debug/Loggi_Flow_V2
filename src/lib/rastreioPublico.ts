/** Mensagem da tela publica de rastreio quando a busca nao devolve entrega. */
export type AvisoRastreioPublico = {
  titulo: string;
  descricao: string;
  permiteNovaBusca: boolean;
};

/**
 * `habilitado` vem do RPC `is_public_tracking_enabled`. Enquanto nao se sabe (undefined),
 * mostra o aviso normal de codigo nao encontrado.
 */
export function avisoRastreioPublico(
  habilitado: boolean | undefined,
): AvisoRastreioPublico {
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
