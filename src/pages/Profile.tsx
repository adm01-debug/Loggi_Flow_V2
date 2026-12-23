import { useState } from "react";
import { useConfirmExit } from "@/hooks/common/useConfirmExit";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TwoFactorSetup } from "@/components/security/TwoFactorSetup";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  User,
  Camera,
  Trophy,
  Flame,
  Star,
  Save,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { useAuth } from "@/hooks/auth/useAuth";
import { useGamification } from "@/hooks/gamification/useGamification";
import { useImageUpload } from "@/hooks/data/useImageUpload";
import { supabase } from "@/integrations/supabase/client";
import { assertGravou } from "@/lib/conflitoVersao";
import { toast } from "sonner";

export default function Profile() {
  const { user, profile, refreshProfile } = useAuth();
  const { userLevel, achievements } = useGamification();
  const { uploadImage, uploading } = useImageUpload("avatars");
  const [saving, setSaving] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  // Inicializa o form com o nome vindo do profile na primeira vez que
  // o profile chega. Mantemos em refs para não re-inicializar o state
  // a cada re-render.
  const [form, setForm] = useState(() => ({
    full_name:
      profile?.full_name ||
      (typeof window !== "undefined" &&
        (user?.user_metadata?.full_name as string)) ||
      "",
    phone: (user?.user_metadata?.phone as string) || "",
  }));
  const [hydrated, setHydrated] = useState(false);

  // P22: quando o profile finalmente carrega (ele começa como null
  // durante o fetch), sincronizamos o form com o nome persistido
  // exatamente uma vez. Sem isso, o form ficava com string vazia
  // (porque profile era null no momento do useState inicial) e
  // mostrávamos "Usuário" na tela.
  // Ajuste derivado durante o render (padrao "ajustar estado quando a prop muda"):
  // evita o `setState` sincrono dentro do efeito sem perder a hidratacao unica.
  if (!hydrated && profile?.full_name !== undefined) {
    setHydrated(true);
    if (!form.full_name) {
      setForm((prev) => ({
        ...prev,
        full_name: prev.full_name || profile.full_name || "",
      }));
    }
  }

  // Dirty-flag: form divergiu do valor persistido (profile ou user_metadata).
  // Comparamos contra o último valor "limpo" conhecido.
  const persistedName =
    profile?.full_name || user?.user_metadata?.full_name || "";
  const persistedPhone = (user?.user_metadata?.phone as string) || "";
  const isDirty =
    form.full_name !== persistedName || form.phone !== persistedPhone;

  useConfirmExit(isDirty);

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const { error, count } = await supabase
        .from("profiles")
        .update({ full_name: form.full_name }, { count: "exact" })
        .eq("id", user.id);
      if (error) throw error;
      assertGravou(count, "Salvar o perfil");
      // Ficha 04-03: telefone nao tem coluna em profiles (so full_name,
      // avatar_url, cargo) — vive em user_metadata, igual full_name ja
      // vivia antes de ganhar a coluna. Sem isto o campo era editavel e
      // o clique em Salvar nunca gravava o telefone.
      if (form.phone !== persistedPhone) {
        const { error: phoneError } = await supabase.auth.updateUser({
          data: { phone: form.phone },
        });
        if (phoneError) throw phoneError;
      }
      // P21: atualiza o profile em memória para que o cabeçalho/avatar
      // reflitam o novo nome sem precisar de refetch. Se o hook não
      // expuser refreshProfile, ignora — o próximo load já virá correto.
      if (typeof refreshProfile === "function") {
        await refreshProfile();
      }
      toast.success("Perfil atualizado!");
    } catch (e) {
      const message = e instanceof Error ? e.message : "Erro desconhecido";
      toast.error("Erro: " + message);
    }
    setSaving(false);
  };

  const handleChangePassword = async () => {
    if (!user) return;
    if (!currentPassword) {
      toast.error("Informe a senha atual para trocar a senha");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("A nova senha precisa ter pelo menos 8 caracteres");
      return;
    }
    setChangingPassword(true);
    try {
      // Sem esta conferencia, quem chegasse numa sessao ja aberta (maquina
      // destravada, aba esquecida) trocava a senha sem saber a atual e
      // trancava o dono para fora. A senha antiga e conferida no servidor.
      const { error: conferencia } = await supabase.auth.signInWithPassword({
        email: user.email ?? "",
        password: currentPassword,
      });
      if (conferencia) {
        toast.error("Senha atual incorreta.");
        return;
      }
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) throw error;
      setNewPassword("");
      setCurrentPassword("");
      toast.success("Senha alterada com sucesso!");
    } catch (e) {
      const message = e instanceof Error ? e.message : "Erro desconhecido";
      toast.error("Erro: " + message);
    } finally {
      setChangingPassword(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && user) {
      // Bucket é privado: envia para pasta do próprio usuário (exigido pelo RLS)
      // e armazena URL assinada (1 ano) para servir sem expor o bucket.
      const result = await uploadImage(file, {
        pathPrefix: user.id,
        signed: true,
      });
      if (!result) {
        // uploadImage ja avisa o motivo; nao seguir para "Avatar atualizado!"
        // quando nao houve imagem enviada.
        return;
      }
      const { error, count } = await supabase
        .from("profiles")
        .update({ avatar_url: result.url }, { count: "exact" })
        .eq("id", user.id);
      if (error || count === 0) {
        toast.error(
          "A imagem foi enviada, mas o avatar nao pode ser gravado no perfil.",
        );
        return;
      }
      toast.success("Avatar atualizado!");
    }
  };

  const stats = userLevel || {
    level: 1,
    current_xp: 0,
    total_xp: 0,
    coins: 0,
    streak_days: 0,
  };
  const unlockedAchievements = (achievements || []).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Meu Perfil"
        description="Gerencie suas informações"
        icon={User}
        actions={
          <div className="flex items-center gap-2">
            {isDirty && (
              <Badge
                variant="outline"
                className="text-warning border-warning animate-pulse"
              >
                Alterações não salvas
              </Badge>
            )}
            <Button onClick={handleSave} disabled={saving || !isDirty}>
              {saving ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-2" />
              )}
              Salvar
            </Button>
          </div>
        }
      />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card-base p-6 text-center">
          <div className="relative inline-block mb-4">
            <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center mx-auto overflow-hidden">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt="Foto de perfil"
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-12 h-12 text-primary" />
              )}
            </div>
            <label className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center cursor-pointer hover:bg-primary/90">
              <Camera className="w-4 h-4" />
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarChange}
                disabled={uploading}
              />
            </label>
          </div>
          <h2 className="text-xl font-bold">{form.full_name || "Usuário"}</h2>
          <p className="text-sm text-muted-foreground">{user?.email}</p>
          <Badge className="mt-2">Nível {stats.level}</Badge>
        </div>
        <div className="lg:col-span-2">
          <Tabs defaultValue="info">
            <TabsList>
              <TabsTrigger value="info">Informações</TabsTrigger>
              <TabsTrigger value="gamification">Gamificação</TabsTrigger>
              <TabsTrigger value="security">Segurança</TabsTrigger>
            </TabsList>
            <TabsContent value="info" className="card-base p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="profile-nome-completo">Nome Completo</Label>
                  <Input id="profile-nome-completo"
                    value={form.full_name}
                    onChange={(e) =>
                      setForm({ ...form, full_name: e.target.value })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="profile-telefone">Telefone</Label>
                  <Input id="profile-telefone"
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    placeholder="(11) 99999-9999"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="profile-email">Email</Label>
                <Input id="profile-email" value={user?.email || ""} disabled />
              </div>
            </TabsContent>
            <TabsContent value="gamification" className="card-base p-6">
              <div className="grid grid-cols-4 gap-4 mb-6">
                <div className="text-center">
                  <Star className="w-6 h-6 text-coins mx-auto mb-1" />
                  <p className="text-2xl font-bold">{stats.level}</p>
                  <p className="text-xs text-muted-foreground">Nível</p>
                </div>
                <div className="text-center">
                  <Trophy className="w-6 h-6 text-xp mx-auto mb-1" />
                  <p className="text-2xl font-bold">{stats.total_xp}</p>
                  <p className="text-xs text-muted-foreground">XP</p>
                </div>
                <div className="text-center">
                  <Flame className="w-6 h-6 text-streak mx-auto mb-1" />
                  <p className="text-2xl font-bold">{stats.streak_days}</p>
                  <p className="text-xs text-muted-foreground">Streak</p>
                </div>
                <div className="text-center">
                  <CheckCircle2 className="w-6 h-6 text-success mx-auto mb-1" />
                  <p className="text-2xl font-bold">{unlockedAchievements}</p>
                  <p className="text-xs text-muted-foreground">Conquistas</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-coins">
                <span className="text-2xl">🪙</span>
                <span className="text-xl font-bold">{stats.coins}</span>
                <span className="text-sm">moedas</span>
              </div>
            </TabsContent>
            <TabsContent value="security" className="space-y-4">
              <div className="card-base p-6 space-y-4">
                <div>
                  <span id="profile-alterar-senha" className="text-sm font-medium leading-none">Alterar Senha</span>
                  <div className="flex flex-col gap-2 mt-1" role="group" aria-labelledby="profile-alterar-senha">
                    <Input
                      type="password"
                      aria-label="Senha atual"
                      placeholder="Senha atual"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      autoComplete="current-password"
                    />
                    <Input
                      type="password"
                      aria-label="Nova senha (mínimo 8 caracteres)"
                      placeholder="Nova senha (mínimo 8 caracteres)"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          void handleChangePassword();
                        }
                      }}
                    />
                    <Button
                      variant="outline"
                      onClick={() => void handleChangePassword()}
                      disabled={
                        changingPassword || !newPassword || !currentPassword
                      }
                    >
                      {changingPassword ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : null}
                      Alterar
                    </Button>
                  </div>
                </div>
              </div>
              <TwoFactorSetup />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
