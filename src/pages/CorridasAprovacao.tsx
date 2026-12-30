/**
 * E284: fila das corridas acima de R$ 150.
 *
 * O dono aprovou a regra: acima do teto a corrida NAO sai sozinha. Antes desta
 * tela ela ficava presa para sempre, porque nao havia como liberar. Aqui o
 * gestor aprova (sobe o teto e a corrida sai) ou recusa (encerra sem publicar),
 * sempre com motivo — o banco grava quem e quando.
 */
import { useState } from "react";
import { useAuth } from "@/hooks/auth/useAuth";
import {
  useAprovarCorrida,
  useCorridasAguardandoAprovacao,
  useRecusarCorrida,
  type CorridaAguardando,
} from "@/hooks/useCorridasAprovacao";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

function reais(v: number | null | undefined) {
  if (v === null || v === undefined) return "—";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function quando(iso: string) {
  return new Date(iso).toLocaleString("pt-BR");
}

function ListaDeCorridas({
  corridas,
  podeDecidir,
  abrir,
}: {
  corridas: CorridaAguardando[];
  podeDecidir: boolean;
  abrir: (c: CorridaAguardando, m: "aprovar" | "recusar") => void;
}) {
  if (corridas.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          Nenhuma corrida esperando aprovação.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {corridas.map((c) => (
        <Card key={c.id}>
          <CardHeader className="pb-2">
            <CardTitle className="flex flex-wrap items-center gap-3 text-base">
              <span>{c.tipo}</span>
              <Badge variant="outline">{reais(c.valor_maximo)}</Badge>
              <span className="text-xs font-normal text-muted-foreground">
                pedida em {quando(c.solicitada_em)}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-muted-foreground">
              Corrida {c.loggi_corrida_id}
              {c.valor_declarado !== null
                ? ` · valor declarado ${reais(c.valor_declarado)}`
                : ""}
            </div>
            <div className="flex gap-2">
              <Button size="sm" disabled={!podeDecidir} onClick={() => abrir(c, "aprovar")}>
                Aprovar
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={!podeDecidir}
                onClick={() => abrir(c, "recusar")}
              >
                Recusar
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function CorridasAprovacao() {
  const { isAdmin, roles } = useAuth();
  // O servidor decide de verdade (pode_aprovar_corrida); aqui e so para nao
  // mostrar botao a quem nao vai conseguir aprovar de qualquer forma.
  const podeDecidir = isAdmin || roles.includes("gestor");
  const { data, isLoading, error } = useCorridasAguardandoAprovacao(true);
  const corridas = data ?? [];
  const aprovar = useAprovarCorrida();
  const recusar = useRecusarCorrida();

  const [emDecisao, setEmDecisao] = useState<CorridaAguardando | null>(null);
  const [modo, setModo] = useState<"aprovar" | "recusar">("aprovar");
  const [teto, setTeto] = useState("");
  const [motivo, setMotivo] = useState("");

  function abrir(c: CorridaAguardando, m: "aprovar" | "recusar") {
    setEmDecisao(c);
    setModo(m);
    setTeto(String(c.valor_maximo));
    setMotivo("");
  }

  function fechar() {
    setEmDecisao(null);
    setMotivo("");
  }

  async function confirmar() {
    if (!emDecisao || !podeConfirmar) return;
    if (modo === "aprovar") {
      await aprovar.mutateAsync({
        loggi_corrida_id: emDecisao.loggi_corrida_id,
        valor_maximo: tetoNumerico,
        motivo: motivo.trim(),
      });
    } else {
      await recusar.mutateAsync({
        loggi_corrida_id: emDecisao.loggi_corrida_id,
        motivo: motivo.trim(),
      });
    }
    fechar();
  }

  const tetoNumerico = Number(teto.replace(",", "."));
  const podeConfirmar =
    motivo.trim().length > 0 &&
    (modo === "recusar" || (Number.isFinite(tetoNumerico) && tetoNumerico > 0));

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Corridas aguardando aprovação</h1>
        <p className="text-sm text-muted-foreground">
          Corrida acima do teto não sai sozinha. Aprovada, vai para o Lalamove;
          recusada, encerra sem publicar. O sistema grava quem decidiu, quando e
          por quê.
        </p>
      </div>

      {!podeDecidir ? (
        <Alert>
          <AlertDescription>
            Só gestor ou administrador aprova corrida. Peça a liberação a quem
            responde pela Logística.
          </AlertDescription>
        </Alert>
      ) : null}

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : null}

      {!isLoading && error ? (
        <Alert variant="destructive">
          <AlertDescription>
            Não foi possível carregar a fila: {(error as Error).message}
          </AlertDescription>
        </Alert>
      ) : null}

      {!isLoading && !error ? (
        <ListaDeCorridas corridas={corridas} podeDecidir={podeDecidir} abrir={abrir} />
      ) : null}

      <Dialog open={emDecisao !== null} onOpenChange={(v) => !v && fechar()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {modo === "aprovar" ? "Aprovar corrida" : "Recusar corrida"}
            </DialogTitle>
            <DialogDescription>
              {modo === "aprovar"
                ? "Informe o teto liberado. A corrida sai para o Lalamove na hora."
                : "A corrida encerra sem ser enviada ao Lalamove."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {modo === "aprovar" ? (
              <div className="space-y-2">
                <Label htmlFor="teto">Teto aprovado (R$)</Label>
                <Input
                  id="teto"
                  inputMode="decimal"
                  value={teto}
                  onChange={(e) => setTeto(e.target.value)}
                />
                {emDecisao ? (
                  <p className="text-xs text-muted-foreground">
                    Teto atual: {reais(emDecisao.valor_maximo)}. Não é possível
                    aprovar abaixo disso.
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="motivo">Motivo</Label>
              <Textarea
                id="motivo"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder={
                  modo === "aprovar"
                    ? "Ex.: urgência de entrega aprovada pelo dono"
                    : "Ex.: valor acima do combinado com o cliente"
                }
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={fechar}>
              Cancelar
            </Button>
            <Button
              disabled={
                !podeConfirmar ||
                aprovar.isPending ||
                recusar.isPending
              }
              onClick={() => void confirmar()}
            >
              {modo === "aprovar" ? "Aprovar e enviar" : "Recusar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
