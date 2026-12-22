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
import type { FormState } from "./FornecedoresForm.schema";

type FormFieldsProps = {
  form: FormState;
  setForm: (valor: FormState | ((anterior: FormState) => FormState)) => void;
};

export function FormFields({ form, setForm }: FormFieldsProps) {
  return (
    <div className="grid gap-4 py-4">
      <div className="grid gap-2">
        <Label htmlFor="forn-razao-social">Razão Social *</Label>
        <Input id="forn-razao-social"
          value={form.razao_social}
          onChange={(e) => setForm({ ...form, razao_social: e.target.value })}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="forn-nome-fantasia">Nome Fantasia</Label>
          <Input id="forn-nome-fantasia"
            value={form.nome_fantasia}
            onChange={(e) =>
              setForm({ ...form, nome_fantasia: e.target.value })
            }
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="forn-cnpj">CNPJ</Label>
          <Input id="forn-cnpj"
            inputMode="numeric"
            autoComplete="off"
            value={form.cnpj}
            onChange={(e) => setForm({ ...form, cnpj: e.target.value })}
          />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="forn-endereco">Endereço *</Label>
        <Textarea id="forn-endereco"
          value={form.endereco_completo}
          onChange={(e) =>
            setForm({ ...form, endereco_completo: e.target.value })
          }
        />
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="forn-cidade">Cidade</Label>
          <Input id="forn-cidade"
            value={form.cidade}
            onChange={(e) => setForm({ ...form, cidade: e.target.value })}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="forn-uf">UF</Label>
          <Select
            value={form.estado}
            onValueChange={(v) => setForm({ ...form, estado: v })}
          >
            <SelectTrigger id="forn-uf">
              <SelectValue />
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
          <Label htmlFor="forn-cep">CEP</Label>
          <Input id="forn-cep"
            inputMode="numeric"
            autoComplete="postal-code"
            value={form.cep}
            onChange={(e) => setForm({ ...form, cep: e.target.value })}
          />
        </div>
      </div>
      <div className="border-t pt-4">
        <p className="text-sm font-medium mb-3">Contato</p>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="forn-contato-nome">Nome</Label>
            <Input id="forn-contato-nome"
              value={form.contato_nome}
              onChange={(e) =>
                setForm({ ...form, contato_nome: e.target.value })
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="forn-contato-email">Email</Label>
              <Input id="forn-contato-email"
                type="email"
                value={form.contato_email}
                onChange={(e) =>
                  setForm({ ...form, contato_email: e.target.value })
                }
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="forn-contato-telefone">Telefone</Label>
              <Input id="forn-contato-telefone"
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
    </div>
  );
}
