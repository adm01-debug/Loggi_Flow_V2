import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { ScrollArea } from "@/components/ui/scroll-area";

export interface PaisDisponivel {
  code: string;
  name: string;
}

interface Props {
  aberto: boolean;
  aoMudarAberto: (aberto: boolean) => void;
  paises: PaisDisponivel[];
  selecionado: string;
  aoSelecionar: (codigo: string) => void;
  manual: boolean;
  aoMudarManual: (manual: boolean) => void;
  codigo: string;
  aoMudarCodigo: (codigo: string) => void;
  nome: string;
  aoMudarNome: (nome: string) => void;
  aoAdicionar: () => void;
  adicionando: boolean;
}

/** Corpo do dialogo "Adicionar Pais a Whitelist" (extraido por max-lines). */
export function GeoBlockingAddDialog({
  aberto,
  aoMudarAberto,
  paises,
  selecionado,
  aoSelecionar,
  manual,
  aoMudarManual,
  codigo,
  aoMudarCodigo,
  nome,
  aoMudarNome,
  aoAdicionar,
  adicionando,
}: Props) {
  return (
    <Dialog open={aberto} onOpenChange={aoMudarAberto}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Adicionar País à Whitelist</DialogTitle>
          <DialogDescription>
            Permita acesso de um novo país ao sistema
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="flex items-center gap-2">
            <Switch
              checked={manual}
              onCheckedChange={aoMudarManual}
              id="custom-mode"
            />
            <Label htmlFor="custom-mode">Inserir país manualmente</Label>
          </div>
          {manual ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="geo-blocking-panel-codigo-iso-2-caracteres">
                  Código ISO (2 caracteres)
                </Label>
                <Input
                  id="geo-blocking-panel-codigo-iso-2-caracteres"
                  placeholder="Ex: BR"
                  value={codigo}
                  onChange={(e) =>
                    aoMudarCodigo(e.target.value.toUpperCase().slice(0, 2))
                  }
                  maxLength={2}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="geo-blocking-panel-nome-do-pais">
                  Nome do País
                </Label>
                <Input
                  id="geo-blocking-panel-nome-do-pais"
                  placeholder="Ex: Brasil"
                  value={nome}
                  onChange={(e) => aoMudarNome(e.target.value)}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="geo-blocking-panel-selecione-o-pais">
                Selecione o País
              </Label>
              <Select value={selecionado} onValueChange={aoSelecionar}>
                <SelectTrigger id="geo-blocking-panel-selecione-o-pais">
                  <SelectValue placeholder="Escolha um país..." />
                </SelectTrigger>
                <SelectContent>
                  <ScrollArea className="h-[200px]">
                    {paises.map((country) => (
                      <SelectItem key={country.code} value={country.code}>
                        {country.name} ({country.code})
                      </SelectItem>
                    ))}
                  </ScrollArea>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
        <DialogFooter className="sticky bottom-0">
          <Button variant="outline" onClick={() => aoMudarAberto(false)}>
            Cancelar
          </Button>
          <Button onClick={aoAdicionar} disabled={adicionando}>
            {adicionando ? "Adicionando..." : "Adicionar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
