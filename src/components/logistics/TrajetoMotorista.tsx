import { Loader2 } from "lucide-react";
import Map, { Layer, Source, type MapProps } from "react-map-gl/maplibre";
// O maplibre 6 busca o worker ao lado do proprio modulo, e o build do Vite nao
// o emite: sem esta URL o mapa nao desenha a linha.
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { ErrorState } from "@/components/common/ErrorState";
import { formatDateTime } from "@/lib/formatters";
import { MAP_STYLE_DARK } from "@/lib/mapStyles";
import { coordenadaValida, type PontoTrajeto } from "@/lib/trajetoMotorista";

export function MapaDoTrajeto(props: MapProps) {
  return (
    <Map
      {...props}
      style={{ width: "100%", height: "100%" }}
      mapStyle={MAP_STYLE_DARK}
      workerUrl={maplibreWorkerUrl}
    />
  );
}

export function LinhaTrajeto({ pontos }: { pontos: PontoTrajeto[] }) {
  if (pontos.length < 2) return null;

  return (
    <Source
      id="trajeto-motorista"
      type="geojson"
      data={{
        type: "Feature",
        properties: {},
        geometry: {
          type: "LineString",
          coordinates: pontos.map((p) => [p.lng, p.lat]),
        },
      }}
    >
      <Layer
        id="trajeto-motorista-linha"
        type="line"
        layout={{ "line-cap": "round", "line-join": "round" }}
        paint={{ "line-color": "#38bdf8", "line-width": 4 }}
      />
    </Source>
  );
}

export function FalhaRastreio({
  erro,
  comPosicao,
  onTentarDeNovo,
}: {
  erro: string;
  comPosicao: boolean;
  onTentarDeNovo: () => void;
}) {
  return (
    <ErrorState
      size="sm"
      title="Falha ao consultar o rastreio"
      description={
        comPosicao
          ? "A posição exibida é a última recebida e pode estar desatualizada."
          : "Nenhuma posição do motorista foi recebida."
      }
      detail={erro}
      error={erro}
      onRetry={onTentarDeNovo}
    />
  );
}

interface PosicoesGravadasProps {
  registros: ReadonlyArray<{
    id: string;
    latitude: number;
    longitude: number;
    recorded_at: string;
  }>;
  carregando: boolean;
  erro: string | null;
  onTentarDeNovo: () => void;
}

export function PosicoesGravadas({
  registros,
  carregando,
  erro,
  onTentarDeNovo,
}: PosicoesGravadasProps) {
  const recentes = registros
    .filter((r) => coordenadaValida(Number(r.latitude), Number(r.longitude)))
    .reverse();

  const conteudo = () => {
    if (carregando) {
      return (
        <div role="status" aria-label="Carregando posições gravadas">
          <Loader2 className="w-5 h-5 mx-auto animate-spin text-primary" />
        </div>
      );
    }
    if (erro) {
      return (
        <ErrorState
          size="sm"
          title="Não foi possível carregar o histórico"
          description="As posições gravadas deste pedido não foram lidas."
          detail={erro}
          error={erro}
          onRetry={onTentarDeNovo}
        />
      );
    }
    if (recentes.length === 0) {
      return (
        <p className="text-sm text-muted-foreground">
          Nenhuma posição gravada para este pedido. O histórico gravado é
          visível apenas para administradores.
        </p>
      );
    }
    return (
      <ul className="space-y-2 max-h-64 overflow-y-auto">
        {recentes.map((r) => (
          <li key={r.id} className="text-xs">
            <p className="font-medium">{formatDateTime(r.recorded_at)}</p>
            <p className="text-muted-foreground">
              Lat: {Number(r.latitude).toFixed(5)} • Lng:{" "}
              {Number(r.longitude).toFixed(5)}
            </p>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <div className="card-base p-4">
      <h3 className="font-semibold mb-3">Posições gravadas</h3>
      {conteudo()}
    </div>
  );
}
