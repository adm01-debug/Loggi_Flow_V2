import { useState } from "react";
import { useAuth } from "@/hooks/auth/useAuth";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  ResponsiveTable,
  type ResponsiveColumn,
} from "@/components/common/ResponsiveTable";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { Globe, Plus, Trash2, Shield, ShieldOff, MapPin } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { GeoBlockingStats } from "./GeoBlockingStats";
import { GeoBlockingAttemptsLog } from "./GeoBlockingAttemptsLog";
import { GeoBlockingRulesList } from "./GeoBlockingRulesList";
import { useGeoBlockingRules } from "@/hooks/security/useGeoBlockingRules";
import {
  useGeoAccessRules,
  useGeoBlockedAttempts,
  useGeoBlockingMutations,
  useGeoBlockingSettings,
} from "@/hooks/security/useGeoBlocking";
import { textoDeFalha } from "@/lib/mensagensErro";
import { ErrorState } from "@/components/common/ErrorState";

const COUNTRIES = [
  { code: "BR", name: "Brasil" },
  { code: "US", name: "Estados Unidos" },
  { code: "PT", name: "Portugal" },
  { code: "ES", name: "Espanha" },
  { code: "AR", name: "Argentina" },
  { code: "CL", name: "Chile" },
  { code: "CO", name: "Colômbia" },
  { code: "MX", name: "México" },
  { code: "PE", name: "Peru" },
  { code: "UY", name: "Uruguai" },
  { code: "PY", name: "Paraguai" },
  { code: "BO", name: "Bolívia" },
  { code: "EC", name: "Equador" },
  { code: "VE", name: "Venezuela" },
  { code: "DE", name: "Alemanha" },
  { code: "FR", name: "França" },
  { code: "IT", name: "Itália" },
  { code: "GB", name: "Reino Unido" },
  { code: "CA", name: "Canadá" },
  { code: "JP", name: "Japão" },
  { code: "CN", name: "China" },
  { code: "AU", name: "Austrália" },
  { code: "NZ", name: "Nova Zelândia" },
  { code: "ZA", name: "África do Sul" },
  { code: "IN", name: "Índia" },
  { code: "KR", name: "Coreia do Sul" },
  { code: "RU", name: "Rússia" },
  { code: "NL", name: "Holanda" },
  { code: "BE", name: "Bélgica" },
  { code: "CH", name: "Suíça" },
  { code: "AT", name: "Áustria" },
  { code: "SE", name: "Suécia" },
  { code: "NO", name: "Noruega" },
  { code: "DK", name: "Dinamarca" },
  { code: "FI", name: "Finlândia" },
  { code: "PL", name: "Polônia" },
  { code: "IE", name: "Irlanda" },
  { code: "SG", name: "Singapura" },
  { code: "AE", name: "Emirados Árabes" },
  { code: "IL", name: "Israel" },
].sort((a, b) => a.name.localeCompare(b.name));

interface GeoAccessRule {
  id: string;
  country_code: string;
  country_name: string;
  is_active: boolean;
  created_at: string;
}

const COLUNAS = (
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

export function GeoBlockingPanel() {
  const { isAdmin } = useAuth();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<string>("");
  const [customCode, setCustomCode] = useState("");
  const [customName, setCustomName] = useState("");
  const [useCustom, setUseCustom] = useState(false);

  // Etapa 131: leitura e escrita ao banco moram em `useGeoBlocking`; a tela
  // decide apenas o texto do aviso.
  const { data: blockingSettings } = useGeoBlockingSettings(isAdmin);
  const { data: blockingRules = [] } = useGeoBlockingRules(isAdmin);
  const {
    data: rules = [],
    isLoading: rulesLoading,
    isError: rulesComErro,
    error: erroRules,
    refetch: refazerRules,
  } = useGeoAccessRules(isAdmin);
  const { data: blockedAttempts = [] } = useGeoBlockedAttempts(isAdmin);
  const { salvarModo, adicionarPais, alternarPais, removerPais } =
    useGeoBlockingMutations();

  const updateModeMutation = {
    mutate: (mode: string) =>
      salvarModo.mutate(
        { mode, idAtual: blockingSettings?.id },
        {
          onSuccess: () => toast.success("Modo de bloqueio atualizado"),
          onError: (e: Error) =>
            toast.error(textoDeFalha("salvar a lista de países", e)),
        },
      ),
  };

  const addCountryMutation = {
    isPending: adicionarPais.isPending,
    mutate: (pais: { code: string; name: string }) =>
      adicionarPais.mutate(pais, {
        onSuccess: () => {
          toast.success("País adicionado à whitelist");
          resetForm();
          setIsAddDialogOpen(false);
        },
        onError: (error: Error) =>
          toast.error(
            error.message.includes("duplicate")
              ? "Este país já está na whitelist"
              : textoDeFalha("adicionar o país", error),
          ),
      }),
  };

  const toggleCountryMutation = {
    mutate: (vars: { id: string; isActive: boolean }) =>
      alternarPais.mutate(vars, {
        onSuccess: () => toast.success("Status atualizado"),
        onError: (error: Error) =>
          toast.error("Erro ao atualizar: " + error.message),
      }),
  };

  const deleteCountryMutation = {
    mutate: (id: string) =>
      removerPais.mutate(id, {
        onSuccess: () => {
          toast.success("País removido da whitelist");
          setDeleteConfirmId(null);
        },
        onError: (error: Error) =>
          toast.error("Erro ao remover: " + error.message),
      }),
  };

  const resetForm = () => {
    setSelectedCountry("");
    setCustomCode("");
    setCustomName("");
    setUseCustom(false);
  };

  const handleAddCountry = () => {
    if (useCustom) {
      if (!customCode || !customName) {
        toast.error("Preencha código e nome do país");
        return;
      }
      if (customCode.length !== 2) {
        toast.error("O código do país deve ter 2 caracteres");
        return;
      }
      addCountryMutation.mutate({ code: customCode, name: customName });
    } else {
      if (!selectedCountry) {
        toast.error("Selecione um país");
        return;
      }
      const country = COUNTRIES.find((c) => c.code === selectedCountry);
      if (country)
        addCountryMutation.mutate({ code: country.code, name: country.name });
    }
  };

  if (!isAdmin) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-muted-foreground">
          <ShieldOff className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p>Acesso restrito a administradores</p>
        </CardContent>
      </Card>
    );
  }

  const activeRules = rules.filter((r) => r.is_active);
  const existingCodes = rules.map((r) => r.country_code);
  const availableCountries = COUNTRIES.filter(
    (c) => !existingCodes.includes(c.code),
  );

  return (
    <div className="space-y-6">
      {/* Blocking Mode */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Shield className="h-4 w-4" />
            Modo de Bloqueio Geográfico
          </CardTitle>
          <CardDescription>
            Configure o modo de controle de acesso geográfico
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <Select
              value={blockingSettings?.mode || "whitelist"}
              onValueChange={(v) => updateModeMutation.mutate(v)}
            >
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="whitelist">
                  Whitelist (permitir listados)
                </SelectItem>
                <SelectItem value="blacklist">
                  Blacklist (bloquear listados)
                </SelectItem>
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">
              {blockingSettings?.mode === "blacklist"
                ? "Todos os países são permitidos, exceto os listados"
                : "Apenas países na whitelist podem acessar"}
            </p>
            {blockingRules.length > 0 && (
              <Badge variant="outline" className="sm:ml-auto">
                {blockingRules.filter((r) => r.is_active).length} regras
                avançadas ativas
              </Badge>
            )}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Aplicado no servidor a cada login (edge function{" "}
            <code>validate-login</code>). Regra de bloqueio vale mais que regra
            de permissão, e uma whitelist vazia não bloqueia ninguém.
          </p>
        </CardContent>
      </Card>

      <GeoBlockingStats
        activeRulesCount={activeRules.length}
        totalRulesCount={rules.length}
        blockedAttemptsCount={blockedAttempts.length}
      />

      {/* Whitelist Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5" />
                Whitelist de Países
              </CardTitle>
              <CardDescription>
                Apenas usuários de países na whitelist podem fazer login
              </CardDescription>
            </div>
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Adicionar País
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Adicionar País à Whitelist</DialogTitle>
                  <DialogDescription>
                    Permita acesso de um novo país ao sistema
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={useCustom}
                      onCheckedChange={setUseCustom}
                      id="custom-mode"
                    />
                    <Label htmlFor="custom-mode">
                      Inserir país manualmente
                    </Label>
                  </div>
                  {useCustom ? (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="geo-blocking-panel-codigo-iso-2-caracteres">
                          Código ISO (2 caracteres)
                        </Label>
                        <Input
                          id="geo-blocking-panel-codigo-iso-2-caracteres"
                          placeholder="Ex: BR"
                          value={customCode}
                          onChange={(e) =>
                            setCustomCode(
                              e.target.value.toUpperCase().slice(0, 2),
                            )
                          }
                          maxLength={2}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="geo-blocking-panel-nome-do-pais">
                          Nome do País
                        </Label>
                        <Input
                          id="geo-blocking-panel-nome-do-pais"
                          placeholder="Ex: Brasil"
                          value={customName}
                          onChange={(e) => setCustomName(e.target.value)}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Label htmlFor="geo-blocking-panel-selecione-o-pais">
                        Selecione o País
                      </Label>
                      <Select
                        value={selectedCountry}
                        onValueChange={setSelectedCountry}
                      >
                        <SelectTrigger id="geo-blocking-panel-selecione-o-pais">
                          <SelectValue placeholder="Escolha um país..." />
                        </SelectTrigger>
                        <SelectContent>
                          <ScrollArea className="h-[200px]">
                            {availableCountries.map((country) => (
                              <SelectItem
                                key={country.code}
                                value={country.code}
                              >
                                {country.name} ({country.code})
                              </SelectItem>
                            ))}
                          </ScrollArea>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
                <DialogFooter className="sticky bottom-0">
                  <Button
                    variant="outline"
                    onClick={() => setIsAddDialogOpen(false)}
                  >
                    Cancelar
                  </Button>
                  <Button
                    onClick={handleAddCountry}
                    disabled={addCountryMutation.isPending}
                  >
                    {addCountryMutation.isPending
                      ? "Adicionando..."
                      : "Adicionar"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {(() => {
            if (rulesLoading)
              return (
                <p className="text-center text-muted-foreground py-4">
                  Carregando...
                </p>
              );
            // Etapa 128: leitura que falhou nao pode virar "Nenhum país na whitelist".
            if (rulesComErro)
              return (
                <ErrorState
                  error={erroRules}
                  title="Não foi possível carregar a lista de países"
                  onRetry={() => void refazerRules()}
                  size="sm"
                />
              );
            if (rules.length === 0)
              return (
                <div className="text-center py-8 text-muted-foreground">
                  <Globe className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Nenhum país na whitelist</p>
                  <p className="text-sm">
                    Adicione países para habilitar o bloqueio geográfico
                  </p>
                </div>
              );
            return (
              <ResponsiveTable
                data={rules as GeoAccessRule[]}
                columns={COLUNAS(
                  (rule, ativo) =>
                    toggleCountryMutation.mutate({
                      id: rule.id,
                      isActive: ativo,
                    }),
                  (id) => setDeleteConfirmId(id),
                )}
                ariaLabel="Países da whitelist"
                keyExtractor={(rule) => rule.id}
              />
            );
          })()}
        </CardContent>
      </Card>

      <GeoBlockingRulesList />

      <GeoBlockingAttemptsLog attempts={blockedAttempts} />

      <AlertDialog
        open={!!deleteConfirmId}
        onOpenChange={() => setDeleteConfirmId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover país da whitelist?</AlertDialogTitle>
            <AlertDialogDescription>
              Usuários deste país não poderão mais fazer login no sistema.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() =>
                deleteConfirmId && deleteCountryMutation.mutate(deleteConfirmId)
              }
            >
              Remover país
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
