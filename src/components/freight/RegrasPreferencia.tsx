import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  buscarRegra,
  listarRegras,
  paraPayload,
  removerRegra,
  salvarRegra,
  type RegraSalva,
  type RegrasPreferenciaPayload,
} from "@/lib/regrasPreferencia";

interface Props {
  /** Recebe o payload pronto para a edge; undefined = sem regra. */
  onMudar: (payload?: RegrasPreferenciaPayload) => void;
}

const VAZIA: RegraSalva = {
  chave: "",
  nome: "",
  proibidas: [],
  preferida: "",
  fragil: false,
  volumosa: false,
};

/** Etapa 157: tela de regras por cliente e por produto. */
export function RegrasPreferencia({ onMudar }: Props) {
  const [regras, setRegras] = useState<RegraSalva[]>(() => listarRegras());
  const [selecionada, setSelecionada] = useState("");
  const [form, setForm] = useState<RegraSalva>(VAZIA);

  useEffect(() => {
    onMudar(paraPayload(selecionada ? buscarRegra(selecionada) : null));
    // Só quando a regra ativa muda: o form não deve reenviar payload.
  }, [selecionada, regras, onMudar]);

  const escolher = (chave: string) => {
    setSelecionada(chave);
    const regra = chave ? buscarRegra(chave) : null;
    setForm(regra ?? VAZIA);
  };

  const salvar = () => {
    if (!form.chave.trim()) return;
    const atualizadas = salvarRegra(form);
    setRegras(atualizadas);
    setSelecionada(form.chave.trim());
  };

  const excluir = () => {
    if (!selecionada) return;
    setRegras(removerRegra(selecionada));
    setSelecionada("");
    setForm(VAZIA);
  };

  return (
    <div className="space-y-2 rounded-md border p-3">
      <div className="flex items-center gap-2">
        <Label htmlFor="regras-preferencia-selecionada" className="text-xs">
          Regra
        </Label>
        <select
          id="regras-preferencia-selecionada"
          aria-label="Regra salva"
          className="h-8 flex-1 rounded border bg-background px-2 text-xs"
          value={selecionada}
          onChange={(e) => escolher(e.target.value)}
        >
          <option value="">Sem regra</option>
          {regras.map((regra) => (
            <option key={regra.chave} value={regra.chave}>
              {regra.nome}
            </option>
          ))}
        </select>
        <Button size="sm" variant="outline" onClick={excluir} disabled={!selecionada}>
          Excluir
        </Button>
      </div>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
        <div>
          <Label htmlFor="regras-preferencia-chave" className="text-xs">
            Cliente ou produto
          </Label>
          <Input
            id="regras-preferencia-chave"
            className="h-8 text-xs"
            placeholder="ACME / brinde de vidro"
            value={form.chave}
            onChange={(e) => setForm((p) => ({ ...p, chave: e.target.value, nome: e.target.value }))}
          />
        </div>
        <div>
          <Label htmlFor="regras-preferencia-preferida" className="text-xs">
            Transportadora preferida
          </Label>
          <Input
            id="regras-preferencia-preferida"
            className="h-8 text-xs"
            placeholder="Braspress"
            value={form.preferida ?? ""}
            onChange={(e) => setForm((p) => ({ ...p, preferida: e.target.value }))}
          />
        </div>
        <div className="md:col-span-2">
          <Label htmlFor="regras-preferencia-proibidas" className="text-xs">
            Proibidas (separe por vírgula)
          </Label>
          <Input
            id="regras-preferencia-proibidas"
            className="h-8 text-xs"
            placeholder="Total Express, Rodonaves"
            value={form.proibidas.join(", ")}
            onChange={(e) =>
              setForm((p) => ({ ...p, proibidas: e.target.value.split(",") }))
            }
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-1 text-xs">
          <input
            type="checkbox"
            checked={form.fragil}
            onChange={(e) => setForm((p) => ({ ...p, fragil: e.target.checked }))}
          />
          Carga frágil (prazo na frente)
        </label>
        <label className="flex items-center gap-1 text-xs">
          <input
            type="checkbox"
            checked={form.volumosa}
            onChange={(e) => setForm((p) => ({ ...p, volumosa: e.target.checked }))}
          />
          Carga volumosa (preço na frente)
        </label>
        <Button size="sm" onClick={salvar} disabled={!form.chave.trim()}>
          Salvar regra
        </Button>
      </div>
    </div>
  );
}
