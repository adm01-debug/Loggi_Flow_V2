import { formatCurrency } from "@/lib/formatters";
import { useState } from "react";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { useDirtyDialogGuard } from "@/hooks/common/useDirtyDialogGuard";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Loader2, ShoppingCart } from "lucide-react";
import { MEAddressBlock } from "./MEAddressBlock";
import {
  normalizarChaveNfe,
  validarChaveNfe,
  validateCartForms,
  type AddressFormValues,
} from "./MECartValidation";
import { Input } from "@/components/ui/input";
import { useMEAgenciaPostagem } from "@/hooks/logistics/useMEAgenciaPostagem";
import { MEAgenciaPostagem, SEM_AGENCIA } from "./MEAgenciaPostagem";
import { MEFormField } from "./MEFormField";

interface CartDialogData {
  service: number;
  company: { id: number; name: string };
  name: string;
  price: string;
}

type SenderForm = AddressFormValues;

interface MECartDialogProps {
  cartDialog: CartDialogData | null;
  onClose: () => void;
  senderForm: SenderForm;
  setSenderForm: (fn: (prev: SenderForm) => SenderForm) => void;
  cepOrigem: string;
  cepDestino: string;
  volumes: Array<{
    width: number;
    height: number;
    length: number;
    weight: number;
    insurance_value: number;
    quantity: number;
  }>;
  receipt: boolean;
  ownHand: boolean;
  onAddToCart: (params: {
    service: number;
    agency?: number;
    from: Record<string, string>;
    to: Record<string, string>;
    products: Array<Record<string, number>>;
    options: Record<string, boolean | number | { key: string }>;
  }) => void;
  isInserting: boolean;
  /** E106: inserir no carrinho e compra; quem nao tem alcada nao ve o botao. */
  podeComprar?: boolean;
}

function formatCEPValue(cep: string) {
  const clean = cep.replace(/\D/g, "");
  return clean.length === 8 ? `${clean.slice(0, 5)}-${clean.slice(5)}` : cep;
}

function emptyReceiverForm(cepDestino: string): AddressFormValues {
  return {
    name: "",
    document: "",
    phone: "",
    email: "",
    address: "",
    number: "",
    complement: "",
    district: "",
    city: "",
    state_abbr: "",
    postal_code: formatCEPValue(cepDestino),
    note: "",
  };
}

export function MECartDialog({
  cartDialog,
  onClose,
  senderForm,
  setSenderForm,
  cepOrigem,
  cepDestino,
  volumes,
  receipt,
  ownHand,
  onAddToCart,
  isInserting,
  podeComprar = true,
}: MECartDialogProps) {
  // Cada abertura do dialogo recebe um rascunho novo do destinatario. O
  // formulario guarda a "chave" (dialogo + CEP) da abertura atual: quando muda,
  // o render troca o rascunho em vez de resetar tudo dentro de um efeito.
  const [cartForm, setCartForm] = useState<AddressFormValues>(() =>
    emptyReceiverForm(cepDestino),
  );
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [chaveNfe, setChaveNfe] = useState("");
  // null = a pessoa não mexeu, vale a agência padrão da transportadora
  const [agenciaEscolhida, setAgenciaEscolhida] = useState<string | null>(null);
  // a lista é da cidade do remetente: mudou a origem, a escolha não vale mais
  const origem = `${senderForm.state_abbr}|${senderForm.city}`;
  const [origemDaEscolha, setOrigemDaEscolha] = useState(origem);
  if (origemDaEscolha !== origem) {
    setOrigemDaEscolha(origem);
    setAgenciaEscolhida(null);
  }
  const agencia = useMEAgenciaPostagem(cartDialog?.company, senderForm);
  const agenciaValor =
    agenciaEscolhida ??
    (agencia.padrao.data ? String(agencia.padrao.data.id) : SEM_AGENCIA);
  // sem saber qual é o padrão, inserir mandaria o frete sem a agência certa
  const padraoIndefinido =
    agenciaEscolhida === null &&
    (agencia.padrao.isLoading || agencia.padrao.isError);
  // Etapa 076: Esc e clique fora só abandonam o destinatário depois de confirmar.
  const { confirm } = useConfirm();
  const guardCart = useDirtyDialogGuard({
    isDirty:
      chaveNfe !== "" ||
      JSON.stringify(cartForm) !==
        JSON.stringify(emptyReceiverForm(cepDestino)),
    confirm,
    onConfirmClose: () => onClose(),
  });
  const [submitted, setSubmitted] = useState(false);
  const [abertura, setAbertura] = useState({ cartDialog, cepDestino });
  if (
    abertura.cartDialog !== cartDialog ||
    abertura.cepDestino !== cepDestino
  ) {
    setAbertura({ cartDialog, cepDestino });
    setCartForm(emptyReceiverForm(cepDestino));
    setChaveNfe("");
    setAgenciaEscolhida(null);
    if (Object.keys(formErrors).length > 0) setFormErrors({});
    if (submitted) setSubmitted(false);
  }

  const handleAddToCart = () => {
    setSubmitted(true);
    if (!cartDialog || padraoIndefinido) return;
    const errors = validateCartForms(senderForm, cartForm);
    const erroChave = validarChaveNfe(chaveNfe);
    if (erroChave) errors.nfe_key = erroChave;
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    onAddToCart({
      service: cartDialog.service,
      ...(agenciaValor !== SEM_AGENCIA && { agency: Number(agenciaValor) }),
      from: {
        name: senderForm.name,
        document: senderForm.document.replace(/\D/g, ""),
        phone: senderForm.phone.replace(/\D/g, ""),
        email: senderForm.email,
        address: senderForm.address,
        number: senderForm.number,
        complement: senderForm.complement,
        district: senderForm.district,
        city: senderForm.city,
        state_abbr: senderForm.state_abbr,
        postal_code: cepOrigem.replace(/\D/g, ""),
        note: senderForm.note,
      },
      to: {
        name: cartForm.name,
        document: cartForm.document.replace(/\D/g, ""),
        phone: cartForm.phone.replace(/\D/g, ""),
        email: cartForm.email,
        address: cartForm.address,
        number: cartForm.number,
        complement: cartForm.complement,
        district: cartForm.district,
        city: cartForm.city,
        state_abbr: cartForm.state_abbr,
        postal_code: (cartForm.postal_code ?? "").replace(/\D/g, ""),
        note: cartForm.note,
      },
      products: volumes.map((v) => ({
        width: v.width,
        height: v.height,
        length: v.length,
        weight: v.weight,
        insurance_value: v.insurance_value,
        quantity: v.quantity,
      })),
      options: {
        invoice: { key: normalizarChaveNfe(chaveNfe) },
        receipt,
        own_hand: ownHand,
        insurance_value: volumes.reduce(
          (sum, v) => sum + v.insurance_value * v.quantity,
          0,
        ),
      },
    });
  };

  return (
    <Dialog open={!!cartDialog} onOpenChange={() => onClose()}>
      <DialogContent
        className="max-w-2xl max-h-[85vh] overflow-auto"
        {...guardCart}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5" />
            Adicionar ao Carrinho
          </DialogTitle>
        </DialogHeader>
        {cartDialog && (
          <div className="space-y-1 text-sm mb-2">
            <p>
              <span className="text-muted-foreground">Serviço:</span>{" "}
              {cartDialog.company?.name} — {cartDialog.name}
            </p>
            <p>
              <span className="text-muted-foreground">Valor:</span>{" "}
              <span className="font-bold text-primary">
                {formatCurrency(parseFloat(cartDialog.price))}
              </span>
            </p>
          </div>
        )}

        <MEAddressBlock
          title="📦 Remetente (Origem)"
          form={senderForm}
          setForm={setSenderForm}
          errors={formErrors}
          submitted={submitted}
          prefix="sender"
          cep={{ mode: "readonly", value: cepOrigem }}
        />

        <MEAddressBlock
          title="📍 Destinatário"
          key={`${cartDialog?.service ?? ""}|${cepDestino}`}
          form={cartForm}
          setForm={setCartForm}
          errors={formErrors}
          submitted={submitted}
          prefix="to"
          cep={{
            mode: "autofill",
            value: cartForm.postal_code ?? "",
            onChange: (v) => setCartForm((p) => ({ ...p, postal_code: v })),
          }}
          showNote
        />

        <MEFormField
          label="Chave da NF-e"
          required
          error={submitted ? formErrors.nfe_key : undefined}
        >
          <Input
            value={chaveNfe}
            onChange={(e) => setChaveNfe(e.target.value)}
            placeholder="44 dígitos do DANFE"
            autoComplete="off"
          />
        </MEFormField>

        <MEAgenciaPostagem
          agencia={agencia}
          valor={agenciaValor}
          onChange={setAgenciaEscolhida}
          ufOrigem={senderForm.state_abbr}
        />

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          {podeComprar && (
          <Button
            onClick={handleAddToCart}
            disabled={isInserting || padraoIndefinido}
          >
            {isInserting ? (
              <Loader2 className="w-4 h-4 mr-1 animate-spin" />
            ) : (
              <ShoppingCart className="w-4 h-4 mr-1" />
            )}
            Inserir no Carrinho
          </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
