#!/usr/bin/env node
/**
 * Valida a meta CSP em index.html contra domínios de fontes/estilos necessários.
 * Falha o build se style-src não permitir fonts.googleapis.com ou font-src não permitir fonts.gstatic.com.
 *
 * Etapa 172: valida tambem o header `Content-Security-Policy` de `vercel.json`, que e a
 * politica que vale em producao. A meta do `index.html` nao carrega `frame-ancestors`
 * (o browser ignora a diretiva em meta) e o header precisa ser um **superconjunto** dela:
 * se o header esquecer um host que a meta libera, o app quebra so em producao.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const INDEX = resolve(__dirname, "..", "index.html");

const REQUIRED = {
  "style-src": ["https://fonts.googleapis.com", "'self'", "'unsafe-inline'"],
  "font-src": ["https://fonts.gstatic.com", "'self'"],
  "script-src": ["'self'"],
  // wss: Supabase Realtime (`.channel(...)`); cartocdn/arcgisonline/s3: estilos, tiles e relevo do maplibre-gl.
  // viacep.com.br: MECepAutoFill e o autofill de CEP da Rodonaves consultam o
  // ViaCEP pelo navegador; sem o host aqui a CSP bloqueia o preenchimento.
  "connect-src": [
    "'self'",
    "https://*.supabase.co",
    "wss://*.supabase.co",
    "https://*.cartocdn.com",
    "https://viacep.com.br",
  ],
  "img-src": [
    "'self'",
    "data:",
    "blob:",
    "https://*.supabase.co",
    "https://*.cartocdn.com",
  ],
  "worker-src": ["'self'", "blob:"],
};

// Tokens que não podem voltar: com 'unsafe-inline' ou 'unsafe-eval' em script-src a política deixa de
// barrar script injetado — a única coisa que ela existe para barrar. Medido no bundle de produção em
// 2026-12-02 (10 assets servidos por loggi-flow-v2.vercel.app + os 261 de dist/assets): zero
// `eval(`/`new Function(` e zero <script> com corpo inline, ou seja, nada depende de 'unsafe-eval'.
// 'unsafe-inline' continua em script-src só por causa do handler inline `onload` em index.html:43
// (preload de fonte que vira stylesheet); quando aquela linha deixar de usar handler inline, acrescente
// "'unsafe-inline'" aqui — é o que fecha a proteção contra XSS.
const PROIBIDO = {
  // script-src sem tokens inseguros: com qualquer um deles a CSP não barra script injetado.
  // style-src mantém 'unsafe-inline' por necessidade medida (atributo style= em 94 pontos do src).
  "script-src": ["'unsafe-eval'", "'unsafe-inline'"],
};

/** Keywords CSP ('self', 'unsafe-inline', ...) são case-sensitive; hosts e schemes não. */
const isKeyword = (token) => token.startsWith("'") || token === "*";
const tokenMatches = (actual, required) =>
  isKeyword(required)
    ? actual === required
    : actual.toLowerCase() === required.toLowerCase();

/** Decodifica as character references HTML que o parser do browser aplica ao atributo. */
const decodeEntities = (s) =>
  s
    .replace(/&#0*39;|&#x0*27;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");

let html;
try {
  html = readFileSync(INDEX, "utf8");
} catch (err) {
  console.error(`❌ Não foi possível ler ${INDEX}: ${err.message}`);
  process.exit(1);
}
// Comentário HTML e corpo de <script> não viram elemento: uma meta CSP ali não protege nada e,
// se contasse, o gate passaria com a política real ausente (ou acusaria "duas metas" à toa).
// Percorre o documento uma vez, de forma linear (`search` + `indexOf`), em vez de regex com
// quantificador preguiçoso sobre `[\s\S]*?` — que tanto é super-linear quanto casava o
// `</script>` do próprio comentário. O estado de comentário e de script é mutuamente exclusivo
// e avança sempre, então o laço termina.
const semComentarioNemScript = (doc) => {
  let saida = "";
  let pos = 0;
  const abreScript = /<script\b/gi;
  const fechaScript = /<\/script\s*>/gi;
  while (pos < doc.length) {
    const abreComentario = doc.indexOf("<!--", pos);
    abreScript.lastIndex = pos;
    const achouScript = abreScript.exec(doc);
    const inicioScript = achouScript ? achouScript.index : -1;
    const proximo = [abreComentario, inicioScript].filter((i) => i >= 0);
    if (proximo.length === 0) {
      saida += doc.slice(pos);
      break;
    }
    const corte = Math.min(...proximo);
    saida += doc.slice(pos, corte);
    if (corte === abreComentario) {
      const fim = doc.indexOf("-->", corte + 4);
      pos = fim < 0 ? doc.length : fim + 3;
      continue;
    }
    fechaScript.lastIndex = inicioScript + 7;
    const fim = fechaScript.exec(doc);
    pos = fim ? fechaScript.lastIndex : doc.length;
  }
  return saida;
};
html = semComentarioNemScript(html);
const cspContents = [];
// `>` dentro de valor entre aspas não fecha a tag; `\s` antes do nome evita casar `data-content=`.
for (const meta of html.matchAll(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
  const tag = meta[0];
  const equiv = tag.match(/\shttp-equiv\s*=\s*(?:["']([^"']*)["']|([^\s>]+))/i);
  if (!equiv) continue;
  if ((equiv[1] ?? equiv[2] ?? "").toLowerCase() !== "content-security-policy")
    continue;
  const content = tag.match(/\scontent\s*=\s*(["'])([\s\S]*?)\1/i);
  cspContents.push(content ? decodeEntities(content[2]) : "");
}

if (cspContents.length === 0) {
  console.error("❌ CSP meta tag not found in index.html");
  process.exit(1);
}

if (cspContents.length > 1) {
  console.error(
    "❌ Mais de uma meta CSP encontrada: o browser aplica todas ao mesmo tempo (vale a interseção) e este gate só valida uma. Deixe uma única meta CSP.",
  );
  process.exit(1);
}

const errors = [];
const directives = new Map();
for (const d of cspContents[0].split(";")) {
  const [name, ...values] = d.trim().split(/\s+/);
  if (!name) continue;
  const key = name.toLowerCase();
  if (directives.has(key)) {
    errors.push(
      `  • diretiva duplicada "${key}": múltiplas ocorrências tornam a política inválida`,
    );
    continue;
  }
  directives.set(key, values);
}

for (const [directive, required] of Object.entries(REQUIRED)) {
  const values = directives.get(directive) || [];
  for (const token of required) {
    if (!values.some((v) => tokenMatches(v, token))) {
      errors.push(`  • ${directive} está sem "${token}"`);
    }
  }
}

for (const [directive, forbidden] of Object.entries(PROIBIDO)) {
  const values = directives.get(directive) || [];
  for (const token of forbidden) {
    if (values.some((v) => tokenMatches(v, token))) {
      errors.push(
        `  • ${directive} não pode ter "${token}": com ele a CSP não barra script injetado`,
      );
    }
  }
}

// Etapa 172: hosts que saíram da política e não podem voltar. `api.ipify.org`
// era o IP do navegador vindo de terceiro (etapa 146) e agora sai da edge
// `get-client-ip`; `*.lovable.app`/`*.lovableproject.com` só serviam ao preview
// do editor, nunca ao app publicado.
const HOSTS_PROIBIDOS = [
  "api.ipify.org",
  "*.lovable.app",
  "*.lovableproject.com",
];
for (const [directive, values] of directives) {
  for (const token of values) {
    if (HOSTS_PROIBIDOS.some((h) => tokenMatches(token, h))) {
      errors.push(
        `  • ${directive} não pode ter "${token}": host fora do escopo do app (etapa 172)`,
      );
    }
  }
}

// Header de producao (vercel.json). Comentario de JSON nao existe, entao o arquivo e
// JSON puro e o `JSON.parse` basta.
const VERCEL = resolve(__dirname, "..", "vercel.json");
const parsePolitica = (politica) => {
  const mapa = new Map();
  for (const d of politica.split(";")) {
    const [name, ...values] = d.trim().split(/\s+/);
    if (name) mapa.set(name.toLowerCase(), values);
  }
  return mapa;
};

let vercelSemHeader = false;
try {
  vercelSemHeader = existsSync(VERCEL);
  const vercel = vercelSemHeader
    ? JSON.parse(readFileSync(VERCEL, "utf8"))
    : { headers: [] };
  const cabecalhos = (vercel.headers ?? []).flatMap((h) => h.headers ?? []);
  const doHeaderBruto = cabecalhos.find(
    (h) => h.key.toLowerCase() === "content-security-policy",
  )?.value;
  // `vercel.json` ausente = repo sem deploy na Vercel (fixture dos testes de gate, clone
  // parcial). Nesse caso nao ha header a comparar; `index.html` ausente continua sendo erro.
  if (!doHeaderBruto) {
    if (vercelSemHeader) {
      errors.push(`  • ${VERCEL} não define o header Content-Security-Policy`);
    }
  } else {
    const politica = doHeaderBruto;
    const doHeader = parsePolitica(politica);
    if (!(doHeader.get("frame-ancestors") ?? []).includes("'none'")) {
      errors.push(
        "  • header CSP sem frame-ancestors 'none': a meta não consegue aplicar essa diretiva e o app volta a poder ser embutido em iframe",
      );
    }
    if (!(doHeader.get("object-src") ?? []).includes("'none'")) {
      errors.push("  • header CSP sem object-src 'none'");
    }
    // Todo token da meta precisa estar no header: o browser aplica as duas politicas
    // (interseccao), e um host que so exista em uma delas deixa de ser permitido.
    for (const [diretiva, tokens] of directives) {
      const doCabecalho = doHeader.get(diretiva) ?? [];
      for (const token of tokens) {
        if (!doCabecalho.some((v) => tokenMatches(v, token))) {
          errors.push(
            `  • header CSP de vercel.json não repete "${token}" de ${diretiva}: a interseção com a meta bloqueia o host em produção`,
          );
        }
      }
    }
  }
} catch (err) {
  errors.push(`  • não foi possível ler ${VERCEL}: ${err.message}`);
}
void vercelSemHeader;

if (errors.length) {
  console.error("❌ Validação de CSP falhou:\n" + errors.join("\n"));
  process.exit(1);
}

console.log(
  "✅ CSP validada (meta + header): fontes, estilos, scripts, conexões, imagens e workers liberados.",
);
