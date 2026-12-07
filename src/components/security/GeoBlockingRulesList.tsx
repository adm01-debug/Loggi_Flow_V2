import { useState } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Globe, Pencil, Plus, Trash2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  ROTULO_TIPO_REGRA,
  useGeoBlockingRuleMutations,
  useGeoBlockingRules,
  type GeoBlockingRule,
  type GeoBlockingRuleInput,
  type GeoRuleType,
} from "@/hooks/security/useGeoBlockingRules";
import { GeoBlockingRuleDialog } from "./GeoBlockingRuleDialog";

function Corpo({
  regras,
  isLoading,
  error,
  onEdit,
  onToggle,
  onDelete,
}: {
  regras: GeoBlockingRule[];
  isLoading: boolean;
  error: Error | null;
  onEdit: (r: GeoBlockingRule) => void;
  onToggle: (r: GeoBlockingRule, ativa: boolean) => void;
  onDelete: (r: GeoBlockingRule) => void;
}) {
  if (isLoading)
    return (
      <p className="text-center text-muted-foreground py-4">Carregando...</p>
    );
  if (error)
    return (
      <p role="alert" className="text-center text-destructive py-4">
        Erro ao carregar regras avançadas: {error.message}
      </p>
    );
  if (regras.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Globe className="h-12 w-12 mx-auto mb-4 opacity-50" />
        <p>Nenhuma regra avançada cadastrada</p>
        <p className="text-sm">
          Crie regras para permitir ou bloquear países com um motivo registrado
        </p>
      </div>
    );
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>País</TableHead>
          <TableHead>Tipo</TableHead>
          <TableHead>Descrição</TableHead>
          <TableHead>Ativa</TableHead>
          <TableHead>Criada em</TableHead>
          <TableHead className="text-right">Ações</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {regras.map((r) => (
          <TableRow key={r.id}>
            <TableCell className="font-medium">
              {r.country_name} <Badge variant="outline">{r.country_code}</Badge>
            </TableCell>
            <TableCell>
              <Badge
                variant={r.rule_type === "block" ? "destructive" : "secondary"}
              >
                {ROTULO_TIPO_REGRA[r.rule_type as GeoRuleType] ?? r.rule_type}
              </Badge>
            </TableCell>
            <TableCell className="text-muted-foreground max-w-xs truncate">
              {r.description || "-"}
            </TableCell>
            <TableCell>
              <Switch
                checked={r.is_active}
                aria-label={`Ativar regra ${r.country_code}`}
                onCheckedChange={(v) => onToggle(r, v)}
              />
            </TableCell>
            <TableCell className="text-muted-foreground">
              {format(new Date(r.created_at), "dd/MM/yyyy HH:mm", {
                locale: ptBR,
              })}
            </TableCell>
            <TableCell className="text-right">
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Editar regra ${r.country_code}`}
                onClick={() => onEdit(r)}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Excluir regra ${r.country_code}`}
                className="text-destructive hover:text-destructive"
                onClick={() => onDelete(r)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function GeoBlockingRulesList() {
  const { data: regras = [], isLoading, error } = useGeoBlockingRules();
  const { criar, editar, alternar, excluir } = useGeoBlockingRuleMutations();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editando, setEditando] = useState<GeoBlockingRule | null>(null);
  const [excluindo, setExcluindo] = useState<GeoBlockingRule | null>(null);

  const abrir = (r: GeoBlockingRule | null) => {
    setEditando(r);
    setDialogOpen(true);
  };
  const salvar = (input: GeoBlockingRuleInput) => {
    const opts = { onSuccess: () => setDialogOpen(false) };
    if (editando) editar.mutate({ id: editando.id, input }, opts);
    else criar.mutate(input, opts);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5" />
              Regras Avançadas de Geobloqueio
            </CardTitle>
            <CardDescription>
              Regras por país com tipo (permitir/bloquear) e descrição
            </CardDescription>
          </div>
          <Button onClick={() => abrir(null)}>
            <Plus className="h-4 w-4 mr-2" />
            Nova Regra
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <Corpo
          regras={regras}
          isLoading={isLoading}
          error={error}
          onEdit={abrir}
          onToggle={(r, ativa) =>
            alternar.mutate({ id: r.id, isActive: ativa })
          }
          onDelete={setExcluindo}
        />
      </CardContent>

      <GeoBlockingRuleDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        rule={editando}
        saving={criar.isPending || editar.isPending}
        onSubmit={salvar}
      />

      <AlertDialog
        open={!!excluindo}
        onOpenChange={(o) => {
          if (!o) setExcluindo(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir regra avançada?</AlertDialogTitle>
            <AlertDialogDescription>
              A regra de {excluindo?.country_name} ({excluindo?.country_code})
              será removida definitivamente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() =>
                excluindo &&
                excluir.mutate(excluindo.id, {
                  onSettled: () => setExcluindo(null),
                })
              }
            >
              Excluir regra
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
