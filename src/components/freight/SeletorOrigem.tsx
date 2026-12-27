import { useId, useState } from "react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useOrigensDespacho } from "@/hooks/logistics/useCadastrosCotacao";
import type { OrigemFrete } from "@/lib/rodonaves/origens";
import { maskCEP } from "@/lib/formatters";
import { AvisoOrigens } from "./AvisoOrigens";

interface SeletorOrigemProps {
  /** CEP de origem digitado na tela, com ou sem máscara. */
  cep: string;
  onEscolher: (origem: OrigemFrete) => void;
}

/** E137: preenche a origem da cotação a partir do cadastro da empresa. */
export function SeletorOrigem({ cep, onEscolher }: SeletorOrigemProps) {
  const id = useId();
  const { origens, doBanco, situacao } = useOrigensDespacho();
  const [escolhidaId, setEscolhidaId] = useState("");

  if (!doBanco) return <AvisoOrigens situacao={situacao} doBanco={false} />;

  // O campo de CEP manda: digitar outro CEP desfaz a seleção.
  const digitos = cep.replace(/\D/g, "");
  const selecionada =
    origens.find((o) => o.id === escolhidaId && o.cep === digitos) ??
    origens.find((o) => o.cep === digitos);

  return (
    <div>
      <Label htmlFor={id}>Origem cadastrada</Label>
      <Select
        value={selecionada?.id ?? ""}
        onValueChange={(valor) => {
          const origem = origens.find((o) => o.id === valor);
          if (!origem) return;
          setEscolhidaId(origem.id);
          onEscolher(origem);
        }}
      >
        <SelectTrigger id={id}>
          <SelectValue placeholder="Escolher origem" />
        </SelectTrigger>
        <SelectContent>
          {origens.map((origem) => (
            <SelectItem key={origem.id} value={origem.id}>
              {origem.nome} — {maskCEP(origem.cep)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
