/* eslint-disable max-lines */
/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
   Etapa 147: o no recebe role/tabIndex/handler por spread (ACIONAVEL ou propsLinha),
   o que o jsx-a11y nao consegue provar; o comportamento ja existe e esta testado. */
import { ReactNode, useEffect } from "react";
import { cn } from "@/lib/utils";
import { useIsMobile, useIsTablet } from "@/hooks/common/useMediaQuery";
import { useLinhasNavegaveis } from "@/hooks/ui/useLinhasNavegaveis";
import { usePuxarParaAtualizar } from "@/hooks/ui/usePuxarParaAtualizar";
import { Skeleton } from "@/components/ui/skeleton";
import { useLiveRegionOpcional } from "@/components/accessibility/LiveRegion";
import { Loader2, ArrowDown } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface ResponsiveColumn<T> {
  key: string;
  header: string;
  /**
   * 1 = sempre visivel (o que decide a acao), 2 = no cartao atras de
   * "ver detalhes", 3 = so no desktop.
   */
  priority?: 1 | 2 | 3;
  render: (item: T) => ReactNode;
  /** Rotulo da coluna no cartao do celular. */
  mobileLabel?: string;
  className?: string;
  headClassName?: string;
}

interface ResponsiveTableProps<T> {
  data: T[];
  columns: ResponsiveColumn<T>[];
  keyExtractor: (item: T, index: number) => string;
  /** Nome acessivel da tabela/lista. */
  ariaLabel: string;
  onRowClick?: (item: T) => void;
  /** Espaco marca a linha na fila (etapa 144). */
  onSelecionar?: (item: T) => void;
  /** Linha marcada recebe o anel de destaque. */
  selecionado?: (item: T) => boolean;
  /** Destaque por dado (atraso, alerta), igual nas duas versoes. */
  rowClassName?: (item: T) => string | undefined;
  /** Enquanto carrega, mostra linhas/cartoes de esqueleto no lugar dos dados. */
  carregando?: boolean;
  /** Etapa 164: no celular, puxar a lista para baixo recarrega. */
  onRecarregar?: () => unknown;
  className?: string;
  emptyState?: ReactNode;
}

/**
 * Etapa 150 do PLANO_UX_NAVEGACAO_200_ETAPAS: a mesma listagem em tabela no
 * desktop e em cartoes no celular, sem rolagem lateral. As setas/Enter/Espaco
 * da etapa 144 valem nas duas versoes.
 *
 * O cartao mostra as colunas de prioridade 1 (as que decidem a acao) e esconde
 * o resto atras de "ver detalhes" — etapa 153.
 */
export function ResponsiveTable<T>({
  data,
  columns,
  keyExtractor,
  ariaLabel,
  onRowClick,
  onSelecionar,
  selecionado,
  rowClassName,
  carregando,
  onRecarregar,
  className,
  emptyState,
}: ResponsiveTableProps<T>) {
  const isMobile = useIsMobile();
  const isTablet = useIsTablet();
  const { propsLinha } = useLinhasNavegaveis();
  // Etapa 146: quem usa leitor de tela ouve quantos registros a lista tem
  // quando o filtro ou a pagina mudam, em vez de descobrir rolando.
  const { announce } = useLiveRegionOpcional();
  const total = data.length;
  useEffect(() => {
    if (carregando) return;
    announce(
      total === 1 ? "1 resultado na lista" : `${total} resultados na lista`,
      "polite",
    );
  }, [total, carregando, announce]);
  const { distancia, atualizando } = usePuxarParaAtualizar(
    async () => {
      await onRecarregar?.();
    },
    Boolean(onRecarregar) && isMobile,
  );

  if (!carregando && data.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  if (carregando) {
    if (isMobile) {
      return (
        <div aria-busy="true" className={cn("space-y-3", className)}>
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="card-base p-4 space-y-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ))}
        </div>
      );
    }
    return (
      <div aria-busy="true" className={cn("rounded-xl border border-border overflow-hidden", className)}>
        <Table aria-label={ariaLabel}>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              {columns.map((col) => (
                <TableHead key={col.key} className={cn("text-xs font-semibold uppercase tracking-wider", col.headClassName)}>
                  {col.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: 5 }).map((_, i) => (
              <TableRow key={i}>
                {columns.map((col) => (
                  <TableCell key={col.key}>
                    <Skeleton className="h-4 w-full" />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  const navegavel = Boolean(onRowClick || onSelecionar);
  const propsDa = (item: T) =>
    navegavel
      ? {
          ...propsLinha({
            onAbrir: onRowClick ? () => onRowClick(item) : undefined,
            onSelecionar: onSelecionar ? () => onSelecionar(item) : undefined,
          }),
          // Etapa 154: role de botao so no modo tabela; no celular a linha e
          // um cartao dentro da lista (<li>), que precisa continuar listitem.
        }
      : {};

  if (isMobile) {
    const essenciais = columns.filter((c) => !c.priority || c.priority === 1);
    const detalhes = columns.filter((c) => c.priority === 2 || c.priority === 3);

    return (
      <div>
      {(distancia > 0 || atualizando) && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-center gap-2 text-xs text-muted-foreground overflow-hidden transition-[height]"
          style={{ height: atualizando ? 36 : distancia }}
        >
          {atualizando ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Atualizando…
            </>
          ) : (
            <ArrowDown
              className="h-4 w-4"
              style={{ transform: `rotate(${distancia >= 40 ? 180 : 0}deg)` }}
              aria-hidden="true"
            />
          )}
        </div>
      )}
      <ul
        aria-label={ariaLabel}
        data-lista-navegavel=""
        aria-busy={atualizando || undefined}
        className={cn("space-y-3", className)}
      >
        {data.map((item, index) => {
          const marcado = selecionado?.(item) ?? false;
          return (
            <li
              key={keyExtractor(item, index)}
              onClick={onRowClick ? () => onRowClick(item) : undefined}
              aria-current={marcado ? "true" : undefined}
              className={cn(
                "card-base p-4 space-y-2",
                onRowClick &&
                  "cursor-pointer hover:border-primary/30 active:scale-[0.99] transition-all",
                marcado && "ring-2 ring-inset ring-primary bg-primary/5",
                rowClassName?.(item),
              )}
              {...propsDa(item)}
            >
              {essenciais.map((col) => (
                <div key={col.key} className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    {col.mobileLabel || col.header}
                  </span>
                  <span className="text-sm font-medium text-foreground text-right">
                    {col.render(item)}
                  </span>
                </div>
              ))}
              {detalhes.length > 0 && (
                <details className="pt-2 mt-2 border-t border-border">
                  <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
                    Ver detalhes
                  </summary>
                  <div className="space-y-1.5 pt-2">
                    {detalhes.map((col) => (
                      <div key={col.key} className="flex items-center justify-between gap-2">
                        <span className="text-xs text-muted-foreground">
                          {col.mobileLabel || col.header}
                        </span>
                        <span className="text-xs text-foreground text-right">
                          {col.render(item)}
                        </span>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </li>
          );
        })}
      </ul>
      </div>
    );
  }

  const visiveis = columns.filter((c) => !c.priority || c.priority <= 2);
  /* Etapa 165: no tablet a tabela perde as colunas de prioridade 2 — o tablet
     deixa de ser um desktop apertado. */
  const classeColuna = (col: ResponsiveColumn<T>) =>
    isTablet && col.priority === 2 ? "hidden lg:table-cell" : undefined;

  return (
    <div className={cn("rounded-xl border border-border overflow-hidden", className)}>
      <Table aria-label={ariaLabel}>
        <TableHeader>
          <TableRow className="bg-muted/50 hover:bg-muted/50">
            {visiveis.map((col) => (
              <TableHead key={col.key} className={cn("text-xs font-semibold uppercase tracking-wider", col.headClassName, classeColuna(col))}>
                {col.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.map((item, index) => {
            const marcado = selecionado?.(item) ?? false;
            return (
              <TableRow
                key={keyExtractor(item, index)}
                onClick={onRowClick ? () => onRowClick(item) : undefined}
                aria-current={marcado ? "true" : undefined}
                className={cn(
                  "transition-colors",
                  onRowClick && "cursor-pointer hover:bg-muted/30",
                  marcado && "ring-2 ring-inset ring-primary bg-primary/5",
                  rowClassName?.(item),
                )}
                {...propsDa(item)}
              >
                {visiveis.map((col) => (
                  <TableCell key={col.key} className={cn(col.className, classeColuna(col))}>{col.render(item)}</TableCell>
                ))}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
