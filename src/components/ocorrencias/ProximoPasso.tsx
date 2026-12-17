import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ArrowRight, Timer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  passoDaOcorrencia,
  posicaoDoSac,
  prazoRespostaHoras,
} from "@/lib/ocorrencias/acoes";

interface ProximoPassoProps {
  ocorrencia: {
    id: string;
    tipo_ocorrencia: string;
    created_at: string;
    data_resolucao?: string | null;
  };
  /** Quando informado, substitui a navegacao padrao (ex.: fechar a ficha antes). */
  onExecutar?: () => void;
}

/**
 * Etapas 095 e 105 do PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS: mostra o
 * proximo passo do tipo (reagendar, confirmar endereco, reversa, rastreio) e o
 * cronometro de resposta do SAC, calculado a partir de `created_at`.
 */
export function ProximoPasso({ ocorrencia, onExecutar }: ProximoPassoProps) {
  const navigate = useNavigate();
  const passo = passoDaOcorrencia(ocorrencia.tipo_ocorrencia);
  const sac = posicaoDoSac({
    tipo: ocorrencia.tipo_ocorrencia,
    criadaEm: ocorrencia.created_at,
    resolvidaEm: ocorrencia.data_resolucao ?? null,
  });
  const horas = prazoRespostaHoras(ocorrencia.tipo_ocorrencia);

  const executar = () => {
    if (onExecutar) {
      onExecutar();
      return;
    }
    if (passo.rota) {
      navigate(passo.rota);
      return;
    }
    navigate(`/ocorrencias/${ocorrencia.id}`);
  };

  return (
    <div className="rounded-lg border p-3 space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        <p className="text-sm font-medium">Próximo passo: {passo.rotulo}</p>
        <Badge variant="outline" className="gap-1">
          <Timer className="w-3 h-3" />
          {`${horas}h de prazo`}
        </Badge>
        {sac?.vencida && (
          <Badge
            variant="outline"
            className="border-destructive/40 text-destructive"
          >
            SAC vencido
          </Badge>
        )}
      </div>
      <p className="text-sm text-muted-foreground">{passo.motivo}</p>
      {sac && (
        <p className="text-xs text-muted-foreground">
          Aberta há {sac.horasAbertas.toFixed(1).replace(".", ",")}h — o prazo
          termina em{" "}
          {format(new Date(sac.prazoEm), "dd/MM/yyyy HH:mm", { locale: ptBR })}
        </p>
      )}
      <Button size="sm" className="gap-1" onClick={executar}>
        {passo.rotulo}
        <ArrowRight className="w-4 h-4" />
      </Button>
    </div>
  );
}
