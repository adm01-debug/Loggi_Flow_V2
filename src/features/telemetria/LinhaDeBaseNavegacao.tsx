/**
 * Etapa 197: bloco de linha de base dentro do painel de navegacao. Mostra os
 * numeros da semana atual e guarda uma copia datada em `telemetry_logs`, para
 * as semanas seguintes serem comparadas com um retrato, nao com a memoria.
 */
import { useState } from "react";
import { CalendarCheck, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useAuth } from "@/hooks/auth/useAuth";
import type { IndicadoresCalculados } from "./calcularIndicadores";
import { registrarLinhaDeBase, resumirLinhaDeBase } from "./marcos";
import { useMarcosNavegacao } from "./useMarcosNavegacao";

const ETAPAS = ["194", "195", "196", "197", "198", "199", "200"];

function textoDoUltimoMarco(
  carregando: boolean,
  ultimo: { criadoEm: string; etapa: string } | undefined,
): string {
  if (carregando) return "Carregando marcos…";
  if (!ultimo) return "Nenhuma linha de base registrada ainda.";
  return "Ultimo registro: " + formatarData(ultimo.criadoEm) + " · etapa " + (ultimo.etapa || "-");
}

function formatarData(iso: string): string {
  if (!iso) return "-";
  const data = new Date(iso);
  return Number.isNaN(data.getTime())
    ? "-"
    : data.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

export function LinhaDeBaseNavegacao({ calc }: { calc: IndicadoresCalculados }) {
  const { user } = useAuth();
  const { marcos, carregando, recarregar } = useMarcosNavegacao();
  const [etapa, setEtapa] = useState("196");
  const [observacao, setObservacao] = useState("");
  const [salvando, setSalvando] = useState(false);

  const resumo = resumirLinhaDeBase(calc);
  const ultimo = marcos[0];

  const salvar = async () => {
    setSalvando(true);
    try {
      await registrarLinhaDeBase(resumo, etapa, observacao, user?.id);
      toast.success("Linha de base registrada.");
      setObservacao("");
      await recarregar();
    } catch (erro) {
      toast.error(erro instanceof Error ? erro.message : "Nao foi possivel registrar.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          <CalendarCheck className="h-4 w-4" />
          Linha de base
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Retrato datado dos numeros desta semana. Sem isso, "melhorou" depois de
          uma mudanca vira opiniao.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-4">
          <span className="text-muted-foreground">Pessoas: <b className="text-foreground">{resumo.pessoas}</b></span>
          <span className="text-muted-foreground">Telas: <b className="text-foreground">{resumo.telas}</b></span>
          <span className="text-muted-foreground">Voltar: <b className="text-foreground">{resumo.voltar}</b></span>
          <span className="text-muted-foreground">Clique repetido: <b className="text-foreground">{resumo.repeticaoDeClique}</b></span>
          <span className="text-muted-foreground">Erro de campo: <b className="text-foreground">{resumo.erroDeCampo}</b></span>
          <span className="text-muted-foreground">Fluxos com entrada: <b className="text-foreground">{resumo.fluxosComEntrada}</b></span>
          <span className="text-muted-foreground">Celular: <b className="text-foreground">{resumo.eventosCelular} eventos</b></span>
          <span className="text-muted-foreground">Computador: <b className="text-foreground">{resumo.eventosComputador} eventos</b></span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select value={etapa} onValueChange={setEtapa}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Etapa" />
            </SelectTrigger>
            <SelectContent>
              {ETAPAS.map((valor) => (
                <SelectItem key={valor} value={valor}>Etapa {valor}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            value={observacao}
            onChange={(evento) => setObservacao(evento.target.value)}
            placeholder="Observacao (opcional)"
            className="h-9 max-w-xs flex-1"
          />
          <Button size="sm" onClick={() => void salvar()} disabled={salvando || !user?.id}>
            {salvando ? (
              <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5 mr-1.5" />
            )}
            Registrar linha de base
          </Button>
        </div>

        <div className="rounded-md border border-border/60 p-2">
          <p className="text-xs font-medium mb-1">
            {textoDoUltimoMarco(carregando, ultimo)}
          </p>
          {marcos.length > 1 && (
            <p className="text-xs text-muted-foreground">
              {marcos.length} marcos guardados. A comparacao semana a semana por etapa
              chega na etapa 198.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
