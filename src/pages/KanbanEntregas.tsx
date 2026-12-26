/* Etapa 147: o no recebe role/tabIndex/handler por spread (ACIONAVEL ou propsLinha),
   que o jsx-a11y nao consegue provar; o comportamento existe e esta testado. */
/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable max-lines */
import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  TRANSICOES_ENTREGA,
  mensagemRecusaTransicao,
} from "@/lib/statusTransitions";
import { assertAtualizou } from "@/lib/conflitoVersao";
import { camposBaixaEntrega } from "@/lib/entregaRecebedor";
import { RecebedorBaixaDialog } from "@/components/shipping/RecebedorBaixaDialog";
import { ErrorState } from "@/components/common/ErrorState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Package,
  CheckCircle2,
  Clock,
  GripVertical,
  RefreshCw,
  Search,
  Eye,
} from "lucide-react";
import { toast } from "sonner";
import { COLUMNS } from "./KanbanEntregas.colunas";
import { m, AnimatePresence } from "framer-motion";
import { useAudioFeedback } from "@/hooks/notifications/useAudioFeedback";
import { useRuleTriggers } from "@/hooks/logistics/useRuleTriggers";
import { format, isValid } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useRealtime } from "@/hooks/data/useRealtime";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type ClientRect,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  type ScreenReaderInstructions,
} from "@dnd-kit/core";
import { FOCO_ACIONAVEL } from "@/lib/cardAcionavel";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { DeliveryReceiptUpload } from "@/components/shipping/DeliveryReceiptUpload";
import { onKeyDownAcionavel } from "@/lib/cardAcionavel";

type EntregaStatus =
  | "aguardando_producao"
  | "pronto_despacho"
  | "cotacao_frete"
  | "nf_emitida"
  | "despachado"
  | "em_transito"
  | "saiu_entrega"
  | "entregue"
  | "ocorrencia"
  | "finalizado";

interface KanbanEntrega {
  id: string;
  numero_entrega: string;
  status: EntregaStatus;
  endereco_entrega: string;
  previsao_entrega: string | null;
  valor_frete: number | null;
  nf_remessa: string | null;
  version: number;
  created_at: string;
  comprovante_entrega_url: string | null;
  comprovante_audit_info: {
    uploaded_at?: string | null;
    original_name?: string | null;
  } | null;
  cliente: { razao_social: string; nome_fantasia: string | null } | null;
  transportadora: { nome_fantasia: string } | null;
}

function EntregaCard({ entrega }: { entrega: KanbanEntrega }) {
  const navigate = useNavigate();
  const [showDetails, setShowDetails] = useState(false);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } =
    useDraggable({ id: entrega.id });

  return (
    // ACIONAVEL traz role=button e tabIndex=0 (etapa 154)
    <div
      ref={setNodeRef}
      className={cn(
        "p-3 rounded-xl border bg-card shadow-sm transition-shadow select-none group relative cursor-pointer",
        isDragging
          ? "opacity-40 ring-2 ring-primary"
          : "hover:border-primary/30",
      )}
      onClick={() => navigate(`/entregas/${entrega.id}`)}
      aria-label={`Abrir entrega ${entrega.numero_entrega}`}
      onKeyDown={onKeyDownAcionavel(() => navigate(`/entregas/${entrega.id}`))}
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`Arrastar entrega ${entrega.numero_entrega}`}
            className={cn(
              "rounded p-1 -m-1 cursor-grab touch-none text-muted-foreground/60 hover:text-primary active:cursor-grabbing",
              FOCO_ACIONAVEL,
            )}
            onClick={(e) => e.stopPropagation()}
          >
            <GripVertical className="w-4 h-4" aria-hidden="true" />
          </button>
          <span className="font-mono text-xs font-bold text-primary">
            {entrega.numero_entrega}
          </span>
        </div>
        {entrega.comprovante_entrega_url && (
          <Badge
            variant="outline"
            className="text-xs h-4 bg-success/10 text-success border-success/20"
          >
            <CheckCircle2 className="w-2.5 h-2.5 mr-1" /> OK
          </Badge>
        )}
      </div>

      <p className="text-xs font-medium truncate mb-1">
        {entrega.cliente?.nome_fantasia ||
          entrega.cliente?.razao_social ||
          "Sem cliente"}
      </p>

      <p className="text-xs text-muted-foreground line-clamp-2 mb-2">
        {entrega.endereco_entrega}
      </p>

      <div className="flex items-center justify-between gap-2 pt-2 border-t mt-auto">
        <div className="flex items-center gap-1">
          <Clock className="w-3 h-3 text-muted-foreground/50" />
          <span className="text-xs text-muted-foreground">
            {entrega.previsao_entrega &&
            isValid(new Date(entrega.previsao_entrega))
              ? format(new Date(entrega.previsao_entrega), "dd/MM", {
                  locale: ptBR,
                })
              : "--/--"}
          </span>
        </div>

        <Dialog open={showDetails} onOpenChange={setShowDetails}>
          <DialogTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Ver detalhes da entrega"
              className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
              onClick={(e) => {
                e.stopPropagation();
                setShowDetails(true);
              }}
            >
              <Eye className="w-3 h-3" />
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Package className="w-5 h-5 text-primary" />
                Entrega {entrega.numero_entrega}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="text-xs text-muted-foreground uppercase font-bold">
                    Cliente
                  </label>
                  <p className="font-medium">{entrega.cliente?.razao_social}</p>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground uppercase font-bold">
                    Status
                  </label>
                  <Badge variant="secondary" className="block w-fit">
                    {entrega.status}
                  </Badge>
                </div>
              </div>
              <div>
                <label className="text-xs text-muted-foreground uppercase font-bold">
                  Endereço
                </label>
                <p className="text-sm">{entrega.endereco_entrega}</p>
              </div>

              <div className="pt-4 border-t">
                <label className="text-xs text-muted-foreground uppercase font-bold mb-2 block">
                  Comprovante de Entrega
                </label>
                <DeliveryReceiptUpload
                  entregaId={entrega.id}
                  currentUrl={entrega.comprovante_entrega_url}
                  auditInfo={entrega.comprovante_audit_info}
                />
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

function tituloDaColuna(id: string): string {
  return COLUMNS.find((c) => c.id === id)?.title ?? id;
}

/**
 * Etapa 159: o quadro funciona só com teclado. O handle de arraste recebe foco,
 * Espaco/Enter levanta o cartao, as setas trocam de coluna e Espaco/Enter solta.
 */
const INSTRUCOES_LEITOR: ScreenReaderInstructions = {
  draggable:
    "Para arrastar, pressione Espaco ou Enter. Use as setas Esquerda e Direita para escolher a coluna. Pressione Espaco ou Enter para soltar e Esc para cancelar.",
};

const ANUNCIOS: Announcements = {
  onDragStart: ({ active }) =>
    `Entrega ${String(active.id)} levantada. Use as setas Esquerda e Direita para escolher a coluna.`,
  onDragOver: ({ active, over }) =>
    over
      ? `Entrega ${String(active.id)} sobre a coluna ${tituloDaColuna(String(over.id))}.`
      : `Entrega ${String(active.id)} fora das colunas.`,
  onDragEnd: ({ active, over }) =>
    over
      ? `Entrega ${String(active.id)} solta na coluna ${tituloDaColuna(String(over.id))}.`
      : `Entrega ${String(active.id)} solta.`,
  onDragCancel: ({ active }) =>
    `Movimento da entrega ${String(active.id)} cancelado.`,
};

/**
 * A coluna mais proxima na horizontal decide o destino. As colunas nunca se
 * sobrepoem, entao o centro do cartao sempre cai em uma unica faixa e o
 * arraste vertical nao troca de coluna por engano.
 */
const colisaoPorColuna: CollisionDetection = ({
  collisionRect,
  droppableContainers,
  droppableRects,
}) => {
  const centroX = collisionRect.left + collisionRect.width / 2;
  let escolhida: { id: string; distancia: number } | null = null;
  for (const container of droppableContainers) {
    if (container.disabled) continue;
    const rect = droppableRects.get(container.id);
    if (!rect) continue;
    const dentro = centroX >= rect.left && centroX <= rect.left + rect.width;
    const distancia = dentro
      ? 0
      : Math.min(
          Math.abs(centroX - rect.left),
          Math.abs(centroX - (rect.left + rect.width)),
        );
    if (!escolhida || distancia < escolhida.distancia) {
      escolhida = { id: String(container.id), distancia };
    }
  }
  if (!escolhida) return [];
  const alvo = droppableContainers.find(
    (container) => String(container.id) === escolhida?.id,
  );
  if (!alvo) return [];
  return [
    {
      id: escolhida.id,
      data: { droppableContainer: alvo, value: escolhida.distancia },
    },
  ];
};

/** Setas trocam para a coluna vizinha; o destino e centralizado na horizontal. */
const coordenadaPorColuna: KeyboardCoordinateGetter = (
  event,
  { context, currentCoordinates },
) => {
  if (event.code !== "ArrowLeft" && event.code !== "ArrowRight") return;
  const largura = context.collisionRect?.width ?? 0;
  const colunas: Array<{ id: string; rect: ClientRect }> = [];
  for (const coluna of COLUMNS) {
    const rect = context.droppableRects.get(coluna.id);
    if (rect) colunas.push({ id: coluna.id, rect });
  }
  colunas.sort((a, b) => a.rect.left - b.rect.left);
  if (colunas.length === 0) return;

  const centroAtual = currentCoordinates.x + largura / 2;
  const indiceAtual = colunas.reduce((melhor, coluna, indice) => {
    const centro = coluna.rect.left + coluna.rect.width / 2;
    const atual = colunas[melhor].rect.left + colunas[melhor].rect.width / 2;
    return Math.abs(centro - centroAtual) < Math.abs(atual - centroAtual)
      ? indice
      : melhor;
  }, 0);
  const indiceAlvo =
    event.code === "ArrowRight" ? indiceAtual + 1 : indiceAtual - 1;
  const alvo = colunas[indiceAlvo];
  if (!alvo) return;
  return {
    x: alvo.rect.left + (alvo.rect.width - largura) / 2,
    y: currentCoordinates.y,
  };
};

function ColunaKanban({
  coluna,
  indice,
  entregas,
}: {
  coluna: (typeof COLUMNS)[number];
  indice: number;
  entregas: KanbanEntrega[];
}) {
  const { setNodeRef, isOver } = useDroppable({ id: coluna.id });
  const Icon = coluna.icon;

  return (
    <m.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: indice * 0.1 }}
      className={cn(
        "w-[320px] flex flex-col rounded-[2rem] border bg-muted/20 shadow-sm overflow-hidden",
      )}
    >
      <div className="p-5 flex items-center justify-between bg-background/40 backdrop-blur-md border-b">
        <div className="flex items-center gap-3">
          <div className={cn("p-2 rounded-xl shadow-sm", coluna.bgColor)}>
            <Icon className={cn("w-5 h-5", coluna.color)} />
          </div>
          <span className="text-sm font-black tracking-tight uppercase text-foreground/80">
            {coluna.title}
          </span>
        </div>
        <Badge
          variant="secondary"
          className="h-6 px-2 text-xs font-black bg-background border shadow-inner"
        >
          {entregas.length}
        </Badge>
      </div>

      <ScrollArea className="flex-1">
        <div
          ref={setNodeRef}
          className={cn(
            "p-4 space-y-4 min-h-[200px] transition-colors duration-300",
            isOver && "bg-primary/5",
          )}
        >
          <AnimatePresence mode="popLayout">
            {entregas.map((entrega) => (
              <m.div
                key={entrega.id}
                layout
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
              >
                <EntregaCard entrega={entrega} />
              </m.div>
            ))}
          </AnimatePresence>
          {entregas.length === 0 && !isOver && (
            <div className="flex flex-col items-center justify-center py-20 opacity-10 select-none grayscale">
              <Icon className="w-16 h-16 mb-4" />
              <span className="text-xs uppercase font-black tracking-widest text-center">
                Vazio
              </span>
            </div>
          )}
        </div>
      </ScrollArea>
    </m.div>
  );
}

function EntregaArrastando({ entrega }: { entrega: KanbanEntrega }) {
  return (
    <div className="w-[288px] p-3 rounded-xl border border-primary bg-card shadow-xl ring-2 ring-primary cursor-grabbing">
      <div className="flex items-center gap-2 mb-2">
        <GripVertical className="w-4 h-4 text-primary/60" aria-hidden="true" />
        <span className="font-mono text-xs font-bold text-primary">
          {entrega.numero_entrega}
        </span>
      </div>
      <p className="text-xs font-medium truncate mb-1">
        {entrega.cliente?.nome_fantasia ||
          entrega.cliente?.razao_social ||
          "Sem cliente"}
      </p>
      <p className="text-xs text-muted-foreground line-clamp-2">
        {entrega.endereco_entrega}
      </p>
    </div>
  );
}

export default function KanbanEntregas() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [entregaAtivaId, setEntregaAtivaId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: coordenadaPorColuna }),
  );
  const [baixa, setBaixa] = useState<{
    id: string;
    status: EntregaStatus;
    statusAtual: EntregaStatus;
    version: number;
  } | null>(null);
  const { playSuccess, playError } = useAudioFeedback();
  const { onStatusChange } = useRuleTriggers();

  // Referencias estaveis (contrato em src/hooks/data/useRealtime.tsx).
  const onEntregaKanban = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["kanban-entregas"] });
  }, [queryClient]);

  useRealtime({
    table: "entregas",
    onUpdate: onEntregaKanban,
    onInsert: onEntregaKanban,
    onDelete: onEntregaKanban,
  });

  const {
    data: entregas = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["kanban-entregas"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("entregas")
        .select(
          `
          id, numero_entrega, status, endereco_entrega, previsao_entrega,
          valor_frete, nf_remessa, version, created_at, comprovante_entrega_url,
          comprovante_audit_info,
          cliente:clientes (razao_social, nome_fantasia),
          transportadora:transportadoras (nome_fantasia)
        `,
        )
        .is("deleted_at", null)
        .not("status", "eq", "finalizado")
        .order("created_at", { ascending: false })
        .limit(500);

      if (error) throw error;
      return data as KanbanEntrega[];
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({
      id,
      status,
      statusAtual,
      version,
      recebedor,
    }: {
      id: string;
      status: EntregaStatus;
      statusAtual: EntregaStatus;
      version: number;
      recebedor?: string;
    }) => {
      if (!TRANSICOES_ENTREGA[statusAtual].includes(status)) {
        throw new Error(
          `${statusAtual} -> ${status}: transicao invalida. Destinos validos a partir de ${statusAtual}: ${
            TRANSICOES_ENTREGA[statusAtual].join(", ") ||
            "nenhum (estado final)"
          }.`,
        );
      }

      const { error, count } = await supabase
        .from("entregas")
        .update(
          {
            status,
            updated_at: new Date().toISOString(),
            ...(status === "entregue" ? camposBaixaEntrega(recebedor) : {}),
            ...(status === "despachado"
              ? { data_despacho: new Date().toISOString() }
              : {}),
          },
          { count: "exact" },
        )
        .eq("id", id)
        .eq("version", version);
      if (error) throw error;
      assertAtualizou(count);

      await onStatusChange("entrega", id, { status });
    },
    // Etapa 116: o cartao muda de coluna na hora; se a gravacao falhar, a lista
    // volta ao estado anterior (capturado aqui antes de mexer).
    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: ["kanban-entregas"] });
      const anterior = queryClient.getQueryData<KanbanEntrega[]>([
        "kanban-entregas",
      ]);
      queryClient.setQueryData<KanbanEntrega[]>(["kanban-entregas"], (atual) =>
        atual?.map((e) =>
          e.id === id
            ? {
                ...e,
                status: status as KanbanEntrega["status"],
                updated_at: new Date().toISOString(),
              }
            : e,
        ),
      );
      return { anterior };
    },
    onSuccess: () => {
      toast.success("Status do fluxo logístico atualizado com sucesso!");
      playSuccess();
    },
    onError: (err: Error, _vars, contexto) => {
      if (contexto?.anterior) {
        queryClient.setQueryData(["kanban-entregas"], contexto.anterior);
      }
      toast.error("Erro crítico na transição de status", {
        description: mensagemRecusaTransicao(err, "entrega") ?? err.message,
      });
      playError();
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["kanban-entregas"] });
      setBaixa(null);
    },
  });

  const onDragStart = (event: DragStartEvent) => {
    setEntregaAtivaId(String(event.active.id));
  };

  const onDragCancel = () => setEntregaAtivaId(null);

  const onDragEnd = (event: DragEndEvent) => {
    setEntregaAtivaId(null);
    const { active, over } = event;

    if (!over) return;

    const item = entregas.find((e) => e.id === String(active.id));
    if (!item) return;

    const status = String(over.id) as EntregaStatus;
    if (status === item.status) return;

    const payload = {
      id: item.id,
      status,
      statusAtual: item.status,
      version: item.version,
    };
    // Baixa manual: pede quem recebeu antes de gravar (transição inválida segue
    // direto para a mutation, que recusa com a mensagem de sempre).
    if (
      payload.status === "entregue" &&
      TRANSICOES_ENTREGA[payload.statusAtual].includes("entregue")
    ) {
      setBaixa(payload);
      return;
    }
    updateStatus.mutate(payload);
  };

  const entregaAtiva = entregaAtivaId
    ? (entregas.find((e) => e.id === entregaAtivaId) ?? null)
    : null;

  const filteredEntregas = entregas.filter(
    (e) =>
      e.numero_entrega.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (e.cliente?.nome_fantasia || e.cliente?.razao_social || "")
        .toLowerCase()
        .includes(searchTerm.toLowerCase()),
  );

  if (isLoading) {
    return (
      <>
        <div className="flex min-h-[50vh] items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      </>
    );
  }

  if (isError) {
    return (
      <>
        <div className="flex min-h-[50vh] items-center justify-center">
          <ErrorState
            title="Erro ao carregar entregas"
            description={
              error?.message ||
              "Não foi possível carregar as entregas do kanban. Tente novamente."
            }
            onRetry={() => window.location.reload()}
            error={error}
          />
        </div>
      </>
    );
  }

  return (
    <>
      <div className="space-y-6 animate-in fade-in duration-700">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 shadow-inner">
              <Package className="w-8 h-8 text-primary animate-pulse" />
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                Kanban de Entregas 10/10
              </h1>
              <p className="text-muted-foreground font-medium">
                Gestão visual e tátil do fluxo logístico em tempo real
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
              <Input
                placeholder="Filtrar por NF, Código ou Cliente..."
                className="pl-9 w-[280px] bg-muted/30 border-none shadow-inner"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                queryClient.invalidateQueries({ queryKey: ["kanban-entregas"] })
              }
              className="gap-2 border-primary/20 hover:bg-primary/5"
              aria-label="Sincronizar entregas"
            >
              <RefreshCw
                className={cn("w-4 h-4", isLoading && "animate-spin")}
              />
              <span className="hidden sm:inline">Sincronizar</span>
            </Button>
          </div>
        </div>

        <DndContext
          sensors={sensors}
          collisionDetection={colisaoPorColuna}
          onDragStart={onDragStart}
          onDragCancel={onDragCancel}
          onDragEnd={onDragEnd}
          accessibility={{
            announcements: ANUNCIOS,
            screenReaderInstructions: INSTRUCOES_LEITOR,
          }}
        >
          <div className="overflow-x-auto pb-6 scrollbar-thin scrollbar-thumb-primary/20 scrollbar-track-transparent">
            <div className="flex gap-6 min-w-max h-[calc(100vh-220px)]">
              {COLUMNS.map((column, colIdx) => (
                <ColunaKanban
                  key={column.id}
                  coluna={column}
                  indice={colIdx}
                  entregas={filteredEntregas.filter(
                    (e) => e.status === column.id,
                  )}
                />
              ))}
            </div>
          </div>
          <DragOverlay dropAnimation={null}>
            {entregaAtiva ? <EntregaArrastando entrega={entregaAtiva} /> : null}
          </DragOverlay>
        </DndContext>
      </div>
      <RecebedorBaixaDialog
        open={!!baixa}
        onOpenChange={(o) => !o && setBaixa(null)}
        isLoading={updateStatus.isPending}
        onConfirm={(recebedor) =>
          baixa && updateStatus.mutate({ ...baixa, recebedor })
        }
      />
    </>
  );
}
