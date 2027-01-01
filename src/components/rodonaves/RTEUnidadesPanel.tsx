import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Loader2, Save } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

interface Unidade {
  id: string;
  codigo: string;
  nome: string | null;
  cidade: string | null;
  uf: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cep: string | null;
  telefone: string | null;
  horario_funcionamento: string | null;
}

const CAMPOS: { chave: keyof Unidade; rotulo: string; placeholder: string }[] = [
  { chave: "logradouro", rotulo: "Logradouro", placeholder: "Rua / Avenida" },
  { chave: "numero", rotulo: "Numero", placeholder: "123" },
  { chave: "complemento", rotulo: "Complemento", placeholder: "Galpao 2" },
  { chave: "bairro", rotulo: "Bairro", placeholder: "Centro" },
  { chave: "cep", rotulo: "CEP", placeholder: "00000000" },
  { chave: "telefone", rotulo: "Telefone", placeholder: "(41) 3333-0000" },
  {
    chave: "horario_funcionamento",
    rotulo: "Horario",
    placeholder: "seg-sex 8h-18h",
  },
];

type Formulario = Record<string, string>;

const formularioDaUnidade = (unidade: Unidade): Formulario => {
  const form: Formulario = {};
  for (const campo of CAMPOS) {
    const valor = unidade[campo.chave];
    form[campo.chave] = typeof valor === "string" ? valor : "";
  }
  return form;
};

const textoOuNulo = (valor: string): string | null => {
  const limpo = valor.trim();
  return limpo === "" ? null : limpo;
};

/**
 * Etapa 096: sem o endereco da filial cadastrado o cliente nao sabe onde
 * retirar. Este painel completa o cadastro das unidades que a malha ja
 * conhece — nada e criado aqui, so o endereco e o contato do balcao.
 */
export function RTEUnidadesPanel() {
  const qc = useQueryClient();
  const [formularios, setFormularios] = useState<Record<string, Formulario>>({});

  const { data: unidades, isLoading } = useQuery({
    queryKey: ["rte-unidades-endereco"],
    queryFn: async (): Promise<Unidade[]> => {
      const { data: transportadora, error: erroTransportadora } = await supabase
        .from("transportadoras_publicas")
        .select("id")
        .eq("codigo_integracao", "rodonaves")
        .maybeSingle();
      if (erroTransportadora) throw erroTransportadora;
      if (!transportadora?.id) return [];
      const { data, error } = await supabase
        .from("unidades_transportadora")
        .select(
          "id, codigo, nome, cidade, uf, logradouro, numero, complemento, bairro, cep, telefone, horario_funcionamento",
        )
        .eq("transportadora_id", transportadora.id)
        .eq("ativa", true)
        .order("codigo")
        .limit(500);
      if (error) throw error;
      return (data ?? []) as Unidade[];
    },
  });

  // O formulario nasce derivado da unidade e so existe no estado depois da
  // primeira edicao — sem sincronizacao por efeito.
  const salvar = useMutation({
    mutationFn: async (unidade: Unidade) => {
      const form = formularios[unidade.id] ?? formularioDaUnidade(unidade);
      const { error } = await supabase
        .from("unidades_transportadora")
        .update({
          logradouro: textoOuNulo(form.logradouro),
          numero: textoOuNulo(form.numero),
          complemento: textoOuNulo(form.complemento),
          bairro: textoOuNulo(form.bairro),
          cep: textoOuNulo(form.cep)?.replace(/\D/g, "") ?? null,
          telefone: textoOuNulo(form.telefone),
          horario_funcionamento: textoOuNulo(form.horario_funcionamento),
        })
        .eq("id", unidade.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Endereco da unidade salvo");
      await qc.invalidateQueries({ queryKey: ["rte-unidades-endereco"] });
    },
    onError: () => toast.error("Nao foi possivel salvar o endereco da unidade"),
  });

  if (isLoading) {
    return <p className="text-xs text-muted-foreground">Carregando unidades...</p>;
  }

  if (!unidades || unidades.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        Nenhuma unidade cadastrada. As unidades aparecem depois da primeira
        conferencia de malha.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold flex items-center gap-2">
        <Building2 className="w-4 h-4 text-primary" />
        Endereco das unidades ({unidades.length})
      </p>
      {unidades.map((unidade) => {
        const form = formularios[unidade.id] ?? formularioDaUnidade(unidade);
        const completo = Boolean(form.logradouro?.trim() && form.numero?.trim());
        return (
          <div
            key={unidade.id}
            className="rounded-xl border border-border/60 bg-card p-3 space-y-2"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="text-xs">
                {unidade.codigo}
              </Badge>
              <span className="text-sm font-medium">
                {unidade.nome ?? "Unidade sem nome"}
              </span>
              <span className="text-xs text-muted-foreground">
                {[unidade.cidade, unidade.uf].filter(Boolean).join("/")}
              </span>
              <Badge
                variant={completo ? "secondary" : "destructive"}
                className="text-xs ml-auto"
              >
                {completo ? "Endereco completo" : "Falta endereco"}
              </Badge>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {CAMPOS.map((campo) => (
                <div key={campo.chave} className="space-y-1">
                  <Label
                    htmlFor={`unidade-${unidade.id}-${campo.chave}`}
                    className="text-xs"
                  >
                    {campo.rotulo}
                  </Label>
                  <Input
                    id={`unidade-${unidade.id}-${campo.chave}`}
                    value={form[campo.chave] ?? ""}
                    placeholder={campo.placeholder}
                    onChange={(e) =>
                      setFormularios((atuais) => ({
                        ...atuais,
                        [unidade.id]: { ...form, [campo.chave]: e.target.value },
                      }))
                    }
                    className="h-8 text-xs"
                  />
                </div>
              ))}
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={salvar.isPending}
              onClick={() => salvar.mutate(unidade)}
            >
              {salvar.isPending ? (
                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              ) : (
                <Save className="w-4 h-4 mr-1" />
              )}
              Salvar endereco
            </Button>
          </div>
        );
      })}
    </div>
  );
}
