import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { ResponsiveColumn } from "@/components/common/ResponsiveTable";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { MapPin, Trash2 } from "lucide-react";

export interface GeoAccessRule {
  id: string;
  country_code: string;
  country_name: string;
  is_active: boolean;
  created_at: string;
}

export const COLUNAS = (
  alternar: (rule: GeoAccessRule, ativo: boolean) => void,
  excluir: (id: string) => void,
): ResponsiveColumn<GeoAccessRule>[] => [
  {
    key: "pais",
    header: "País",
    priority: 1,
    render: (rule) => (
      <div className="flex items-center gap-2 font-medium">
        <MapPin className="h-4 w-4 text-muted-foreground" />
        {rule.country_name}
      </div>
    ),
  },
  {
    key: "codigo",
    header: "Código",
    priority: 1,
    render: (rule) => <Badge variant="outline">{rule.country_code}</Badge>,
  },
  {
    key: "status",
    header: "Status",
    priority: 1,
    render: (rule) => (
      <Switch
        checked={rule.is_active}
        onCheckedChange={(checked) => alternar(rule, checked)}
      />
    ),
  },
  {
    key: "criado",
    header: "Adicionado em",
    priority: 2,
    render: (rule) => (
      <span className="text-muted-foreground">
        {format(new Date(rule.created_at), "dd/MM/yyyy HH:mm", {
          locale: ptBR,
        })}
      </span>
    ),
  },
  {
    key: "acoes",
    header: "Ações",
    priority: 1,
    render: (rule) => (
      <Button
        aria-label="Excluir regra"
        variant="ghost"
        size="icon"
        className="text-destructive hover:text-destructive"
        onClick={() => excluir(rule.id)}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    ),
  },
];
