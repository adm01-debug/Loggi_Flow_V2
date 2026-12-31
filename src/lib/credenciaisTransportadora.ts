/**
 * Credenciais que cada integracao le do cadastro, por `codigo_integracao`. O nome
 * precisa ser exatamente este: a funcao do servidor procura a chave pelo nome, e
 * uma chave com outro nome fica gravada sem efeito. O contrato
 * `tests/contracts/credenciais-da-tela.spec.ts` compara com o servidor.
 */
export const CREDENCIAIS_POR_INTEGRACAO: Readonly<
  Record<string, readonly { chave: string; rotulo: string }[]>
> = {
  rodonaves: [
    { chave: "RODONAVES_USERNAME", rotulo: "Usuário" },
    { chave: "RODONAVES_PASSWORD", rotulo: "Senha" },
  ],
  lalamove: [
    { chave: "LALAMOVE_API_KEY", rotulo: "Chave da API" },
    { chave: "LALAMOVE_API_SECRET", rotulo: "Segredo da API" },
  ],
  melhor_envio: [{ chave: "MELHOR_ENVIO_TOKEN", rotulo: "Token" }],
  braspress: [
    { chave: "BRASPRESS_USER", rotulo: "Usuário" },
    { chave: "BRASPRESS_PASS", rotulo: "Senha" },
  ],
};
