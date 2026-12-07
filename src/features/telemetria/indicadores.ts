/**
 * Etapa 195: definicao dos seis indicadores de navegacao e a consulta de cada
 * um, pronta para o painel (etapa 196) e para rodar no SQL editor.
 *
 * Fonte de dados: `telemetry_logs` (categoria `navegacao`, eventos gerados na
 * etapa 194 e nos instrumentos de clique e formulario da etapa 195). Os 8
 * fluxos vem da etapa 085.
 */

export type IdIndicador =
  | "voltar_por_tela"
  | "abandono_por_etapa"
  | "tempo_primeira_acao"
  | "repeticao_de_clique"
  | "erro_por_campo"
  | "conclusao_por_fluxo";

export interface Indicador {
  id: IdIndicador;
  titulo: string;
  pergunta: string;
  /** Consulta SQL somente leitura, sempre limitada a uma janela de dias. */
  consulta: string;
}

export interface Fluxo {
  id: string;
  titulo: string;
  /** Etapas na ordem em que a pessoa passa por elas. */
  etapas: string[];
}

/** Os 8 fluxos de varias etapas mapeados na etapa 085. */
export const FLUXOS: Fluxo[] = [
  {
    id: "cotacao_multicanal",
    titulo: "Cotacao multicanal",
    etapas: ["/cotacao-frete", "/cotacao-multicanal", "/despachos"],
  },
  {
    id: "importacao_massa",
    titulo: "Importacao em massa",
    etapas: ["/importacao-massa", "/coletas"],
  },
  {
    id: "coleta",
    titulo: "Coleta",
    etapas: ["/coletas", "/coletas/:id", "/despachos"],
  },
  {
    id: "conferencia_coleta",
    titulo: "Conferencia de coleta",
    etapas: ["/gestao-box", "/ocorrencias"],
  },
  {
    id: "onboarding",
    titulo: "Onboarding",
    etapas: ["/", "/configuracoes"],
  },
  {
    id: "mfa",
    titulo: "Verificacao em dois passos",
    etapas: ["/auth", "/"],
  },
  {
    id: "reset_senha",
    titulo: "Redefinicao de senha",
    etapas: ["/auth", "/reset-password"],
  },
  {
    id: "conciliacao",
    titulo: "Conciliacao financeira",
    etapas: ["/conciliacao", "/conciliacao-automatica", "/custos"],
  },
];

const WHERE_NAVEGACAO = (dias: number) =>
  `category = 'navegacao' and created_at >= now() - interval '${dias} days'`;

export function indicadorVoltarPorTela(dias = 7): Indicador {
  return {
    id: "voltar_por_tela",
    titulo: "Uso do Voltar por tela",
    pergunta: "Em que telas as pessoas voltam mais, e por qual controle?",
    consulta: `select
  metadata->>'rota'   as tela,
  metadata->>'origem' as origem,
  count(*)            as voltar,
  count(distinct user_id) as pessoas
from telemetry_logs
where ${WHERE_NAVEGACAO(dias)} and message = 'voltar'
group by 1, 2
order by 3 desc;`,
  };
}

export function indicadorAbandonoPorEtapa(dias = 7): Indicador {
  const etapas = FLUXOS.flatMap((fluxo) =>
    fluxo.etapas.map(
      (etapa, indice) =>
        `('${fluxo.id}', ${indice + 1}, '${etapa}')`,
    ),
  ).join(",\n    ");

  return {
    id: "abandono_por_etapa",
    titulo: "Abandono por etapa nos 8 fluxos",
    pergunta: "Onde cada fluxo perde a pessoa entre uma etapa e a seguinte?",
    consulta: `with etapas (fluxo, ordem, tela) as (
  values
    ${etapas}
),
visitas as (
  select user_id, metadata->>'rota' as tela, created_at
  from telemetry_logs
  where ${WHERE_NAVEGACAO(dias)} and message = 'tela'
),
chegaram as (
  select e.fluxo, e.ordem, e.tela, v.user_id
  from etapas e
  join visitas v on v.tela = e.tela
  group by 1, 2, 3, 4
),
avancaram as (
  select c.fluxo, c.ordem, c.user_id
  from chegaram c
  join etapas prox on prox.fluxo = c.fluxo and prox.ordem = c.ordem + 1
  join visitas v on v.user_id = c.user_id and v.tela = prox.tela
  group by 1, 2, 3
)
select
  c.fluxo,
  c.ordem as etapa,
  c.tela,
  count(distinct c.user_id) as chegaram,
  count(distinct a.user_id) as avancaram,
  round(
    100.0 * (count(distinct c.user_id) - count(distinct a.user_id))
    / greatest(count(distinct c.user_id), 1),
    1
  ) as abandono_pct
from chegaram c
left join avancaram a on a.fluxo = c.fluxo and a.ordem = c.ordem
group by 1, 2, 3
order by 1, 2;`,
  };
}

export function indicadorTempoPrimeiraAcao(dias = 7): Indicador {
  return {
    id: "tempo_primeira_acao",
    titulo: "Tempo ate a primeira acao",
    pergunta: "Quanto tempo a pessoa gasta so olhando a tela antes de agir?",
    consulta: `with telas as (
  select user_id, metadata->>'rota' as tela, created_at,
         row_number() over (partition by user_id order by created_at) as ordem
  from telemetry_logs
  where ${WHERE_NAVEGACAO(dias)} and message = 'tela'
),
acoes as (
  select user_id, metadata->>'rota' as tela, created_at,
         row_number() over (partition by user_id order by created_at) as ordem
  from telemetry_logs
  where ${WHERE_NAVEGACAO(dias)} and message = 'acao'
)
select
  t.tela,
  count(*) as pessoas,
  round(avg(extract(epoch from (a.created_at - t.created_at)))::numeric, 1)
    as media_segundos,
  percentile_cont(0.5) within group (
    order by extract(epoch from (a.created_at - t.created_at))
  ) as mediana_segundos
from telas t
join acoes a
  on a.user_id = t.user_id
 and a.ordem = t.ordem
 and a.created_at > t.created_at
 and a.created_at < t.created_at + interval '5 minutes'
group by 1
order by 3 desc;`,
  };
}

export function indicadorRepeticaoDeClique(dias = 7): Indicador {
  return {
    id: "repeticao_de_clique",
    titulo: "Repeticao de clique no mesmo elemento",
    pergunta: "Onde a pessoa clica de novo porque o primeiro clique nao respondeu?",
    consulta: `select
  metadata->>'rota'      as tela,
  metadata->>'elemento'  as elemento,
  metadata->>'texto'     as rotulo,
  count(*)               as repeticoes,
  count(distinct user_id) as pessoas
from telemetry_logs
where ${WHERE_NAVEGACAO(dias)}
  and message = 'acao'
  and metadata->>'repetiu' = 'true'
group by 1, 2, 3
order by 4 desc;`,
  };
}

export function indicadorErroPorCampo(dias = 7): Indicador {
  return {
    id: "erro_por_campo",
    titulo: "Erro de formulario por campo",
    pergunta: "Quais campos barram a conclusao dos formularios?",
    consulta: `select
  metadata->>'fluxo' as fluxo,
  metadata->>'campo' as campo,
  count(*)           as erros,
  count(distinct user_id) as pessoas
from telemetry_logs
where ${WHERE_NAVEGACAO(dias)} and message = 'formulario'
group by 1, 2
order by 3 desc;`,
  };
}

export function indicadorConclusaoPorFluxo(dias = 7): Indicador {
  return {
    id: "conclusao_por_fluxo",
    titulo: "Conclusao por fluxo",
    pergunta: "De quem entra no fluxo, quantos chegam ao fim?",
    consulta: `with etapas (fluxo, ordem, tela) as (
  values
    ${FLUXOS.flatMap((fluxo) =>
      fluxo.etapas.map((etapa, indice) => `('${fluxo.id}', ${indice + 1}, '${etapa}')`),
    ).join(",\n    ")}
),
visitas as (
  select user_id, metadata->>'rota' as tela
  from telemetry_logs
  where ${WHERE_NAVEGACAO(dias)} and message = 'tela'
)
select
  e.fluxo,
  max(e.ordem) as etapas,
  count(distinct case when e.ordem = 1 then v.user_id end) as entraram,
  count(distinct case when e.ordem = (select max(ordem) from etapas x where x.fluxo = e.fluxo)
    then v.user_id end) as concluiram
from etapas e
join visitas v on v.tela = e.tela
group by 1
order by 1;`,
  };
}

export function indicadoresDeNavegacao(dias = 7): Indicador[] {
  return [
    indicadorVoltarPorTela(dias),
    indicadorAbandonoPorEtapa(dias),
    indicadorTempoPrimeiraAcao(dias),
    indicadorRepeticaoDeClique(dias),
    indicadorErroPorCampo(dias),
    indicadorConclusaoPorFluxo(dias),
  ];
}
