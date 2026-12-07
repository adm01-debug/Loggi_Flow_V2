import { useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  useBitrixConfig,
  lerMapeamentoAtual,
} from "@/hooks/integrations/useBitrixConfig";
import {
  CAMPOS_CONHECIDOS,
  campoConhecido,
  comCampo,
  exibirValor,
  lerFieldMapping,
  semCampo,
  validarEntrada,
  type FieldMapping,
} from "@/lib/bitrixFieldMapping";
import { textoDeFalha } from "@/lib/mensagensErro";

export function BitrixFieldMapping() {
  const { data: config, isLoading, isError, error, salvar } = useBitrixConfig();
  const [chave, setChave] = useState("");
  const [valor, setValor] = useState("");
  const [editando, setEditando] = useState(false);
  const [removerChave, setRemoverChave] = useState<string | null>(null);

  const mapa = lerFieldMapping(config?.field_mapping);
  const entradas = Object.entries(mapa);
  const semOwner = mapa.owner_id === undefined;

  const limpar = () => {
    setChave("");
    setValor("");
    setEditando(false);
  };

  // Le o mapeamento fresco antes de gravar: o merge nao pisa em outra aba/admin.
  const gravar = async (
    alterar: (m: FieldMapping) => FieldMapping,
    sucesso: string,
  ): Promise<boolean> => {
    try {
      const atual = await lerMapeamentoAtual();
      await salvar.mutateAsync({ field_mapping: alterar(atual) });
      toast.success(sucesso);
      return true;
    } catch (e) {
      toast.error(textoDeFalha("salvar o mapeamento de campos", e));
      return false;
    }
  };

  const enviar = async () => {
    const r = validarEntrada(chave, valor);
    if ("erro" in r) {
      toast.error(r.erro);
      return;
    }
    const k = chave.trim();
    if (!editando && mapa[k] !== undefined) {
      toast.error(`O campo ${k} já existe: use o lápis para editar.`);
      return;
    }
    const ok = await gravar(
      (m) => comCampo(m, k, r.valor),
      editando ? "Campo atualizado." : "Campo adicionado.",
    );
    if (ok) limpar();
  };

  const editar = (k: string) => {
    const v = mapa[k];
    setChave(k);
    setValor(typeof v === "string" ? v : JSON.stringify(v));
    setEditando(true);
  };

  const confirmarRemocao = async () => {
    if (!removerChave) return;
    const k = removerChave;
    setRemoverChave(null);
    await gravar((m) => semCampo(m, k), "Campo removido.");
  };

  const dica = campoConhecido(chave.trim())?.descricao;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Mapeamento de Campos</CardTitle>
        <CardDescription>
          Dados da sua conta Bitrix24 usados pela integração. Sem o dono
          (owner_id) os alertas críticos continuam presos na fila.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {isError && (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar o mapeamento: {(error as Error).message}
          </p>
        )}
        {!isLoading && !isError && semOwner && (
          <p className="text-sm text-warning">
            owner_id não configurado: os alertas críticos não serão enviados ao
            CRM.
          </p>
        )}

        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : (
          entradas.length === 0 &&
          !isError && (
            <p className="text-sm text-muted-foreground">
              Nenhum campo mapeado ainda. Adicione o owner_id abaixo.
            </p>
          )
        )}
        {entradas.length > 0 && (
          <ul className="space-y-2" aria-label="Campos mapeados">
            {entradas.map(([k, v]) => (
              <li
                key={k}
                className="flex items-center justify-between gap-3 p-3 rounded-lg border border-border/50 bg-muted/10"
              >
                <div className="min-w-0">
                  <p className="text-sm font-mono font-bold">
                    {k}
                    {!campoConhecido(k) && (
                      <Badge variant="secondary" className="ml-2">
                        extra
                      </Badge>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground font-mono truncate">
                    {exibirValor(k, v)}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Editar ${k}`}
                    onClick={() => editar(k)}
                  >
                    <Pencil className="w-4 h-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Remover ${k}`}
                    onClick={() => setRemoverChave(k)}
                  >
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <form
          className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] items-end pt-4 border-t"
          onSubmit={(e) => {
            e.preventDefault();
            void enviar();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="bitrix-map-chave">Campo</Label>
            <Input
              id="bitrix-map-chave"
              list="bitrix-map-sugestoes"
              value={chave}
              disabled={editando}
              onChange={(e) => setChave(e.target.value)}
              placeholder="owner_id"
            />
            <datalist id="bitrix-map-sugestoes">
              {CAMPOS_CONHECIDOS.map((c) => (
                <option key={c.chave} value={c.chave} label={c.rotulo} />
              ))}
            </datalist>
          </div>
          <div className="space-y-2">
            <Label htmlFor="bitrix-map-valor">Valor</Label>
            <Input
              id="bitrix-map-valor"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              placeholder="ID do usuário no Bitrix24"
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit" className="gap-2" disabled={salvar.isPending}>
              <Plus className="w-4 h-4" />
              {editando ? "Salvar campo" : "Adicionar"}
            </Button>
            {editando && (
              <Button type="button" variant="outline" onClick={limpar}>
                Cancelar
              </Button>
            )}
          </div>
        </form>
        {dica && <p className="text-xs text-muted-foreground">{dica}</p>}
      </CardContent>

      <AlertDialog
        open={removerChave !== null}
        onOpenChange={(aberto) => !aberto && setRemoverChave(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover {removerChave}?</AlertDialogTitle>
            <AlertDialogDescription>
              A integração deixa de usar este campo na próxima execução.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmarRemocao()}>
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
