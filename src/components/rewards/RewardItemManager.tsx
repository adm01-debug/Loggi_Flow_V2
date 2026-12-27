import { useState } from "react";
import { Coins, Gift, Pencil, Plus, Trash2 } from "lucide-react";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/auth/useAuth";
import {
  useRewardItemsAdmin,
  type RewardItem,
} from "@/hooks/gamification/useRewardItemsAdmin";
import { RewardItemFormDialog } from "./RewardItemFormDialog";
import { iconMap } from "./rewardItemOptions";

/**
 * Cadastro dos prêmios da loja. Só admin (a RLS exige has_role admin). A lista
 * vem da página, que já trata o carregamento e o erro do catálogo.
 */
export function RewardItemManager({ items }: { items: RewardItem[] }) {
  const { isAdmin } = useAuth();
  const { salvar, excluir } = useRewardItemsAdmin();
  const { confirmDelete } = useConfirm();
  // `item` é a foto do prêmio ao abrir o formulário; `null` = novo.
  const [edicao, setEdicao] = useState<{ item: RewardItem | null } | null>(
    null,
  );

  if (!isAdmin) {
    return (
      <p className="py-8 text-center text-muted-foreground">
        Apenas administradores cadastram prêmios.
      </p>
    );
  }

  const alternar = (item: RewardItem) =>
    salvar.mutate({
      atual: item,
      dados: { ...item, available: !item.available },
    });

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setEdicao({ item: null })}>
          <Plus className="w-4 h-4 mr-2" />
          Novo prêmio
        </Button>
      </div>

      {items.length === 0 ? (
        <div className="py-8 text-center text-muted-foreground">
          <Gift className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>Nenhum prêmio cadastrado</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => {
            const Icon = iconMap[item.icon] || Gift;
            return (
              <li key={item.id}>
                <Card>
                  <CardContent className="flex flex-wrap items-center gap-3 py-3">
                    <div className="p-2 rounded-lg bg-primary/10">
                      <Icon className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-40">
                      <p className="font-medium text-sm truncate">
                        {item.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.stock === null
                          ? "Estoque sem limite"
                          : `Estoque: ${item.stock}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 text-coins">
                      <Coins className="w-4 h-4" />
                      <span className="font-bold">{item.coins_cost}</span>
                    </div>
                    <Badge variant={item.available ? "default" : "secondary"}>
                      {item.available ? "Disponível" : "Desativado"}
                    </Badge>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setEdicao({ item })}
                      aria-label={`Editar ${item.name}`}
                    >
                      <Pencil className="w-4 h-4 mr-1" />
                      Editar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={salvar.isPending}
                      onClick={() => alternar(item)}
                      aria-label={`${item.available ? "Desativar" : "Reativar"} ${item.name}`}
                    >
                      {item.available ? "Desativar" : "Reativar"}
                    </Button>
                    {!item.available && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        disabled={excluir.isPending}
                        onClick={() =>
                          confirmDelete(item.name, () =>
                            // O erro já vira aviso no hook; aqui só fecha o diálogo.
                            excluir.mutateAsync(item.id).catch(() => undefined),
                          )
                        }
                        aria-label={`Excluir ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <RewardItemFormDialog
        aberto={edicao !== null}
        item={edicao?.item ?? null}
        onFechar={() => setEdicao(null)}
      />
    </div>
  );
}
