/* eslint-disable max-lines */
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ErrorState } from "@/components/common/ErrorState";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/ui/use-toast";
import { useAuth } from "@/hooks/auth/useAuth";
import { useLgpdErase } from "@/hooks/auth/useLgpdErase";
import {
  useMudarAcesso,
  useSituacaoDasContas,
} from "@/hooks/auth/useGestaoUsuarios";
import { ConvidarUsuarioDialog } from "@/components/usuarios/ConvidarUsuarioDialog";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import {
  Users,
  Shield,
  ShieldCheck,
  Search,
  UserCog,
  ShieldOff,
  Loader2,
  AlertTriangle,
  UserPlus,
  UserCheck,
  UserX,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

interface UserWithRole {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  cargo: string | null;
  created_at: string;
  roles: AppRole[];
}

export default function GerenciamentoUsuarios() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedUser, setSelectedUser] = useState<UserWithRole | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<AppRole>("user");
  const [usuarioParaApagar, setUsuarioParaApagar] =
    useState<UserWithRole | null>(null);

  const [convidando, setConvidando] = useState(false);
  const [usuarioParaDesativar, setUsuarioParaDesativar] =
    useState<UserWithRole | null>(null);

  const { toast } = useToast();
  const { isAdmin, user: usuarioLogado } = useAuth();
  const lgpdErase = useLgpdErase();
  const queryClient = useQueryClient();
  const situacao = useSituacaoDasContas(isAdmin);
  const mudarAcesso = useMudarAcesso();

  // Fetch all users with their roles
  const {
    data: users,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["users-with-roles"],
    queryFn: async () => {
      // Get all profiles
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });

      if (profilesError) throw profilesError;

      // Get all roles
      const { data: roles, error: rolesError } = await supabase
        .from("user_roles")
        .select("user_id, role");

      if (rolesError) throw rolesError;

      // Merge profiles with roles
      const usersWithRoles: UserWithRole[] = (profiles || []).map(
        (profile) => ({
          ...profile,
          roles: (roles || [])
            .filter((r) => r.user_id === profile.id)
            .map((r) => r.role),
        }),
      );

      return usersWithRoles;
    },
    enabled: isAdmin,
  });

  // Mutation to update user role
  const updateRoleMutation = useMutation({
    mutationFn: async ({
      userId,
      newRole,
    }: {
      userId: string;
      newRole: AppRole;
    }) => {
      // user_roles tem UNIQUE (user_id, role) e nenhum unique em user_id sozinho:
      // upsert com onConflict: "user_id" falha (42P10) e a troca nunca acontecia.
      // Insere o novo papel primeiro (falhou, nada mudou) e remove os antigos depois.
      // `dev` só acrescenta as credenciais (E107): a pessoa continua `user`.
      const papeis: AppRole[] = newRole === "dev" ? ["user", "dev"] : [newRole];
      for (const role of papeis) {
        const { error: insertError } = await supabase
          .from("user_roles")
          .insert({ user_id: userId, role });

        // 23505 = usuário já tinha esse papel; só falta limpar os outros
        if (insertError && insertError.code !== "23505") throw insertError;
      }

      const { error: deleteError } = await supabase
        .from("user_roles")
        .delete()
        .eq("user_id", userId)
        .not("role", "in", `(${papeis.join(",")})`);

      if (deleteError) throw deleteError;

      return { userId, newRole };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users-with-roles"] });
      toast({ title: "Role atualizado com sucesso!" });
      setIsDialogOpen(false);
      setSelectedUser(null);
    },
    onError: (error) => {
      toast({
        title: "Erro ao atualizar role",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const filteredUsers = users?.filter(
    (user) =>
      user.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email?.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const handleEditRole = (user: UserWithRole) => {
    setSelectedUser(user);
    setSelectedRole(
      (["admin", "dev"] as const).find((r) => user.roles.includes(r)) ?? "user",
    );
    setIsDialogOpen(true);
  };

  // Direito ao esquecimento: apaga perfil e login do titular pela edge
  // `lgpd-erase-user`, que registra a acao em `audit_logs`. Nao tem desfazer.
  const handleApagarDadosLgpd = async () => {
    if (!usuarioParaApagar) return;
    const alvo = usuarioParaApagar;
    setUsuarioParaApagar(null);
    try {
      await lgpdErase.mutateAsync(alvo.id);
      toast({
        title: "Dados apagados",
        description: `Perfil e acesso de ${alvo.email || alvo.id} foram apagados e a ação ficou registrada na auditoria.`,
      });
    } catch (erro) {
      toast({
        title: "Erro ao apagar dados do titular",
        description: erro instanceof Error ? erro.message : "Tente novamente.",
        variant: "destructive",
      });
    }
  };

  // Desativar e reversivel: a conta e os dados ficam, so o login e barrado.
  const handleMudarAcesso = async (
    alvo: UserWithRole,
    acao: "desativar" | "reativar",
  ) => {
    setUsuarioParaDesativar(null);
    try {
      await mudarAcesso.mutateAsync({ userId: alvo.id, acao });
      toast({
        title:
          acao === "desativar" ? "Usuário desativado" : "Usuário reativado",
        description: alvo.email || alvo.full_name || alvo.id,
      });
    } catch (erro) {
      toast({
        title: `Erro ao ${acao} usuário`,
        description: erro instanceof Error ? erro.message : "Tente novamente.",
        variant: "destructive",
      });
    }
  };

  const getSituacaoBadge = (userId: string) => {
    if (situacao.isLoading) {
      return (
        <Loader2 className="h-4 w-4 animate-spin" aria-label="Carregando" />
      );
    }
    const conta = situacao.data?.get(userId);
    if (!conta) return "-";
    if (conta.desativado)
      return <Badge variant="destructive">Desativado</Badge>;
    if (conta.convitePendente) {
      return <Badge variant="outline">Convite pendente</Badge>;
    }
    return <Badge variant="secondary">Ativo</Badge>;
  };

  const handleSaveRole = () => {
    if (selectedUser) {
      updateRoleMutation.mutate({
        userId: selectedUser.id,
        newRole: selectedRole,
      });
    }
  };

  const getRoleBadge = (role: AppRole) => {
    switch (role) {
      case "admin":
        return (
          <Badge variant="default" className="bg-primary">
            <ShieldCheck className="w-3 h-3 mr-1" />
            Admin
          </Badge>
        );
      case "user":
        return (
          <Badge variant="secondary">
            <Shield className="w-3 h-3 mr-1" />
            Usuário
          </Badge>
        );
      case "dev":
        return (
          <Badge variant="outline">
            <Shield className="w-3 h-3 mr-1" />
            Equipe técnica
          </Badge>
        );
      default:
        return <Badge variant="outline">Sem Role</Badge>;
    }
  };

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <AlertTriangle className="h-16 w-16 text-destructive" />
        <h1 className="text-2xl font-bold">Acesso Negado</h1>
        <p className="text-muted-foreground">
          Você não tem permissão para acessar esta página.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <ErrorState
          title="Erro ao carregar usuários"
          description={
            error?.message ||
            "Não foi possível carregar os usuários. Tente novamente."
          }
          onRetry={() => window.location.reload()}
          error={error}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between px-2">
        <div className="space-y-2">
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black text-white flex items-center gap-4 tracking-tighter uppercase italic">
            <div className="relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-primary to-primary/50 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
              <div className="relative flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-black border border-white/10 shadow-2xl transition-transform hover:scale-110">
                <Users className="w-8 h-8 sm:w-10 sm:h-10 text-primary animate-pulse" />
              </div>
            </div>
            <div className="flex flex-col">
              <span className="drop-shadow-2xl">Identity Nexus</span>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20">
                  <div className="w-2 h-2 rounded-full bg-primary animate-ping" />
                  <span className="text-xs font-black text-primary uppercase tracking-[0.3em]">
                    Access_Matrix_Online
                  </span>
                </div>
                <span className="text-xs font-black text-muted-foreground uppercase tracking-[0.5em]">
                  RBAC • GOVERNANÇA • USUÁRIOS
                </span>
              </div>
            </div>
          </h1>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total de Usuários
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{users?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Administradores
            </CardTitle>
            <ShieldCheck className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {users?.filter((u) => u.roles.includes("admin")).length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Usuários Comuns
            </CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {users?.filter((u) => !u.roles.includes("admin")).length || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Users Table */}
      <Card>
        <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <CardTitle>Usuários</CardTitle>
            <CardDescription>
              Lista de todos os usuários do sistema e suas permissões
            </CardDescription>
          </div>
          <Button onClick={() => setConvidando(true)}>
            <UserPlus className="h-4 w-4 mr-2" />
            Convidar usuário
          </Button>
        </CardHeader>
        <CardContent>
          {/* Search */}
          <div className="flex items-center space-x-2 mb-4">
            <div className="relative flex-1 max-w-sm">
              <Input
                leftIcon={<Search className="h-4 w-4" />}
                placeholder="Buscar por nome ou email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          {situacao.isError && (
            <div
              role="alert"
              className="mb-4 flex flex-wrap items-center gap-3 text-sm text-destructive"
            >
              Não foi possível carregar a situação das contas:{" "}
              {situacao.error.message}
              <Button
                variant="outline"
                size="sm"
                onClick={() => situacao.refetch()}
              >
                Tentar de novo
              </Button>
            </div>
          )}

          {/* Table */}
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : (
            <ResponsiveTable
              ariaLabel="Usuários do sistema"
              data={filteredUsers ?? []}
              keyExtractor={(user) => user.id}
              emptyState={
                <div className="rounded-md border p-8 text-center text-muted-foreground">
                  Nenhum usuário encontrado
                </div>
              }
              columns={[
                {
                  key: "nome",
                  header: "Usuário",
                  className: "font-medium",
                  render: (user) => user.full_name || "Sem nome",
                },
                {
                  key: "role",
                  header: "Role",
                  mobileLabel: "Permissões",
                  render: (user) => (
                    <div className="flex flex-wrap gap-1">
                      {user.roles.length > 0 ? (
                        user.roles.map((role) => (
                          <span key={role}>{getRoleBadge(role)}</span>
                        ))
                      ) : (
                        <Badge variant="outline">Sem Role</Badge>
                      )}
                    </div>
                  ),
                },
                {
                  key: "situacao",
                  header: "Situação",
                  render: (user) => getSituacaoBadge(user.id),
                },
                {
                  key: "email",
                  header: "Email",
                  priority: 2,
                  render: (user) => user.email || "-",
                },
                {
                  key: "cargo",
                  header: "Cargo",
                  priority: 2,
                  render: (user) => user.cargo || "-",
                },
                {
                  key: "criado",
                  header: "Criado em",
                  priority: 3,
                  render: (user) =>
                    format(new Date(user.created_at), "dd/MM/yyyy", {
                      locale: ptBR,
                    }),
                },
                {
                  key: "acoes",
                  header: "Ações",
                  headClassName: "text-right",
                  className: "text-right",
                  render: (user) => (
                    <>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEditRole(user)}
                      >
                        <UserCog className="h-4 w-4 mr-1" />
                        Editar Role
                      </Button>
                      {situacao.data?.get(user.id)?.desativado ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={mudarAcesso.isPending}
                          onClick={() => handleMudarAcesso(user, "reativar")}
                        >
                          <UserCheck className="h-4 w-4 mr-1" />
                          Reativar
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={
                            !situacao.data ||
                            user.id === usuarioLogado?.id ||
                            mudarAcesso.isPending
                          }
                          title={
                            user.id === usuarioLogado?.id
                              ? "Não é possível desativar a própria conta"
                              : "Desativar o acesso (pode ser reativado)"
                          }
                          onClick={() => setUsuarioParaDesativar(user)}
                        >
                          <UserX className="h-4 w-4 mr-1" />
                          Desativar
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        // A edge nao impede o admin de apagar a si
                        // mesmo, e isso derrubaria o proprio acesso.
                        disabled={
                          user.id === usuarioLogado?.id || lgpdErase.isPending
                        }
                        title={
                          user.id === usuarioLogado?.id
                            ? "Não é possível apagar os seus próprios dados por aqui"
                            : "Apagar dados do titular (LGPD)"
                        }
                        onClick={() => setUsuarioParaApagar(user)}
                      >
                        <ShieldOff className="h-4 w-4 mr-1" />
                        Apagar dados (LGPD)
                      </Button>
                    </>
                  ),
                },
              ]}
            />
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!usuarioParaApagar}
        onOpenChange={(aberto) => {
          if (!aberto) setUsuarioParaApagar(null);
        }}
        type="critical"
        title="Apagar dados do titular (LGPD)"
        description={
          usuarioParaApagar
            ? `Isto apaga o perfil e o acesso de ${usuarioParaApagar.full_name || usuarioParaApagar.email || usuarioParaApagar.id} em definitivo, sem desfazer. A ação fica registrada na auditoria. Digite o e-mail do titular para confirmar.`
            : ""
        }
        requireTyping={usuarioParaApagar?.email || undefined}
        confirmText="Apagar em definitivo"
        isLoading={lgpdErase.isPending}
        onConfirm={handleApagarDadosLgpd}
      />

      <ConvidarUsuarioDialog open={convidando} onOpenChange={setConvidando} />

      <ConfirmDialog
        open={!!usuarioParaDesativar}
        onOpenChange={(aberto) => {
          if (!aberto) setUsuarioParaDesativar(null);
        }}
        title="Desativar usuário"
        description={
          usuarioParaDesativar
            ? `${usuarioParaDesativar.full_name || usuarioParaDesativar.email || usuarioParaDesativar.id} deixa de conseguir entrar. Nada é apagado e você pode reativar quando quiser. Uma sessão já aberta pode continuar até expirar.`
            : ""
        }
        confirmText="Desativar acesso"
        onConfirm={() => {
          if (usuarioParaDesativar) {
            return handleMudarAcesso(usuarioParaDesativar, "desativar");
          }
        }}
      />

      {/* Edit Role Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Role do Usuário</DialogTitle>
            <DialogDescription>
              Altere a role de {selectedUser?.full_name || selectedUser?.email}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="gerenciamento-usuarios-role">Role</Label>
              <Select
                value={selectedRole}
                onValueChange={(value) => setSelectedRole(value as AppRole)}
              >
                <SelectTrigger id="gerenciamento-usuarios-role">
                  <SelectValue placeholder="Selecione uma role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">
                    <div className="flex items-center">
                      <Shield className="w-4 h-4 mr-2" />
                      Usuário
                    </div>
                  </SelectItem>
                  <SelectItem value="dev">
                    <div className="flex items-center">
                      <Shield className="w-4 h-4 mr-2" />
                      Equipe técnica
                    </div>
                  </SelectItem>
                  <SelectItem value="admin">
                    <div className="flex items-center">
                      <ShieldCheck className="w-4 h-4 mr-2" />
                      Administrador
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground">
                {selectedRole === "admin"
                  ? "Administradores têm acesso total ao sistema"
                  : selectedRole === "dev"
                    ? "Acesso de usuário, mais as credenciais das transportadoras"
                    : "Usuários têm acesso limitado às funcionalidades"}
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={handleSaveRole}
              disabled={updateRoleMutation.isPending}
            >
              {updateRoleMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                "Salvar"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
