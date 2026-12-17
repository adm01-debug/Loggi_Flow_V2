import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import {
  Activity,
  RefreshCw,
  Trash2,
  Download,
  FileText,
} from "lucide-react";

type Props = {
  semRegistros: boolean;
  recarregando: boolean;
  onExportCSV: () => void;
  onExportPDF: () => void;
  onLimpar: () => void;
  onAtualizar: () => void;
};

export function TelemetriaCabecalho({
  semRegistros,
  recarregando,
  onExportCSV,
  onExportPDF,
  onLimpar,
  onAtualizar,
}: Props) {
  return (
<div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between px-2">
  <div className="space-y-2">
    <h1 className="text-4xl sm:text-5xl md:text-6xl font-black text-white flex items-center gap-4 tracking-tighter uppercase italic">
      <div className="relative group">
        <div className="absolute -inset-1 bg-gradient-to-r from-primary to-primary/50 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
        <div className="relative flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-black border border-white/10 shadow-2xl transition-transform hover:scale-110">
          <Activity className="w-8 h-8 sm:w-10 sm:h-10 text-primary animate-pulse" />
        </div>
      </div>
      <div className="flex flex-col">
        <span className="drop-shadow-2xl">Telemetria Nexus</span>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20">
            <div className="w-2 h-2 rounded-full bg-primary animate-ping" />
            <span className="text-[10px] font-black text-primary uppercase tracking-[0.3em]">
              System_Pulse_Active
            </span>
          </div>
          <span className="text-[10px] font-black text-white/20 uppercase tracking-[0.5em]">
            REAL-TIME • DORA • OBSERVABILITY
          </span>
        </div>
      </div>
    </h1>
  </div>
  <div className="flex items-center gap-2 flex-wrap">
    <Button
      variant="outline"
      size="lg"
      onClick={onExportCSV}
      disabled={semRegistros}
      className="h-14 px-6 rounded-2xl border-white/10 bg-black/40 backdrop-blur-xl font-black uppercase tracking-widest text-[10px] gap-2 hover:bg-white/5 transition-all"
    >
      <Download className="h-4 w-4 text-primary" />
      CSV
    </Button>
    <Button
      variant="outline"
      size="lg"
      onClick={onExportPDF}
      disabled={semRegistros}
      className="h-14 px-6 rounded-2xl border-white/10 bg-black/40 backdrop-blur-xl font-black uppercase tracking-widest text-[10px] gap-2 hover:bg-white/5 transition-all"
    >
      <FileText className="h-4 w-4 text-primary" />
      PDF
    </Button>
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          size="lg"
          className="h-14 px-6 rounded-2xl border-white/10 bg-black/40 backdrop-blur-xl font-black uppercase tracking-widest text-[10px] gap-2 hover:bg-rose-500/10 hover:border-rose-500/20 transition-all text-rose-500"
        >
          <Trash2 className="h-4 w-4" />
          Limpar +7d
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Apagar telemetria com mais de 7 dias?</AlertDialogTitle>
          <AlertDialogDescription>
            Isso apaga definitivamente os registros de telemetria mais antigos que
            7 dias. Não há como recuperar depois — se precisar do histórico para
            auditoria, exporte o CSV antes.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={onLimpar}>Apagar telemetria</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <Button
      variant="outline"
      size="lg"
      onClick={() => onAtualizar()}
      disabled={recarregando}
      className="h-14 px-6 rounded-2xl border-white/10 bg-black/40 backdrop-blur-xl font-black uppercase tracking-widest text-[10px] gap-2 hover:bg-white/5 transition-all"
    >
      <RefreshCw
        className={cn(
          "h-4 w-4 text-primary",
          recarregando && "animate-spin",
        )}
      />
      Sync
    </Button>
  </div>
</div>

  );
}
