import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CalendarClock, Check, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import {
  MOTIVOS_AJUSTE_DESPACHO,
  ROTULO_SITUACAO_PRAZO,
  precisaMotivo,
  situacaoPrazo,
  type PrazoDaEntrega,
} from "@/lib/prazoDespacho";

export interface DespachoLimiteEntrega extends PrazoDaEntrega {
  id: string;
  status?: string | null;
}

interface DespachoLimitePanelProps {
  entrega: DespachoLimiteEntrega;
  onConfirmado?: () => void;
}

/**
 * Confirma ou ajusta o despacho-limite da entrega (`loggi_confirmar_despacho`).
 * Ajustar para uma data diferente do sugerido exige o motivo-codigo: sem ele o
 * contrato `despacho.data_confirmada` nao e publicado.
 */
export function DespachoLimitePanel({
  entrega,
  onConfirmado,
}: DespachoLimitePanelProps) {
  const situacao = situacaoPrazo(entrega, entrega.status);
  const sugerido = entrega.despacho_limite_sugerido ?? null;
  const dataAtual =
    entrega.despacho_limite ?? entrega.despacho_limite_sugerido ?? "";

  const [editando, setEditando] = useState(false);
  const [data, setData] = useState(dataAtual);
  const [motivo, setMotivo] = useState(entrega.despacho_limite_motivo ?? "");
  const [salvando, setSalvando] = useState(false);

  if (situacao === "sem_prazo") return null;

  const exigeMotivo = precisaMotivo(sugerido, data);

  const confirmar = async () => {
    if (!data) {
      toast.error("Informe a data-limite de despacho.");
      return;
    }
    if (exigeMotivo && !motivo) {
      toast.error("Escolha o motivo do ajuste do prazo.");
      return;
    }

    setSalvando(true);
    const { data: gravou, error } = await supabase.rpc(
      "loggi_confirmar_despacho",
      {
        p_entrega_id: entrega.id,
        p_despacho_limite: data,
        p_motivo_codigo: exigeMotivo ? motivo : undefined,
      },
    );
    setSalvando(false);

    if (error || !gravou) {
      toast.error(
        "Não foi possível gravar o despacho-limite: " +
          (error?.message ?? "nada foi salvo"),
      );
      return;
    }
    setEditando(false);
    toast.success(
      "Despacho-limite confirmado: o pedido no Champions foi atualizado.",
    );
    onConfirmado?.();
  };

  const CORES_SITUACAO: Record<string, string> = {
    vencido: "text-red-400",
    pendente: "text-amber-400",
    confirmado: "text-emerald-400",
  };
  const corDaSituacao = CORES_SITUACAO[situacao] ?? "text-emerald-400";

  return (
    <div
      className={cn(
        "space-y-3 bg-sidebar-accent/30 p-5 rounded-3xl border backdrop-blur-sm",
        situacao === "vencido" ? "border-red-500/30" : "border-white/5",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-[8px] font-black text-white/30 uppercase tracking-[0.4em] flex items-center gap-2">
          {situacao === "vencido" ? (
            <AlertTriangle className={cn("w-3.5 h-3.5", corDaSituacao)} />
          ) : (
            <CalendarClock className={cn("w-3.5 h-3.5", corDaSituacao)} />
          )}
          Despacho-limite
        </p>
        <Badge
          className={cn(
            "text-[8px] font-black uppercase tracking-widest border-transparent bg-white/5",
            corDaSituacao,
          )}
        >
          {ROTULO_SITUACAO_PRAZO[situacao]}
        </Badge>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <p className="text-sm font-black italic tracking-tighter uppercase text-white">
            {entrega.despacho_limite
              ? new Date(
                  `${entrega.despacho_limite}T12:00:00`,
                ).toLocaleDateString("pt-BR")
              : "não informado"}
          </p>
          {sugerido && sugerido !== entrega.despacho_limite && (
            <p className="text-[10px] font-bold text-white/40 uppercase tracking-tight">
              pedido previa{" "}
              {new Date(`${sugerido}T12:00:00`).toLocaleDateString("pt-BR")}
              {entrega.despacho_limite_motivo
                ? ` · ${entrega.despacho_limite_motivo}`
                : ""}
            </p>
          )}
          {entrega.entrega_prometida_ate && (
            <p className="text-[10px] font-bold text-white/40 uppercase tracking-tight">
              entrega prometida até{" "}
              {new Date(
                `${entrega.entrega_prometida_ate}T12:00:00`,
              ).toLocaleDateString("pt-BR")}
              {entrega.prioridade_prazo ? ` · ${entrega.prioridade_prazo}` : ""}
            </p>
          )}
        </div>

        {!editando && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setData(dataAtual);
              setMotivo(entrega.despacho_limite_motivo ?? "");
              setEditando(true);
            }}
            className="ml-auto h-9 px-4 rounded-xl bg-primary/10 text-primary hover:bg-primary hover:text-white font-black text-[10px] uppercase tracking-widest"
          >
            {situacao === "pendente" ? "Confirmar data" : "Ajustar data"}
          </Button>
        )}
      </div>

      {editando && (
        <div className="space-y-3 pt-3 border-t border-white/5">
          <div className="flex flex-wrap gap-3">
            <Input
              type="date"
              value={data}
              min={sugerido ?? undefined}
              onChange={(e) => setData(e.target.value)}
              className="w-auto bg-background/60 border-white/10 text-white"
              aria-label="Data-limite de despacho"
            />
            {exigeMotivo && (
              <Select value={motivo} onValueChange={setMotivo}>
                <SelectTrigger
                  className="w-[220px] bg-background/60 border-white/10 text-white"
                  aria-label="Motivo do ajuste"
                >
                  <SelectValue placeholder="Motivo do ajuste" />
                </SelectTrigger>
                <SelectContent>
                  {MOTIVOS_AJUSTE_DESPACHO.map((m) => (
                    <SelectItem key={m.codigo} value={m.codigo}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          {exigeMotivo && (
            <p className="text-[10px] font-bold text-amber-400/80 uppercase tracking-tight">
              A data difere da prevista pelo pedido: o motivo é obrigatório para
              o Champions acompanhar o atraso.
            </p>
          )}
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={confirmar}
              disabled={salvando || !data || (exigeMotivo && !motivo)}
              className="h-9 px-4 rounded-xl font-black text-[10px] uppercase tracking-widest gap-2"
            >
              {salvando ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              Confirmar
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setEditando(false)}
              className="h-9 px-4 rounded-xl font-black text-[10px] uppercase tracking-widest text-white/50"
            >
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
