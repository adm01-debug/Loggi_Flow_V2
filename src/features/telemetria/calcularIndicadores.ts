/**
 * Etapa 196: calculo dos seis indicadores sobre os eventos ja carregados.
 *
 * O SQL de `indicadores.ts` roda no editor do banco; aqui a mesma conta e feita
 * no navegador para o painel, o que permite separar celular de computador e
 * comparar duas semanas sem uma consulta para cada numero.
 */
import { FLUXOS, type Fluxo } from "./indicadores";

export type TipoDispositivo = "celular" | "computador";

export interface EventoNavegacaoBruto {
  criadoEm: string;
  tipo: string;
  dispositivo: TipoDispositivo;
  usuario: string | null;
  metadata: Record<string, unknown>;
}

export interface LinhaVoltar {
  tela: string;
  origem: string;
  total: number;
  pessoas: number;
}

export interface LinhaAbandono {
  fluxo: string;
  etapa: number;
  tela: string;
  chegaram: number;
  avancaram: number;
  abandonoPct: number;
}

export interface LinhaTempo {
  tela: string;
  pessoas: number;
  mediaSegundos: number;
}

export interface LinhaRepeticao {
  tela: string;
  elemento: string;
  rotulo: string;
  repeticoes: number;
  pessoas: number;
}

export interface LinhaErroCampo {
  fluxo: string;
  campo: string;
  erros: number;
  pessoas: number;
}

export interface LinhaConclusao {
  fluxo: string;
  entraram: number;
  concluiram: number;
}

export interface ResumoDispositivo {
  eventos: number;
  pessoas: number;
  telas: number;
}

export interface IndicadoresCalculados {
  voltarPorTela: LinhaVoltar[];
  abandonoPorEtapa: LinhaAbandono[];
  tempoPrimeiraAcao: LinhaTempo[];
  repeticaoDeClique: LinhaRepeticao[];
  erroPorCampo: LinhaErroCampo[];
  conclusaoPorFluxo: LinhaConclusao[];
  porDispositivo: Record<TipoDispositivo, ResumoDispositivo>;
}

const JANELA_ACAO_MS = 5 * 60 * 1000;
const LIMITE_PADRAO = 5;

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor : "";
}

function contagemPorChave(
  eventos: EventoNavegacaoBruto[],
  filtro: (evento: EventoNavegacaoBruto) => boolean,
  chave: (evento: EventoNavegacaoBruto) => string,
): Map<string, { total: number; pessoas: Set<string> }> {
  const mapa = new Map<string, { total: number; pessoas: Set<string> }>();
  for (const evento of eventos) {
    if (!filtro(evento)) continue;
    const atual = mapa.get(chave(evento)) ?? { total: 0, pessoas: new Set<string>() };
    atual.total += 1;
    if (evento.usuario) atual.pessoas.add(evento.usuario);
    mapa.set(chave(evento), atual);
  }
  return mapa;
}

function ordenarDesc<T>(linhas: T[], valor: (linha: T) => number): T[] {
  return [...linhas].sort((a, b) => valor(b) - valor(a));
}

function voltarPorTela(eventos: EventoNavegacaoBruto[], limite: number): LinhaVoltar[] {
  const mapa = contagemPorChave(
    eventos,
    (evento) => evento.tipo === "voltar",
    (evento) => texto(evento.metadata.rota) + "|" + texto(evento.metadata.origem),
  );
  const linhas: LinhaVoltar[] = [];
  for (const [chave, valor] of mapa) {
    const partes = chave.split("|");
    linhas.push({
      tela: partes[0],
      origem: partes[1],
      total: valor.total,
      pessoas: valor.pessoas.size,
    });
  }
  return ordenarDesc(linhas, (linha) => linha.total).slice(0, limite);
}

function telasPorUsuario(eventos: EventoNavegacaoBruto[]): Map<string, Set<string>> {
  const mapa = new Map<string, Set<string>>();
  for (const evento of eventos) {
    if (evento.tipo !== "tela" || !evento.usuario) continue;
    const atual = mapa.get(evento.usuario) ?? new Set<string>();
    atual.add(texto(evento.metadata.rota));
    mapa.set(evento.usuario, atual);
  }
  return mapa;
}

function contarEtapa(
  visitas: Map<string, Set<string>>,
  tela: string,
  proxima: string | undefined,
): { chegaram: number; avancaram: number } {
  let chegaram = 0;
  let avancaram = 0;
  for (const telas of visitas.values()) {
    if (!telas.has(tela)) continue;
    chegaram += 1;
    if (proxima && telas.has(proxima)) avancaram += 1;
  }
  return { chegaram, avancaram };
}

function abandonoPorEtapa(
  eventos: EventoNavegacaoBruto[],
  fluxos: Fluxo[],
): LinhaAbandono[] {
  const visitas = telasPorUsuario(eventos);
  const linhas: LinhaAbandono[] = [];
  for (const fluxo of fluxos) {
    for (let indice = 0; indice < fluxo.etapas.length; indice += 1) {
      const tela = fluxo.etapas[indice];
      const proxima = fluxo.etapas[indice + 1];
      const { chegaram, avancaram } = contarEtapa(visitas, tela, proxima);
      linhas.push({
        fluxo: fluxo.id,
        etapa: indice + 1,
        tela,
        chegaram,
        avancaram,
        // A ultima etapa nao tem etapa seguinte: nao ha abandono para medir.
        abandonoPct:
          !proxima || chegaram === 0
            ? 0
            : Math.round(((chegaram - avancaram) / chegaram) * 1000) / 10,
      });
    }
  }
  return linhas;
}

function acumularTempo(
  lista: EventoNavegacaoBruto[],
  acumulado: Map<string, { total: number; soma: number }>,
): void {
  lista.sort((a, b) => a.criadoEm.localeCompare(b.criadoEm));
  for (let indice = 0; indice < lista.length - 1; indice += 1) {
    const atual = lista[indice];
    const seguinte = lista[indice + 1];
    if (atual.tipo !== "tela" || seguinte.tipo !== "acao") continue;
    if (texto(seguinte.metadata.rota) !== texto(atual.metadata.rota)) continue;
    const delta = Date.parse(seguinte.criadoEm) - Date.parse(atual.criadoEm);
    if (!Number.isFinite(delta) || delta < 0 || delta > JANELA_ACAO_MS) continue;
    const tela = texto(atual.metadata.rota);
    const valor = acumulado.get(tela) ?? { total: 0, soma: 0 };
    valor.total += 1;
    valor.soma += delta;
    acumulado.set(tela, valor);
  }
}

function tempoPrimeiraAcao(
  eventos: EventoNavegacaoBruto[],
  limite: number,
): LinhaTempo[] {
  const porUsuario = new Map<string, EventoNavegacaoBruto[]>();
  for (const evento of eventos) {
    if (!evento.usuario) continue;
    const lista = porUsuario.get(evento.usuario) ?? [];
    lista.push(evento);
    porUsuario.set(evento.usuario, lista);
  }
  const acumulado = new Map<string, { total: number; soma: number }>();
  for (const lista of porUsuario.values()) {
    acumularTempo(lista, acumulado);
  }
  const linhas: LinhaTempo[] = [];
  for (const [tela, valor] of acumulado) {
    linhas.push({
      tela,
      pessoas: valor.total,
      mediaSegundos: Math.round((valor.soma / valor.total / 1000) * 10) / 10,
    });
  }
  return ordenarDesc(linhas, (linha) => linha.mediaSegundos).slice(0, limite);
}

function repeticaoDeClique(
  eventos: EventoNavegacaoBruto[],
  limite: number,
): LinhaRepeticao[] {
  const mapa = contagemPorChave(
    eventos,
    (evento) => evento.tipo === "acao" && evento.metadata.repetiu === true,
    (evento) =>
      texto(evento.metadata.rota) +
      "|" +
      texto(evento.metadata.elemento) +
      "|" +
      texto(evento.metadata.texto),
  );
  const linhas: LinhaRepeticao[] = [];
  for (const [chave, valor] of mapa) {
    const partes = chave.split("|");
    linhas.push({
      tela: partes[0],
      elemento: partes[1],
      rotulo: partes.slice(2).join("|"),
      repeticoes: valor.total,
      pessoas: valor.pessoas.size,
    });
  }
  return ordenarDesc(linhas, (linha) => linha.repeticoes).slice(0, limite);
}

function erroPorCampo(eventos: EventoNavegacaoBruto[], limite: number): LinhaErroCampo[] {
  const mapa = contagemPorChave(
    eventos,
    (evento) => evento.tipo === "formulario",
    (evento) => texto(evento.metadata.fluxo) + "|" + texto(evento.metadata.campo),
  );
  const linhas: LinhaErroCampo[] = [];
  for (const [chave, valor] of mapa) {
    const partes = chave.split("|");
    linhas.push({
      fluxo: partes[0],
      campo: partes.slice(1).join("|"),
      erros: valor.total,
      pessoas: valor.pessoas.size,
    });
  }
  return ordenarDesc(linhas, (linha) => linha.erros).slice(0, limite);
}

function conclusaoPorFluxo(
  eventos: EventoNavegacaoBruto[],
  fluxos: Fluxo[],
): LinhaConclusao[] {
  const visitas = telasPorUsuario(eventos);
  return fluxos.map((fluxo) => {
    const primeira = fluxo.etapas[0];
    const ultima = fluxo.etapas[fluxo.etapas.length - 1];
    let entraram = 0;
    let concluiram = 0;
    for (const telas of visitas.values()) {
      if (!telas.has(primeira)) continue;
      entraram += 1;
      if (telas.has(ultima)) concluiram += 1;
    }
    return { fluxo: fluxo.id, entraram, concluiram };
  });
}

function resumoDispositivo(
  eventos: EventoNavegacaoBruto[],
  dispositivo: TipoDispositivo,
): ResumoDispositivo {
  const pessoas = new Set<string>();
  const telas = new Set<string>();
  let total = 0;
  for (const evento of eventos) {
    if (evento.dispositivo !== dispositivo) continue;
    total += 1;
    if (evento.usuario) pessoas.add(evento.usuario);
    if (evento.tipo === "tela") telas.add(texto(evento.metadata.rota));
  }
  return { eventos: total, pessoas: pessoas.size, telas: telas.size };
}

/** Recorta os eventos entre `inicio` e `fim` dias atras (fim exclusivo). */
export function eventosEntre(
  eventos: EventoNavegacaoBruto[],
  inicioDias: number,
  fimDias: number,
): EventoNavegacaoBruto[] {
  const agora = Date.now();
  const limiteRecente = agora - inicioDias * 24 * 60 * 60 * 1000;
  const limiteAntigo = agora - fimDias * 24 * 60 * 60 * 1000;
  return eventos.filter((evento) => {
    const momento = Date.parse(evento.criadoEm);
    return Number.isFinite(momento) && momento <= limiteRecente && momento > limiteAntigo;
  });
}

export function calcularIndicadores(
  eventos: EventoNavegacaoBruto[],
  fluxos: Fluxo[] = FLUXOS,
  limite = LIMITE_PADRAO,
): IndicadoresCalculados {
  return {
    voltarPorTela: voltarPorTela(eventos, limite),
    abandonoPorEtapa: abandonoPorEtapa(eventos, fluxos),
    tempoPrimeiraAcao: tempoPrimeiraAcao(eventos, limite),
    repeticaoDeClique: repeticaoDeClique(eventos, limite),
    erroPorCampo: erroPorCampo(eventos, limite),
    conclusaoPorFluxo: conclusaoPorFluxo(eventos, fluxos),
    porDispositivo: {
      celular: resumoDispositivo(eventos, "celular"),
      computador: resumoDispositivo(eventos, "computador"),
    },
  };
}
