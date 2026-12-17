import { memo } from "react";
import { ChevronRight, Home } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useNavigationHistory } from "@/hooks/common/useNavigationHistory";
import { getRouteSection } from "@/hooks/common/routeSections";

interface BreadcrumbItem {
  label: string;
  path?: string;
  icon?: React.ReactNode;
}

interface BreadcrumbsProps {
  items?: BreadcrumbItem[];
  className?: string;
  showHome?: boolean;
}

export const Breadcrumbs = memo(function Breadcrumbs({
  items,
  className,
  showHome = true,
}: BreadcrumbsProps) {
  const location = useLocation();
  const { getPageLabel } = useNavigationHistory();

  const breadcrumbItems: BreadcrumbItem[] =
    items ||
    (() => {
      const result: BreadcrumbItem[] = [];
      const currentPath = location.pathname;

      // Etapa 045: a trilha reflete a estrutura do menu (secao -> pagina).
      // Etapa 046: a secao e texto, nao link — nao existe pagina de secao, e
      // apontar para uma pagina irma levava o usuario a lugar inesperado.
      const section = getRouteSection(currentPath);
      const label = getPageLabel(currentPath);

      // Etapa 051: no celular so cabe "ultimo pai + atual". A secao entra como
      // primeiro pai quando existe; a trilha e cortada no render, nao aqui, para
      // que o desktop continue mostrando a hierarquia inteira.
      if (section) {
        result.push({ label: section });
      }

      result.push({ label });

      return result;
    })();

  if (location.pathname === "/" && !items) {
    return null;
  }

  return (
    <motion.nav
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      aria-label="Breadcrumb"
      className={cn(
        "flex items-center justify-between text-sm overflow-hidden gap-4",
        "bg-background/40 backdrop-blur-md p-1.5 rounded-xl border border-white/10 shadow-sm",
        className,
      )}
    >
      <div className="flex items-center gap-1 overflow-x-auto scrollbar-none min-w-0 px-1">
        <ol className="flex items-center gap-1 flex-nowrap shrink-0">
          {showHome && (
            <li className="flex items-center">
              <Link
                to="/"
                className={cn(
                  "flex items-center justify-center w-8 h-8 rounded-lg transition-all duration-300",
                  "text-muted-foreground hover:text-primary hover:bg-primary/10 hover:shadow-inner",
                  "focus:outline-none focus:ring-2 focus:ring-primary/20",
                  "active:scale-90",
                )}
                aria-label="Ir para Dashboard"
              >
                <Home className="w-4 h-4" />
              </Link>
            </li>
          )}

          {breadcrumbItems.map((item, index) => {
            const isLast = index === breadcrumbItems.length - 1;
            const isParent = index === breadcrumbItems.length - 2;
            // Etapa 051: em 360px sobra so o ultimo pai e a pagina atual.
            const hiddenOnMobile = !isLast && !isParent;

            return (
              <li
                key={index}
                className={cn(
                  "flex items-center shrink-0",
                  hiddenOnMobile && "hidden sm:flex",
                )}
              >
                <div
                  className={cn(
                    "items-center justify-center w-4 h-4 text-muted-foreground/30",
                    hiddenOnMobile ? "hidden sm:flex" : "flex",
                  )}
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </div>

                {item.path && !isLast ? (
                  <Link
                    to={item.path}
                    className={cn(
                      "px-2.5 py-1.5 rounded-lg transition-all duration-300",
                      "text-muted-foreground hover:text-primary hover:bg-primary/10 hover:shadow-sm",
                      "font-medium whitespace-nowrap active:scale-95 text-xs",
                    )}
                  >
                    {item.label}
                  </Link>
                ) : (
                  // Etapa 048: a trilha mostra onde o usuario esta, nao onde ele
                  // esteve. Hoje existe uma unica lista de recentes, no
                  // dropdown de historico do header (etapa 049).
                  <span
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all duration-300",
                      "bg-primary text-primary-foreground font-bold shadow-lg shadow-primary/10",
                      "whitespace-nowrap text-xs max-w-[40vw] sm:max-w-[18rem] truncate",
                    )}
                    aria-current="page"
                    title={item.label}
                  >
                    <span className="truncate">{item.label}</span>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </motion.nav>
  );
});
