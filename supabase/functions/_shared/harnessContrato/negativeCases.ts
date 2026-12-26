/**
 * Gerador de casos negativos (etapa 087). A partir do payload minimo valido da
 * funcao e da lista de campos obrigatorios, produz as variacoes que um schema
 * estrito precisa recusar: obrigatorio ausente, tipo trocado, vazio, nulo e
 * campo extra. Cada caso traz o `path` que o envelope de erro deve citar.
 *
 * Funcao pura: nao conhece handler nem rede, entao o teste do gerador roda
 * sozinho.
 */

export type TipoDoCampo = "string" | "number" | "boolean" | "array" | "object";

export interface CampoDoPayload {
  nome: string;
  tipo: TipoDoCampo;
  /** Obrigatorio por padrao. Campo opcional nao gera o caso "ausente". */
  obrigatorio?: boolean;
}

export interface CasoNegativo {
  /** Descricao curta para o nome do teste. */
  titulo: string;
  /** Variacao a aplicar no payload valido. */
  aplicar: (payload: Record<string, unknown>) => Record<string, unknown>;
  /** Caminho esperado em `fields[].path`, quando o caso aponta para um campo. */
  path?: string;
}

/** Valor de tipo errado para o tipo declarado. */
function valorInvalido(tipo: TipoDoCampo): unknown {
  switch (tipo) {
    case "string":
      return 12345;
    case "number":
      return "abc";
    case "boolean":
      return "sim";
    case "array":
      return { nao: "array" };
    case "object":
      return "nao-objeto";
  }
}

/** Copia rasa — o gerador nunca muta o payload de entrada. */
function clonar(payload: Record<string, unknown>): Record<string, unknown> {
  return { ...payload };
}

export function gerarCasosNegativos(
  _payloadValido: Record<string, unknown>,
  campos: CampoDoPayload[],
): CasoNegativo[] {
  const casos: CasoNegativo[] = [];

  for (const campo of campos) {
    if (campo.obrigatorio !== false) {
      casos.push({
        titulo: `${campo.nome} ausente`,
        path: campo.nome,
        aplicar: (p) => {
          const c = clonar(p);
          delete c[campo.nome];
          return c;
        },
      });
    }

    casos.push({
      titulo: `${campo.nome} com tipo trocado`,
      path: campo.nome,
      aplicar: (p) => ({ ...clonar(p), [campo.nome]: valorInvalido(campo.tipo) }),
    });

    for (const vazio of valoresVazios(campo.tipo)) {
      casos.push({
        titulo: `${campo.nome} como ${vazio.rotulo}`,
        path: campo.nome,
        aplicar: (p) => ({ ...clonar(p), [campo.nome]: vazio.valor }),
      });
    }
  }

  casos.push({
    titulo: "campo desconhecido",
    path: "campo_que_nao_existe",
    aplicar: (p) => ({
      ...clonar(p),
      campo_que_nao_existe: "valor",
    }),
  });

  return casos;
}

function valoresVazios(tipo: TipoDoCampo): { rotulo: string; valor: unknown }[] {
  const vazios: { rotulo: string; valor: unknown }[] = [{ rotulo: "null", valor: null }];
  switch (tipo) {
    case "string":
      vazios.push({ rotulo: "texto vazio", valor: "" });
      break;
    case "array":
      vazios.push({ rotulo: "array vazio", valor: [] });
      break;
    case "object":
      vazios.push({ rotulo: "objeto vazio", valor: {} });
      break;
    default:
      break;
  }
  return vazios;
}
