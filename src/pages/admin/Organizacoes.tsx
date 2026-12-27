import { useState } from "react";
import { AlertTriangle, Building2, Plus, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AcoesOrganizacao } from "@/components/admin/AcoesOrganizacao";
import {
  ResponsiveTable,
  type ResponsiveColumn,
} from "@/components/common/ResponsiveTable";
import { EmptyState } from "@/components/common/EmptyState";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { descreverFalha } from "@/lib/mensagensErro";
import { formatDateTime } from "@/lib/formatters";
import {
  slugDoNome,
  useCriarOrganizacao,
  useOrganizacoes,
  useVincularPerfilAOrganizacao,
  type Organizacao,
  type UsuarioSemOrganizacao,
} from "@/hooks/system/useOrganizacoes";

const COLUNAS: ResponsiveColumn<Organizacao>[] = [
  {
    key: "nome",
    header: "Organização",
    priority: 1,
    render: (o) => <span className="font-medium">{o.nome}</span>,
  },
  {
    key: "slug",
    header: "Slug",
    priority: 2,
    render: (o) => <span className="font-mono text-xs">{o.slug}</span>,
  },
  {
    key: "usuarios",
    header: "Usuários",
    priority: 1,
    render: (o) => <span className="tabular-nums">{o.usuarios}</span>,
  },
  {
    key: "criada",
    header: "Criada em",
    priority: 3,
    render: (o) => (
      <span className="whitespace-nowrap text-sm">
        {o.criadaEm ? formatDateTime(o.criadaEm) : "—"}
      </span>
    ),
  },
  {
    key: "acoes",
    header: "Ações",
    priority: 1,
    render: (o) => <AcoesOrganizacao organizacao={o} />,
  },
];

/** Um seletor por linha: escolher já grava, então o texto do botão diz o que foi feito. */
function VincularOrganizacao({ perfil }: { perfil: UsuarioSemOrganizacao }) {
  const { data } = useOrganizacoes();
  const organizacoes = data?.organizacoes ?? [];
  const vincular = useVincularPerfilAOrganizacao();
  const [salvo, setSalvo] = useState<string | null>(null);

  if (organizacoes.length === 0) {
    return (
      <span className="text-xs text-muted-foreground">
        Crie uma organização acima
      </span>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Select
        value={salvo ?? ""}
        disabled={vincular.isPending}
        onValueChange={(id) =>
          vincular.mutate(
            { perfilId: perfil.id, organizacaoId: id },
            {
              onSuccess: () => {
                setSalvo(id);
                toast.success(
                  `${perfil.nome ?? "Perfil"} ligado a ${organizacoes.find((o) => o.id === id)?.nome ?? "organização"}`,
                );
              },
            },
          )
        }
      >
        <SelectTrigger
          className="h-8 w-[200px] text-xs"
          aria-label={`Organização de ${perfil.nome ?? perfil.email ?? "perfil"}`}
        >
          <SelectValue placeholder="Escolher organização" />
        </SelectTrigger>
        <SelectContent>
          {organizacoes.map((o) => (
            <SelectItem key={o.id} value={o.id}>
              {o.nome}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {vincular.isPending && (
        <span className="text-xs text-muted-foreground">Salvando…</span>
      )}
    </div>
  );
}

const COLUNAS_SEM_ORG: ResponsiveColumn<UsuarioSemOrganizacao>[] = [
  {
    key: "nome",
    header: "Usuário",
    priority: 1,
    render: (u) => (
      <span className="font-medium">{u.nome ?? "(sem nome)"}</span>
    ),
  },
  {
    key: "email",
    header: "E-mail",
    priority: 1,
    render: (u) => <span className="break-all text-xs">{u.email ?? "—"}</span>,
  },
  {
    key: "cargo",
    header: "Cargo",
    priority: 3,
    render: (u) => <span className="text-xs">{u.cargo ?? "—"}</span>,
  },
  {
    key: "vincular",
    header: "Organização",
    priority: 1,
    render: (u) => <VincularOrganizacao perfil={u} />,
  },
];

/**
 * `/admin/organizacoes` — o cadastro de `organizations` e quem está ligado a
 * cada uma.
 *
 * Era a única tabela base do schema `public` sem nenhum consumidor, mas com FK
 * entrante de `profiles` e `fretes_internos` e três policies ativas. O efeito
 * prático de ficar sem tela: usuário sem `organization_id` não consegue lançar
 * frete interno (a policy de INSERT exige o casamento) e ninguém via o porquê.
 */
export default function Organizacoes() {
  const { data, isLoading, isError, error, isFetching, refetch } =
    useOrganizacoes();
  const criar = useCriarOrganizacao();
  const [nome, setNome] = useState("");

  const slugPrevisto = slugDoNome(nome);
  const semOrganizacao = data?.semOrganizacao ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-8 pb-12">
      <header className="space-y-2 px-2">
        <h1 className="flex items-center gap-3 text-3xl font-bold tracking-tight sm:text-4xl">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
            <Building2 className="h-6 w-6 text-primary" />
          </span>
          Organizações
        </h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          A organização do usuário decide o que ele enxerga e o que ele pode
          lançar: a regra de frete interno exige que o lançamento seja da mesma
          organização do perfil.
        </p>
      </header>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle className="text-lg">Cadastradas</CardTitle>
            <CardDescription>
              Leitura liberada para qualquer usuário autenticado; alteração só
              para administrador.
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            aria-label="Recarregar organizações"
          >
            <RefreshCw
              className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
            />
          </Button>
        </CardHeader>
        <CardContent className="space-y-6 p-0">
          <div className="grid gap-3 px-6 sm:grid-cols-[1fr_auto] sm:items-end">
            <div className="space-y-1">
              <Label htmlFor="nova-organizacao">Nova organização</Label>
              <Input
                id="nova-organizacao"
                placeholder="Promo Brindes"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
              />
              {slugPrevisto !== "" && (
                <p className="text-xs text-muted-foreground">
                  Slug: <span className="font-mono">{slugPrevisto}</span>
                </p>
              )}
            </div>
            <Button
              disabled={slugPrevisto === "" || criar.isPending}
              onClick={() =>
                criar.mutate(nome, { onSuccess: () => setNome("") })
              }
            >
              <Plus className="mr-2 h-4 w-4" />
              Criar
            </Button>
          </div>

          {isLoading && (
            <p className="p-6 text-sm text-muted-foreground">Carregando…</p>
          )}
          {isError && (
            <p className="p-6 text-sm text-destructive">
              Não foi possível ler as organizações.{" "}
              {descreverFalha(error, "ler as organizações")}
            </p>
          )}
          {!isLoading && !isError && (data?.organizacoes.length ?? 0) === 0 && (
            <EmptyState
              icon={Building2}
              title="Nenhuma organização cadastrada"
              description="Sem organização, a regra de frete interno bloqueia todo lançamento. Crie a primeira acima."
              size="sm"
            />
          )}
          {(data?.organizacoes.length ?? 0) > 0 && (
            <ResponsiveTable
              data={data?.organizacoes ?? []}
              columns={COLUNAS}
              ariaLabel="Organizações cadastradas"
              keyExtractor={(o) => o.id}
            />
          )}
        </CardContent>
      </Card>

      {semOrganizacao.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Usuários sem organização
              <Badge variant="destructive">{semOrganizacao.length}</Badge>
            </CardTitle>
            <CardDescription>
              Estes perfis têm{" "}
              <code className="font-mono text-xs">organization_id</code> vazio
              e, por isso, recebem erro de permissão ao lançar frete interno.
              Escolha a organização de cada um na última coluna: a gravação usa
              a policy{" "}
              <code className="font-mono text-xs">
                Admins can update any profile
              </code>{" "}
              (migration 20261217030000) e fica registrada no log de auditoria.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <ResponsiveTable
              data={semOrganizacao}
              columns={COLUNAS_SEM_ORG}
              ariaLabel="Usuários sem organização"
              keyExtractor={(u) => u.id}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
