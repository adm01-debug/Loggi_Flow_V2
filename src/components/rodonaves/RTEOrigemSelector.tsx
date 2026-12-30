import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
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
import { MapPin, Settings2 } from "lucide-react";
import { toast } from "sonner";
import {
  definirOrigemPadrao,
  origemCompleta,
  origemPadraoDe,
  salvarOrigem,
  type OrigemFrete,
} from "@/lib/rodonaves/origens";
import { useOrigensDespacho } from "@/hooks/logistics/useCadastrosCotacao";
import { AvisoOrigens } from "@/components/freight/AvisoOrigens";

interface RTEOrigemSelectorProps {
  onOrigemSelecionada: (origem: OrigemFrete) => void;
}

export function RTEOrigemSelector({
  onOrigemSelecionada,
}: RTEOrigemSelectorProps) {
  const { origens, doBanco, situacao } = useOrigensDespacho();
  const [escolhidaId, setEscolhidaId] = useState<string | null>(null);
  const [editando, setEditando] = useState(false);
  const [form, setForm] = useState({ cep: "", cnpj: "" });

  const selecionada =
    origens.find((o) => o.id === escolhidaId) ??
    origemPadraoDe(origens) ??
    undefined;

  // Aplica só quando a origem muda. A tela passa um callback novo a cada render,
  // e reaplicar junto desfazia o CEP e o CNPJ digitados.
  const aplicar = useRef(onOrigemSelecionada);
  useEffect(() => {
    aplicar.current = onOrigemSelecionada;
  });
  useEffect(() => {
    if (selecionada) aplicar.current(selecionada);
  }, [selecionada]);

  const abrirConfiguracao = () => {
    if (!selecionada) return;
    setForm({ cep: selecionada.cep, cnpj: selecionada.cnpj });
    setEditando(true);
  };

  const salvar = () => {
    if (!selecionada) return;
    const atualizadas = salvarOrigem(selecionada.id, form);
    definirOrigemPadrao(selecionada.id);
    const nova = atualizadas.find((o) => o.id === selecionada.id);
    if (nova) onOrigemSelecionada(nova);
    setEditando(false);
    toast.success("Origem salva", {
      description: "As próximas cotações já começam com este CEP e CNPJ.",
    });
  };

  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="flex-1 min-w-[220px]">
        <Label htmlFor="rte-origem-origem-da-cotacao">Origem da cotação</Label>
        <Select
          value={selecionada?.id ?? ""}
          onValueChange={(valor) => {
            setEscolhidaId(valor);
            definirOrigemPadrao(valor);
          }}
        >
          <SelectTrigger id="rte-origem-origem-da-cotacao">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {origens.map((origem) => (
              <SelectItem key={origem.id} value={origem.id}>
                <span className="flex items-center gap-2">
                  <MapPin className="w-3 h-3" />
                  {origem.nome}
                  {origemCompleta(origem) ? null : (
                    <span className="text-xs text-muted-foreground">
                      (sem CEP/CNPJ)
                    </span>
                  )}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {!doBanco && (
        <Button variant="outline" size="sm" onClick={abrirConfiguracao}>
          <Settings2 className="w-4 h-4 mr-2" />
          Configurar origem
        </Button>
      )}
      <div className="w-full">
        <AvisoOrigens situacao={situacao} doBanco={doBanco} />
      </div>
      <Dialog open={editando} onOpenChange={setEditando}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{selecionada?.nome ?? "Origem"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="rte-origem-cep-de-origem">CEP de origem *</Label>
              <Input
                id="rte-origem-cep-de-origem"
                inputMode="numeric"
                value={form.cep}
                onChange={(e) =>
                  setForm((p) => ({ ...p, cep: e.target.value }))
                }
                placeholder="00000-000"
              />
            </div>
            <div>
              <Label htmlFor="rte-origem-cnpj-remetente">
                CNPJ remetente *
              </Label>
              <Input
                id="rte-origem-cnpj-remetente"
                inputMode="numeric"
                value={form.cnpj}
                onChange={(e) =>
                  setForm((p) => ({ ...p, cnpj: e.target.value }))
                }
                placeholder="00.000.000/0000-00"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditando(false)}>
              Cancelar
            </Button>
            <Button onClick={salvar}>Salvar origem</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
