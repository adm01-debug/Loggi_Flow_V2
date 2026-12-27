import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { useDirtyDialogGuard } from "@/hooks/common/useDirtyDialogGuard";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  useRewardItemsAdmin,
  type RewardItem,
  type RewardItemDados,
} from "@/hooks/gamification/useRewardItemsAdmin";
import {
  CATEGORIAS_RECOMPENSA,
  ICONES_RECOMPENSA,
  RARIDADES_RECOMPENSA,
} from "./rewardItemOptions";

interface Valores {
  name: string;
  description: string;
  coins_cost: string;
  stock: string;
  category: string;
  icon: string;
  rarity: string;
  available: boolean;
}

type Erros = Partial<Record<keyof Valores, string>>;

function paraValores(item: RewardItem | null): Valores {
  return {
    name: item?.name ?? "",
    description: item?.description ?? "",
    coins_cost: String(item?.coins_cost ?? 100),
    stock: item?.stock == null ? "" : String(item.stock),
    category: item?.category ?? "geral",
    icon: item?.icon ?? "Gift",
    rarity: item?.rarity ?? "common",
    available: item?.available ?? true,
  };
}

/** Inteiro de 0 ao teto do `integer` do Postgres; `null` se não for. */
function inteiro(texto: string): number | null {
  const limpo = texto.trim();
  const valor = Number(limpo);
  return /^\d+$/.test(limpo) && valor <= 2_147_483_647 ? valor : null;
}

function validar(v: Valores): { erros: Erros; dados: RewardItemDados } {
  const erros: Erros = {};
  const custo = inteiro(v.coins_cost);
  const estoque = v.stock.trim() === "" ? null : inteiro(v.stock);
  if (!v.name.trim()) erros.name = "Informe o nome.";
  if (!v.description.trim()) erros.description = "Informe a descrição.";
  if (custo === null)
    erros.coins_cost = "Informe um número inteiro, 0 ou mais.";
  if (v.stock.trim() !== "" && estoque === null)
    erros.stock = "Informe um número inteiro, ou deixe vazio.";
  return {
    erros,
    dados: {
      name: v.name.trim(),
      description: v.description.trim(),
      coins_cost: custo ?? 0,
      stock: estoque,
      category: v.category,
      icon: v.icon,
      rarity: v.rarity,
      available: v.available,
    },
  };
}

function MensagemErro({ texto }: { texto?: string }) {
  if (!texto) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {texto}
    </p>
  );
}

function CampoLista({
  id,
  rotulo,
  valor,
  opcoes,
  onChange,
}: {
  id: string;
  rotulo: string;
  valor: string;
  opcoes: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  // Valor gravado fora da lista (carga antiga) continua selecionável.
  const todas = opcoes.some((o) => o.value === valor)
    ? opcoes
    : [...opcoes, { value: valor, label: valor }];
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{rotulo}</Label>
      <Select value={valor} onValueChange={onChange}>
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {todas.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function Formulario({
  item,
  onFechar,
  onDirtyChange,
}: {
  item: RewardItem | null;
  onFechar: () => void;
  onDirtyChange: (sujo: boolean) => void;
}) {
  const { salvar } = useRewardItemsAdmin();
  const [inicial] = useState(() => paraValores(item));
  const [form, setForm] = useState(inicial);
  const [erros, setErros] = useState<Erros>({});
  const sujo = JSON.stringify(form) !== JSON.stringify(inicial);
  useEffect(() => onDirtyChange(sujo), [sujo, onDirtyChange]);

  const atualizar = <K extends keyof Valores>(campo: K, valor: Valores[K]) =>
    setForm((atual) => ({ ...atual, [campo]: valor }));

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    const { erros: novos, dados } = validar(form);
    setErros(novos);
    if (Object.keys(novos).length > 0) return;
    salvar.mutate({ atual: item, dados }, { onSuccess: onFechar });
  };

  return (
    <form onSubmit={enviar} noValidate>
      <div className="grid gap-4 py-4">
        <div className="grid gap-2">
          <Label htmlFor="premio-nome">Nome</Label>
          <Input
            id="premio-nome"
            maxLength={120}
            value={form.name}
            onChange={(e) => atualizar("name", e.target.value)}
          />
          <MensagemErro texto={erros.name} />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="premio-descricao">Descrição</Label>
          <Textarea
            id="premio-descricao"
            maxLength={500}
            value={form.description}
            onChange={(e) => atualizar("description", e.target.value)}
          />
          <MensagemErro texto={erros.description} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="grid content-start gap-2">
            <Label htmlFor="premio-custo">Preço (moedas)</Label>
            <Input
              id="premio-custo"
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={form.coins_cost}
              onChange={(e) => atualizar("coins_cost", e.target.value)}
            />
            <MensagemErro texto={erros.coins_cost} />
          </div>
          <div className="grid content-start gap-2">
            <Label htmlFor="premio-estoque">Estoque</Label>
            {/* Texto, não `number`: entrada inválida num campo numérico chega
                como "" e seria gravada como estoque sem limite. */}
            <Input
              id="premio-estoque"
              inputMode="numeric"
              placeholder="Sem limite"
              value={form.stock}
              onChange={(e) => atualizar("stock", e.target.value)}
            />
            <MensagemErro texto={erros.stock} />
          </div>
        </div>

        <CampoLista
          id="premio-categoria"
          rotulo="Categoria"
          valor={form.category}
          opcoes={CATEGORIAS_RECOMPENSA}
          onChange={(v) => atualizar("category", v)}
        />
        <div className="grid grid-cols-2 gap-4">
          <CampoLista
            id="premio-icone"
            rotulo="Ícone"
            valor={form.icon}
            opcoes={ICONES_RECOMPENSA}
            onChange={(v) => atualizar("icon", v)}
          />
          <CampoLista
            id="premio-raridade"
            rotulo="Raridade"
            valor={form.rarity}
            opcoes={RARIDADES_RECOMPENSA}
            onChange={(v) => atualizar("rarity", v)}
          />
        </div>

        <div className="flex items-center gap-2">
          <Switch
            id="premio-disponivel"
            checked={form.available}
            onCheckedChange={(v) => atualizar("available", v)}
          />
          <Label htmlFor="premio-disponivel">Disponível para resgate</Label>
        </div>
      </div>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onFechar}
          disabled={salvar.isPending}
        >
          Cancelar
        </Button>
        <Button type="submit" disabled={salvar.isPending}>
          {salvar.isPending && (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          )}
          Salvar
        </Button>
      </DialogFooter>
    </form>
  );
}

export function RewardItemFormDialog({
  aberto,
  item,
  onFechar,
}: {
  aberto: boolean;
  item: RewardItem | null;
  onFechar: () => void;
}) {
  const [sujo, setSujo] = useState(false);
  const { confirm } = useConfirm();
  const fechar = () => {
    setSujo(false);
    onFechar();
  };
  const guard = useDirtyDialogGuard({
    isDirty: sujo,
    confirm,
    onConfirmClose: fechar,
  });
  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && fechar()}>
      <DialogContent {...guard} className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{item ? "Editar prêmio" : "Novo prêmio"}</DialogTitle>
          <DialogDescription>
            O prêmio aparece na loja para todos; só dá para resgatar se estiver
            disponível e com estoque.
          </DialogDescription>
        </DialogHeader>
        <Formulario item={item} onFechar={fechar} onDirtyChange={setSujo} />
      </DialogContent>
    </Dialog>
  );
}
