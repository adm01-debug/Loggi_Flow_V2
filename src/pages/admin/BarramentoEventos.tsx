import { Radio } from "lucide-react";
import { FilaDeEventosPanel } from "@/components/eventos/FilaDeEventosPanel";
import { EntregasTravadasPanel } from "@/components/eventos/EntregasTravadasPanel";
import { EntradaDeEventosPanel } from "@/components/eventos/EntradaDeEventosPanel";
import { SaudeDasRotasPanel } from "@/components/eventos/SaudeDasRotasPanel";

/**
 * `/admin/barramento-eventos` — a operação do barramento de eventos.
 *
 * Medido em 2026-12-17: `outbox`, `outbox_entregas`, `evento_destinos`,
 * `evento_inbox`, `evento_publicacao_falha` e a view `evento_fila_saude` não
 * tinham nenhuma referência em `src/`. O barramento existia só no banco e nas
 * edges `eventos-inbox`/`eventos-despachante` — sem tela, um evento morto ficava
 * invisível até alguém abrir o SQL.
 */
export default function BarramentoEventos() {
  return (
    <div className="mx-auto max-w-[1600px] space-y-8 pb-12">
      <header className="space-y-2 px-2">
        <h1 className="flex items-center gap-3 text-3xl font-bold tracking-tight sm:text-4xl">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
            <Radio className="h-6 w-6 text-primary" />
          </span>
          Barramento de eventos
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          O caminho de um evento: entra pela{" "}
          <code className="font-mono text-xs">evento_inbox</code>, é publicado
          na <code className="font-mono text-xs">outbox</code> e vira uma
          entrega por destino assinante. Aqui dá para ver onde parou e reenviar.
        </p>
      </header>

      <FilaDeEventosPanel />
      <SaudeDasRotasPanel />
      <EntregasTravadasPanel />
      <EntradaDeEventosPanel />
    </div>
  );
}
