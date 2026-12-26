import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useRodonavesTracking } from "@/hooks/logistics/useRodonavesTracking";
import { RefreshCw, Search, Loader2, Building2, User } from "lucide-react";
import { toast } from "sonner";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { useDirtyDialogGuard } from "@/hooks/common/useDirtyDialogGuard";
import {
  clienteRteExato,
  idDoClienteRte,
  mensagemSemDestinatario,
} from "@/lib/rodonaves/destinatarioRte";
import { useFeatureFlag } from "@/hooks/security/useFeatureFlags";
import {
  deveCadastrarDestinatario,
  linhaDeLogDoCadastro,
} from "@/lib/rodonaves/cadastroDestinatario";
import type { ClienteParaRte } from "@/lib/rodonaves/cadastroDestinatario";
import { log } from "@/utils/logSeguro";

interface RTECustomerSyncProps {
  cnpj?: string;
  razaoSocial?: string;
  cliente?: ClienteParaRte;
  onCustomerFound?: (data: Record<string, unknown>) => void;
}

export function RTECustomerSync({
  cnpj,
  razaoSocial,
  cliente,
  onCustomerFound,
}: RTECustomerSyncProps) {
  const rte = useRodonavesTracking();
  // Etapa 088: cadastro do destinatario ausente nasce desligado (savecustomer 403).
  const autoCadastro = useFeatureFlag("carrier:rodonaves:auto-customer");
  const [open, setOpen] = useState(false);
  const [searchCnpj, setSearchCnpj] = useState(cnpj || "");
  const [searching, setSearching] = useState(false);
  // Etapa 076: Esc e clique fora só abandonam a busca depois de confirmar.
  const { confirm } = useConfirm();
  const guardSync = useDirtyDialogGuard({
    isDirty: searchCnpj !== (cnpj || ""),
    confirm,
    onConfirmClose: () => setOpen(false),
  });

  const handleSearch = () => {
    if (!searchCnpj) {
      toast.error("Informe o CNPJ");
      return;
    }
    setSearching(true);
    rte.getCustomerByTaxId({
      taxIdRegistration: searchCnpj.replace(/\D/g, ""),
    });
    setTimeout(() => setSearching(false), 2000);
  };

  const customerData =
    rte.customerSearchResult?.data || rte.customerResult?.data;

  const montado = deveCadastrarDestinatario({
    encontradoNaRte: customerData ? clienteRteExato(customerData, searchCnpj) !== null : false,
    flagLigada: Boolean(autoCadastro),
    cliente: cliente ?? { cnpj, razao_social: razaoSocial },
  });

  const handleCadastrar = async () => {
    if (!montado.cadastrar || !montado.corpo) {
      toast.error(
        montado.motivo === "cadastro_incompleto"
          ? "Complete CNPJ e razão social do cliente antes de cadastrar na RTE"
          : "Cadastro automático indisponível para este cliente",
      );
      return;
    }
    const documento = montado.corpo.TaxIdRegistration;
    try {
      await rte.saveCustomerAsync({ body: montado.corpo as unknown as Record<string, unknown> });
      log.info(linhaDeLogDoCadastro({ documento, enviado: true }));
    } catch (err) {
      log.info(
        linhaDeLogDoCadastro({
          documento,
          enviado: false,
          erro: err instanceof Error ? err.message : String(err),
        }),
      );
    }
  };

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <RefreshCw className="w-3 h-3 mr-1" />
        Sync RTE
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md" {...guardSync}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="w-5 h-5" />
              Sincronizar com Rodonaves
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="flex gap-2">
              <div className="flex-1">
                <Label htmlFor="rte-sync-clientes-cnpj">CNPJ</Label>
                <Input id="rte-sync-clientes-cnpj"
                  value={searchCnpj}
                  onChange={(e) => setSearchCnpj(e.target.value)}
                  placeholder="00.000.000/0000-00"
                />
              </div>
              <div className="flex items-end">
                <Button onClick={handleSearch} disabled={searching} size="sm">
                  {searching ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                </Button>
              </div>
            </div>

            {customerData && (
              <div className="p-3 rounded-lg border bg-muted/30 space-y-2 text-sm">
                <div className="font-semibold flex items-center gap-2">
                  <User className="w-4 h-4" />
                  Dados Encontrados na RTE
                </div>
                <div className="space-y-1">
                  {customerData.Name && (
                    <div>
                      <span className="text-muted-foreground">
                        Razão Social:
                      </span>{" "}
                      {customerData.Name}
                    </div>
                  )}
                  {customerData.TradeName && (
                    <div>
                      <span className="text-muted-foreground">
                        Nome Fantasia:
                      </span>{" "}
                      {customerData.TradeName}
                    </div>
                  )}
                  {customerData.TaxIdRegistration && (
                    <div>
                      <span className="text-muted-foreground">CNPJ:</span>{" "}
                      {customerData.TaxIdRegistration}
                    </div>
                  )}
                  {idDoClienteRte(customerData) !== null && (
                    <Badge variant="outline">
                      ID RTE: {idDoClienteRte(customerData)}
                    </Badge>
                  )}
                </div>
                {/* Etapa 087: a API casa por sufixo, entao confere o exato. */}
                {clienteRteExato(customerData, searchCnpj) === null && (
                  <p className="text-xs text-destructive">
                    {mensagemSemDestinatario(searchCnpj)}
                  </p>
                )}
                {/* Etapa 088: so com a flag ligada e cliente ausente. */}
                {autoCadastro && montado.cadastrar && (
                  <Button size="sm" variant="outline" className="w-full" onClick={handleCadastrar}>
                    Cadastrar na RTE
                  </Button>
                )}
                {onCustomerFound && (
                  <Button
                    size="sm"
                    className="w-full mt-2"
                    onClick={() => {
                      onCustomerFound(customerData);
                      setOpen(false);
                    }}
                  >
                    Importar Dados
                  </Button>
                )}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
