import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const Dialog = DialogPrimitive.Root;

const DialogTrigger = DialogPrimitive.Trigger;

const DialogPortal = DialogPrimitive.Portal;

const DialogClose = DialogPrimitive.Close;

// Enhanced overlay with blur effect
const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay> & {
    blur?: boolean;
    /** Etapa 078: filho de outro dialogo nao escurece o fundo de novo. */
    transparente?: boolean;
  }
>(({ className, blur = true, transparente = false, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50",
      transparente ? "bg-transparent" : "bg-black/60",
      blur && "backdrop-blur-sm",
      "data-[state=open]:animate-in data-[state=closed]:animate-out",
      "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className,
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

// Content variants for different dialog styles
const dialogContentVariants = cva(
  cn(
    "fixed left-[50%] top-[50%] z-50 grid w-[calc(100%-2rem)] sm:w-full translate-x-[-50%] translate-y-[-50%]",
    "gap-4 border bg-background p-4 sm:p-6 shadow-2xl",
    "max-h-[calc(100vh-2rem)] sm:max-h-[90vh] overflow-y-auto",
    // Etapa 080: no celular o modal ocupa a tela inteira, abaixo da barra do
    // sistema (dvh acompanha o teclado), e o conteudo rola por dentro.
    "max-sm:h-[100dvh] max-sm:w-screen max-sm:max-w-none max-sm:rounded-none",
    "data-[state=open]:animate-in data-[state=closed]:animate-out",
    "duration-300"
  ),
  {
    variants: {
      variant: {
        default: cn(
          "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
          "data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
          "data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%]",
          "data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]"
        ),
        scale: cn(
          "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
          "data-[state=closed]:zoom-out-90 data-[state=open]:zoom-in-90",
          "data-[state=closed]:scale-95 data-[state=open]:scale-100"
        ),
        slideUp: cn(
          "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
          "data-[state=closed]:slide-out-to-bottom-full data-[state=open]:slide-in-from-bottom-full"
        ),
        slideDown: cn(
          "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
          "data-[state=closed]:slide-out-to-top-full data-[state=open]:slide-in-from-top-full"
        ),
        slideLeft: cn(
          "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
          "data-[state=closed]:slide-out-to-right-full data-[state=open]:slide-in-from-right-full"
        ),
        slideRight: cn(
          "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
          "data-[state=closed]:slide-out-to-left-full data-[state=open]:slide-in-from-left-full"
        ),
      },
      size: {
        sm: "max-w-sm",
        default: "max-w-lg",
        lg: "max-w-2xl",
        xl: "max-w-4xl",
        full: "max-w-[95vw] max-h-[95vh]",
      },
      rounded: {
        none: "rounded-none",
        sm: "rounded-md",
        default: "rounded-lg",
        lg: "rounded-xl",
        xl: "rounded-2xl",
      },
      glow: {
        none: "",
        primary: "shadow-[0_0_50px_-12px_hsl(var(--primary))]",
        success: "shadow-[0_0_50px_-12px_hsl(142_76%_36%)]",
        warning: "shadow-[0_0_50px_-12px_hsl(38_92%_50%)]",
        danger: "shadow-[0_0_50px_-12px_hsl(var(--destructive))]",
      }
    },
    defaultVariants: {
      variant: "default",
      size: "default",
      rounded: "default",
      glow: "none",
    }
  }
);

interface DialogContentProps 
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>,
    VariantProps<typeof dialogContentVariants> {
  blur?: boolean;
  hideCloseButton?: boolean;
  /**
   * Etapa 081: o foco comeca no primeiro campo, nao no botao de fechar.
   * Use `false` quando o primeiro controle nao deve receber o foco.
   */
  autoFocusFirstField?: boolean;
}

/**
 * Etapa 081 do PLANO_UX_NAVEGACAO_200_ETAPAS: primeiro controle de verdade da
 * janela (campo, botao ou link), ignorando o X de fechar e os elementos ocultos.
 */
const FOCO_INICIAL =
  'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), ' +
  'select:not([disabled]), [contenteditable="true"]';

function focarPrimeiroCampo(conteudo: HTMLElement) {
  const alvo =
    conteudo.querySelector<HTMLElement>(FOCO_INICIAL) ??
    conteudo.querySelector<HTMLElement>(
      'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
    );
  alvo?.focus();
}

// Etapa 078: dialogo aberto dentro do conteudo de outro dialogo. O filho nao
// escurece o fundo de novo — antes eram duas camadas pretas empilhadas.
const DialogAninhadoContext = React.createContext(false);

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>((
  {
    className,
    children,
    variant,
    size,
    rounded,
    glow,
    blur,
    hideCloseButton,
    autoFocusFirstField = true,
    onOpenAutoFocus,
    ...props
  },
  ref,
) => {
  const aninhado = React.useContext(DialogAninhadoContext);
  const conteudoRef = React.useRef<HTMLDivElement | null>(null);
  // Etapa 081: o Radix trava o foco no painel. O foco inicial fica nos campos
  // depois que os filhos montam (Select e lista chegam um tick depois), por
  // isso troca-se o escopo pelo painel inteiro: assim a lista de um Select nao
  // e tratada como "fora do modal" e o foco nao volta sozinho para o campo.
  const acharEscopo = React.useCallback(() => conteudoRef.current, []);
  return (
  <DialogPortal>
    <DialogOverlay
      blur={aninhado ? false : blur}
      transparente={aninhado}
    />
    <DialogPrimitive.Content
      ref={(no) => {
        conteudoRef.current = no;
        if (typeof ref === "function") ref(no);
        else if (ref) ref.current = no;
      }}
      {...({ referenceElement: acharEscopo } as object)}
      className={cn(dialogContentVariants({ variant, size, rounded, glow }), className)}
      {...props}
      onOpenAutoFocus={(event) => {
        onOpenAutoFocus?.(event);
        if (event.defaultPrevented || !autoFocusFirstField) return;
        event.preventDefault();
        focarPrimeiroCampo(event.currentTarget as HTMLElement);
      }}
    >
      <DialogAninhadoContext.Provider value={true}>
        {children}
      </DialogAninhadoContext.Provider>
      {!hideCloseButton && (
        <DialogPrimitive.Close className={cn(
          "absolute right-3 top-3 sm:right-4 sm:top-4 rounded-full p-2",
          "min-h-[44px] min-w-[44px] flex items-center justify-center",
          "opacity-70 ring-offset-background transition-all",
          "hover:opacity-100 hover:bg-muted hover:scale-110",
          "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
          "disabled:pointer-events-none",
          "data-[state=open]:bg-accent data-[state=open]:text-muted-foreground"
        )}>
          <X className="h-5 w-5" />
          <span className="sr-only">Fechar</span>
        </DialogPrimitive.Close>
      )}
    </DialogPrimitive.Content>
  </DialogPortal>
  );
});
DialogContent.displayName = DialogPrimitive.Content.displayName;

// Header with optional icon and gradient title
interface DialogHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: React.ReactNode;
  gradient?: boolean;
}

const DialogHeader = React.forwardRef<HTMLDivElement, DialogHeaderProps>(
  ({ className, icon, gradient, children, ...props }, ref) => (
    <div ref={ref} className={cn("flex flex-col space-y-1.5 text-center sm:text-left", className)} {...props}>
      {icon && (
        <div className="flex justify-center sm:justify-start mb-2">
          <div className="p-3 rounded-full bg-primary/10 text-primary">
            {icon}
          </div>
        </div>
      )}
      {gradient ? (
        <div className="bg-gradient-to-r from-primary via-primary/80 to-primary/60 bg-clip-text text-transparent">
          {children}
        </div>
      ) : children}
    </div>
  )
);
DialogHeader.displayName = "DialogHeader";

// Footer with better button alignment
const DialogFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div 
    ref={ref}
    className={cn(
      "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:space-x-2",
      // Etapa 080: as acoes do rodape nunca saem da tela no celular.
      "pt-4 border-t border-border/50",
      "sticky bottom-0 z-10 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80",
      // Etapa 160: no celular o rodape fixo nao encosta na borda nem fica sob
      // a barra de gestos do aparelho; os botoes tambem nao encostam no teclado.
      "pb-[env(safe-area-inset-bottom)] md:pb-0",
      "[&_button]:w-full sm:[&_button]:w-auto",
      className
    )} 
    {...props} 
  />
));
DialogFooter.displayName = "DialogFooter";

// Title with optional badge
interface DialogTitleProps extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title> {
  badge?: React.ReactNode;
}

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  DialogTitleProps
>(({ className, badge, children, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      "text-lg font-semibold leading-none tracking-tight",
      "flex items-center gap-2",
      className
    )}
    {...props}
  >
    {children}
    {badge}
  </DialogPrimitive.Title>
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description 
    ref={ref} 
    className={cn("text-sm text-muted-foreground", className)} 
    {...props} 
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

// Dialog body for scrollable content
const DialogBody = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div 
    ref={ref}
    className={cn(
      "flex-1 overflow-y-auto py-4",
      "-mx-6 px-6", // Extend to edges for scrollbar
      className
    )} 
    {...props} 
  />
));
DialogBody.displayName = "DialogBody";

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  DialogBody,
};
