/**
 * Etapa 011 do PLANO_GOOGLE_MAPS_150_ETAPAS: contrato unico de provedor de mapas.
 *
 * Nenhuma tela fala com Google, Mapbox ou OpenStreetMap direto — todas pedem uma
 * destas operacoes. Todo resultado carrega de onde veio e ate quando vale, para
 * cache, medicao de custo e guarda de licenca (etapa 018).
 * Regras de licenca e de troca de provedor: `docs/adr/0019-provedores-de-mapa.md` (etapa 008).
 */

export type ProvedorDeMapa = "google" | "mapbox" | "openstreetmap";

export interface MetadadosDoProvedor {
  provedor: ProvedorDeMapa;
  /** ISO 8601 de quando o dado foi obtido. */
  obtido_em: string;
  /** ISO 8601 de quando o dado deixa de valer; `null` = nao expira. */
  expira_em: string | null;
}

export type ResultadoDoProvedor<T> = MetadadosDoProvedor & {
  dados: T;
  /** `true` quando veio do cache local em vez da API. */
  cache?: boolean;
};

export interface EnderecoConsultavel {
  logradouro: string;
  numero?: string;
  bairro?: string;
  cidade: string;
  uf: string;
  cep?: string;
  pais?: string;
}

export interface Coordenada {
  latitude: number;
  longitude: number;
}

export interface EnderecoGeocodificado {
  coordenada: Coordenada;
  endereco_formatado: string;
  precisao: "numero" | "rua" | "bairro" | "cidade" | "aproximado";
}

export interface EnderecoValidado {
  valido: boolean;
  /** Motivo da recusa; vazio quando `valido`. */
  problema: string | null;
  coordenada: Coordenada | null;
}

export interface RotaCalculada {
  distancia_km: number;
  duracao_min: number;
  geometria: string | null;
  pedagio_estimado: number | null;
}

export interface MatrizDeDistancias {
  origens: Coordenada[];
  destinos: Coordenada[];
  /** `distancias[i][j]` = km da origem i ao destino j. */
  distancias_km: number[][];
  duracoes_min: number[][];
}

export interface ParadaRoteirizada {
  coordenada: Coordenada;
  ordem: number;
  chegada_prevista: string;
}

export interface Roteirizacao {
  paradas: ParadaRoteirizada[];
  distancia_km: number;
  duracao_min: number;
}

export interface MapaEstatico {
  /** URL da imagem, quando o provedor gera imagem. */
  url: string | null;
  largura: number;
  altura: number;
}

/** Operacoes que todo provedor tem que implementar. */
export interface ContratoDeProvedorDeMapa {
  provedor: ProvedorDeMapa;
  geocodificar(
    endereco: EnderecoConsultavel,
  ): Promise<ResultadoDoProvedor<EnderecoGeocodificado>>;
  validarEndereco(
    endereco: EnderecoConsultavel,
  ): Promise<ResultadoDoProvedor<EnderecoValidado>>;
  rota(
    origem: Coordenada,
    destino: Coordenada,
  ): Promise<ResultadoDoProvedor<RotaCalculada>>;
  matriz(
    origens: Coordenada[],
    destinos: Coordenada[],
  ): Promise<ResultadoDoProvedor<MatrizDeDistancias>>;
  roteirizar(
    origem: Coordenada,
    paradas: Coordenada[],
  ): Promise<ResultadoDoProvedor<Roteirizacao>>;
  mapaEstatico(
    centro: Coordenada,
    zoom: number,
  ): Promise<ResultadoDoProvedor<MapaEstatico>>;
}

export interface OpcoesDoResultado {
  provedor: ProvedorDeMapa;
  /** Quantos dias o dado vale; `null`/ausente = nao expira. */
  validadeDias?: number | null;
  agora?: Date;
  cache?: boolean;
}

const DIA_MS = 24 * 60 * 60 * 1000;

export function criarResultado<T>(
  dados: T,
  opcoes: OpcoesDoResultado,
): ResultadoDoProvedor<T> {
  const agora = opcoes.agora ?? new Date();
  const validade = opcoes.validadeDias ?? null;
  const resultado: ResultadoDoProvedor<T> = {
    provedor: opcoes.provedor,
    obtido_em: agora.toISOString(),
    expira_em:
      validade === null ? null : new Date(agora.getTime() + validade * DIA_MS).toISOString(),
    dados,
  };
  if (opcoes.cache !== undefined) resultado.cache = opcoes.cache;
  return resultado;
}

/** `true` quando o resultado nao pode mais ser usado como verdade. */
export function resultadoExpirado(
  resultado: MetadadosDoProvedor,
  agora: Date = new Date(),
): boolean {
  if (resultado.expira_em === null) return false;
  const limite = Date.parse(resultado.expira_em);
  if (Number.isNaN(limite)) return true;
  return agora.getTime() >= limite;
}

/** Garante em tempo de execucao que o resultado tem a trilha de provedor. */
export function resultadoTemTrilha(resultado: unknown): resultado is MetadadosDoProvedor {
  if (!resultado || typeof resultado !== "object") return false;
  const registro = resultado as Record<string, unknown>;
  return (
    (registro.provedor === "google" ||
      registro.provedor === "mapbox" ||
      registro.provedor === "openstreetmap") &&
    typeof registro.obtido_em === "string"
  );
}
