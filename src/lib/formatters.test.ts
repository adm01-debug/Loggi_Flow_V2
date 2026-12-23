import { afterEach, describe, expect, it, vi } from "vitest";
/* eslint-disable max-lines */

import {
  capitalize,
  formatCEP,
  formatCNPJ,
  formatCPF,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatDecimalNumber,
  formatDuration,
  formatFileSize,
  formatHours,
  formatMoneyAmount,
  formatNumber,
  formatPercent,
  formatPhone,
  formatRelativeTime,
  maskCEP,
  maskCNPJ,
  maskCPF,
  maskCPFCNPJ,
  maskPhone,
  parseLocaleNumber,
  slugify,
  todayISO,
  truncate,
} from "./formatters";

// Ficha: `src/lib/formatters.ts` e o que escreve numero, moeda e data em toda
// tela do sistema e so tinha teste de `parseLocaleNumber`
// (src/lib/formatters.parse.test.ts, que fica como esta). Os casos abaixo
// travam o contrato visivel: o que o dono le na tela.
//
// Intl do pt-BR separa "R$" do valor com ESPACO NAO SEPARAVEL (U+00A0), nao com
// espaco comum. Comparar com " " faria o teste falhar por um caractere
// invisivel, por isso a constante.
const REAL = "R$ ";
const DATA_BR = "15/03/2026";
const ISO_DIA = "2026-03-15";
// Documentos de exemplo publico (CNPJ do Banco do Brasil), nao dado de cliente.
const CNPJ_DIGITOS = "00000000000191";
const CNPJ_MASCARA = "00.000.000/0001-91";
const CELULAR_FORMATADO = "(11) 98765-4321";

afterEach(() => {
  vi.useRealTimers();
});

describe("formatDate", () => {
  // Protege o placeholder: campo de data vazio no banco nao pode virar
  // "Invalid Date" nem 01/01/1970 na tela.
  it("devolve o traco para vazio e para data invalida", () => {
    expect(formatDate(null)).toBe("-");
    expect(formatDate(undefined)).toBe("-");
    expect(formatDate("")).toBe("-");
    expect(formatDate("nao-e-data")).toBe("-");
    expect(formatDate("2026-99-99")).toBe("-");
    expect(formatDate(new Date("nao-e-data"))).toBe("-");
  });

  // Este e o caso de fuso que mais aparece: o sistema roda em UTC-3 e a coluna
  // `date` do Postgres chega como "2026-03-15". Lido como instante UTC, viraria
  // 14/03/2026 no Brasil. `parseISO` trata data pura como meia-noite LOCAL, e o
  // dia tem de se manter em qualquer fuso em que a CI rode.
  it("nao desloca o dia ao formatar data pura ISO (guarda de UTC-3)", () => {
    expect(formatDate(ISO_DIA)).toBe(DATA_BR);
    expect(formatDate("2026-01-01")).toBe("01/01/2026");
    expect(formatDate("2026-12-31")).toBe("31/12/2026");
  });

  it("formata objeto Date no padrao brasileiro dd/MM/yyyy", () => {
    expect(formatDate(new Date(2026, 2, 15, 23, 59))).toBe(DATA_BR);
    expect(formatDate(new Date(2026, 0, 5))).toBe("05/01/2026");
  });

  // O padrao e parametro: relatorios passam mascara propria e o locale pt-BR
  // tem de valer tambem nos nomes de mes e de dia da semana.
  it("respeita padrao customizado com nomes em portugues", () => {
    expect(formatDate(ISO_DIA, "MMM/yy")).toBe("mar/26");
    expect(formatDate(ISO_DIA, "EEEE")).toBe("domingo");
    expect(formatDate(ISO_DIA, "yyyy-MM-dd")).toBe(ISO_DIA);
  });
});

describe("formatDateTime", () => {
  it("escreve data e hora em 24h", () => {
    expect(formatDateTime(new Date(2026, 2, 15, 23, 59))).toBe(
      `${DATA_BR} 23:59`,
    );
    expect(formatDateTime(new Date(2026, 2, 15, 0, 5))).toBe(
      `${DATA_BR} 00:05`,
    );
  });

  // Virada de dia: um minuto depois das 23:59 a data tem de andar.
  it("vira o dia na passagem da meia-noite", () => {
    expect(formatDateTime(new Date(2026, 2, 16, 0, 0))).toBe(
      "16/03/2026 00:00",
    );
    expect(formatDateTime(null)).toBe("-");
    expect(formatDateTime("")).toBe("-");
  });

  // Instante com fuso explicito: "-03:00" e o "Z" equivalente descrevem o mesmo
  // momento e tem de sair identicos, qualquer que seja o fuso da maquina.
  it("trata deslocamento explicito como o mesmo instante que o UTC", () => {
    expect(formatDateTime("2026-03-15T23:30:00-03:00")).toBe(
      formatDateTime("2026-03-16T02:30:00Z"),
    );
  });
});

describe("formatRelativeTime", () => {
  // Relogio congelado: sem isso o texto muda a cada execucao.
  it("escreve a distancia em portugues, para tras e para frente", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 2, 15, 12, 0, 0));

    expect(formatRelativeTime(new Date(2026, 2, 15, 11, 57))).toBe(
      "há 3 minutos",
    );
    expect(formatRelativeTime(new Date(2026, 2, 13, 12, 0))).toBe("há 2 dias");
    expect(formatRelativeTime(new Date(2026, 2, 15, 12, 0))).toBe(
      "há menos de um minuto",
    );
    expect(formatRelativeTime(new Date(2026, 2, 15, 14, 0))).toBe(
      "em cerca de 2 horas",
    );
  });

  it("aceita string ISO e recusa entrada invalida com o traco", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 2, 15, 12, 0, 0));

    expect(formatRelativeTime("2026-03-15T11:00:00")).toBe(
      "há cerca de 1 hora",
    );
    expect(formatRelativeTime(null)).toBe("-");
    expect(formatRelativeTime(undefined)).toBe("-");
    expect(formatRelativeTime("nao-e-data")).toBe("-");
  });
});

describe("formatCurrency", () => {
  it("escreve zero com as duas casas, nao vazio nem 'R$ 0'", () => {
    expect(formatCurrency(0)).toBe(`${REAL}0,00`);
  });

  // Estorno e credito aparecem negativos no financeiro: o sinal vem antes do
  // "R$", nao entre o simbolo e o numero.
  it("escreve valor negativo com o sinal antes do simbolo", () => {
    expect(formatCurrency(-1234.5)).toBe(`-${REAL}1.234,50`);
    expect(formatCurrency(-0.01)).toBe(`-${REAL}0,01`);
  });

  it("arredonda para o centavo mais proximo", () => {
    expect(formatCurrency(1234.565)).toBe(`${REAL}1.234,57`);
    expect(formatCurrency(0.004)).toBe(`${REAL}0,00`);
    expect(formatCurrency(9.999)).toBe(`${REAL}10,00`);
    // Valor grande: milhar agrupado com ponto.
    expect(formatCurrency(1234567890.99)).toBe(`${REAL}1.234.567.890,99`);
  });

  it("devolve o traco quando nao ha valor", () => {
    expect(formatCurrency(null)).toBe("-");
    expect(formatCurrency(undefined)).toBe("-");
  });
});

// Etapa 141: o numero de dinheiro dentro de texto corrido (PDF, mensagem de
// WhatsApp) sai daqui; o "R$" continua escrito por quem monta a frase.
describe("formatMoneyAmount", () => {
  it("formata com duas casas e milhar no padrao brasileiro", () => {
    expect(formatMoneyAmount(1234.5)).toBe("1.234,50");
    expect(formatMoneyAmount(0)).toBe("0,00");
    expect(formatMoneyAmount(-12.3)).toBe("-12,30");
  });

  it("aceita quantidade de casas diferente", () => {
    expect(formatMoneyAmount(1234.567, 0)).toBe("1.235");
    expect(formatMoneyAmount(1.5, 3)).toBe("1,500");
  });

  it("nao escreve NaN quando nao ha valor", () => {
    expect(formatMoneyAmount(null)).toBe("-");
    expect(formatMoneyAmount(Number.NaN)).toBe("-");
  });

  // Custo por km precisa de 3 casas para nao achatar a diferenca entre rotas.
  it("formatDecimalNumber mostra no minimo 2 e no maximo as casas pedidas", () => {
    expect(formatDecimalNumber(1.5)).toBe("1,50");
    expect(formatDecimalNumber(1.2344)).toBe("1,234");
    expect(formatDecimalNumber(1.2345)).toBe("1,235");
    expect(formatDecimalNumber(-3)).toBe("-3,00");
    expect(formatDecimalNumber(null)).toBe("-");
  });
});

// Mascaras de digitação: mantidas aqui desde a etapa 141 (antes viviam em
// validations.ts). A tabela crescente ja e coberta em validations.test.ts.
describe("mascaras progressivas", () => {
  it("pontuam enquanto o usuario digita", () => {
    expect(maskCNPJ("12345678")).toBe("12.345.678");
    expect(maskCPF("1234567")).toBe("123.456.7");
    expect(maskCPFCNPJ("123456789012")).toBe("12.345.678/9012");
    expect(maskPhone("119876")).toBe("(11) 9876");
    expect(maskCEP("013109")).toBe("01310-9");
  });

  it("descartam o que passa do tamanho", () => {
    expect(maskCNPJ("1234567890123456")).toBe("12.345.678/9012-34");
    expect(maskPhone("119876543210000")).toBe("(11) 98765-4321");
    expect(maskCEP("013109301234")).toBe("01310-930");
  });
});

describe("formatNumber", () => {
  it("usa zero casas por padrao e arredonda", () => {
    expect(formatNumber(0)).toBe("0");
    expect(formatNumber(1234.6)).toBe("1.235");
  });

  it("fixa a quantidade de casas pedida, para cima e para baixo", () => {
    expect(formatNumber(1234.567, 2)).toBe("1.234,57");
    expect(formatNumber(2.345, 2)).toBe("2,35");
    expect(formatNumber(1000, 3)).toBe("1.000,000");
    expect(formatNumber(null)).toBe("-");
    expect(formatNumber(undefined, 2)).toBe("-");
  });
});

describe("formatPercent", () => {
  it("sempre mostra uma casa decimal e o sinal de porcento", () => {
    expect(formatPercent(0)).toBe("0,0%");
    expect(formatPercent(12.34)).toBe("12,3%");
    expect(formatPercent(100)).toBe("100,0%");
  });

  it("aceita negativo (queda de indicador) e vazio vira traco", () => {
    expect(formatPercent(-5.55)).toBe("-5,6%");
    expect(formatPercent(null)).toBe("-");
    expect(formatPercent(undefined)).toBe("-");
  });
});

/** Tabela "entrada|saida;entrada|saida" -> pares, para enxugar o caso a caso. */
const pares = (tabela: string): [string, string][] =>
  tabela.split(";").map((par) => par.split("|") as [string, string]);

type Documento = [
  string,
  (v: string | null | undefined) => string,
  string,
  string[],
];

// Documento com o tamanho exato ganha mascara, com ou sem pontuacao na entrada.
// Tamanho errado volta CRU: o dono ve que o cadastro esta incompleto em vez de
// uma mascara torta. Nulo e vazio viram traco.
const DOCUMENTOS: Documento[] = [
  [
    "CNPJ",
    formatCNPJ,
    `${CNPJ_DIGITOS}|${CNPJ_MASCARA};${CNPJ_MASCARA}|${CNPJ_MASCARA}`,
    ["123", "000000000001911"],
  ],
  [
    "CPF",
    formatCPF,
    "12345678901|123.456.789-01;123.456.789-01|123.456.789-01",
    ["1234", "123456789012"],
  ],
  [
    "telefone",
    formatPhone,
    `11987654321|${CELULAR_FORMATADO};1133334444|(11) 3333-4444;` +
      `${CELULAR_FORMATADO}|${CELULAR_FORMATADO}`,
    // 9 digitos, 12 digitos e o numero com +55 (12 digitos) nao cabem em
    // nenhuma das duas mascaras.
    ["987654321", "119876543210", "+55 (11) 3333-4444"],
  ],
  [
    "CEP",
    formatCEP,
    "01310930|01310-930;01310-930|01310-930",
    ["0131", "013109301"],
  ],
];

describe.each(DOCUMENTOS)(
  "formatador de %s",
  (_nome, formatar, validos, crus) => {
    it("aplica a mascara quando o tamanho fecha", () => {
      for (const [entrada, saida] of pares(validos))
        expect(formatar(entrada), entrada).toBe(saida);
    });

    it("devolve o valor cru quando o tamanho nao fecha", () => {
      for (const cru of crus) expect(formatar(cru), cru).toBe(cru);
    });

    it("devolve o traco para nulo, undefined e vazio", () => {
      expect(formatar(null)).toBe("-");
      expect(formatar(undefined)).toBe("-");
      expect(formatar("")).toBe("-");
    });
  },
);

describe("truncate", () => {
  it("corta e acrescenta reticencias acima do limite", () => {
    expect(truncate("abcdefghij", 5)).toBe("abcde...");
  });

  it("nao mexe no texto de tamanho igual ou menor que o limite", () => {
    expect(truncate("abcde", 5)).toBe("abcde");
    expect(truncate("abc", 5)).toBe("abc");
  });

  it("usa 50 caracteres como limite padrao e vazio vira traco", () => {
    expect(truncate("x".repeat(50))).toBe("x".repeat(50));
    expect(truncate("x".repeat(51))).toBe(`${"x".repeat(50)}...`);
    expect(truncate(null)).toBe("-");
    expect(truncate("")).toBe("-");
  });
});

describe("capitalize", () => {
  it("sobe a primeira letra e desce o resto", () => {
    expect(capitalize("joão")).toBe("João");
    expect(capitalize("a")).toBe("A");
  });

  it("devolve o traco para nulo e vazio", () => {
    expect(capitalize(null)).toBe("-");
    expect(capitalize("")).toBe("-");
  });
});

describe("slugify", () => {
  it("tira acento, caixa e pontuacao, juntando com hifen", () => {
    expect(slugify("Ação & Café  São Paulo!")).toBe("acao-cafe-sao-paulo");
    expect(slugify("Caixa 10 UN")).toBe("caixa-10-un");
  });

  it("nao deixa hifen sobrando nas pontas", () => {
    expect(slugify("  Entrega  ")).toBe("entrega");
    expect(slugify("---")).toBe("");
    expect(slugify("")).toBe("");
  });
});

describe("formatFileSize", () => {
  it("escreve zero, negativo e entrada nao finita como 0 B", () => {
    expect(formatFileSize(0)).toBe("0 B");
    expect(formatFileSize(-10)).toBe("0 B");
    expect(formatFileSize(Number.NaN)).toBe("0 B");
    expect(formatFileSize(Number.POSITIVE_INFINITY)).toBe("0 B");
  });

  // Fronteira de unidade: 1023 ainda e byte, 1024 vira KB.
  it("troca de unidade exatamente no multiplo de 1024", () => {
    expect(formatFileSize(1)).toBe("1 B");
    expect(formatFileSize(1023)).toBe("1023 B");
    expect(formatFileSize(1024)).toBe("1 KB");
    expect(formatFileSize(1536)).toBe("1.5 KB");
    expect(formatFileSize(1024 * 1024)).toBe("1 MB");
    expect(formatFileSize(5 * 1024 ** 3)).toBe("5 GB");
  });

  // GB e a maior unidade da lista: acima disso o numero cresce em GB em vez de
  // estourar o indice do array.
  it("para em GB para arquivo maior que a maior unidade", () => {
    expect(formatFileSize(5 * 1024 ** 4)).toBe("5120 GB");
  });
});

describe("formatDuration", () => {
  it("escreve so minutos abaixo de uma hora", () => {
    expect(formatDuration(0)).toBe("0min");
    expect(formatDuration(59)).toBe("59min");
  });

  it("omite os minutos quando a hora e cheia", () => {
    expect(formatDuration(60)).toBe("1h");
    expect(formatDuration(120)).toBe("2h");
  });

  it("junta hora e minuto quando sobra resto", () => {
    expect(formatDuration(90)).toBe("1h 30min");
    expect(formatDuration(1445)).toBe("24h 5min");
  });
});

describe("formatHours", () => {
  it("escreve hora com uma casa abaixo de um dia", () => {
    expect(formatHours(0)).toBe("0,0h");
    expect(formatHours(23.5)).toBe("23,5h");
  });

  it("vira dia a partir de 24h e omite a hora quando e dia cheio", () => {
    expect(formatHours(24)).toBe("1d");
    expect(formatHours(48)).toBe("2d");
  });

  it("junta dia e hora quando sobra resto", () => {
    expect(formatHours(25)).toBe("1d 1h");
    expect(formatHours(50)).toBe("2d 2h");
  });
});

// ATENCAO: este grupo registra o comportamento ATUAL de entradas que o modulo
// nao trata, apontado em revisao como defeito de tela. Nao e aprovacao do
// comportamento: se o modulo for corrigido, ESTE grupo deve ser atualizado no
// mesmo PR do fix, e a falha aqui e o aviso de que a correcao chegou.
describe("parseLocaleNumber: entrada que sobra so com sinal", () => {
  // Complementa src/lib/formatters.parse.test.ts, que cobre os formatos BR/US.
  // Aqui o caso em que a limpeza deixa um texto sem nenhum digito: tem de virar
  // nulo, nunca NaN, senao o NaN desce para o valor do frete.
  it("devolve nulo quando sobra apenas pontuacao", () => {
    expect(parseLocaleNumber("-")).toBeNull();
    expect(parseLocaleNumber("R$ ,")).toBeNull();
  });
});

describe("todayISO", () => {
  it("as 22h em Brasilia ainda e o dia de hoje, nao o dia seguinte em UTC", () => {
    expect(todayISO("America/Sao_Paulo", new Date("2026-12-22T01:00:00Z"))).toBe("2026-12-21");
  });

  it("as 23h59 em Brasilia ainda e o mesmo dia", () => {
    expect(todayISO("America/Sao_Paulo", new Date("2026-12-22T02:59:59Z"))).toBe("2026-12-21");
  });

  it("a meia-noite em Brasilia vira o dia", () => {
    expect(todayISO("America/Sao_Paulo", new Date("2026-12-22T03:00:00Z"))).toBe("2026-12-22");
  });

  it("o fuso padrao e Brasilia", () => {
    expect(todayISO(undefined, new Date("2026-12-22T01:00:00Z"))).toBe("2026-12-21");
  });
});
