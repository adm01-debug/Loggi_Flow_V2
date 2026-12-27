/* eslint-disable max-lines */
/* Etapa 147: o no recebe role/tabIndex/handler por spread (ACIONAVEL ou propsLinha),
   que o jsx-a11y nao consegue provar; o comportamento existe e esta testado. */
/* eslint-disable jsx-a11y/no-static-element-interactions */
import { useState } from "react";
import type { DateRange } from "react-day-picker";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Bell, Check, CheckCheck, Loader2, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { descreverFalha, textoDeFalha } from "@/lib/mensagensErro";
import { assertGravou } from "@/lib/conflitoVersao";
import { ErrorState } from "@/components/common/ErrorState";
import { ajustarContagem } from "@/hooks/data/ajustarContagemNotificacoes";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

import { Pagination } from "@/components/common/Pagination";
import { FilterBar } from "@/components/common/FilterBar";
import { BulkActions } from "@/components/common/BulkActions";
import { useSelection } from "@/hooks/common/useSelection";
import {
  useNotificacoesPage,
  TIPOS_NOTIFICACAO,
} from "@/hooks/data/useNotificacoesPage";
import { useNotificacoesRealtime } from "@/hooks/data/useNotificacoesRealtime";
import { useDebounce } from "@/hooks/common/useDebounce";
import { useAuth } from "@/hooks/auth/useAuth";
import { PushNotificationCard } from "@/components/notifications/PushNotificationCard";
import { AvisosEnviadosPanel } from "@/components/notifications/AvisosEnviadosPanel";
import {
  typeConfig,
  PAGE_SIZE_OPTIONS,
} from "@/components/notifications/typeConfig";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { ACIONAVEL, onKeyDownAcionavel } from "@/lib/cardAcionavel";

export default function Notificacoes() {
  const qc = useQueryClient();
  const [typeFilter, setTypeFilter] = useState("all");
  const [readFilter, setReadFilter] = useState("all");
  const [periodo, setPeriodo] = useState<DateRange>();

  const { user } = useAuth();
  // Etapa 072: nenhuma exclusao em um clique.
  const { confirmDelete } = useConfirm();
  const userId = user?.id ?? "";
  const [searchInput, setSearchInput] = useState("");
  const termo = useDebounce(searchInput, 350);

  // Recorte, filtro, busca e contagem acontecem no banco (etapas 213-215): a tela so pede a pagina
  // que exibe. A consulta vive em src/hooks/data/useNotificacoesPage.ts.
  const pagination = useNotificacoesPage(userId, {
    tipo: typeFilter,
    leitura: readFilter,
    busca: termo,
    periodo,
  });
  const rows = pagination.rows;
  const stats = pagination.stats;

  // Etapa 216 (P-02): o agrupamento dos avisos de tempo real vive em src/hooks/data/useNotificacoesRealtime.ts.
  // Manter aqui as ~60 linhas do agrupamento estouraria o orcamento de 400 linhas deste arquivo.
  useNotificacoesRealtime({
    filtroAtivo:
      typeFilter !== "all" || readFilter !== "all" || termo.trim() !== "",
  });

  const { selectedIds, toggle, selectAll, clearSelection, isSelected } =
    useSelection(rows);

  // Etapa 116: marcar como lida responde na hora, sem esperar o banco — o aviso
  // ja aparece lido, a contagem de nao lidas cai e a lista volta ao estado
  // anterior se a gravacao falhar.
  const markReadMut = useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from("notifications")
        .update({ read: true }, { count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Marcar a notificação como lida");
    },
    onMutate: async (id: string) => {
      await qc.cancelQueries({ queryKey: ["notifications"] });
      const anterior = qc.getQueriesData<void>({ queryKey: ["notifications"] });
      pagination.marcarLidaNaTela(id);
      qc.setQueriesData({ queryKey: ["notifications"] }, (dados) =>
        ajustarContagem(dados, "lida"),
      );
      return { anterior };
    },
    onError: (erro: Error, _id, contexto) => {
      contexto?.anterior.forEach(([chave, dados]) =>
        qc.setQueryData(chave, dados),
      );
      toast.error(textoDeFalha("marcar a notificação como lida", erro));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const marcarLida = (n: { id: string; read: boolean }) => {
    if (!n.read) markReadMut.mutate(n.id);
  };

  const markAllReadMut = useMutation({
    mutationFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return;
      }
      const { error } = await supabase
        .from("notifications")
        .update({ read: true })
        .eq("user_id", user.id)
        .eq("read", false);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
      toast.success("Todas marcadas como lidas!");
    },
    onError: (e) =>
      toast.error(
        "Erro: " + descreverFalha(e, "marcar as notificações como lidas"),
      ),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from("notifications")
        .delete({ count: "exact" })
        .eq("id", id);
      if (error) throw error;
      assertGravou(count, "Excluir a notificação");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
      toast.success("Excluída!");
    },
    onError: (erro: Error) => {
      // O catch do confirmDelete engole a rejeição; o aviso ao usuário é este.
      toast.error(textoDeFalha("excluir a notificação", erro));
    },
  });

  const bulkMarkRead = async (ids: string[]) => {
    const { error, count } = await supabase
      .from("notifications")
      .update({ read: true }, { count: "exact" })
      .in("id", ids);
    if (error)
      toast.error(
        textoDeFalha("marcar as notificações selecionadas como lidas", error),
      );
    else if (count === 0)
      toast.error(
        "Nenhuma notificação foi marcada como lida — recarregue a página e tente de novo.",
      );
    else {
      qc.invalidateQueries({ queryKey: ["notifications"] });
      clearSelection();
      toast.success(`${ids.length} marcada(s) como lida(s)`);
    }
  };

  const bulkDelete = (ids: string[]) => {
    // Etapa 072: a acao em lote diz quantos registros serao afetados.
    confirmDelete(`${ids.length} notificações selecionadas`, async () => {
      const { error, count } = await supabase
        .from("notifications")
        .delete({ count: "exact" })
        .in("id", ids);
      if (error) {
        toast.error(
          textoDeFalha("excluir as notificações selecionadas", error),
        );
        return;
      }
      if (count === 0) {
        toast.error(
          "Nenhuma notificação foi excluída — recarregue a página e tente de novo.",
        );
        return;
      }
      qc.invalidateQueries({ queryKey: ["notifications"] });
      clearSelection();
      toast.success(`${ids.length} excluída(s)`);
    });
  };

  const handleClearFilters = () => {
    setSearchInput("");
    setTypeFilter("all");
    setReadFilter("all");
    setPeriodo(undefined);
  };

  if (pagination.isError)
    return (
      <ErrorState
        title="Não foi possível carregar as notificações"
        onRetry={pagination.recarregar}
        error={pagination.error}
      />
    );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notificações"
        description={`${stats.unread} não lida(s) de ${stats.total}`}
        icon={Bell}
        actions={
          <Button
            variant="outline"
            onClick={() => markAllReadMut.mutate()}
            // Etapa 115: clique repetido nao dispara duas requisicoes.
            disabled={stats.unread === 0 || markAllReadMut.isPending}
            loading={markAllReadMut.isPending}
            loadingText="Marcando..."
          >
            {!markAllReadMut.isPending && (
              <CheckCheck className="w-4 h-4 mr-2" />
            )}
            Marcar todas como lidas
          </Button>
        }
      />
      <PushNotificationCard />

      <FilterBar
        search={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder="Buscar..."
        dateRange={periodo}
        onDateRangeChange={setPeriodo}
        extraFilters={[
          {
            key: "type",
            label: "Tipo",
            value: typeFilter,
            // Enum do banco: opcao fora dele faz o PostgREST recusar a consulta.
            options: TIPOS_NOTIFICACAO.map((t) => ({ value: t, label: t })),
            onChange: setTypeFilter,
          },
          {
            key: "read",
            label: "Status",
            value: readFilter,
            options: [
              { value: "unread", label: "Não lidas" },
              { value: "read", label: "Lidas" },
            ],
            onChange: setReadFilter,
          },
        ]}
        onClearFilters={handleClearFilters}
        hasActiveFilters={
          searchInput.trim() !== "" ||
          typeFilter !== "all" ||
          readFilter !== "all" ||
          periodo !== undefined
        }
        totalFiltered={pagination.total}
        totalOriginal={stats.total}
      />

      {selectedIds.length > 0 && (
        <BulkActions
          selectedIds={selectedIds}
          totalCount={rows.length}
          onClearSelection={clearSelection}
          onSelectAll={selectAll}
          actions={[
            {
              id: "read",
              label: "Marcar Lidas",
              icon: Check,
              onClick: bulkMarkRead,
            },
            {
              id: "delete",
              label: "Excluir",
              icon: Trash2,
              variant: "destructive",
              onClick: bulkDelete,
            },
          ]}
        />
      )}

      {pagination.isLoading && (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      )}

      {!pagination.isLoading && (
        <div className="space-y-2">
          {rows.map((n) => {
            const config = typeConfig[n.type] || typeConfig.info;
            const Icon = config.icon;
            return (
              // ACIONAVEL traz role=button e tabIndex=0 (etapa 154)
              <div
                key={n.id}
                className={cn(
                  "card-interactive flex items-start gap-3",
                  !n.read && "bg-primary/5 border-primary/20",
                  isSelected(n.id) && "ring-2 ring-primary",
                )}
                onClick={() => marcarLida(n)}
                {...ACIONAVEL}
                aria-label={n.read ? n.title : `Marcar como lida: ${n.title}`}
                onKeyDown={onKeyDownAcionavel(() => marcarLida(n))}
              >
                <Checkbox
                  checked={isSelected(n.id)}
                  onCheckedChange={() => toggle(n.id)}
                  onClick={(e) => e.stopPropagation()}
                />
                <div
                  className={cn(
                    "p-2 rounded-lg",
                    n.read ? "bg-muted" : "bg-primary/10",
                  )}
                >
                  <Icon className={cn("w-5 h-5", config.color)} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p
                      className={cn("font-medium", !n.read && "font-semibold")}
                    >
                      {n.title}
                    </p>
                    {!n.read && (
                      <Badge variant="secondary" className="text-xs">
                        Nova
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {n.message}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {formatDistanceToNow(new Date(n.created_at), {
                      addSuffix: true,
                      locale: ptBR,
                    })}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Excluir notificação"
                  onClick={(e) => {
                    e.stopPropagation();
                    confirmDelete(n.title, () =>
                      deleteMut.mutateAsync(n.id).catch(() => undefined),
                    );
                  }}
                >
                  <Trash2 className="w-4 h-4 text-muted-foreground" />
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {!pagination.isLoading && rows.length === 0 && (
        <div className="card-base flex flex-col items-center py-12">
          <Bell className="w-12 h-12 text-muted-foreground/30 mb-4" />
          <p className="text-muted-foreground">Nenhuma notificação</p>
        </div>
      )}
      {!pagination.isLoading && rows.length > 0 && (
        <Pagination
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          pageSize={pagination.pageSize}
          // "X de Y" vem do servidor: `rows.length` e sempre o tamanho da pagina.
          totalItems={pagination.total}
          startIndex={
            pagination.total > 0
              ? (pagination.currentPage - 1) * pagination.pageSize + 1
              : 0
          }
          endIndex={Math.min(
            pagination.currentPage * pagination.pageSize,
            pagination.total,
          )}
          hasNextPage={pagination.currentPage < pagination.totalPages}
          hasPrevPage={pagination.currentPage > 1}
          pageSizeOptions={PAGE_SIZE_OPTIONS}
          onPageChange={pagination.setPage}
          onPageSizeChange={pagination.setPageSize}
          onNextPage={pagination.nextPage}
          onPrevPage={pagination.prevPage}
          onFirstPage={() => pagination.setPage(1)}
          onLastPage={() => pagination.setPage(pagination.totalPages)}
        />
      )}

      <AvisosEnviadosPanel />
    </div>
  );
}
