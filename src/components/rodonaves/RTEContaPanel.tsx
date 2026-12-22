import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Landmark, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  CONTA_RTE_ESPERADA,
  divergenciasDaConta,
  precisaRevisao,
  resumoDaConta,
} from "@/lib/rodonaves/contaRte";
import type { SituacaoDaConta } from "@/lib/rodonaves/contaRte";

const CHAVE = "rte-conta-situacao";

function lerRegistro(): SituacaoDaConta {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return { rank: null, filial: null, statusComercial: null, atualizadoEm: null };
    const dados = JSON.parse(bruto) as Partial<SituacaoDaConta>;
    return {
      rank: dados.rank ?? null,
      filial: dados.filial ?? null,
      statusComercial: dados.statusComercial ?? null,
      atualizadoEm: dados.atualizadoEm ?? null,
    };
  } catch {
    return { rank: null, filial: null, statusComercial: null, atualizadoEm: null };
  }
}

/** Etapa 089: situacao da conta RTE registrada e revisada toda semana. */
export function RTEContaPanel() {
  const [situacao, setSituacao] = useState<SituacaoDaConta>(lerRegistro);
  const [form, setForm] = useState(() => {
    const registro = lerRegistro();
    return {
      rank: registro.rank ?? "",
      filial: registro.filial ?? "",
      statusComercial: registro.statusComercial ?? "",
    };
  });

  const avisos = divergenciasDaConta({
    rank: form.rank,
    filial: form.filial,
  });
  const revisaoVencida = precisaRevisao(situacao.atualizadoEm, new Date());

  const salvar = () => {
    const registro: SituacaoDaConta = {
      rank: form.rank.trim() || null,
      filial: form.filial.trim() || null,
      statusComercial: form.statusComercial.trim() || null,
      atualizadoEm: new Date().toISOString(),
    };
    localStorage.setItem(CHAVE, JSON.stringify(registro));
    setSituacao(registro);
    toast.success("Situação da conta registrada");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Landmark className="w-5 h-5 text-primary" />
        <h3 className="font-semibold">Conta na Rodonaves</h3>
        {revisaoVencida && <Badge variant="destructive">Revisar</Badge>}
      </div>

      <div className="rounded-lg border bg-muted/30 p-3 text-sm space-y-1">
        <div>
          <span className="text-muted-foreground">CNPJ do contrato:</span>{" "}
          <span className="font-mono">{CONTA_RTE_ESPERADA.cnpj}</span>
        </div>
        <div>
          <span className="text-muted-foreground">Filial esperada:</span>{" "}
          {CONTA_RTE_ESPERADA.filial}
        </div>
        <div>
          <span className="text-muted-foreground">Rank esperado:</span>{" "}
          {CONTA_RTE_ESPERADA.rank}
        </div>
        <div>
          <span className="text-muted-foreground">Cadastros vinculados:</span>{" "}
          companyId {CONTA_RTE_ESPERADA.companyIds.join(" e ")}
        </div>
        <div>
          <span className="text-muted-foreground">Último registro:</span>{" "}
          {situacao.atualizadoEm
            ? new Date(situacao.atualizadoEm).toLocaleDateString("pt-BR")
            : "nunca registrado"}
        </div>
        <p className="text-xs text-muted-foreground pt-1">{resumoDaConta(situacao)}</p>
      </div>

      {avisos.length > 0 && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm space-y-1">
          {avisos.map((aviso) => (
            <p key={aviso} className="text-destructive">
              {aviso}
            </p>
          ))}
        </div>
      )}

      <div className="grid sm:grid-cols-3 gap-3">
        <div className="space-y-1">
          <Label htmlFor="rte-conta-rank-atual">Rank atual</Label>
          <Input id="rte-conta-rank-atual"
            value={form.rank}
            onChange={(e) => setForm((p) => ({ ...p, rank: e.target.value }))}
            placeholder={CONTA_RTE_ESPERADA.rank}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="rte-conta-filial-atual">Filial atual</Label>
          <Input id="rte-conta-filial-atual"
            value={form.filial}
            onChange={(e) => setForm((p) => ({ ...p, filial: e.target.value }))}
            placeholder={CONTA_RTE_ESPERADA.filial}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="rte-conta-status-comercial">Status comercial</Label>
          <Input id="rte-conta-status-comercial"
            value={form.statusComercial}
            onChange={(e) =>
              setForm((p) => ({ ...p, statusComercial: e.target.value }))
            }
            placeholder="Ativo / Em análise"
          />
        </div>
      </div>

      <Button size="sm" onClick={salvar}>
        <RefreshCw className="w-4 h-4 mr-2" />
        Registrar situação de hoje
      </Button>
      <p className="text-xs text-muted-foreground">
        A RTE não publica rota de conta/rank neste contrato — o registro é do
        operador e o painel avisa quando o rank ou a filial saem do esperado e
        quando passam 7 dias sem revisar.
      </p>
    </div>
  );
}
