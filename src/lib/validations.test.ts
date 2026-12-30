import { describe, expect, it } from "vitest";

import {
  maskCEP,
  maskCNPJ,
  maskCPF,
  maskCPFCNPJ,
  maskPhone,
} from "./formatters";
import {
  clienteSchema,
  cnpjSchema,
  coletaSchema,
  entregaSchema,
  fornecedorSchema,
  freteInternoSchema,
  isValidEmail,
  isValidPhone,
  ocorrenciaSchema,
  transportadoraSchema,
  validateCNPJDigits,
  validateForm,
} from "./validations";

/** Regex anterior, mantida so para provar equivalencia de comportamento. */
// eslint-disable-next-line sonarjs/super-linear-regex -- e exatamente o defeito sob teste
const REGEX_ANTIGA = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

describe("isValidEmail", () => {
  it("mantem o veredito da implementacao anterior", () => {
    const casos = [
      "ti@promobrindes.com.br",
      "a@b.co",
      "sem-arroba.com",
      "dois@@arrobas.com",
      "@semlocal.com",
      "semdominio@",
      "sem@ponto",
      "ponto@no.fim.",
      "ponto@.inicio",
      "com espaco@dominio.com",
    ];

    for (const caso of casos) {
      expect(isValidEmail(caso), caso).toBe(REGEX_ANTIGA.test(caso.trim()));
    }
  });

  it("trata vazio como valido (campo opcional)", () => {
    expect(isValidEmail("")).toBe(true);
    expect(isValidEmail("   ")).toBe(true);
  });

  it("responde de imediato a entrada patologica que travava a regex", () => {
    const patologico = `${"a".repeat(50_000)}@${"b".repeat(50_000)}`;
    const inicio = performance.now();
    expect(isValidEmail(patologico)).toBe(false);
    expect(performance.now() - inicio).toBeLessThan(500);
  });
});
// Ficha 01-10: `validateCNPJDigits` é o guarda do cadastro de transportadora e
// de cliente e não tinha nenhum teste. CNPJs usados aqui são de exemplo público
// (Banco do Brasil e Petrobras), não dado de cliente.
describe("validateCNPJDigits", () => {
  it("aceita CNPJ real com e sem máscara", () => {
    expect(validateCNPJDigits("00000000000191")).toBe(true);
    expect(validateCNPJDigits("00.000.000/0001-91")).toBe(true);
    expect(validateCNPJDigits("33000167000101")).toBe(true);
  });

  it("recusa quando o primeiro dígito verificador está errado", () => {
    expect(validateCNPJDigits("00000000000101")).toBe(false);
  });

  it("recusa quando o segundo dígito verificador está errado", () => {
    expect(validateCNPJDigits("00000000000190")).toBe(false);
  });

  it("recusa tamanho diferente de 14 dígitos", () => {
    expect(validateCNPJDigits("")).toBe(false);
    expect(validateCNPJDigits("0000000000019")).toBe(false);
    expect(validateCNPJDigits("000000000001911")).toBe(false);
  });

  it("recusa os repetidos, que passam na conta dos dígitos", () => {
    // 11111111111111 fecha a matemática dos verificadores; sem o guarda de
    // padrão repetido, o cadastro aceitaria.
    for (const d of "0123456789") {
      expect(validateCNPJDigits(d.repeat(14)), d).toBe(false);
    }
  });

  it("ignora qualquer pontuação, não só a máscara canônica", () => {
    expect(validateCNPJDigits("00 000 000 / 0001 - 91")).toBe(true);
  });
});

// Ficha: as mascaras progressivas e os schemas de formulario deste arquivo
// guardam todo cadastro do sistema (cliente, fornecedor, transportadora,
// coleta, entrega, ocorrencia, frete interno) e nao tinham teste. Cada caso
// trava os DOIS lados da regra: o que aceita e o que recusa, com a mensagem de
// erro, que e contrato com quem preenche a tela. CNPJ de exemplo publico.
const CNPJ_MASCARA = "00.000.000/0001-91";
const RAZAO_OK = "Promo Brindes LTDA";
const MSG_RAZAO = "Razão social deve ter no mínimo 3 caracteres";
const MSG_ENDERECO = "Endereço deve ter no mínimo 10 caracteres";
const MSG_UF = "UF deve ter 2 caracteres";
const UUID_OK = "3f2504e0-4f89-11d3-9a0c-0305e82c3301";
const CELULAR = "(11) 98765-4321";
const CEP_OK = "01310-930";
const RUA = "Av Paulista, 1000";
const base = { razao_social: RAZAO_OK, endereco_completo: RUA };

type Caso = [string, string];
type Schema = Parameters<typeof validateForm>[0];
/** Nulo quando o schema aprovou; senao o mapa campo -> mensagem da tela. */
const erros = (schema: Schema, data: unknown) => {
  const r = validateForm(schema, data);
  return r.success ? null : r.errors;
};

/** Tabela "entrada|saida;entrada|saida" -> pares, para a mascara crescente. */
const pares = (tabela: string): Caso[] =>
  tabela.split(";").map((par) => par.split("|") as Caso);

const MASCARAS: [string, (v: string) => string, string][] = [
  [
    "CNPJ",
    maskCNPJ,
    "12|12;123|12.3;12345|12.345;123456|12.345.6;12345678|12.345.678;" +
      "123456789|12.345.678/9;123456789012|12.345.678/9012;" +
      "12345678901234|12.345.678/9012-34;1234567890123456|12.345.678/9012-34",
  ],
  [
    "CPF",
    maskCPF,
    "123|123;1234|123.4;123456|123.456;1234567|123.456.7;" +
      "123456789|123.456.789;12345678901|123.456.789-01;" +
      "123456789012345|123.456.789-01",
  ],
  [
    "telefone",
    maskPhone,
    "1|(1;11|(11;119|(11) 9;119876|(11) 9876;1133334444|(11) 3333-4444;" +
      "11987654321|(11) 98765-4321;119876543210000|(11) 98765-4321",
  ],
  [
    "CEP",
    maskCEP,
    "013|013;01310|01310;013109|01310-9;01310930|01310-930;" +
      "013109301234|01310-930",
  ],
];

// A mascara roda a cada tecla: cada faixa de tamanho tem de fechar sozinha,
// senao a pontuacao sai no lugar errado enquanto o usuario digita. O ultimo par
// prova que digito excedente e descartado, nao estica a mascara.
describe.each(MASCARAS)(
  "mascara progressiva de %s",
  (_nome, formatar, tabela) => {
    it("pontua a cada tecla e descarta digito alem do tamanho", () => {
      for (const [entrada, saida] of pares(tabela))
        expect(formatar(entrada), entrada).toBe(saida);
    });

    it("devolve string vazia quando nao sobra nenhum digito", () => {
      expect(formatar("")).toBe("");
      expect(formatar("abc")).toBe("");
    });
  },
);

// Campo unico na tela: a escolha da mascara sai do tamanho digitado.
it("maskCPFCNPJ usa CPF ate 11 digitos e CNPJ acima disso", () => {
  expect(maskCPFCNPJ("12345678901")).toBe("123.456.789-01");
  expect(maskCPFCNPJ("123456789012")).toBe("12.345.678/9012");
  expect(maskCPFCNPJ(CNPJ_MASCARA)).toBe(CNPJ_MASCARA);
  expect(maskCPFCNPJ("")).toBe("");
});

it("isValidPhone aceita 10 e 11 digitos e recusa 9 e 12", () => {
  expect(isValidPhone(CELULAR)).toBe(true);
  expect(isValidPhone("1133334444")).toBe(true);
  expect(isValidPhone("123456789")).toBe(false);
  expect(isValidPhone("123456789012")).toBe(false);
  // Vazio e so espaco passam: o campo e opcional no cadastro.
  expect(isValidPhone("")).toBe(true);
  expect(isValidPhone("   ")).toBe(true);
});

describe("validateForm", () => {
  it("devolve os dados tipados quando passa", () => {
    const r = validateForm(clienteSchema, base);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.razao_social).toBe(RAZAO_OK);
  });

  // A tela mostra uma mensagem por campo: o helper tem de devolver um mapa
  // campo -> mensagem, nao a estrutura crua do zod.
  it("devolve um mapa de campo para mensagem quando falha", () => {
    expect(
      erros(clienteSchema, {
        razao_social: "ab",
        endereco_completo: "curto",
        cep: "123",
        contato_email: "nao-email",
        contato_telefone: "123",
        estado: "SPX",
      }),
    ).toEqual({
      razao_social: MSG_RAZAO,
      endereco_completo: MSG_ENDERECO,
      estado: MSG_UF,
      cep: "CEP inválido",
      contato_email: "Email inválido",
      contato_telefone: "Telefone inválido",
    });
  });

  // Erro sem caminho de campo (entrada que nem e objeto) devolvia o mapa VAZIO:
  // o formulario recusava o envio sem mostrar mensagem nenhuma.
  it("falha com mensagem geral quando a entrada nao e objeto", () => {
    expect(erros(clienteSchema, "nao-e-objeto")?._geral).toBeTruthy();
  });
});

describe("clienteSchema e fornecedorSchema", () => {
  it("aceitam o cadastro minimo e o completo", () => {
    expect(erros(clienteSchema, base)).toBeNull();
    expect(erros(fornecedorSchema, base)).toBeNull();
    expect(
      erros(clienteSchema, {
        ...base,
        cnpj: CNPJ_MASCARA,
        cep: CEP_OK,
        estado: "SP",
        contato_email: "ti@promobrindes.com.br",
        contato_telefone: CELULAR,
        horario_entrega: "08:00 as 17:00",
        restricoes_entrega: "nao recebe apos 16h",
      }),
    ).toBeNull();
    // Campo opcional de formulario chega como "" quando ninguem preenche:
    // isso tem de passar, senao o cadastro minimo trava na tela.
    const vazios = { cnpj: "", cep: "", estado: "", contato_email: "" };
    expect(erros(clienteSchema, { ...base, ...vazios })).toBeNull();
    expect(erros(fornecedorSchema, { ...base, ...vazios })).toBeNull();
  });

  it("recusam CNPJ com digito verificador errado ou tamanho curto", () => {
    expect(erros(clienteSchema, { ...base, cnpj: "11111111111111" })).toEqual({
      cnpj: "CNPJ inválido - dígitos verificadores incorretos",
    });
    expect(erros(fornecedorSchema, { ...base, cnpj: "123" })).not.toBeNull();
  });

  it("cnpjSchema (usado na importacao em massa) recusa digito errado", () => {
    // E168: a importacao em massa tinha copia propria do campo CNPJ como texto
    // livre, entao passava "11111111111111" que o cadastro recusa. Agora ela
    // consome este schema exportado — o mesmo do formulario.
    expect(cnpjSchema.safeParse(CNPJ_MASCARA).success).toBe(true);
    expect(cnpjSchema.safeParse("11222333000181").success).toBe(true);
    expect(cnpjSchema.safeParse("11111111111111").success).toBe(false);
    expect(cnpjSchema.safeParse("123").success).toBe(false);
  });

  it("aceitam CEP com e sem hifen e recusam CEP incompleto", () => {
    expect(erros(clienteSchema, { ...base, cep: "01310930" })).toBeNull();
    const curto = { ...base, cep: "0131-930" };
    expect(erros(clienteSchema, curto)).toEqual({ cep: "CEP inválido" });
  });

  it("recusam UF, razao social e endereco fora da regra", () => {
    expect(
      erros(fornecedorSchema, {
        razao_social: "ab",
        endereco_completo: "nove char",
        estado: "S",
      }),
    ).toEqual({
      razao_social: MSG_RAZAO,
      endereco_completo: MSG_ENDERECO,
      estado: MSG_UF,
    });
  });
});

describe("transportadoraSchema", () => {
  it("aceita os limites (avaliacao 0 e 5, prazo 0) e liga `ativa`", () => {
    const r = validateForm(transportadoraSchema, {
      nome: "Rodonaves",
      avaliacao: 5,
      prazo_medio_dias: 0,
      website: "https://rodonaves.com.br",
      email: "contato@rodonaves.com.br",
      cep: CEP_OK,
      uf: "SP",
    });
    expect(r.success).toBe(true);
    // `ativa` tem default: transportadora nova entra ligada.
    if (r.success) expect(r.data.ativa).toBe(true);
    expect(
      erros(transportadoraSchema, { nome: "X1", avaliacao: 0 }),
    ).toBeNull();
  });

  it("recusa avaliacao acima de 5, prazo negativo, URL e nome invalidos", () => {
    const e = erros(transportadoraSchema, {
      nome: "T",
      avaliacao: 6,
      prazo_medio_dias: -1,
      website: "nao-e-url",
    });
    expect(e?.nome).toBe("Nome deve ter no mínimo 2 caracteres");
    expect(e?.website).toBe("URL inválida");
    expect(e?.avaliacao).toBeDefined();
    expect(e?.prazo_medio_dias).toBeDefined();
  });
});

describe("coletaSchema e entregaSchema", () => {
  it("aceitam os tipos previstos de coleta e de frete", () => {
    for (const tipo of ["lalamove", "transportadora"]) {
      const campos = {
        fornecedor_id: UUID_OK,
        endereco_coleta: RUA,
        tipo_coleta: tipo,
        transportadora_id: UUID_OK,
      };
      expect(erros(coletaSchema, campos), tipo).toBeNull();
    }
    for (const tipo of ["cif", "fob", "cortesia"]) {
      const campos = { endereco_entrega: RUA, tipo_frete: tipo };
      expect(erros(entregaSchema, campos), tipo).toBeNull();
    }
  });

  it("recusam coleta sem fornecedor valido e endereco curto", () => {
    expect(
      erros(coletaSchema, {
        fornecedor_id: "nao-e-uuid",
        endereco_coleta: "curto",
        tipo_coleta: "lalamove",
      }),
    ).toEqual({
      fornecedor_id: "Selecione um fornecedor",
      endereco_coleta: MSG_ENDERECO,
    });
  });

  it("recusam tipo de coleta e tipo de frete fora da lista", () => {
    const coleta = erros(coletaSchema, {
      fornecedor_id: UUID_OK,
      endereco_coleta: RUA,
      tipo_coleta: "aviao",
    });
    expect(coleta?.tipo_coleta).toBeDefined();
    const entrega = erros(entregaSchema, {
      cliente_id: "nao-e-uuid",
      endereco_entrega: RUA,
      tipo_frete: "gratis",
    });
    expect(entrega?.cliente_id).toBe("Selecione um cliente");
    expect(entrega?.tipo_frete).toBeDefined();
  });
});

describe("ocorrenciaSchema e freteInternoSchema", () => {
  it("aceitam ocorrencia com tipo e frete com 1 item, com 50 de XP", () => {
    expect(
      erros(ocorrenciaSchema, {
        tipo_ocorrencia: "avaria",
        descricao: "caixa amassada",
        acao_tomada: "troca",
        entrega_id: UUID_OK,
      }),
    ).toBeNull();
    const r = validateForm(freteInternoSchema, {
      origem: "São Paulo",
      destino: "Rio",
      quantidade_itens: 1,
    });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.xp_reward).toBe(50);
  });

  it("recusam ocorrencia sem tipo, zero item e origem/destino curtos", () => {
    expect(erros(ocorrenciaSchema, { tipo_ocorrencia: "" })).toEqual({
      tipo_ocorrencia: "Selecione um tipo",
    });
    expect(
      erros(freteInternoSchema, {
        origem: "SP",
        destino: "RJ",
        quantidade_itens: 0,
      }),
    ).toEqual({
      origem: "Origem deve ter no mínimo 3 caracteres",
      destino: "Destino deve ter no mínimo 3 caracteres",
      quantidade_itens: "Mínimo 1 item",
    });
  });
});

// Resto 0 ou 1 na divisao por 11 => digito verificador 0 (e nao 11 - resto).
// Sem este caso o ramo nunca roda e um CNPJ legitimo terminado em 0 poderia
// passar a ser recusado sem ninguem notar. CNPJ sintetico, feito pela regra.
it("validateCNPJDigits aceita segundo digito zero (resto < 2)", () => {
  expect(validateCNPJDigits("10000000000650")).toBe(true);
  expect(validateCNPJDigits("10000000000651")).toBe(false);
});
