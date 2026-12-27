import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ErrorState } from "@/components/common/ErrorState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const LIMITE = 50;

const SITUACOES = [
  { valor: "todos", rotulo: "Todos" },
  { valor: "falhou", rotulo: "Com falha" },
  { valor: "pendente", rotulo: "Pendentes" },
] as const;

type Situacao = (typeof SITUACOES)[number]["valor"];

const CANAIS: Record<string, string> = {
  whatsapp: "WhatsApp",
  email: "E-mail",
  sms: "SMS",
  push: "Push",
  interna: "Interno",
};

interface Aviso {
  id: string;
  canal: string;
  gatilho: string;
  destinatario: string;
  destinatario_tipo: string | null;
  status: string;
  erro: string | null;
  created_at: string;
  entregas: { numero_entrega: string | null; nf_remessa: string | null } | null;
}

const gatilhoLegivel = (gatilho: string) => gatilho.replace(/[-_]+/g, " ");

function referencia(aviso: Aviso): string {
  if (aviso.entregas?.numero_entrega)
    return `Entrega ${aviso.entregas.numero_entrega}`;
  if (aviso.entregas?.nf_remessa) return `NF ${aviso.entregas.nf_remessa}`;
  return "Sem entrega vinculada";
}

/** Só o papel do destinatário: telefone e e-mail não aparecem na lista. */
function paraQuem(aviso: Aviso): string {
  return /[@\d]/.test(aviso.destinatario)
    ? (aviso.destinatario_tipo ?? "destinatário")
    : aviso.destinatario;
}

function Lista({ avisos }: Readonly<{ avisos: Aviso[] }>) {
  if (avisos.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">Nenhum aviso registrado.</p>
    );
  }
  return (
    <ul className="space-y-2">
      {avisos.map((aviso) => (
        <li
          key={aviso.id}
          className="rounded-lg border border-border/60 p-3 text-sm"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{referencia(aviso)}</span>
            <span className="capitalize">{gatilhoLegivel(aviso.gatilho)}</span>
            <span className="text-muted-foreground">
              {CANAIS[aviso.canal] ?? aviso.canal} para {paraQuem(aviso)}
            </span>
            <Badge
              variant={aviso.status === "falhou" ? "destructive" : "outline"}
              className="ml-auto text-xs"
            >
              {aviso.status}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            {new Date(aviso.created_at).toLocaleString("pt-BR")}
            {aviso.erro ? ` · ${aviso.erro}` : ""}
          </p>
        </li>
      ))}
    </ul>
  );
}

/**
 * Trilha de `notificacoes_envio`: o que o sistema avisou (ou tentou avisar) a
 * cliente, operação e transportadora sobre cada entrega.
 */
export function AvisosEnviadosPanel() {
  const [situacao, setSituacao] = useState<Situacao>("todos");
  const {
    data: avisos,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["avisos-enviados", situacao],
    queryFn: async (): Promise<Aviso[]> => {
      let consulta = supabase
        .from("notificacoes_envio")
        .select(
          "id, canal, gatilho, destinatario, destinatario_tipo, status, erro, created_at, entregas(numero_entrega, nf_remessa)",
        )
        .order("created_at", { ascending: false })
        .limit(LIMITE);
      if (situacao !== "todos") consulta = consulta.eq("status", situacao);
      const { data, error: falha } = await consulta;
      if (falha) throw falha;
      return (data ?? []) as unknown as Aviso[];
    },
  });

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex flex-wrap items-center gap-2">
          <Send className="w-4 h-4 text-primary" />
          Avisos das entregas
          <span className="ml-auto flex gap-1">
            {SITUACOES.map((item) => (
              <Button
                key={item.valor}
                type="button"
                size="sm"
                variant={situacao === item.valor ? "secondary" : "ghost"}
                aria-pressed={situacao === item.valor}
                onClick={() => setSituacao(item.valor)}
              >
                {item.rotulo}
              </Button>
            ))}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {error && (
          <ErrorState
            title="Não foi possível carregar os avisos"
            description={(error as Error).message}
            onRetry={() => void refetch()}
          />
        )}
        {isLoading && (
          <p className="text-sm text-muted-foreground">Carregando avisos...</p>
        )}
        {avisos && <Lista avisos={avisos} />}
      </CardContent>
    </Card>
  );
}
