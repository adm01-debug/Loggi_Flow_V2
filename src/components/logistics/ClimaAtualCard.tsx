import { CloudSun, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  coordenadaValida,
  useClimaAtual,
} from "@/hooks/logistics/useClimaAtual";

interface ClimaAtualCardProps {
  lat: number | null | undefined;
  lon: number | null | undefined;
}

const MS_PARA_KMH = 3.6;

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[8px] font-black text-white/30 uppercase tracking-widest">
        {rotulo}
      </span>
      <span className="text-[11px] font-bold text-white/80">{valor}</span>
    </div>
  );
}

/**
 * Clima atual no destino da entrega (edge function `get-weather-data`).
 * Estados: sem coordenada exata (vazio), carregando, erro com nova tentativa,
 * serviço sem chave/indisponível e sucesso.
 */
export function ClimaAtualCard({ lat, lon }: ClimaAtualCardProps) {
  const temCoordenada = coordenadaValida(lat, lon);
  const clima = useClimaAtual(lat, lon);

  let corpo: React.ReactNode = null;
  if (!temCoordenada) {
    corpo = (
      <p className="text-[11px] text-white/50">
        Sem coordenada exata do destino: localize a entrega no mapa para ver o
        clima.
      </p>
    );
  } else if (clima.isLoading) {
    corpo = (
      <p
        className="flex items-center gap-2 text-[11px] text-white/50"
        role="status"
      >
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Consultando clima...
      </p>
    );
  } else if (clima.isError) {
    corpo = (
      <div className="space-y-2" role="alert">
        <p className="text-[11px] text-red-400">
          Não foi possível consultar o clima agora.
        </p>
        <Button
          size="sm"
          variant="outline"
          disabled={clima.isFetching}
          className="w-full h-8 rounded-xl font-black uppercase tracking-widest text-[9px] border-white/10 text-white/80"
          onClick={() => void clima.refetch()}
        >
          <RefreshCw className="w-3 h-3" /> Tentar de novo
        </Button>
      </div>
    );
  } else if (clima.data && !clima.data.available) {
    corpo = (
      <p className="text-[11px] text-amber-400" role="status">
        Clima indisponível: {clima.data.summary}
      </p>
    );
  } else if (clima.data) {
    const d = clima.data;
    corpo = (
      <div className="space-y-1.5">
        <p className="text-sm font-black text-white capitalize">
          {d.condition ?? "Sem descrição"}
          {d.tempC != null ? ` · ${d.tempC}°C` : ""}
        </p>
        {d.humidity != null && (
          <Linha rotulo="Umidade" valor={`${d.humidity}%`} />
        )}
        {d.rainLast1hMm != null && (
          <Linha
            rotulo="Chuva (1h)"
            valor={`${d.rainLast1hMm.toFixed(1)} mm`}
          />
        )}
        {d.windMps != null && (
          <Linha
            rotulo="Vento"
            valor={`${Math.round(d.windMps * MS_PARA_KMH)} km/h`}
          />
        )}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-2">
      <div className="flex items-center gap-2">
        <CloudSun className="w-3.5 h-3.5 text-cyan-500" />
        <span className="text-[9px] font-black text-cyan-500 uppercase tracking-widest">
          Clima no destino
        </span>
      </div>
      {corpo}
    </div>
  );
}
