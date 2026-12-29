import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCaixasPadrao } from "@/hooks/logistics/useCadastrosCotacao";
import { sugerirCaixa, type CaixaPadrao } from "@/lib/cadastrosCotacao";

interface SeletorCaixaProps {
  /** `volumes` só vem na sugestão por quantidade; na escolha direta é `null`. */
  onAplicar: (caixa: CaixaPadrao, volumes: number | null) => void;
}

const medidas = (c: CaixaPadrao) =>
  `${c.comprimento_cm} × ${c.largura_cm} × ${c.altura_cm} cm`;

function Aviso({ children }: { children: React.ReactNode }) {
  return <p className="text-xs text-muted-foreground">{children}</p>;
}

/** E138: preenche as medidas (e o peso) pela caixa padrão cadastrada. */
export function SeletorCaixa({ onAplicar }: SeletorCaixaProps) {
  const id = useId();
  const { itens: caixas, situacao, refetch } = useCaixasPadrao();
  const [escolhidaId, setEscolhidaId] = useState("");
  const [quantidade, setQuantidade] = useState("");
  const [sugestao, setSugestao] = useState("");

  if (situacao === "carregando") return <Aviso>Carregando as caixas…</Aviso>;
  if (situacao === "ausente") {
    return (
      <Aviso>
        As caixas padrão ainda não foram ativadas no banco: digite as medidas.
      </Aviso>
    );
  }
  if (situacao === "erro") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Aviso>Não foi possível carregar as caixas padrão.</Aviso>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void refetch()}
        >
          Recarregar caixas
        </Button>
      </div>
    );
  }
  if (caixas.length === 0) {
    return (
      <Aviso>
        Nenhuma caixa padrão cadastrada (Administração &gt; Origens e Caixas).
      </Aviso>
    );
  }

  const escolher = (valor: string) => {
    const caixa = caixas.find((c) => c.id === valor);
    if (!caixa) return;
    setEscolhidaId(caixa.id);
    setSugestao("");
    onAplicar(caixa, null);
  };

  const sugerir = () => {
    const achada = sugerirCaixa(caixas, Number(quantidade));
    if (!achada) {
      setSugestao("Informe a quantidade de itens em número inteiro.");
      return;
    }
    setEscolhidaId(achada.caixa.id);
    setSugestao(`Sugestão: ${achada.volumes} × ${achada.caixa.nome}`);
    onAplicar(achada.caixa, achada.volumes);
  };

  const sugere = caixas.some((c) => c.itens_por_caixa);

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[200px] flex-1">
          <Label htmlFor={`${id}-caixa`}>Caixa padrão</Label>
          <Select value={escolhidaId} onValueChange={escolher}>
            <SelectTrigger id={`${id}-caixa`}>
              <SelectValue placeholder="Escolher caixa" />
            </SelectTrigger>
            <SelectContent>
              {caixas.map((caixa) => (
                <SelectItem key={caixa.id} value={caixa.id}>
                  {caixa.nome} — {medidas(caixa)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {sugere && (
          <>
            <div className="w-32">
              <Label htmlFor={`${id}-itens`}>Itens no pedido</Label>
              <Input
                id={`${id}-itens`}
                type="number"
                min={1}
                value={quantidade}
                onChange={(e) => setQuantidade(e.target.value)}
              />
            </div>
            <Button type="button" variant="outline" onClick={sugerir}>
              Sugerir caixa
            </Button>
          </>
        )}
      </div>
      {sugestao && <Aviso>{sugestao}</Aviso>}
    </div>
  );
}
