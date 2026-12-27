import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { assertGravou } from "@/lib/conflitoVersao";
import { textoDeFalha } from "@/lib/mensagensErro";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";

/**
 * Organizações (`organizations`) e a ligação delas com os usuários.
 *
 * Medido em 2026-12-17: era a única tabela base do schema `public` sem nenhum
 * consumidor — nem em `src/`, nem em `supabase/functions/`, nem em função do
 * banco, nem em view. Mas não é tabela órfã: tem FK entrante de
 * `profiles.organization_id` e `fretes_internos.organization_id`, e três
 * policies ativas chamando `get_current_organization_id()`
 * (`docs/contexto/supabase/policies.md:23,167,168`).
 *
 * Por que isso importa na operação: a policy de INSERT de `fretes_internos`
 * exige `organization_id = get_current_organization_id()`. Usuário cujo
 * `profiles.organization_id` está vazio **não consegue lançar frete interno** —
 * e não havia tela nenhuma onde esse estado aparecesse.
 *
 * A RLS de `organizations` já separa os níveis: `SELECT` para qualquer
 * autenticado, `ALL` para `has_role(auth.uid(), 'admin')`.
 */

export interface Organizacao {
  id: string;
  nome: string;
  slug: string;
  criadaEm: string | null;
  /** Quantos perfis apontam para esta organização. */
  usuarios: number;
}

export interface UsuarioSemOrganizacao {
  id: string;
  email: string | null;
  nome: string | null;
  cargo: string | null;
}

interface PerfilComOrganizacao {
  id: string;
  email: string | null;
  full_name: string | null;
  cargo: string | null;
  organization_id: string | null;
}

async function lerPerfis(): Promise<PerfilComOrganizacao[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, cargo, organization_id")
    .limit(1000);
  if (error) throw error;
  return (data ?? []) as PerfilComOrganizacao[];
}

export function useOrganizacoes() {
  return useQuery({
    queryKey: ["organizacoes"],
    queryFn: async (): Promise<{
      organizacoes: Organizacao[];
      semOrganizacao: UsuarioSemOrganizacao[];
    }> => {
      const { data, error } = await supabase
        .from("organizations")
        .select("id, name, slug, created_at")
        .order("name", { ascending: true })
        .limit(1000);
      if (error) throw error;

      const perfis = await lerPerfis();
      const porOrganizacao = new Map<string, number>();
      const semOrganizacao: UsuarioSemOrganizacao[] = [];
      for (const perfil of perfis) {
        if (perfil.organization_id) {
          porOrganizacao.set(
            perfil.organization_id,
            (porOrganizacao.get(perfil.organization_id) ?? 0) + 1,
          );
        } else {
          semOrganizacao.push({
            id: perfil.id,
            email: perfil.email,
            nome: perfil.full_name,
            cargo: perfil.cargo,
          });
        }
      }

      return {
        organizacoes: (data ?? []).map((l) => ({
          id: l.id,
          nome: l.name,
          slug: l.slug,
          criadaEm: l.created_at,
          usuarios: porOrganizacao.get(l.id) ?? 0,
        })),
        semOrganizacao,
      };
    },
    staleTime: QUERY_STALE_TIME.DASHBOARD,
  });
}

/** `slug` é único na tabela: minúsculas, hífen no lugar de espaço e acento. */
export function slugDoNome(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-/, "")
    .replace(/-$/, "")
    .slice(0, 48);
}

function nomeESlug(nome: string): { name: string; slug: string } {
  const name = nome.trim();
  if (name === "") throw new Error("Informe o nome da organização.");
  const slug = slugDoNome(name);
  if (slug === "")
    throw new Error("O nome precisa de ao menos uma letra ou número.");
  return { name, slug };
}

export function useCriarOrganizacao() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (nome: string): Promise<void> => {
      const { error } = await supabase
        .from("organizations")
        .insert(nomeESlug(nome));
      if (error) throw error;
    },
    onSuccess: (_nada, nome) => {
      queryClient.invalidateQueries({ queryKey: ["organizacoes"] });
      toast.success(`Organização ${nome.trim()} criada`);
    },
    onError: (e: Error) => toast.error(textoDeFalha("criar a organização", e)),
  });
}

export function useRenomearOrganizacao() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (p: { id: string; nome: string }): Promise<void> => {
      const { error, count } = await supabase
        .from("organizations")
        .update(nomeESlug(p.nome), { count: "exact" })
        .eq("id", p.id);
      if (error) throw error;
      assertGravou(count, "Salvar a organização");
    },
    onSuccess: (_nada, p) => {
      queryClient.invalidateQueries({ queryKey: ["organizacoes"] });
      toast.success(`Organização ${p.nome.trim()} salva`);
    },
    onError: (e: Error) => toast.error(textoDeFalha("salvar a organização", e)),
  });
}

const ORGANIZACAO_EM_USO =
  "Não foi possível excluir a organização: há usuários ou fretes internos ligados a ela.";

/**
 * Exclusão física: `organizations` não tem `deleted_at`. As FKs de `profiles` e
 * `fretes_internos` são NO ACTION, então o banco recusa (23503) excluir uma
 * organização em uso.
 */
export function useExcluirOrganizacao() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const { error, count } = await supabase
        .from("organizations")
        .delete({ count: "exact" })
        .eq("id", id);
      if (error?.code === "23503") throw new Error(ORGANIZACAO_EM_USO);
      if (error) throw error;
      assertGravou(count, "Excluir a organização");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organizacoes"] });
      toast.success("Organização excluída");
    },
    // Em uso não se resolve repetindo: sai sem o "Tente de novo" genérico.
    onError: (e: Error) =>
      toast.error(
        e.message === ORGANIZACAO_EM_USO
          ? e.message
          : textoDeFalha("excluir a organização", e),
      ),
  });
}

/**
 * Só funciona com a policy "Admins can update any profile" (migration
 * 20261217030000): sem ela a gravação volta vazia, sem erro, e a tela mostraria
 * "salvo" mentindo. Por isso o erro de "nenhuma linha" existe.
 */
export function useVincularPerfilAOrganizacao() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (p: { perfilId: string; organizacaoId: string }) => {
      const { data, error } = await supabase
        .from("profiles")
        .update({ organization_id: p.organizacaoId })
        .eq("id", p.perfilId)
        .select("id")
        .limit(1);
      if (error) throw error;
      if (!data || data.length === 0)
        throw new Error(
          "Nenhum perfil foi alterado. Sua conta precisa do papel admin.",
        );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organizacoes"] });
    },
    onError: (e: Error) =>
      toast.error(textoDeFalha("vincular o perfil à organização", e)),
  });
}
