import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ResponsiveTable, type ResponsiveColumn } from "@/components/common/ResponsiveTable";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/ui/use-toast";
import { useAuth } from "@/hooks/auth/useAuth";
import { assertGravou } from "@/lib/conflitoVersao";
import { Globe, Plus, Trash2, Loader2, CheckCircle, XCircle } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { z } from "zod";
import { IPAccessStats } from "./IPAccessStats";
import { IPAccessRuleDialog } from "./IPAccessRuleDialog";

interface IPAccessRule {
  id: string; ip_pattern: string; rule_type: string; description: string | null; is_active: boolean; created_at: string;
}

const ipSchema = z.object({
  ip_pattern: z.string().min(1, "IP é obrigatório").regex(/^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$|^\*$/, "IP inválido (ex: 192.168.1.1 ou 192.168.1.0/24)"),
  description: z.string().max(200, "Descrição muito longa").optional(),
  rule_type: z.enum(["whitelist", "blacklist"]),
});

const COLUNAS = (
  toggleRule: (rule: IPAccessRule, ativo: boolean) => void,
  excluir: (id: string) => void,
): ResponsiveColumn<IPAccessRule>[] => [
  {
    key: "ip",
    header: "IP / Padrão",
    priority: 1,
    render: (rule) => <span className="font-mono">{rule.ip_pattern}</span>,
  },
  {
    key: "tipo",
    header: "Tipo",
    priority: 1,
    render: (rule) =>
      rule.rule_type === "whitelist" ? (
        <Badge variant="outline" className="bg-success/10 text-success border-success/30">
          <CheckCircle className="w-3 h-3 mr-1" />Permitido
        </Badge>
      ) : (
        <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/30">
          <XCircle className="w-3 h-3 mr-1" />Bloqueado
        </Badge>
      ),
  },
  {
    key: "descricao",
    header: "Descrição",
    priority: 2,
    render: (rule) => rule.description || "-",
  },
  {
    key: "status",
    header: "Status",
    priority: 1,
    render: (rule) => (
      <Switch checked={rule.is_active} onCheckedChange={(checked) => toggleRule(rule, checked)} />
    ),
  },
  {
    key: "criado",
    header: "Criado em",
    priority: 3,
    render: (rule) => format(new Date(rule.created_at), "dd/MM/yyyy", { locale: ptBR }),
  },
  {
    key: "acoes",
    header: "Ações",
    priority: 1,
    render: (rule) => (
      <Button variant="ghost" size="icon" onClick={() => excluir(rule.id)} className="text-destructive hover:text-destructive">
        <Trash2 className="h-4 w-4" />
      </Button>
    ),
  },
];

export function IPAccessControl() {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [deleteRuleId, setDeleteRuleId] = useState<string | null>(null);
  const [newRule, setNewRule] = useState({ ip_pattern: "", description: "", rule_type: "whitelist" as "whitelist" | "blacklist" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [currentIP, setCurrentIP] = useState<string | null>(null);

  const { toast } = useToast();
  const { user, isAdmin } = useAuth();
  const queryClient = useQueryClient();

  useState(() => {
    fetch("https://api.ipify.org?format=json").then(res => res.json()).then(data => setCurrentIP(data.ip)).catch(() => setCurrentIP(null));
  });

  const { data: rules, isLoading } = useQuery({
    queryKey: ["ip-access-rules"],
    queryFn: async () => {
      const { data, error } = await supabase.from("ip_access_rules").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data as IPAccessRule[];
    },
    enabled: isAdmin,
  });

  const addRuleMutation = useMutation({
    mutationFn: async (rule: typeof newRule) => {
      const { error } = await supabase.from("ip_access_rules").insert({ ip_pattern: rule.ip_pattern, description: rule.description || null, rule_type: rule.rule_type, created_by: user?.id });
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["ip-access-rules"] }); toast({ title: "Regra adicionada com sucesso!" }); setIsAddDialogOpen(false); resetForm(); },
    onError: (error) => toast({ title: "Erro ao adicionar regra", description: error.message, variant: "destructive" }),
  });

  const toggleRuleMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error, count } = await supabase.from("ip_access_rules").update({ is_active, updated_at: new Date().toISOString() }, { count: "exact" }).eq("id", id);
      if (error) throw error;
      assertGravou(count, "Atualizar a regra de IP");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["ip-access-rules"] }),
    onError: (error) => toast({ title: "Erro ao atualizar regra", description: error.message, variant: "destructive" }),
  });

  const deleteRuleMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase.from("ip_access_rules").delete({ count: "exact" }).eq("id", id);
      if (error) throw error;
      assertGravou(count, "Remover a regra de IP");
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["ip-access-rules"] }); toast({ title: "Regra removida" }); setDeleteRuleId(null); },
    onError: (error) => toast({ title: "Erro ao remover regra", description: error.message, variant: "destructive" }),
  });

  const resetForm = () => { setNewRule({ ip_pattern: "", description: "", rule_type: "whitelist" }); setErrors({}); };

  const handleAddRule = () => {
    setErrors({});
    const validation = ipSchema.safeParse(newRule);
    if (!validation.success) {
      const fieldErrors: Record<string, string> = {};
      validation.error.issues.forEach((err) => { if (err.path[0]) fieldErrors[String(err.path[0])] = err.message; });
      setErrors(fieldErrors);
      return;
    }
    addRuleMutation.mutate(newRule);
  };

  const whitelistCount = rules?.filter(r => r.rule_type === "whitelist" && r.is_active).length || 0;
  const blacklistCount = rules?.filter(r => r.rule_type === "blacklist" && r.is_active).length || 0;

  if (!isAdmin) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Globe className="h-5 w-5" />Controle de Acesso por IP</CardTitle>
          <CardDescription>Apenas administradores podem gerenciar regras de IP</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2"><Globe className="h-5 w-5" />Controle de Acesso por IP</CardTitle>
              <CardDescription>Gerencie IPs permitidos e bloqueados para acesso ao sistema</CardDescription>
            </div>
            <Button onClick={() => setIsAddDialogOpen(true)}><Plus className="mr-2 h-4 w-4" />Adicionar Regra</Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <IPAccessStats whitelistCount={whitelistCount} blacklistCount={blacklistCount} currentIP={currentIP} />

          {isLoading ? (
            <div className="flex items-center justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
          ) : (
            <ResponsiveTable
              data={rules ?? []}
              columns={COLUNAS(
                (rule, ativo) => toggleRuleMutation.mutate({ id: rule.id, is_active: ativo }),
                (id) => setDeleteRuleId(id),
              )}
              ariaLabel="Regras de acesso por IP"
              keyExtractor={(rule) => rule.id}
              emptyState={
                <p className="rounded-md border py-8 text-center text-sm text-muted-foreground">
                  Nenhuma regra de IP configurada
                </p>
              }
            />
          )}
        </CardContent>
      </Card>

      <IPAccessRuleDialog
        open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}
        newRule={newRule} setNewRule={setNewRule} errors={errors}
        currentIP={currentIP} onAddCurrentIP={() => currentIP && setNewRule(prev => ({ ...prev, ip_pattern: currentIP }))}
        onAdd={handleAddRule} onReset={resetForm} isPending={addRuleMutation.isPending}
      />

      <AlertDialog open={!!deleteRuleId} onOpenChange={() => setDeleteRuleId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Remover Regra</AlertDialogTitle><AlertDialogDescription>Tem certeza que deseja remover esta regra de IP? Esta ação não pode ser desfeita.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteRuleId && deleteRuleMutation.mutate(deleteRuleId)} className="bg-destructive hover:bg-destructive/90">Remover regra</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
