/**
 * Etapa 199: o que as pessoas disseram sobre as telas, dentro do painel. Fecha
 * o ciclo: o comentario enviado pelo app aparece para quem cuida da interface.
 */
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MessageCircleQuestion } from "lucide-react";
import { useComentariosConfusao } from "./canalConfuso";

function corpoDoCard(
  carregando: boolean,
  comentarios: { id: string; criadoEm: string; rota: string; rotulo: string; comentario: string }[],
) {
  if (carregando) {
    return <p className="text-xs text-muted-foreground py-3">Carregando comentarios…</p>;
  }
  if (comentarios.length === 0) {
    return (
      <p className="text-xs text-muted-foreground py-3">
        Nenhum comentario ainda. O canal esta no canto de toda tela.
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {comentarios.map((item) => (
        <li key={item.id} className="rounded-md border border-border/60 p-2">
          <p className="text-xs font-medium">
            {item.rotulo || item.rota}{" "}
            <span className="text-muted-foreground font-normal">· {formatarData(item.criadoEm)}</span>
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">{item.comentario}</p>
        </li>
      ))}
    </ul>
  );
}

function formatarData(iso: string): string {
  const data = new Date(iso);
  return Number.isNaN(data.getTime())
    ? "-"
    : data.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

export function ComentariosConfusao() {
  const { comentarios, carregando } = useComentariosConfusao();

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          <MessageCircleQuestion className="h-4 w-4" />
          O que confundiu as pessoas
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Comentarios enviados pelo botao "Algo confuso?" dentro do app.
        </p>
      </CardHeader>
      <CardContent>
        {corpoDoCard(carregando, comentarios)}
      </CardContent>
    </Card>
  );
}
