import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Key, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { textoDeFalha } from "@/lib/mensagensErro";
import { CREDENCIAIS_POR_INTEGRACAO } from "@/lib/credenciaisTransportadora";

/**
 * Credenciais de uma transportadora (usuario, senha, token, api_secret...).
 *
 * O valor nunca chega ao navegador: `transportadoras.credentials` foi esvaziada
 * e a coluna saiu do GRANT de SELECT (migration 20261215190000). Aqui só trafega
 * a LISTA DE CHAVES (RPC `transportadora_credenciais_chaves`) e a gravação de UMA
 * chave por vez (RPC `transportadora_credenciais_gravar`), ambas restritas a admin
 * e com trilha em `transportadora_credenciais_trilha`. Campo vazio em branco
 * significa "não alterar"; o botão de lixeira apaga a chave.
 */
export function CredenciaisTransportadora({
  transportadoraId,
  transportadoraNome,
  codigoIntegracao,
}: {
  transportadoraId: string;
  transportadoraNome: string;
  /** `transportadoras.codigo_integracao`: define quais credenciais a integração lê. */
  codigoIntegracao?: string | null;
}) {
  // E107: a ficha pede dev e admin; o banco recusa os demais.
  const { podeGerenciarCredenciais } = useAuth();
  const queryClient = useQueryClient();
  const [novaChave, setNovaChave] = useState("");
  const [novoValor, setNovoValor] = useState("");
  const [edicao, setEdicao] = useState<Record<string, string>>({});

  const { data: chaves = [], isLoading } = useQuery({
    queryKey: ["credenciais-transportadora", transportadoraId],
    enabled: podeGerenciarCredenciais && !!transportadoraId,
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase.rpc("transportadora_credenciais_chaves", {
        p_transportadora_id: transportadoraId,
      });
      if (error) throw error;
      return (data ?? []) as string[];
    },
  });

  const gravar = useMutation({
    mutationFn: async ({ chave, valor }: { chave: string; valor: string }) => {
      const { error } = await supabase.rpc("transportadora_credenciais_gravar", {
        p_transportadora_id: transportadoraId,
        p_chave: chave,
        p_valor: valor,
      });
      if (error) throw error;
    },
    onSuccess: (_d, vari) => {
      queryClient.invalidateQueries({
        queryKey: ["credenciais-transportadora", transportadoraId],
      });
      setEdicao((atual) => {
        const proximo = { ...atual };
        delete proximo[vari.chave];
        return proximo;
      });
      toast.success(
        vari.valor ? `Credencial "${vari.chave}" gravada.` : `Credencial "${vari.chave}" removida.`,
      );
    },
    onError: (e: unknown) =>
      toast.error(textoDeFalha("gravar a credencial", e)),
  });

  if (!podeGerenciarCredenciais) {
    return (
      <p className="text-sm text-muted-foreground">
        Somente administradores veem e alteram as credenciais de {transportadoraNome}.
      </p>
    );
  }

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Carregando credenciais…</p>;
  }

  const esperadas = CREDENCIAIS_POR_INTEGRACAO[codigoIntegracao ?? ""] ?? [];
  const linhas = [
    ...esperadas,
    ...chaves
      .filter((chave) => !esperadas.some((e) => e.chave === chave))
      .map((chave) => ({ chave, rotulo: chave })),
  ];

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        Os valores ficam cifrados no servidor e nunca voltam para a tela. Para trocar, digite
        o novo valor e salve; para apagar, use a lixeira.
      </p>

      {linhas.length === 0 && (
        <p className="text-sm text-muted-foreground">Nenhuma credencial cadastrada.</p>
      )}

      {linhas.map(({ chave, rotulo }) => {
        const definida = chaves.includes(chave);
        const semUso =
          esperadas.length > 0 && !esperadas.some((e) => e.chave === chave);
        const situacao = definida ? "definida" : "não cadastrada";
        const idCampo = `credenciais-transportadora-${chave}`;
        return (
        <div key={chave} className="flex items-end gap-2">
          <div className="flex-1 space-y-2">
            <Label htmlFor={idCampo}>
              <Key className="h-3.5 w-3.5" />
              {rotulo}
              <Badge variant="secondary" className="text-xs uppercase">
                {semUso ? "sem uso" : situacao}
              </Badge>
            </Label>
            <Input id={idCampo}
              type="password"
              placeholder={
                definida
                  ? "•••••• (deixe em branco para manter)"
                  : "Digite o valor e salve"
              }
              value={edicao[chave] ?? ""}
              onChange={(e) =>
                setEdicao((atual) => ({ ...atual, [chave]: e.target.value }))
              }
            />
          </div>
          <Button
            size="sm"
            variant="outline"
            disabled={!edicao[chave] || gravar.isPending}
            onClick={() => gravar.mutate({ chave, valor: edicao[chave] })}
            aria-label={`Salvar credencial ${rotulo}`}
          >
            <Save className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!definida || gravar.isPending}
            onClick={() => gravar.mutate({ chave, valor: "" })}
            aria-label={`Remover credencial ${rotulo}`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
        );
      })}

      {esperadas.length === 0 && (
      <div className="flex items-end gap-2 border-t pt-4">
        <div className="flex-1 space-y-2">
          <Label htmlFor="credenciais-transportadora-nova-chave">Nova chave</Label>
          <Input id="credenciais-transportadora-nova-chave"
            placeholder="usuario, senha, token, api_key…"
            value={novaChave}
            onChange={(e) => setNovaChave(e.target.value)}
          />
        </div>
        <div className="flex-1 space-y-2">
          <Label htmlFor="credenciais-transportadora-valor">Valor</Label>
          <Input id="credenciais-transportadora-valor"
            type="password"
            value={novoValor}
            onChange={(e) => setNovoValor(e.target.value)}
          />
        </div>
        <Button
          size="sm"
          aria-label="Salvar nova credencial"
          disabled={!novaChave.trim() || !novoValor || gravar.isPending}
          onClick={() => {
            gravar.mutate(
              { chave: novaChave.trim(), valor: novoValor },
              {
                onSuccess: () => {
                  setNovaChave("");
                  setNovoValor("");
                },
              },
            );
          }}
        >
          <Plus className="h-3.5 w-3.5" />
        </Button>
      </div>
      )}
    </div>
  );
}