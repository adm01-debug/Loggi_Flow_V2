/**
 * E284: "Pedir corrida" — lado de saida do contrato Loggi x Lalamove.
 *
 * Ate aqui a corrida so existia em SQL: nao havia como a Logistica pedir. Esta
 * tela grava a corrida e publica `corrida.solicitada`. Acima do teto da
 * politica, o banco poe a corrida na fila e a tela diz que falta aprovacao —
 * a barreira e do banco, nunca desta tela.
 */
import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  TIPOS_CORRIDA,
  VEICULOS_CORRIDA,
  conferirPedido,
  usePedirCorrida,
  type ParadaCorrida,
  type PedidoCorrida,
  type TipoCorrida,
  type VeiculoCorrida,
} from "@/hooks/usePedirCorrida";

const TETO_SEM_APROVACAO = 150;

function paradaVazia(ordem: number, papel: "coleta" | "entrega"): ParadaCorrida {
  return {
    ordem,
    papel,
    local_nome: "",
    logradouro: "",
    numero: "",
    bairro: "",
    cidade: "",
    uf: "",
    cep: "",
    contato_nome: "",
    contato_telefone: "",
  };
}

export default function PedirCorrida() {
  const pedir = usePedirCorrida();
  const [tipo, setTipo] = useState<TipoCorrida>("coleta");
  const [veiculo, setVeiculo] = useState<VeiculoCorrida | "">("");
  const [valorMaximo, setValorMaximo] = useState(String(TETO_SEM_APROVACAO));
  const [volumes, setVolumes] = useState("");
  const [pesoKg, setPesoKg] = useState("");
  const [paradas, setParadas] = useState<ParadaCorrida[]>([
    paradaVazia(1, "coleta"),
    paradaVazia(2, "entrega"),
  ]);
  const [aviso, setAviso] = useState<string | null>(null);

  const acimaDoTeto = Number(valorMaximo) > TETO_SEM_APROVACAO;

  function alterarParada(ordem: number, campo: keyof ParadaCorrida, valor: string) {
    setParadas((atual) =>
      atual.map((p) => (p.ordem === ordem ? { ...p, [campo]: valor } : p)),
    );
  }

  function acrescentarParada() {
    setParadas((atual) => [
      ...atual,
      paradaVazia(atual.length + 1, "entrega"),
    ]);
  }

  function tirarParada(ordem: number) {
    setParadas((atual) =>
      atual.filter((p) => p.ordem !== ordem).map((p, i) => ({ ...p, ordem: i + 1 })),
    );
  }

  async function enviar() {
    setAviso(null);
    const pedido: PedidoCorrida = {
      loggi_corrida_id: crypto.randomUUID(),
      tipo,
      solicitada_em: new Date().toISOString(),
      paradas,
      valor_maximo: Number(valorMaximo),
      veiculo: veiculo || null,
      volumes: volumes ? Number(volumes) : null,
      peso_kg: pesoKg ? Number(pesoKg) : null,
    };
    const recusa = conferirPedido(pedido);
    if (recusa) {
      setAviso(recusa);
      return;
    }
    const r = await pedir.mutateAsync(pedido).catch(() => null);
    if (r) {
      setParadas([paradaVazia(1, "coleta"), paradaVazia(2, "entrega")]);
      setVolumes("");
      setPesoKg("");
    }
  }

  return (
    <div className="container mx-auto space-y-6 py-6">
      <div>
        <h1 className="text-2xl font-semibold">Pedir corrida</h1>
        <p className="text-muted-foreground text-sm">
          A corrida vai para o Lalamove. O mesmo pedido enviado duas vezes nao vira duas corridas.
        </p>
      </div>

      {aviso && (
        <Alert variant="destructive">
          <AlertDescription>{aviso}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Dados da corrida</CardTitle>
          <CardDescription>
            O teto em reais e obrigatorio: e ele que impede o Lalamove de contratar por mais.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="tipo">Tipo</Label>
            <Select value={tipo} onValueChange={(v) => setTipo(v as TipoCorrida)}>
              <SelectTrigger id="tipo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIPOS_CORRIDA.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="veiculo">Veiculo (sem ele, a corrida precisa de conferencia)</Label>
            <Select
              value={veiculo || "nenhum"}
              onValueChange={(v) => setVeiculo(v === "nenhum" ? "" : (v as VeiculoCorrida))}
            >
              <SelectTrigger id="veiculo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="nenhum">Nao informar</SelectItem>
                {VEICULOS_CORRIDA.map((v) => (
                  <SelectItem key={v} value={v}>
                    {v}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="teto">Teto em reais</Label>
            <Input
              id="teto"
              type="number"
              min={1}
              step="0.01"
              value={valorMaximo}
              onChange={(e) => setValorMaximo(e.target.value)}
            />
            {acimaDoTeto && (
              <p className="text-xs text-amber-600">
                Acima de R$ {TETO_SEM_APROVACAO},00 a corrida vai para a fila de aprovacao antes de
                contratar.
              </p>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="volumes">Volumes</Label>
            <Input
              id="volumes"
              type="number"
              min={1}
              value={volumes}
              onChange={(e) => setVolumes(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="peso">Peso (kg)</Label>
            <Input
              id="peso"
              type="number"
              min={0.001}
              step="0.001"
              value={pesoKg}
              onChange={(e) => setPesoKg(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Paradas</CardTitle>
          <CardDescription>
            Na ordem do trajeto. A primeira e a coleta. Sem numero, grava S/N.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {paradas.map((p) => (
            <div key={p.ordem} className="space-y-3 rounded-lg border p-4">
              <div className="flex items-center justify-between">
                <span className="font-medium">
                  Parada {p.ordem} — {p.papel}
                </span>
                {paradas.length > 2 && (
                  <Button variant="ghost" size="sm" onClick={() => tirarParada(p.ordem)}>
                    Remover
                  </Button>
                )}
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1">
                  <Label>Local</Label>
                  <Input
                    value={p.local_nome}
                    onChange={(e) => alterarParada(p.ordem, "local_nome", e.target.value)}
                    placeholder="Empresa ou unidade"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Logradouro</Label>
                  <Input
                    value={p.logradouro}
                    onChange={(e) => alterarParada(p.ordem, "logradouro", e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Numero (sem numero: S/N)</Label>
                  <Input
                    value={p.numero}
                    onChange={(e) => alterarParada(p.ordem, "numero", e.target.value)}
                    placeholder="S/N"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Bairro</Label>
                  <Input
                    value={p.bairro}
                    onChange={(e) => alterarParada(p.ordem, "bairro", e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Cidade</Label>
                  <Input
                    value={p.cidade}
                    onChange={(e) => alterarParada(p.ordem, "cidade", e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>UF</Label>
                  <Input
                    maxLength={2}
                    value={p.uf}
                    onChange={(e) => alterarParada(p.ordem, "uf", e.target.value.toUpperCase())}
                  />
                </div>
                <div className="space-y-1">
                  <Label>CEP</Label>
                  <Input
                    value={p.cep}
                    onChange={(e) => alterarParada(p.ordem, "cep", e.target.value)}
                    placeholder="00000000"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Contato (primeiro nome)</Label>
                  <Input
                    value={p.contato_nome ?? ""}
                    onChange={(e) => alterarParada(p.ordem, "contato_nome", e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Telefone do local (so digitos, com DDD)</Label>
                  <Input
                    value={p.contato_telefone ?? ""}
                    onChange={(e) =>
                      alterarParada(p.ordem, "contato_telefone", e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="1100000000"
                  />
                </div>
              </div>
            </div>
          ))}

          <div className="flex gap-2">
            <Button variant="outline" onClick={acrescentarParada}>
              Acrescentar parada
            </Button>
            <Button onClick={enviar} disabled={pedir.isPending}>
              {pedir.isPending ? "Enviando..." : "Pedir corrida"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}