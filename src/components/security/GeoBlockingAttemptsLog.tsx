import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ResponsiveTable, type ResponsiveColumn } from "@/components/common/ResponsiveTable";
import { AlertTriangle } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface GeoBlockedAttempt {
  id: string;
  ip_address: string;
  country_code: string | null;
  country_name: string | null;
  email: string | null;
  user_agent: string | null;
  created_at: string;
}

interface GeoBlockingAttemptsLogProps {
  attempts: GeoBlockedAttempt[];
}

const COLUNAS: ResponsiveColumn<GeoBlockedAttempt>[] = [
  {
    key: "data",
    header: "Data/Hora",
    priority: 1,
    render: (attempt) => (
      <span className="text-muted-foreground">
        {format(new Date(attempt.created_at), "dd/MM/yyyy HH:mm:ss", { locale: ptBR })}
      </span>
    ),
  },
  {
    key: "ip",
    header: "IP",
    priority: 1,
    render: (attempt) => (
      <code className="text-xs bg-muted px-1 py-0.5 rounded">{attempt.ip_address}</code>
    ),
  },
  {
    key: "pais",
    header: "País",
    priority: 1,
    render: (attempt) =>
      attempt.country_name ? (
        <Badge variant="destructive">
          {attempt.country_name} ({attempt.country_code})
        </Badge>
      ) : (
        <span className="text-muted-foreground">Desconhecido</span>
      ),
  },
  {
    key: "email",
    header: "Email",
    priority: 2,
    render: (attempt) => attempt.email || "-",
  },
];

export function GeoBlockingAttemptsLog({ attempts }: GeoBlockingAttemptsLogProps) {
  if (attempts.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-destructive" />
          Tentativas Bloqueadas (Últimas 50)
        </CardTitle>
        <CardDescription>
          Tentativas de login de países não autorizados
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ResponsiveTable
          data={attempts}
          columns={COLUNAS}
          ariaLabel="Tentativas de login bloqueadas por país"
          keyExtractor={(attempt) => attempt.id}
        />
      </CardContent>
    </Card>
  );
}
