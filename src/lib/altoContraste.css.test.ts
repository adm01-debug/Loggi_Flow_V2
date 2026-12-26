import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");

type Hsl = readonly [number, number, number];
type Tokens = Record<string, Hsl>;

const NOME_TOKEN = /^--[\w-]+$/;
const NUMERO = /^\d+(?:\.\d+)?$/;

function semComentarios(corpo: string): string {
  let texto = corpo;
  for (;;) {
    const abre = texto.indexOf("/*");
    if (abre < 0) break;
    const fecha = texto.indexOf("*/", abre);
    if (fecha < 0) return texto.slice(0, abre);
    texto = texto.slice(0, abre) + texto.slice(fecha + 2);
  }
  return texto;
}

function declaracoes(corpo: string): Tokens {
  const tokens: Tokens = {};
  for (const trecho of semComentarios(corpo).split(";")) {
    const separador = trecho.indexOf(":");
    if (separador < 0) continue;
    const nome = trecho.slice(0, separador).trim();
    if (!NOME_TOKEN.test(nome)) continue;
    const partes = trecho.slice(separador + 1).trim().split(" ");
    if (partes.length !== 3) continue;
    if (!partes.every((parte) => NUMERO.test(parte.replace("%", "")))) continue;
    const [h, s, l] = partes.map((parte) => Number(parte.replace("%", "")));
    tokens[nome.slice(2)] = [h, s, l];
  }
  return tokens;
}

function bloco(seletor: string): Tokens {
  const tokens: Tokens = {};
  const marca = `${seletor} {`;
  let de = 0;
  for (;;) {
    const inicio = css.indexOf(marca, de);
    if (inicio < 0) break;
    de = inicio + marca.length;
    const anterior = css[inicio - 1] ?? "\n";
    if (anterior !== "\n" && anterior !== " " && anterior !== "\t") continue;
    const corpo = css.slice(css.indexOf("{", inicio) + 1, css.indexOf("}", inicio));
    Object.assign(tokens, declaracoes(corpo));
  }
  return tokens;
}

function canal(valor: number): number {
  return valor <= 0.03928 ? valor / 12.92 : ((valor + 0.055) / 1.055) ** 2.4;
}

function luminancia([matiz, saturacao, luz]: Hsl): number {
  const h = matiz / 60;
  const c = (1 - Math.abs((2 * luz) / 100 - 1)) * (saturacao / 100);
  const x = c * (1 - Math.abs((h % 2) - 1));
  const m = luz / 100 - c / 2;
  const setores: ReadonlyArray<readonly [number, number, number]> = [
    [c, x, 0],
    [x, c, 0],
    [0, c, x],
    [0, x, c],
    [x, 0, c],
    [c, 0, x],
  ];
  const [r, g, b] = setores[Math.floor(h) % 6] ?? [0, 0, 0];
  return 0.2126 * canal(r + m) + 0.7152 * canal(g + m) + 0.0722 * canal(b + m);
}

function contraste(frente: Hsl, fundo: Hsl): number {
  const a = luminancia(frente);
  const b = luminancia(fundo);
  const claro = Math.max(a, b);
  const escuro = Math.min(a, b);
  return (claro + 0.05) / (escuro + 0.05);
}

const BASE = bloco(":root");
const CLARO = bloco(".light");
const ALTO_ESCURO = bloco(".high-contrast");
const ALTO_CLARO = bloco(".high-contrast.light");

interface Tema {
  nome: string;
  tokens: Tokens;
  altoContraste: boolean;
}

const TEMAS: readonly Tema[] = [
  { nome: "escuro", tokens: { ...BASE }, altoContraste: false },
  { nome: "claro", tokens: { ...BASE, ...CLARO }, altoContraste: false },
  { nome: "alto contraste escuro", tokens: { ...BASE, ...ALTO_ESCURO }, altoContraste: true },
  { nome: "alto contraste claro", tokens: { ...BASE, ...CLARO, ...ALTO_CLARO }, altoContraste: true },
];

const PARES = [
  {
    nome: "legenda da barra inferior e da trilha",
    frente: "nav-foreground",
    fundo: "background",
    minimo: 7,
    soAltoContraste: false,
  },
  {
    nome: "texto do menu lateral",
    frente: "sidebar-foreground",
    fundo: "sidebar-background",
    minimo: 7,
    soAltoContraste: false,
  },
  {
    nome: "item ativo do menu lateral",
    frente: "sidebar-accent-foreground",
    fundo: "sidebar-accent",
    minimo: 7,
    soAltoContraste: false,
  },
  {
    nome: "texto do corpo",
    frente: "foreground",
    fundo: "background",
    minimo: 7,
    soAltoContraste: true,
  },
  {
    nome: "texto secundario",
    frente: "muted-foreground",
    fundo: "background",
    minimo: 7,
    soAltoContraste: true,
  },
  {
    nome: "divisoria do menu lateral",
    frente: "sidebar-border",
    fundo: "sidebar-background",
    minimo: 3,
    soAltoContraste: true,
  },
] as const;

function corDe(tokens: Tokens, nome: string): Hsl {
  const valor = tokens[nome];
  if (!valor) throw new Error(`token ${nome} ausente em src/index.css`);
  return valor;
}

describe("alto contraste no shell", () => {
  for (const tema of TEMAS) {
    describe(tema.nome, () => {
      for (const par of PARES) {
        if (par.soAltoContraste && !tema.altoContraste) continue;
        it(`${par.nome} passa no minimo de ${par.minimo}:1`, () => {
          const razao = contraste(corDe(tema.tokens, par.frente), corDe(tema.tokens, par.fundo));
          expect(razao).toBeGreaterThanOrEqual(par.minimo);
        });
      }
    });
  }

  it("o tema claro e os dois temas de alto contraste revisitam a cor da navegacao", () => {
    expect(CLARO["nav-foreground"]).toBeDefined();
    expect(ALTO_ESCURO["nav-foreground"]).toBeDefined();
    expect(ALTO_CLARO["nav-foreground"]).toBeDefined();
    for (const token of ["sidebar-background", "sidebar-foreground", "sidebar-accent", "sidebar-accent-foreground"]) {
      expect(ALTO_ESCURO[token]).toBeDefined();
      expect(ALTO_CLARO[token]).toBeDefined();
    }
  });

  it("a barra inferior e a trilha leem a cor de navegacao", () => {
    for (const caminho of [
      "src/components/layout/MobileBottomNav.tsx",
      "src/components/common/Breadcrumbs.tsx",
    ]) {
      const fonte = readFileSync(resolve(process.cwd(), caminho), "utf8");
      expect(fonte).toContain("text-nav-foreground");
    }
  });
});
