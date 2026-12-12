/**
 * Etapas 108 e 109 do PLANO_UX_NAVEGACAO_200_ETAPAS: um so lugar para a
 * mensagem de falha.
 *
 * O padrao da tela era `toast.error("Erro: " + error.message)` — o usuario lia
 * um texto tecnico do banco e nao sabia se devia tentar de novo, esperar ou
 * chamar o suporte. Aqui a mensagem junta tres coisas: o que falhou (a acao que
 * a tela descreve), o porque em portugues claro e o que fazer agora.
 */

export type AcaoFalha = "conectar" | "repetir" | "aguardar" | "suporte";

export interface MensagemFalha {
  /** Uma linha, pronta para o titulo do aviso ou do estado de erro. */
  titulo: string;
  /** Explicacao em portugues com a causa provavel (nao o texto cru do banco). */
  explicacao: string;
  /** O que o usuario deve fazer agora. */
  oQueFazer: string;
  acao: AcaoFalha;
  /** Texto tecnico original, so para o detalhe miudo / suporte. */
  detalhe?: string;
}

function normalizar(erro: unknown): { mensagem: string; nome: string; status: number } {
  const mensagem = (
    typeof erro === "string" ? erro : ((erro as Error)?.message ?? "")
  ).trim();
  const nome = String((erro as { name?: string })?.name ?? "").toLowerCase();
  const status = Number(
    (erro as { status?: number; code?: number })?.status ??
      (erro as { code?: number })?.code ??
      0,
  );
  return { mensagem, nome, status };
}

const TEXTO_TECNICO =
  /violates|constraint|duplicate key|relation "|column "|syntax error|row-level security|jwt|permission denied for|pgrst\d+|\b5\d\d\b|undefined is not|null is not|is not a function/i;

const DUPLICADO =
  /duplicate key|already exists|23505|já existe|ja existe/i;
const SEM_PERMISSAO =
  /row-level security|permission denied|jwt|401|403|não autorizado|nao autorizado|insufficient/i;
const SEM_SESSAO = /jwt expired|invalid jwt|401/i;
/**
 * Etapa 044: a RTE recusa atualizar contato/NF-e de cotação vencida. Sem texto
 * proprio o operador lê "Não foi possível atualizar o contato" e não sabe que
 * precisa recotar antes.
 */
const COTACAO_EXPIRADA = /expir|vencid|validade/i;
/**
 * Etapa 075 item 3: a RTE responde 403 quando a conta nao esta liberada para
 * reagendar. "Peca a um administrador" nao serve aqui — o caminho e consultar as
 * datas que a propria transportadora libera e reagendar por elas.
 */
const REAGENDAMENTO = /reagend|reschedul/i;
const FALA_DE_COTACAO = /cota[cç][aã]?o|quotation/i;

/**
 * Monta a mensagem a partir da acao que falhou (ex.: "salvar a transportadora")
 * e do erro recebido.
 */
export function mensagemDeFalha(
  acao: string,
  erro?: unknown,
): MensagemFalha {
  const { mensagem, nome, status } = normalizar(erro);
  const offline =
    typeof navigator !== "undefined" && navigator.onLine === false;

  const base: MensagemFalha = {
    titulo: `Não foi possível ${acao}`,
    explicacao: "A operação não foi concluída.",
    oQueFazer: "Tente de novo em alguns segundos.",
    acao: "repetir",
    detalhe: mensagem || undefined,
  };

  if (offline) {
    return {
      ...base,
      explicacao: "O navegador está sem conexão com a internet.",
      oQueFazer: "Verifique o Wi-Fi ou o cabo e tente de novo. Nada foi perdido.",
      acao: "conectar",
    };
  }
  if (COTACAO_EXPIRADA.test(mensagem) && FALA_DE_COTACAO.test(mensagem)) {
    return {
      ...base,
      explicacao: "A cotação na transportadora já venceu.",
      oQueFazer:
        "Cotar de novo (Recotar) e repetir a ação com a cotação nova.",
      acao: "repetir",
      detalhe: mensagem || undefined,
    };
  }
  if (
    nome === "aborterror" ||
    status === 408 ||
    status === 504 ||
    /timed? ?out|timeout|demorou/i.test(mensagem)
  ) {
    return {
      ...base,
      explicacao: "O servidor demorou para responder e a conexão foi encerrada.",
      oQueFazer: "Aguarde alguns segundos e tente de novo.",
      acao: "aguardar",
    };
  }
  if (SEM_SESSAO.test(mensagem)) {
    return {
      ...base,
      explicacao: "Sua sessão expirou.",
      oQueFazer: "Entre novamente para continuar de onde parou.",
      acao: "suporte",
    };
  }
  if (status === 403 && REAGENDAMENTO.test(acao)) {
    return {
      ...base,
      explicacao: "A transportadora não liberou o reagendamento para esta conta.",
      oQueFazer:
        "Consultar as \"Datas disponíveis\" desta coleta: a RTE mostra os dias que aceita e o reagendamento abre já preenchido.",
      acao: "repetir",
      detalhe: mensagem || undefined,
    };
  }
  if (SEM_PERMISSAO.test(mensagem) || status === 403) {
    return {
      ...base,
      explicacao: "Sua conta não tem permissão para esta operação.",
      oQueFazer: "Peça a um administrador para liberar o acesso.",
      acao: "suporte",
    };
  }
  if (DUPLICADO.test(mensagem) || status === 409) {
    return {
      ...base,
      explicacao: "Já existe um registro com estes dados.",
      oQueFazer: "Abra o registro existente e edite, em vez de criar outro.",
      acao: "repetir",
    };
  }
  if (status >= 500 || /\b5\d\d\b|internal server error|bad gateway/i.test(mensagem)) {
    return {
      ...base,
      explicacao: "A falha é do lado do sistema, não da sua conexão.",
      oQueFazer: "Tente de novo em instantes; se continuar, avise o suporte com o horário.",
      acao: "suporte",
    };
  }
  if (/failed to fetch|network ?error|network request failed/i.test(mensagem)) {
    return {
      ...base,
      explicacao: "A comunicação com o servidor foi interrompida.",
      oQueFazer: "Tente de novo. Se continuar, verifique a sua rede.",
      acao: "conectar",
    };
  }
  if (mensagem && !TEXTO_TECNICO.test(mensagem)) {
    // Mensagem em portugues escrita pela propria regra de negocio: serve como
    // explicacao, e a acao padrao e tentar de novo.
    return {
      ...base,
      explicacao: mensagem.replace(/^erro:\s*/i, ""),
    };
  }
  if (mensagem) {
    return {
      ...base,
      explicacao: "O sistema não conseguiu concluir esta operação.",
      oQueFazer:
        "Tente de novo. Se repetir, avise o suporte com o detalhe técnico abaixo.",
      acao: "suporte",
    };
  }
  return base;
}

/**
 * Texto unico para o aviso simples: o que falhou, por que e o que fazer.
 * O detalhe tecnico so entra quando existe, no fim e entre parenteses — e o
 * que o suporte usa para achar o caso.
 */
export function textoDeFalha(acao: string, erro?: unknown): string {
  const m = mensagemDeFalha(acao, erro);
  const base = `${m.titulo}. ${m.explicacao} ${m.oQueFazer}`;
  return m.detalhe ? `${base} (Detalhe: ${m.detalhe})` : base;
}

/**
 * So a parte explicativa (por que falhou + o que fazer), para a tela usar junto
 * com um titulo que ela mesma escreve.
 */
export function descreverFalha(erro?: unknown, acao = "concluir a ação"): string {
  const m = mensagemDeFalha(acao, erro);
  const base = `${m.explicacao} ${m.oQueFazer}`;
  return m.detalhe ? `${base} (Detalhe: ${m.detalhe})` : base;
}
