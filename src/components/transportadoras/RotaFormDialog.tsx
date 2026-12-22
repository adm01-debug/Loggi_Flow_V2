import { useMemo, useState } from "react";
import { Plus, MapPin, ArrowRight } from "lucide-react";
import { UFS_NOMES } from "@/lib/ufs";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { useDirtyDialogGuard } from "@/hooks/common/useDirtyDialogGuard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  RotaFormData,
  TransportadoraRota,
} from "@/hooks/logistics/useTransportadoraRotas";

interface Transportadora {
  id: string;
  nome_fantasia: string;
}

interface RotaFormDialogProps {
  transportadoras: Transportadora[];
  rota?: TransportadoraRota;
  onSubmit: (data: RotaFormData) => void;
  isLoading?: boolean;
  trigger?: React.ReactNode;
  // Controle externo: a edicao e disparada de um item da lista, que nao
  // renderiza este dialogo e portanto nao tem gatilho proprio.
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function RotaFormDialog({
  transportadoras,
  rota,
  onSubmit,
  isLoading,
  trigger,
  open: openExterno,
  onOpenChange: setOpenExterno,
}: RotaFormDialogProps) {
  const [openInterno, setOpenInterno] = useState(false);
  const controlado = openExterno !== undefined;
  const open = controlado ? openExterno : openInterno;
  const setOpen =
    controlado && setOpenExterno ? setOpenExterno : setOpenInterno;
  const inicial = useMemo<RotaFormData>(
    () => ({
      transportadora_id: rota?.transportadora_id || "",
      origem_estado: rota?.origem_estado || "",
      origem_cidade: rota?.origem_cidade || undefined,
      origem_cep_inicio: rota?.origem_cep_inicio || undefined,
      origem_cep_fim: rota?.origem_cep_fim || undefined,
      destino_estado: rota?.destino_estado || "",
      destino_cidade: rota?.destino_cidade || undefined,
      destino_cep_inicio: rota?.destino_cep_inicio || undefined,
      destino_cep_fim: rota?.destino_cep_fim || undefined,
      prazo_dias: rota?.prazo_dias || 5,
      preco_por_kg: rota?.preco_por_kg || 0,
      taxa_fixa: rota?.taxa_fixa || 0,
      ativo: rota?.ativo ?? true,
      observacoes: rota?.observacoes || undefined,
    }),
    [rota],
  );
  const [formData, setFormData] = useState<RotaFormData>(inicial);
  const sujo = JSON.stringify(formData) !== JSON.stringify(inicial);
  const { confirm } = useConfirm();
  const guard = useDirtyDialogGuard({
    isDirty: sujo,
    confirm,
    onConfirmClose: () => {
      setFormData(inicial);
      setOpen(false);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
    setOpen(false);
  };

  const isEdit = !!rota;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!controlado && (
        <DialogTrigger asChild>
          {trigger || (
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              Nova Rota
            </Button>
          )}
        </DialogTrigger>
      )}
      <DialogContent
        {...guard}
        className="max-w-2xl max-h-[90vh] overflow-y-auto"
      >
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar Rota" : "Nova Rota"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Transportadora */}
          <div className="space-y-2">
            <Label htmlFor="rota-form-dialog-transportadora">Transportadora *</Label>
            <Select
              value={formData.transportadora_id}
              onValueChange={(value) =>
                setFormData({ ...formData, transportadora_id: value })
              }
              required
            >
              <SelectTrigger id="rota-form-dialog-transportadora">
                <SelectValue placeholder="Selecione a transportadora" />
              </SelectTrigger>
              <SelectContent>
                {transportadoras.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.nome_fantasia}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Origin section */}
          <div className="space-y-4 p-4 border rounded-lg bg-success/5">
            <h3 className="font-medium flex items-center gap-2">
              <MapPin className="h-4 w-4 text-success" />
              Origem
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="rota-form-dialog-estado">Estado *</Label>
                <Select
                  value={formData.origem_estado}
                  onValueChange={(value) =>
                    setFormData({ ...formData, origem_estado: value })
                  }
                  required
                >
                  <SelectTrigger id="rota-form-dialog-estado">
                    <SelectValue placeholder="Estado" />
                  </SelectTrigger>
                  <SelectContent>
                    {UFS_NOMES.map((e) => (
                      <SelectItem key={e.sigla} value={e.sigla}>
                        {e.sigla} - {e.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="rota-form-dialog-cidade">Cidade</Label>
                <Input id="rota-form-dialog-cidade"
                  value={formData.origem_cidade || ""}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      origem_cidade: e.target.value || undefined,
                    })
                  }
                  placeholder="Ex: Curitiba"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="rota-form-dialog-cep-inicio">CEP Início</Label>
                <Input id="rota-form-dialog-cep-inicio"
                  value={formData.origem_cep_inicio || ""}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      origem_cep_inicio: e.target.value || undefined,
                    })
                  }
                  placeholder="80000-000"
                  maxLength={9}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="rota-form-dialog-cep-fim">CEP Fim</Label>
                <Input id="rota-form-dialog-cep-fim"
                  value={formData.origem_cep_fim || ""}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      origem_cep_fim: e.target.value || undefined,
                    })
                  }
                  placeholder="82999-999"
                  maxLength={9}
                />
              </div>
            </div>
          </div>

          {/* Arrow */}
          <div className="flex justify-center">
            <ArrowRight className="h-6 w-6 text-muted-foreground" />
          </div>

          {/* Destination section */}
          <div className="space-y-4 p-4 border rounded-lg bg-destructive/5">
            <h3 className="font-medium flex items-center gap-2">
              <MapPin className="h-4 w-4 text-destructive" />
              Destino
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="rota-form-dialog-estado-2">Estado *</Label>
                <Select
                  value={formData.destino_estado}
                  onValueChange={(value) =>
                    setFormData({ ...formData, destino_estado: value })
                  }
                  required
                >
                  <SelectTrigger id="rota-form-dialog-estado-2">
                    <SelectValue placeholder="Estado" />
                  </SelectTrigger>
                  <SelectContent>
                    {UFS_NOMES.map((e) => (
                      <SelectItem key={e.sigla} value={e.sigla}>
                        {e.sigla} - {e.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="rota-form-dialog-cidade-2">Cidade</Label>
                <Input id="rota-form-dialog-cidade-2"
                  value={formData.destino_cidade || ""}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      destino_cidade: e.target.value || undefined,
                    })
                  }
                  placeholder="Ex: São Paulo"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="rota-form-dialog-cep-inicio-2">CEP Início</Label>
                <Input id="rota-form-dialog-cep-inicio-2"
                  value={formData.destino_cep_inicio || ""}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      destino_cep_inicio: e.target.value || undefined,
                    })
                  }
                  placeholder="01000-000"
                  maxLength={9}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="rota-form-dialog-cep-fim-2">CEP Fim</Label>
                <Input id="rota-form-dialog-cep-fim-2"
                  value={formData.destino_cep_fim || ""}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      destino_cep_fim: e.target.value || undefined,
                    })
                  }
                  placeholder="09999-999"
                  maxLength={9}
                />
              </div>
            </div>
          </div>

          {/* Route details */}
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="rota-form-dialog-prazo-dias">Prazo (dias)</Label>
              <Input id="rota-form-dialog-prazo-dias"
                type="number"
                min={1}
                value={formData.prazo_dias || 5}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    prazo_dias: parseInt(e.target.value) || 5,
                  })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="rota-form-dialog-taxa-fixa-r">Taxa Fixa (R$)</Label>
              <Input id="rota-form-dialog-taxa-fixa-r"
                type="number"
                step="0.01"
                min={0}
                value={formData.taxa_fixa || 0}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    taxa_fixa: parseFloat(e.target.value) || 0,
                  })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="rota-form-dialog-preco-kg-r">Preço/kg (R$)</Label>
              <Input id="rota-form-dialog-preco-kg-r"
                type="number"
                step="0.01"
                min={0}
                value={formData.preco_por_kg || 0}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    preco_por_kg: parseFloat(e.target.value) || 0,
                  })
                }
              />
            </div>
          </div>

          {/* Observations */}
          <div className="space-y-2">
            <Label htmlFor="rota-form-dialog-observacoes">Observações</Label>
            <Textarea id="rota-form-dialog-observacoes"
              value={formData.observacoes || ""}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  observacoes: e.target.value || undefined,
                })
              }
              placeholder="Observações sobre esta rota..."
              rows={2}
            />
          </div>

          {/* Active toggle */}
          <div className="flex items-center gap-2">
            <Switch
              id="rota-form-dialog-ativo"
              checked={formData.ativo}
              onCheckedChange={(checked) =>
                setFormData({ ...formData, ativo: checked })
              }
            />
            <Label htmlFor="rota-form-dialog-ativo">Rota ativa</Label>
          </div>

          {/* Submit */}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isEdit ? "Salvar" : "Adicionar Rota"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
