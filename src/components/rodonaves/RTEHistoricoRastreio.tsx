import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  rastreioHistoricoService,
  type HistoricoRastreio,
} from "@/services/api/rastreioHistoricoService";
import { History, Loader2, Search } from "lucide-react";

/** Fases canônicas da etapa 028 -> rótulo e cor na trilha. */
const FASES: Record<string, { rotulo: string; classe: string }> = {
  coletado: { rotulo: "Coletado", classe: "bg-blue-500/10 text-blue-600" },
  transferencia: {
    rotulo: "Transferência",
    classe: "bg-sky-500/10 text-sky-600",
  },
  distribuicao: {
    rotulo: "Distribuição",
    classe: "bg-indigo-500/10 text-indigo-600",
  },
  no_destino: {
    rotulo: "No destino",
    classe: "bg-violet-500/10 text-violet-600",
  },
  em_rota: { rotulo: "Em rota", classe: "bg-amber-500/10 text-amber-600" },
  entregue: {
    rotulo: "Entregue",
    classe: "bg-emerald-500/10 text-emerald-600",
  },
  desconhecido: {
    rotulo: "Não mapeado",
    classe: "bg-muted text-muted-foreground",
  },
};

function formatarData(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return iso;
  return data.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Etapa 051 — trilha persistida do rastreio por NF-e.
 *
 * Diferente das abas de consulta ao vivo: aqui o dado vem de
 * `eventos_rastreio`/`envios_transportadora`, preenchido pelo cron
 * `sync-tracking`, então mostra o que já foi sincronizado mesmo com a RTE
 * fora do ar.
 */
export function RTEHistoricoRastreio() {
  const [nf, setNf] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [resultado, setResultado] = useState<HistoricoRastreio | null>(null);

  const buscar = async () => {
    if (nf.trim() === "") return;
    setBuscando(true);
    setErro(null);
    setResultado(null);
    try {
      setResultado(await rastreioHistoricoService.buscarPorNf(nf));
    } catch (falha) {
      setErro(
        falha instanceof Error
          ? falha.message
          : "Não foi possível ler a trilha do rastreio",
      );
    } finally {
      setBuscando(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[1fr_auto] gap-3 items-end">
        <div>
          <Label htmlFor="rte-historico-nf-e">NF-e</Label>
          <Input id="rte-historico-nf-e"
            value={nf}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setNf(e.target.value)
            }
            placeholder="Ex: 12345"
            onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
              if (e.key === "Enter") void buscar();
            }}
          />
        </div>
        <Button onClick={() => void buscar()} disabled={buscando}>
          {buscando ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Search className="w-4 h-4 mr-2" />
          )}
          Buscar trilha
        </Button>
      </div>

      {erro && (
        <Alert variant="destructive">
          <AlertDescription>{erro}</AlertDescription>
        </Alert>
      )}

      {resultado && resultado.envios.length === 0 && (
        <p className="text-sm text-muted-foreground">
          A NF-e {resultado.nfRemessa} existe, mas ainda não tem envio
          sincronizado. O cron grava o primeiro envio na próxima rodada.
        </p>
      )}

      {resultado && resultado.envios.length > 0 && resultado.eventos.length === 0 && (
        <p className="text-sm text-muted-foreground">
          O envio existe, mas nenhum evento foi sincronizado ainda.
        </p>
      )}

      {resultado && resultado.eventos.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <History className="w-4 h-4" />
            {resultado.eventos.length} evento(s) ·{" "}
            {resultado.envios.length} envio(s)
          </div>
          <ol className="relative border-l border-border ml-2 space-y-4">
            {resultado.eventos.map((evento) => {
              const fase = evento.fase ? FASES[evento.fase] : undefined;
              return (
                <li key={evento.id} className="ml-4">
                  <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full bg-primary" />
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant="secondary"
                      className={fase?.classe ?? FASES.desconhecido.classe}
                    >
                      {fase?.rotulo ?? evento.fase ?? "Sem fase"}
                    </Badge>
                    <span className="text-sm font-medium">
                      {evento.descricao ?? "Evento sem descrição"}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatarData(evento.ocorrido_em)}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    Código {evento.codigo_original} · fonte {evento.fonte}
                    {evento.motivo ? ` · ${evento.motivo}` : ""}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
}
