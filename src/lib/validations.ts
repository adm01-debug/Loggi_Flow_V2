import { createElement, type ReactElement } from "react";
import { z } from "zod";

/** O que `mensagemDeValidacao` devolve quando pedem os rotulos na tela. */
type ValidacaoJsx = ReactElement;

export interface ErroDeValidacao {
  message: string | ValidacaoJsx;
}

// Validadores comuns
const cnpjRegex = /^\d{14}$|^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/;
const phoneRegex = /^\(?\d{2}\)?[\s.-]?\d{4,5}[\s.-]?\d{4}$/;
const cepRegex = /^\d{5}-?\d{3}$/;

// Função para validar dígitos verificadores do CNPJ
export function validateCNPJDigits(cnpj: string): boolean {
  const numbers = cnpj.replace(/\D/g, "");

  if (numbers.length !== 14) return false;

  // Check for known invalid patterns
  if (/^(\d)\1+$/.test(numbers)) return false;

  // Calculate first check digit
  let sum = 0;
  let weight = 5;
  for (let i = 0; i < 12; i++) {
    sum += parseInt(numbers[i]) * weight;
    weight = weight === 2 ? 9 : weight - 1;
  }
  let remainder = sum % 11;
  const digit1 = remainder < 2 ? 0 : 11 - remainder;

  if (parseInt(numbers[12]) !== digit1) return false;

  // Calculate second check digit
  sum = 0;
  weight = 6;
  for (let i = 0; i < 13; i++) {
    sum += parseInt(numbers[i]) * weight;
    weight = weight === 2 ? 9 : weight - 1;
  }
  remainder = sum % 11;
  const digit2 = remainder < 2 ? 0 : 11 - remainder;

  return parseInt(numbers[13]) === digit2;
}

// Custom CNPJ validation with digit verification
export const cnpjSchema = z.string().refine(
  (val) => {
    if (!val || val === "") return true; // Allow empty
    const formatted = val.replace(/\D/g, "");
    if (formatted.length !== 14) return false;
    return validateCNPJDigits(formatted);
  },
  { message: "CNPJ inválido - dígitos verificadores incorretos" },
);

// Schema para Cliente
export const clienteSchema = z.object({
  razao_social: z
    .string()
    .min(3, "Razão social deve ter no mínimo 3 caracteres"),
  nome_fantasia: z.string().optional(),
  cnpj: cnpjSchema.optional().or(z.literal("")),
  endereco_completo: z
    .string()
    .min(10, "Endereço deve ter no mínimo 10 caracteres"),
  cidade: z.string().optional(),
  estado: z
    .string()
    .length(2, "UF deve ter 2 caracteres")
    .optional()
    .or(z.literal("")),
  cep: z.string().regex(cepRegex, "CEP inválido").optional().or(z.literal("")),
  contato_nome: z.string().optional(),
  contato_email: z
    .string()
    .email("Email inválido")
    .optional()
    .or(z.literal("")),
  contato_telefone: z
    .string()
    .regex(phoneRegex, "Telefone inválido")
    .optional()
    .or(z.literal("")),
  horario_entrega: z.string().optional(),
  restricoes_entrega: z.string().optional(),
});

// Schema para Fornecedor
export const fornecedorSchema = z.object({
  razao_social: z
    .string()
    .min(3, "Razão social deve ter no mínimo 3 caracteres"),
  nome_fantasia: z.string().optional(),
  cnpj: cnpjSchema.optional().or(z.literal("")),
  endereco_completo: z
    .string()
    .min(10, "Endereço deve ter no mínimo 10 caracteres"),
  cidade: z.string().optional(),
  estado: z
    .string()
    .length(2, "UF deve ter 2 caracteres")
    .optional()
    .or(z.literal("")),
  cep: z.string().regex(cepRegex, "CEP inválido").optional().or(z.literal("")),
  contato_nome: z.string().optional(),
  contato_email: z
    .string()
    .email("Email inválido")
    .optional()
    .or(z.literal("")),
  contato_telefone: z
    .string()
    .regex(phoneRegex, "Telefone inválido")
    .optional()
    .or(z.literal("")),
});

// Schema para Transportadora
export const transportadoraSchema = z.object({
  nome: z.string().min(2, "Nome deve ter no mínimo 2 caracteres"),
  cnpj: cnpjSchema.optional().or(z.literal("")),
  endereco: z.string().optional(),
  cidade: z.string().optional(),
  uf: z
    .string()
    .length(2, "UF deve ter 2 caracteres")
    .optional()
    .or(z.literal("")),
  cep: z.string().regex(cepRegex, "CEP inválido").optional().or(z.literal("")),
  telefone: z
    .string()
    .regex(phoneRegex, "Telefone inválido")
    .optional()
    .or(z.literal("")),
  email: z.string().email("Email inválido").optional().or(z.literal("")),
  website: z.string().url("URL inválida").optional().or(z.literal("")),
  prazo_medio_dias: z.number().min(0).optional(),
  avaliacao: z.number().min(0).max(5).optional(),
  ativa: z.boolean().default(true),
});

// Schema do cadastro de Transportadoras (tela Transportadoras.tsx). O
// `transportadoraSchema` acima nasceu com nomes de campo que a tela nunca teve
// (`nome`, `endereco`, `uf`, `telefone`, `website`), entao nenhum formulario o
// conseguia usar. Este espelha os campos reais do formulario; nota e prazo
// ficam de fora porque a tela normaliza e limita os dois antes de gravar.
export const transportadoraCadastroSchema = z.object({
  razao_social: z
    .string()
    .min(3, "Razão social deve ter no mínimo 3 caracteres"),
  nome_fantasia: z
    .string()
    .min(2, "Nome fantasia deve ter no mínimo 2 caracteres"),
  cnpj: cnpjSchema.optional().or(z.literal("")),
  contato_comercial: z.string().optional(),
  email_comercial: z
    .string()
    .email("Email inválido")
    .optional()
    .or(z.literal("")),
  whatsapp_operacional: z
    .string()
    .regex(phoneRegex, "Telefone inválido")
    .optional()
    .or(z.literal("")),
  url_rastreamento: z.string().url("URL inválida").optional().or(z.literal("")),
  observacoes: z.string().optional(),
});

// Schema para Coleta
export const coletaSchema = z.object({
  // A mensagem tambem vale para o campo ausente: em Zod 4 o `.uuid(msg)` so
  // cobre string invalida, e undefined saia com o texto tecnico do Zod.
  fornecedor_id: z
    .string({ error: "Selecione um fornecedor" })
    .uuid("Selecione um fornecedor"),
  endereco_coleta: z
    .string()
    .min(10, "Endereço deve ter no mínimo 10 caracteres"),
  observacoes: z.string().optional(),
  tipo_coleta: z.enum(["lalamove", "transportadora"]),
  transportadora_id: z.string().uuid().optional(),
});

// Schema para Entrega
export const entregaSchema = z.object({
  cliente_id: z.string().uuid("Selecione um cliente").optional(),
  endereco_entrega: z
    .string()
    .min(10, "Endereço deve ter no mínimo 10 caracteres"),
  transportadora_id: z.string().uuid().optional(),
  tipo_frete: z.enum(["cif", "fob", "cortesia"]),
  previsao_entrega: z.string().optional(),
  observacoes: z.string().optional(),
});

// Schema para Ocorrência
export const ocorrenciaSchema = z.object({
  tipo_ocorrencia: z.string().min(1, "Selecione um tipo"),
  descricao: z.string().optional(),
  acao_tomada: z.string().optional(),
  coleta_id: z.string().uuid().optional(),
  entrega_id: z.string().uuid().optional(),
});

// Schema para Frete Interno
export const freteInternoSchema = z.object({
  origem: z.string().min(3, "Origem deve ter no mínimo 3 caracteres"),
  destino: z.string().min(3, "Destino deve ter no mínimo 3 caracteres"),
  motorista: z.string().optional(),
  quantidade_itens: z.number().min(1, "Mínimo 1 item"),
  previsao_entrega: z.string().optional(),
  xp_reward: z.number().min(0).default(50),
  observacoes: z.string().optional(),
});

// Types derivados dos schemas
export type ClienteForm = z.infer<typeof clienteSchema>;
export type FornecedorForm = z.infer<typeof fornecedorSchema>;
export type TransportadoraForm = z.infer<typeof transportadoraSchema>;
export type TransportadoraCadastroForm = z.infer<
  typeof transportadoraCadastroSchema
>;
export type ColetaForm = z.infer<typeof coletaSchema>;
export type EntregaForm = z.infer<typeof entregaSchema>;
export type OcorrenciaForm = z.infer<typeof ocorrenciaSchema>;
export type FreteInternoForm = z.infer<typeof freteInternoSchema>;

// Helper para validar e retornar erros
export function validateForm<T>(
  schema: z.ZodSchema<T>,
  data: unknown,
):
  | { success: true; data: T }
  | { success: false; errors: Record<string, string> } {
  const result = schema.safeParse(data);

  if (result.success) {
    return { success: true, data: result.data };
  }

  const errors: Record<string, string> = {};
  result.error.issues.forEach((err) => {
    if (err.path.length > 0) {
      errors[err.path[0].toString()] = err.message;
    }
  });

  // Erro sem caminho de campo (entrada que nem e objeto) devolvia `{}`: o
  // formulario recusava o envio e nao mostrava mensagem nenhuma — o usuario
  // ficava sem saber o que corrigir. Agora sobra ao menos a mensagem geral.
  if (Object.keys(errors).length === 0) {
    errors._geral = result.error.issues[0]?.message ?? "Dados invalidos";
  }

  return { success: false, errors };
}

// Os formatadores/mascaras (CNPJ, CPF, telefone, CEP) vivem em
// src/lib/formatters.ts (etapa 141: fonte unica). Aqui so validacao.

// Helper para validar email
export function isValidEmail(email: string): boolean {
  if (!email || email.trim() === "") return true; // empty is ok (optional)
  // Varredura linear: a regex anterior (/^[^\s@]+@[^\s@]+\.[^\s@]+$/) tinha
  // backtracking super-linear e podia travar a UI com texto longo.
  const valor = email.trim();
  if (/\s/.test(valor)) return false;
  const arroba = valor.indexOf("@");
  if (arroba <= 0 || arroba !== valor.lastIndexOf("@")) return false;
  const dominio = valor.slice(arroba + 1);
  const ponto = dominio.indexOf(".");
  return ponto > 0 && ponto < dominio.length - 1;
}

// Helper para validar telefone
export function isValidPhone(phone: string): boolean {
  if (!phone || phone.trim() === "") return true;
  const numbers = phone.replace(/\D/g, "");
  return numbers.length >= 10 && numbers.length <= 11;
}

/** Rotulo de cada campo dos cadastros, para a mensagem ficar legivel ao operador. */
const rotuloDoCampo: Record<string, string> = {
  razao_social: "Razão social",
  nome_fantasia: "Nome fantasia",
  cnpj: "CNPJ",
  endereco_completo: "Endereço",
  cidade: "Cidade",
  estado: "UF",
  cep: "CEP",
  contato_nome: "Contato",
  contato_email: "E-mail",
  contato_telefone: "Telefone",
  origem: "Origem",
  destino: "Destino",
  motorista: "Motorista",
  quantidade_itens: "Quantidade de itens",
  previsao_entrega: "Previsão de entrega",
  observacoes: "Observações",
  cliente_id: "Cliente",
  endereco_entrega: "Endereço de entrega",
  transportadora_id: "Transportadora",
  tipo_frete: "Tipo de frete",
  contato_comercial: "Contato comercial",
  email_comercial: "Email comercial",
  whatsapp_operacional: "WhatsApp",
  url_rastreamento: "URL de rastreamento",
  tipo_ocorrencia: "Tipo de ocorrência",
  acao_tomada: "Ação tomada",
};

/**
 * Junta os erros de `validateForm` numa frase unica para o `FormErrorAlert` do
 * dialogo de cadastro. Os schemas acima existiam desde o inicio e nenhum
 * formulario os chamava: as telas so conferiam se dois campos estavam vazios, e
 * CNPJ com digito errado ou e-mail invalido entravam no banco.
 */
export function mensagemDeValidacao(
  errors: Record<string, string>,
): string;
export function mensagemDeValidacao(
  errors: Record<string, string>,
  rotulosNaTela: true,
): ValidacaoJsx;
export function mensagemDeValidacao(
  errors: Record<string, string>,
  rotulosNaTela?: false,
): string;
export function mensagemDeValidacao(
  errors: Record<string, string>,
  rotulosNaTela = false,
): string | ValidacaoJsx {
  const entradas = Object.entries(errors);
  const rotulo = (campo: string, mensagem: string) =>
    campo === "_geral"
      ? mensagem
      : `${rotuloDoCampo[campo] ?? campo}: ${mensagem}`;
  if (!rotulosNaTela) {
    return entradas
      .map(([campo, mensagem]) => rotulo(campo, mensagem))
      .join(" \u00b7 ");
  }
  // O no e montado por `createElement` (e nao por JSX) porque este modulo e
  // `.ts`: os schemas sao importados por scripts e testes que nao compilam JSX.
  const [campo, mensagem] = entradas[0] ?? ["_geral", ""];
  return createElement(
    "span",
    {
      key: campo,
      id: ID_MENSAGEM_VALIDACAO,
      "data-campo": campo,
    },
    rotulo(campo, mensagem),
  );
}

/** Id fixo: a mensagem de validacao e unica dentro do dialogo aberto. */
export const ID_MENSAGEM_VALIDACAO = "erro-validacao-formulario";

/**
 * Atributos para o campo recusado pelo schema: `aria-invalid` faz
 * `useFocoPrimeiraFalha` achar a caixa certa, e o `aria-describedby` liga o
 * campo a mensagem unica.
 */
export function ariaDoCampoInvalido(
  errors: Record<string, string>,
  campo: string,
): { "aria-invalid"?: true; "aria-describedby"?: string } {
  if (!Object.prototype.hasOwnProperty.call(errors, campo)) return {};
  return {
    "aria-invalid": true,
    "aria-describedby": ID_MENSAGEM_VALIDACAO,
  };
}
