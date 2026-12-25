import * as React from "react";
import { Children, isValidElement, type ReactNode } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Rotulo que o componente esconde no celular (`hidden sm:inline`, `sm:hidden`
 * ou `display:none`). Quem chama passa o rotulo como texto solto dentro do
 * `<Button>`; quando ele nao aparece na tela, o botao precisa de nome acessivel.
 */
function temOcultacaoMobile(classe: unknown) {
  if (typeof classe !== "string") return false;
  return /(^|\s)hidden(\s|$)/.test(classe);
}

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold ring-offset-background transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 transform-gpu touch-manipulation select-none",
  {
    variants: {
      variant: {
        default:
          "bg-gradient-to-br from-primary via-primary to-primary-glow text-primary-foreground shadow-[0_8px_20px_-6px_rgba(var(--primary-rgb),0.5)] hover:shadow-[0_12px_25px_-4px_rgba(var(--primary-rgb),0.6)] hover:scale-[1.02] active:scale-[0.98]",
        destructive:
          "bg-gradient-to-r from-destructive to-destructive/90 text-destructive-foreground shadow-md hover:shadow-lg hover:shadow-destructive/25 active:shadow-sm active:scale-[0.98]",
        outline:
          "border-2 border-input bg-background/50 backdrop-blur-sm hover:bg-accent hover:text-accent-foreground hover:border-accent-foreground/20 active:bg-accent/80 active:scale-[0.98]",
        secondary:
          "bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80 hover:shadow-md active:shadow-none active:scale-[0.98]",
        ghost:
          "hover:bg-accent hover:text-accent-foreground active:bg-accent/80 active:scale-[0.98]",
        link: "text-primary underline-offset-4 hover:underline active:opacity-80",
        premium:
          "relative bg-gradient-to-r from-primary via-primary-glow to-primary text-primary-foreground shadow-lg shadow-primary/30 hover:shadow-xl hover:shadow-primary/40 before:absolute before:inset-0 before:rounded-lg before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent before:translate-x-[-200%] hover:before:translate-x-[200%] before:transition-transform before:duration-700 overflow-hidden active:scale-[0.98]",
        success:
          "bg-gradient-to-r from-success to-success/90 text-success-foreground shadow-md hover:shadow-lg hover:shadow-success/25 active:shadow-sm active:scale-[0.98]",
        warning:
          "bg-gradient-to-r from-warning to-warning/90 text-warning-foreground shadow-md hover:shadow-lg hover:shadow-warning/25 active:shadow-sm active:scale-[0.98]",
        glow: "relative bg-primary text-primary-foreground shadow-[0_0_20px_hsl(var(--primary)/0.5)] hover:shadow-[0_0_30px_hsl(var(--primary)/0.6)] active:shadow-[0_0_15px_hsl(var(--primary)/0.4)] active:scale-[0.98]",
      },
      size: {
        default: "h-10 px-5 py-2 min-h-[44px]",
        sm: "h-9 rounded-md px-4 text-xs min-h-[36px]",
        lg: "h-12 rounded-lg px-8 text-base min-h-[48px]",
        xl: "h-14 rounded-xl px-10 text-lg min-h-[56px]",
        icon: "h-10 w-10 min-h-[44px] min-w-[44px]",
        "icon-sm": "h-8 w-8 min-h-[36px] min-w-[36px]",
        "icon-lg": "h-12 w-12 min-h-[48px] min-w-[48px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

interface Ripple {
  id: number;
  x: number;
  y: number;
  size: number;
}

type LoadingState = boolean | "success" | "error";

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: LoadingState;
  loadingText?: string;
  successText?: string;
  errorText?: string;
  enableRipple?: boolean;
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      loading,
      loadingText = "Carregando...",
      successText = "Sucesso!",
      errorText = "Erro!",
      enableRipple = true,
      iconLeft,
      iconRight,
      children,
      disabled,
      ...props
    },
    ref,
  ) => {
    const [ripples, setRipples] = React.useState<Ripple[]>([]);
    const [internalState, setInternalState] =
      React.useState<LoadingState>(false);
    const Comp = asChild ? Slot : "button";

    // Sync internal state with loading prop
    React.useEffect(() => {
      if (loading === "success" || loading === "error") {
        setInternalState(loading);
        const timer = setTimeout(() => setInternalState(false), 2000);
        return () => clearTimeout(timer);
      } else {
        setInternalState(loading || false);
      }
      return undefined;
    }, [loading]);

    const createRipple = React.useCallback(
      (e: React.MouseEvent<HTMLButtonElement>) => {
        if (!enableRipple || disabled || loading) return;
        const button = e.currentTarget;
        const rect = button.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height) * 2;
        const x = e.clientX - rect.left - size / 2;
        const y = e.clientY - rect.top - size / 2;
        const id = Date.now();
        setRipples((prev) => [...prev, { id, x, y, size }]);
        setTimeout(
          () => setRipples((prev) => prev.filter((r) => r.id !== id)),
          600,
        );
      },
      [enableRipple, disabled, loading],
    );

    const isLoading = internalState === true;
    const isSuccess = internalState === "success";
    const isError = internalState === "error";

    // Nome acessivel que sobrevive ao mobile: varios botoes escondem o rotulo
    // no celular (`hidden sm:inline`) e ficam so com o icone, o que reprova
    // `button-name` no axe em qualquer tela. Quando `children` deixa de produzir
    // texto visivel, o `aria-label` recebe o texto original do rotulo — assim o
    // nome vem do proprio conteudo, sem duplicar rotulo em cada chamada.
    const arvore = Children.toArray(children);
    const ehOpaco = (no: ReactNode) =>
      no === null ||
      no === undefined ||
      typeof no === "boolean" ||
      isValidElement(no) ||
      typeof no !== "string";
    const textoDe = (nos: ReactNode[]) =>
      nos
        .filter((no) => !ehOpaco(no))
        .join(" ")
        .trim();
    const textoTotal = textoDe(arvore);
    const textoVisivel = textoDe(
      arvore.filter(
        (no) => !isValidElement(no) || !temOcultacaoMobile(no.props?.className),
      ),
    );
    const nomeAcessivel =
      props["aria-label"] ??
      (textoTotal && !textoVisivel ? textoTotal : undefined);

    // A `key` anima a troca de conteudo: sem ela o React reaproveita o no e o
    // `animate-fade-in` nao roda no estado normal do botao, deixando o rotulo
    // com opacidade parcial ate o fim da animacao (o axe reprovava contraste
    // em `/cotacao-frete` no celular em 24-12).
    //
    // `backwards` (e nao o preenchimento padrao `none`): sem ele o `from` do
    // keyframe (`opacity: 0`) so vale durante a animacao, mas o axe, que roda
    // numa foto do DOM, mede o rotulo com a opacidade parcial daquele instante
    // e acusa `color-contrast` em `/envios` e `/transportadoras` mesmo com o
    // texto em `--primary-foreground` (25-12). Com `backwards` o elemento
    // entrega o primeiro quadro do keyframe ja opaco — mesma entrada visual,
    // sem janela de contraste falso.

    const renderContent = () => {
      if (isLoading) {
        return (
          <span
            key="loading"
            className="flex items-center gap-2 animate-slide-up"
          >
            <svg
              className="animate-spin h-4 w-4"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              ></circle>
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              ></path>
            </svg>
            <span>{loadingText}</span>
          </span>
        );
      }

      if (isSuccess) {
        return (
          <span
            key="success"
            className="flex items-center gap-2 text-success animate-scale-in"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
            >
              <path
                d="M5 12l5 5L20 7"
                className="animate-button-check"
                style={{ strokeDasharray: 24, strokeDashoffset: 24 }}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>{successText}</span>
          </span>
        );
      }

      if (isError) {
        return (
          <span
            key="error"
            className="flex items-center gap-2 text-destructive animate-shake"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
            >
              <path
                d="M6 18L18 6M6 6l12 12"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>{errorText}</span>
          </span>
        );
      }

      return (
        <span
          key="content"
          className="flex items-center gap-2 animate-fade-in [animation-fill-mode:backwards]"
        >
          {iconLeft}
          {children}
          {iconRight}
        </span>
      );
    };

    // `asChild` funde as props no proprio filho pelo Radix Slot, e o Slot exige
    // UM filho: com as duas camadas abaixo (conteudo + ripple) ele lancava
    // "Slot failed to slot onto its children" e derrubava o render de quem
    // usasse `<Button asChild>`. Quem usa asChild traz a marcacao pronta, então
    // animacao de loading e ripple nao se aplicam.
    if (asChild) {
      return (
        <Slot
          className={cn(
            buttonVariants({ variant, size, className }),
            "relative overflow-hidden",
          )}
          ref={ref}
          {...props}
        >
          {children}
        </Slot>
      );
    }

    return (
      <Comp
        className={cn(
          buttonVariants({ variant, size, className }),
          "relative overflow-hidden",
          isSuccess && "!bg-success/20 !text-success",
          isError && "!bg-destructive/20 !text-destructive",
        )}
        ref={ref}
        disabled={disabled || isLoading}
        onMouseDown={createRipple}
        aria-label={nomeAcessivel}
        {...props}
      >
        {renderContent()}
        {ripples.map((ripple) => (
          <span
            key={ripple.id}
            className="absolute rounded-full bg-white/30 pointer-events-none animate-button-ripple"
            style={{
              left: ripple.x,
              top: ripple.y,
              width: ripple.size,
              height: ripple.size,
            }}
          />
        ))}
      </Comp>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
