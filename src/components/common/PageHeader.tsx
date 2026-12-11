import { ReactNode } from "react";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { BotaoCopiarLink } from "@/components/common/BotaoCopiarLink";
import { PageBackButton } from "@/components/common/PageBackButton";

interface PageHeaderProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  iconClassName?: string;
  actions?: ReactNode;
  children?: ReactNode;
  /**
   * Reserva do ADR 0016: o Voltar do layout vem do `Header` (desktop) e da
   * `MobileBottomNav` (mobile), entao o PageHeader NAO desenha botao. As duas
   * props existem para quando o PageHeader for usado fora do `MainLayout`, com
   * o `PageBackButton` no lugar do slot abaixo - hoje nenhuma tela passa por
   * elas hoje, porque dentro do `MainLayout` o Voltar do `Header`/`MobileBottomNav`
   * ja cobre a tela.
   */
  showBack?: boolean;
  backFallback?: string;
  /**
   * Etapa 054 e 055: quem usa PageHeader ja tem o titulo da pagina, entao o
   * componente emite o `h1`. O foco na troca de rota depende dele
   * (ScrollRestoration procura o primeiro `h1` de #main-content). O padrao era
   * `h2`, o que deixava a pagina sem `h1` quando o autor nao passava `as`
   * (caso de `Pendencias.tsx`); agora o padrao e `h1` e quem usa como
   * sub-secao pede `as="h2"` de proposito.
   */
  as?: "h1" | "h2";
}

export function PageHeader({
  title,
  description,
  icon: Icon,
  iconClassName,
  actions,
  children,
  showBack = false,
  backFallback,
  as = "h1",
}: PageHeaderProps) {
  const Heading = as;
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col gap-4 mb-8"
    >
      <div className="flex flex-col gap-3">
        {/* Slot do Voltar (etapas 026 e 037). Fica vazio por padrao: dentro do
            `MainLayout` o ADR 0016 deixa um unico Voltar por viewport - `Header`
            no desktop e `MobileBottomNav` no mobile. Quem usa fora do layout
            (fluxo de autenticacao) pede `showBack`. */}
        {showBack && (
          <PageBackButton
            fallbackPath={backFallback}
            showLabel={false}
            className="self-start"
          />
        )}

        {/* Title row */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between group">
          <div className="flex items-center gap-4">
            {Icon && (
              <motion.div
                whileHover={{ scale: 1.05, rotate: 5 }}
                className={cn(
                  "flex items-center justify-center w-14 h-14 rounded-2xl",
                  "bg-gradient-to-br from-primary/20 via-primary/10 to-transparent",
                  "border border-primary/20 shadow-lg shadow-primary/5 transition-all",
                  iconClassName,
                )}
              >
                <Icon className="w-7 h-7 text-primary" />
              </motion.div>
            )}
            <div className="flex flex-col gap-0.5">
              <Heading className="text-3xl md:text-4xl font-black text-foreground tracking-tight leading-none uppercase">
                {title}
              </Heading>
              {description && (
                <p className="text-sm md:text-base text-muted-foreground font-medium opacity-80 max-w-2xl leading-relaxed">
                  {description}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
          {/* Etapa 185: link desta visao, com os filtros que estao na URL. */}
          <BotaoCopiarLink />
          {(actions || children) && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2 }}
              className="flex items-center gap-3 p-1 bg-accent/20 backdrop-blur-sm rounded-xl border border-border/50"
            >
              {actions}
              {children}
            </motion.div>
          )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
