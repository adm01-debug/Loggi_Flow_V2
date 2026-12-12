export const emptyForm = {
  razao_social: "",
  nome_fantasia: "",
  cnpj: "",
  endereco_completo: "",
  cidade: "",
  estado: "",
  cep: "",
  contato_nome: "",
  contato_email: "",
  contato_telefone: "",
  horario_entrega: "",
  restricoes_entrega: "",
  rte_customer_id: "",
  // Etapa 092: cobertura da Rodonaves conferida no cadastro.
  rodonaves_atende: "",
  rodonaves_unidade: "",
  cobertura_consultada_em: "",
};
export type FormState = typeof emptyForm;
