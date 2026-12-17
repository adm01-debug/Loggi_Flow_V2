import { AlertTriangle, RefreshCw, ArrowLeft, WifiOff, Clock, ServerCrash } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Etapa 110 do PLANO_UX_NAVEGACAO_200_ETAPAS: quedas de rede, demoras e falhas
 * do servidor chegavam todas com o mesmo texto de "erro". Aqui cada uma vira
 * uma acao diferente — conectar, esperar, pedir ao suporte.
 */
export type TipoFalha = "rede" | "timeout" | "servidor" | "desconhecido";

/**
 * Classifica o erro recebido so pela evidencia: navegador offline, nome de erro
 * de rede/rede lenta (fetch, timeout, abort) e status 5xx do servidor. O que nao
 * encaixa fica em "desconhecido" e segue o texto generico de sempre.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function classificarFalha(erro: unknown): TipoFalha {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return "rede";
  }
  if (!erro) return "desconhecido";

  const mensagem = (
    typeof erro === "string" ? erro : ((erro as Error)?.message ?? "")
  ).toLowerCase();
  const nome = String((erro as { name?: string })?.name ?? "").toLowerCase();
  const status = Number(
    (erro as { status?: number; code?: number })?.status ??
      (erro as { code?: number })?.code ??
      0,
  );

  if (
    nome === "aborterror" ||
    status === 408 ||
    status === 504 ||
    /timed? ?out|timeout|demorou/i.test(mensagem)
  ) {
    return "timeout";
  }
  if (status >= 500) return "servidor";
  if (
    nome === "typeerror" &&
    /fetch|network|load failed|failed to fetch/i.test(mensagem)
  ) {
    return "rede";
  }
  if (/failed to fetch|network ?error|network request failed/i.test(mensagem)) {
    return "rede";
  }
  if (/\b5\d\d\b|internal server error|bad gateway|service unavailable/i.test(mensagem)) {
    return "servidor";
  }
  return "desconhecido";
}

const TEXTO_POR_TIPO: Record<
  Exclude<TipoFalha, "desconhecido">,
  { title: string; description: string; retryLabel: string }
> = {
  rede: {
    title: "Sem conexão com a internet",
    description:
      "O navegador está sem rede. Verifique o Wi-Fi ou o cabo e tente de novo — nada do que você digitou foi perdido.",
    retryLabel: "Tentar de novo",
  },
  timeout: {
    title: "O servidor demorou demais para responder",
    description:
      "A conexão existe, mas a resposta não chegou a tempo. Aguarde alguns segundos e tente de novo.",
    retryLabel: "Tentar de novo agora",
  },
  servidor: {
    title: "O servidor falhou ao responder",
    description:
      "Isso não é problema da sua conexão: a falha é do lado do sistema. Tente novamente em instantes; se continuar, avise o suporte com o horário.",
    retryLabel: "Tentar de novo",
  },
};

const ICONE_POR_TIPO = {
  rede: WifiOff,
  timeout: Clock,
  servidor: ServerCrash,
  desconhecido: AlertTriangle,
} as const;

/**
 * Etapa 112 do PLANO_UX_NAVEGACAO_200_ETAPAS: as 30 paginas sem estado de erro
 * mostravam tabela vazia ou tela em branco. Este e o componente unico: o que
 * falhou, o que fazer agora e um caminho alternativo.
 */
export interface ErrorStateProps {
  title?: string;
  description?: string;
  /** Texto do detalhe tecnico vindo do erro, exibido em letra miuda. */
  detail?: string;
  onRetry?: () => void;
  retryLabel?: string;
  /** Rota do caminho alternativo (opcional). */
  alternativeTo?: string;
  alternativeLabel?: string;
  className?: string;
  size?: "sm" | "md";
  /** Erro que originou a tela; define o texto e a acao (etapa 110). */
  error?: unknown;
  /** Forca o tipo quando quem chamou ja sabe qual e. */
  tipo?: TipoFalha;
}

export function ErrorState({
  title,
  description,
  detail,
  onRetry,
  retryLabel,
  alternativeTo,
  alternativeLabel = "Voltar",
  className,
  size = "md",
  error,
  tipo,
}: ErrorStateProps) {
  const tipoFalha = tipo ?? classificarFalha(error);
  const textoTipo =
    tipoFalha === "desconhecido" ? null : TEXTO_POR_TIPO[tipoFalha];
  // O titulo continua dizendo o que falhou (ex.: "Erro ao carregar clientes");
  // a explicacao do tipo de falha vai junto quando quem chamou nao deu uma.
  const tituloFinal = title || textoTipo?.title || "Nao foi possivel carregar esta area";
  const descricaoFinal =
    description ||
    textoTipo?.description ||
    (title
      ? "A conexao com o servidor falhou ou a resposta veio incompleta."
      : undefined);
  const rotuloRetry = retryLabel ?? textoTipo?.retryLabel ?? "Tentar novamente";
  const Icone = ICONE_POR_TIPO[tipoFalha];

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center text-center rounded-2xl border border-destructive/30 bg-destructive/5",
        size === "sm" ? "gap-3 p-6" : "gap-4 p-10",
        className,
      )}
    >
      <div
        className={cn(
          "rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center",
          size === "sm" ? "h-10 w-10" : "h-14 w-14",
        )}
      >
        <Icone data-tipo-falha={tipoFalha} className={size === "sm" ? "h-5 w-5" : "h-7 w-7"} />
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className={cn("font-bold text-foreground", size === "sm" ? "text-sm" : "text-lg")}>
          {tituloFinal}
        </h3>
        {descricaoFinal && (
          <p className={cn("text-muted-foreground", size === "sm" ? "text-xs" : "text-sm")}>
            {descricaoFinal}
          </p>
        )}
        {detail && (
          <p className="text-[11px] text-muted-foreground/80 break-words line-clamp-3">{detail}</p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {onRetry && (
          <Button size={size === "sm" ? "sm" : "default"} onClick={onRetry} className="gap-2">
            <RefreshCw className="h-4 w-4" />
            {rotuloRetry}
          </Button>
        )}
        {alternativeTo && (
          <Button
            size={size === "sm" ? "sm" : "default"}
            variant="ghost"
            onClick={() => {
              window.location.assign(alternativeTo);
            }}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            {alternativeLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
