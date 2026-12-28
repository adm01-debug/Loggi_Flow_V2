import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { UFS } from "@/lib/ufs";
import { useCallback } from "react";

import {
  RTECoberturaCliente,
  type ResultadoDaCobertura,
} from "@/components/rodonaves/RTECoberturaCliente";
import type { FormState } from "./ClientesForm.schema";

type FormFieldsProps = {
  form: FormState;
  setForm: (valor: FormState | ((anterior: FormState) => FormState)) => void;
};

/** Etapa 092: resposta da malha de volta para o campo de formulario. */
function coberturaParaFormulario(atende: boolean | null): "" | "sim" | "nao" {
  if (atende === null) return "";
  return atende ? "sim" : "nao";
}

/** Etapa 092: o campo e texto livre no formulario; a etiqueta so ve sim/nao. */
function atendeDoFormulario(valor: string): "" | "sim" | "nao" {
  return valor === "sim" || valor === "nao" ? valor : "";
}

export function FormFields({ form, setForm }: FormFieldsProps) {
  // Etapa 092: guarda o que a consulta de malha respondeu.
  const aplicarCobertura = useCallback(
    (resultado: ResultadoDaCobertura) =>
      setForm((anterior) => ({
        ...anterior,
        rodonaves_atende: coberturaParaFormulario(resultado.atende),
        rodonaves_unidade: resultado.unidade ?? "",
        cobertura_consultada_em: resultado.quando,
      })),
    [setForm],
  );

  return (
    <div className="grid gap-4 py-4">
      <div className="grid gap-2">
        <Label htmlFor="cliente-razao-social">Razão Social *</Label>
        <Input
          id="cliente-razao-social"
          aria-invalid={!form.razao_social ? true : undefined}
          data-campo-invalido={!form.razao_social ? "true" : undefined}
          value={form.razao_social}
          onChange={(e) => setForm({ ...form, razao_social: e.target.value })}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="cli-nome-fantasia">Nome Fantasia</Label>
          <Input
            value={form.nome_fantasia} id="cli-nome-fantasia"
            onChange={(e) =>
              setForm({ ...form, nome_fantasia: e.target.value })
            }
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="cli-cnpj">CNPJ</Label>
          <Input
            inputMode="numeric"
            autoComplete="off"
            value={form.cnpj} id="cli-cnpj"
            onChange={(e) => setForm({ ...form, cnpj: e.target.value })}
          />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="cliente-endereco">Endereço *</Label>
        <Textarea
          id="cliente-endereco"
          aria-invalid={!form.endereco_completo ? true : undefined}
          data-campo-invalido={!form.endereco_completo ? "true" : undefined}
          value={form.endereco_completo}
          onChange={(e) =>
            setForm({ ...form, endereco_completo: e.target.value })
          }
        />
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="cli-cidade">Cidade</Label>
          <Input
            value={form.cidade} id="cli-cidade"
            onChange={(e) => setForm({ ...form, cidade: e.target.value })}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="cli-uf">UF</Label>
          <Select
            value={form.estado}
            onValueChange={(v) => setForm({ ...form, estado: v })}
          >
            <SelectTrigger id="cli-uf">
              <SelectValue placeholder="UF" />
            </SelectTrigger>
            <SelectContent>
              {UFS.map((e) => (
                <SelectItem key={e} value={e}>
                  {e}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="cli-cep">CEP</Label>
          <Input
            inputMode="numeric"
            autoComplete="postal-code" id="cli-cep"
            value={form.cep}
            onChange={(e) => setForm({ ...form, cep: e.target.value })}
          />
        </div>
      </div>
      <div className="border-t pt-4">
        <p className="text-sm font-medium mb-3">Rodonaves</p>
        {/* Etapa 092: cobertura da malha conferida na venda. */}
        <RTECoberturaCliente
          cep={form.cep}
          cnpj={form.cnpj || undefined}
          atende={atendeDoFormulario(form.rodonaves_atende)}
          unidade={form.rodonaves_unidade}
          consultadoEm={form.cobertura_consultada_em}
          onResultado={aplicarCobertura}
        />
      </div>
      <div className="border-t pt-4">
        <p className="text-sm font-medium mb-3">Contato</p>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="cli-contato-nome">Nome</Label>
            <Input
              value={form.contato_nome} id="cli-contato-nome"
              onChange={(e) =>
                setForm({ ...form, contato_nome: e.target.value })
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="cli-contato-email">Email</Label>
              <Input id="cli-contato-email"
                type="email"
                value={form.contato_email}
                onChange={(e) =>
                  setForm({ ...form, contato_email: e.target.value })
                }
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="cli-contato-telefone">Telefone</Label>
              <Input id="cli-contato-telefone"
                inputMode="tel"
                autoComplete="tel"
                value={form.contato_telefone}
                onChange={(e) =>
                  setForm({ ...form, contato_telefone: e.target.value })
                }
              />
            </div>
          </div>
        </div>
      </div>
      <div className="border-t pt-4">
        <p className="text-sm font-medium mb-3">Preferências de Entrega</p>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="cli-horario">Horário Preferencial</Label>
            <Input id="cli-horario"
              placeholder="Ex: 08:00 às 17:00"
              value={form.horario_entrega}
              onChange={(e) =>
                setForm({ ...form, horario_entrega: e.target.value })
              }
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="cli-restricoes">Restrições</Label>
            <Textarea id="cli-restricoes"
              placeholder="Restrições ou observações para entrega"
              value={form.restricoes_entrega}
              onChange={(e) =>
                setForm({ ...form, restricoes_entrega: e.target.value })
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}
