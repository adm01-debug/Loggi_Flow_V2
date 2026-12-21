#!/usr/bin/env node
// Consolida os anexos da auditoria de 2026-12-05 (+ delta e banco de 12-14) em um CSV único de itens.
// Uso: node scripts/auditoria/consolidar-itens.mjs <pasta-anexos> <saida.csv> <saida-resumo.json>
// Só lê markdown; não toca banco nem código. Ver scripts/auditoria/README.md.
import fs from "node:fs";
import path from "node:path";

const [dir, outCsv, outJson] = process.argv.slice(2);
if (!dir || !outCsv || !outJson) {
  console.error("uso: consolidar-itens.mjs <pasta-anexos> <saida.csv> <saida-resumo.json>");
  process.exit(1);
}

const STATUS = [
  "INICIADO-ABANDONADO",
  "NÃO INICIADO",
  "NÃO VERIFICADO",
  "IMPLEMENTADO",
  "DESCOMISSIONAR",
  "BLOQUEADO",
  "OBSOLETO",
  "PARCIAL",
  "ERRADO",
];
const normStatus = (s) => {
  const t = (s || "").replace(/\*/g, "").toUpperCase();
  return STATUS.find((x) => t.includes(x)) || "";
};
const cells = (l) => l.split("|").slice(1, -1).map((c) => c.trim());
const clean = (s) => (s || "").replace(/\s+/g, " ").trim();

const ANEXO_NOME = {
  A: "Relatório de 12-05 reconferido",
  B: "Fichas de pendência",
  C: "Telas e navegação",
  D: "Edge functions",
  E1: "Planos Google Maps e UX",
  E2: "Plano de transportadoras (RTE)",
  E3: "Planos Braspress, Front e Melhorias",
  F: "Auditorias antigas",
  G: "Banco ao vivo (12-05)",
  H1: "Catálogo de funcionalidades — operação",
  H2: "Catálogo de funcionalidades — plataforma",
  I1: "Plano Front reconferido (1/3)",
  I2: "Plano Front reconferido (2/3)",
  I3: "Plano Front reconferido (3/3)",
};

const rows = [];
const files = fs.readdirSync(dir).filter((f) => /^(A|B|C|D|E1|E2|E3|F|G|H1|H2|I1|I2|I3)_.*\.md$/.test(f));
for (const f of files.sort()) {
  const anexo = f.split("_")[0];
  const lines = fs.readFileSync(path.join(dir, f), "utf8").split("\n");
  let header = null;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!l.startsWith("|")) { header = null; continue; }
    if (/^\|\s*-{3,}/.test(l)) continue;
    const c = cells(l);
    const next = lines[i + 1] || "";
    if (/^\|\s*:?-{3,}/.test(next)) { header = c.map((h) => h.toLowerCase()); continue; }
    if (!header) continue;
    const col = (re) => header.findIndex((h) => re.test(h));
    let iStatus = col(/status reconferido/);
    if (iStatus < 0) iStatus = col(/^status/);
    const iId = col(/^(id|módulo)$/);
    const iItem = col(/item planejado|^item$|funcionalidade|^problema$/);
    const iFonte = col(/fonte|planejada em/);
    const iEvid = col(/evid|prova/);
    const iEfeito = col(/efeito|o que falta/);
    // G (banco ao vivo): tabela de achados novos não tem coluna Status
    if (anexo === "G" && iStatus < 0 && iId >= 0 && /^DB-NEW/.test(c[iId] || "")) {
      rows.push({ anexo, id: c[iId], modulo: "", item: clean(c[iItem]), fonte: "banco ao vivo 2026-12-05", status: "ERRADO", evidencia: clean(c[iEvid]), falta: clean(c[iEfeito]) });
      continue;
    }
    if (iStatus < 0 || iItem < 0) continue;
    const st = normStatus(c[iStatus]);
    if (!st) continue; // linha de resumo ou numérica
    let id = iId >= 0 ? clean(c[iId]) : "";
    let modulo = "";
    if (header[iId] === "módulo") { modulo = id; id = ""; }
    rows.push({
      anexo,
      id,
      modulo,
      item: clean(c[iItem]),
      fonte: iFonte >= 0 ? clean(c[iFonte]) : "",
      status: st,
      evidencia: iEvid >= 0 ? clean(c[iEvid]) : "",
      falta: iEfeito >= 0 ? clean(c[iEfeito]) : "",
    });
  }
}

// Delta 05/12 -> 14/12: IDs resolvidos ou melhorados pelos 385 commits
const ID_RE = /\b(?:RTE|UX|FRONT|BRP|GMAPS|DB-NEW|OLD-\d{4}|EDGE-[\w-]+|UI-[\w-]+|MEL|O|A|S2|M)-?\d+[\w-]*|#\d{1,2}\b|\b\d{2}-\d{2}\b|\bS\d{1,2}\b/g;
const resolvidos = new Map();
const melhorou = new Map();
for (const f of fs.readdirSync(dir).filter((f) => /^J_delta_pos_0512_parte_\d+\.md$/.test(f))) {
  for (const l of fs.readFileSync(path.join(dir, f), "utf8").split("\n")) {
    if (!l.startsWith("|")) continue;
    const c = cells(l);
    if (c.length < 4 || /^-+$/.test(c[0]) || /^commit$/i.test(c[0])) continue;
    const sit = (c[3] || "").toUpperCase();
    const ids = (c[2] || "").match(ID_RE) || [];
    const alvo = /NÃO RESOLV/.test(sit) ? null : /RESOLVIDO/.test(sit) ? resolvidos : /MELHOR/.test(sit) ? melhorou : null;
    if (!alvo) continue;
    for (const id of ids) if (!alvo.has(id)) alvo.set(id, c[0].replace(/`/g, "").slice(0, 12));
  }
}
const chaveId = (id) => (id.match(ID_RE) || []);

// Regressões que entraram depois de 05/12 (J_resumo_delta_ate_1412.md e G2)
const regressoes = [
  { id: "REG-01", item: "Webhook genérico grava \"não entregue\" como ENTREGUE", evidencia: "fab4ddc; supabase/functions/_shared/carrierStatusCanonico.ts:291-302,338-341 (corrigido depois pelo #1056, deploy bloqueado)", falta: "Confirmar o #1056 em produção quando o Vercel destravar" },
  { id: "REG-02", item: "Rastreio automático Rodonaves recebe 401 em toda rodada (jobs 116–118)", evidencia: "c873e74; supabase/migrations/20261212220000_rte_cron_sync_ocorrencia.sql:30,38,46; net._http_response 401 UNAUTHORIZED_NO_AUTH_HEADER (G2, DB-NEW-09)", falta: "Cron enviar segredo interno ou Authorization (migration)" },
  { id: "REG-03", item: "Duas migrations com a mesma versão 20261207023000", evidencia: "f2b5b16", falta: "Renumerar uma das migrations e conferir schema_migrations" },
  { id: "REG-04", item: "Investimento novo em Bitrix24, contra a decisão de descomissionar", evidencia: "7e286dd, 5c277a8, cb8dc25", falta: "Decidido: não reverter — Bitrix24 descomissionado em 2026-12-15 (migration 20261215200000)" },
  { id: "REG-05", item: "CORS das edges fecha se o secret ALLOWED_ORIGINS faltar", evidencia: "383eba1", falta: "Conferir o secret em produção (NÃO VERIFICADO)" },
  { id: "REG-06", item: "Fila offline com tela, mas nada a alimenta", evidencia: "queueOperation em src/hooks/.../useOnlineStatus.tsx:138 sem chamador", falta: "Chamar queueOperation nas escritas offline" },
  { id: "REG-07", item: "Tela de geobloqueio grava regras que nenhum servidor lê", evidencia: "SEG-02 (J parte 01)", falta: "Aplicar as regras no validate-login/edge" },
];
for (const r of regressoes) rows.push({ anexo: "J", modulo: "", fonte: "delta 05/12→14/12", status: "REGRESSÃO", ...r });

// Área por palavras-chave (ordem = prioridade)
const AREAS = [
  ["Bitrix24 (descomissionar)", /bitrix/i],
  ["Segurança, LGPD e acesso", /\b(S\d{1,2}|SEG|AUT|LGP|USR)\b|rls|policy|policies|2fa|mfa|lgpd|segur|credencia|senha|xss|csp|login|papel|pap[eé]is|permiss|segredo|secret|token|auth|cadastro de conta|autocadastro|bloqueio|cors|vazar|vaza|sess[aã]o|sess[oõ]es|aal2|rate limit|ratelimit/i],
  ["Transportadoras e integrações", /\b(RTE|BRP)-|rodonaves|lalamove|melhor envio|braspress|total express|correios|transportadora|carrier|frete avulso|coleta rte|\bRTE\b|\bCEP\b/i],
  ["Mapas e geolocalização", /\bGMAPS|mapa|mapbox|geocod|google maps|zona de risco|clima|rota(s)? |coordenad/i],
  ["Infra, CI, testes e deploy", /\bFRONT-|teste|test\b|\bci\b|workflow|deploy|vercel|cron|job \d|migration|observab|health|slo\b|sentry|monitor|contrato|contract|lint|typecheck|build|backup|pwa|offline|bundle|heartbeat|rollback|reten[cç][aã]o|circuit|timeout|retentativa|\bsync\b|\bRPO\b|cobertura \d|seed|VITE_|flags?\b/i],
  ["Dados e banco", /\bDB-NEW|tabela|coluna|banco|trigger|schema|rpc|enum|vault|índice|indice|soft delete|deleted_at/i],
  ["Operação: entregas, coletas, cotação e financeiro", /entrega|coleta|cota[cç]|frete|concilia|fatura|custo|ocorr[eê]ncia|reversa|kanban|box|despacho|cliente|fornecedor|financeir|relat[óo]rio|export|devolu[cç][aã]o|api p[úu]blica/i],
  ["Gamificação", /\bxp\b|ranking|conquista|loja|moeda|gamifica|recompensa/i],
  ["Notificações", /whatsapp|e-mail|email|push|notifica/i],
  ["Painéis, IA e indicadores", /ia\b|previs|nexus|dashboard|painel|otif|\bsla\b|indicador|kpi|assistente/i],
  ["Telas e UX", /\bUX-|\bUI-|tela|navega|menu|acessib|formul|bot[ãa]o|layout|atalho|busca|barra|rolagem|pino|perfil|timeline|hud|aviso/i],
  ["Documentação e código morto", /\.md\b|manual|adr|\bdoc|documenta|contexto gerado|\bQA-|c4 |marcadores|prontid[aã]o|sem consumidor|morto|hooks? sem|webhooks? de sa[ií]da/i],
];
const PREFIXO = [
  [/^(UX|UI)-/, "Telas e UX"],
  [/^(RTE|BRP)-/, "Transportadoras e integrações"],
  [/^GMAPS-/, "Mapas e geolocalização"],
  [/^FRONT-/, "Infra, CI, testes e deploy"],
  [/^DB-NEW/, "Dados e banco"],
];
const areaDe = (r) => {
  if (/bitrix/i.test(`${r.item} ${r.falta}`)) return "Bitrix24 (descomissionar)";
  for (const [re, nome] of PREFIXO) if (re.test(r.id || "")) return nome;
  const txt = `${r.modulo} ${r.id} ${r.item} ${r.falta}`;
  for (const [nome, re] of AREAS) if (re.test(txt)) return nome;
  return "Outros";
};

const TIPO = {
  PARCIAL: "Existe, mas falta ligar ou completar",
  ERRADO: "Implementado com falha",
  "NÃO INICIADO": "Planejado e nunca iniciado",
  "INICIADO-ABANDONADO": "Iniciado e abandonado",
  BLOQUEADO: "Parado ou bloqueado",
  "NÃO VERIFICADO": "Não verificável daqui",
  DESCOMISSIONAR: "Bitrix24 (descomissionar)",
  REGRESSÃO: "Regressão: entrou depois de 05/12",
  IMPLEMENTADO: "Fechado (implementado)",
  OBSOLETO: "Fechado (obsoleto)",
};
const decisaoDono = (r) => r.status === "BLOQUEADO" || /dono|decis[aã]o|contrato|custo|credencial|conta google|aprova/i.test(`${r.evidencia} ${r.falta}`);

const out = [];
for (const r of rows) {
  let situacao = r.status;
  let delta = "";
  const ids = chaveId(r.id || "");
  const hit = ids.find((x) => resolvidos.has(x));
  const hitM = ids.find((x) => melhorou.has(x));
  if (situacao !== "IMPLEMENTADO" && situacao !== "OBSOLETO" && situacao !== "REGRESSÃO") {
    if (hit) { delta = `RESOLVIDO depois de 05/12 (${resolvidos.get(hit)})`; situacao = "RESOLVIDO-POS-0512"; }
    else if (hitM) delta = `MELHOROU depois de 05/12 (${melhorou.get(hitM)}), ainda aberto`;
  }
  const aberto = !["IMPLEMENTADO", "OBSOLETO", "RESOLVIDO-POS-0512"].includes(situacao);
  out.push({
    anexo: r.anexo,
    anexo_nome: ANEXO_NOME[r.anexo] || "Delta 05/12→14/12",
    id: r.id,
    modulo: r.modulo,
    item: r.item,
    fonte: r.fonte,
    status_0512: r.status,
    delta_1412: delta,
    aberto: aberto ? "sim" : "não",
    tipo: situacao === "RESOLVIDO-POS-0512" ? "Fechado (resolvido depois de 05/12)" : TIPO[r.status] || r.status,
    area: areaDe(r),
    depende_do_dono: aberto && decisaoDono(r) ? "sim" : "não",
    evidencia: r.evidencia,
    o_que_falta: r.falta,
  });
}

const cols = Object.keys(out[0]);
const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
fs.writeFileSync(outCsv, "﻿" + [cols.join(","), ...out.map((o) => cols.map((c) => esc(o[c])).join(","))].join("\n") + "\n");

const conta = (arr, k) => arr.reduce((a, o) => ((a[o[k]] = (a[o[k]] || 0) + 1), a), {});
const abertos = out.filter((o) => o.aberto === "sim");
const resumo = {
  total_linhas: out.length,
  abertos: abertos.length,
  fechados: out.length - abertos.length,
  depende_do_dono: abertos.filter((o) => o.depende_do_dono === "sim").length,
  por_tipo_abertos: conta(abertos, "tipo"),
  por_area_abertos: conta(abertos, "area"),
  por_anexo_abertos: conta(abertos, "anexo"),
  fechados_por_tipo: conta(out.filter((o) => o.aberto === "não"), "tipo"),
  ids_resolvidos_no_delta: resolvidos.size,
  ids_melhorados_no_delta: melhorou.size,
};
fs.writeFileSync(outJson, JSON.stringify(resumo, null, 2) + "\n");
console.log(JSON.stringify(resumo, null, 2));
