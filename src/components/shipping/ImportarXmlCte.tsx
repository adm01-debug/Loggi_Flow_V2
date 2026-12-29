import { useRef, useState } from "react";
import { AlertTriangle, FileCheck2, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { assertGravou } from "@/lib/conflitoVersao";
import {
  divergenciasCte,
  lerXmlCte,
  type DadosCte,
  type DivergenciaCte,
} from "@/lib/xmlCte";

/**
 * Etapa 185: o XML do CT-e grava numero, serie, chave e protocolo no envio da
 * transportadora e confere frete/peso contra a entrega. Divergencia nao
 * corrige nada sozinha — aparece para a operacao decidir, porque reajuste de
 * frete e combinado com a transportadora, nao inferido de um arquivo.
 */
export function ImportarXmlCte({
  entregaId,
  transportadoraId,
  entrega,
  onAplicado,
}: {
  entregaId: string;
  transportadoraId: string | null;
  entrega: { valor_frete: number | null; peso_kg: number | null };
  onAplicado?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dados, setDados] = useState<DadosCte | null>(null);
  const [divergencias, setDivergencias] = useState<DivergenciaCte[]>([]);
  const [salvando, setSalvando] = useState(false);

  const escolherArquivo = async (arquivo: File | null | undefined) => {
    if (!arquivo) return;
    const resultado = lerXmlCte(await arquivo.text());
    if (!resultado.ok) {
      setDados(null);
      setDivergencias([]);
      toast.error("XML do CT-e: " + resultado.erro);
      return;
    }
    setDados(resultado.dados);
    setDivergencias(divergenciasCte(resultado.dados, entrega));
  };

  const aplicar = async () => {
    if (!dados) return;
    if (!transportadoraId) {
      toast.error("A entrega nao tem transportadora — o CT-e precisa de uma.");
      return;
    }
    setSalvando(true);
    try {
      const { data: vigentes, error: erroVigente } = await supabase
        .from("envios_transportadora")
        .select("id")
        .eq("entrega_id", entregaId)
        .is("cancelado_em", null)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(1);
      if (erroVigente) throw new Error(erroVigente.message);

      const payload: Json = {
        origem: "xml_cte",
        cfop: dados.cfop,
        natureza: dados.natureza,
        emitido_em: dados.emitido_em,
        tomador: {
          tipo: dados.tomador.tipo,
          nome: dados.tomador.nome,
          documento: dados.tomador.documento,
        },
        valor_frete: dados.valor_frete,
        peso_kg: dados.peso_kg,
        chaves_nfe: dados.chaves_nfe,
      };

      const campos = {
        numero_cte: dados.numero,
        serie_cte: dados.serie,
        chave_cte: dados.chave,
        protocolo: dados.protocolo,
        updated_at: new Date().toISOString(),
        payload,
      };

      const vigente = vigentes?.[0];
      const { error, count } = vigente
        ? await supabase
            .from("envios_transportadora")
            .update(campos, { count: "exact" })
            .eq("id", vigente.id)
        : await supabase
            .from("envios_transportadora")
            .insert(
              {
                ...campos,
                entrega_id: entregaId,
                transportadora_id: transportadoraId,
              },
              { count: "exact" },
            );
      if (error) throw new Error(error.message);
      assertGravou(count, "Gravar o CT-e na entrega");
      toast.success(`CT-e ${dados.numero ?? dados.chave} gravado.`);
      setDados(null);
      setDivergencias([]);
      onAplicado?.();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "erro desconhecido";
      toast.error("Nao foi possivel gravar o CT-e: " + msg);
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="space-y-2 rounded-2xl border border-white/5 bg-sidebar-accent/20 p-3">
      <input
        ref={inputRef}
        type="file"
        accept=".xml,text/xml,application/xml"
        className="hidden"
        aria-label="Arquivo XML do CT-e"
        onChange={(e) => {
          // Reset pelo ref, nao por e.target.value: nao reescreve o valor do
          // arquivo de volta no DOM (sink de js/xss-through-dom, CodeQL #27).
          void escolherArquivo(e.currentTarget.files?.[0]);
          if (inputRef.current) inputRef.current.value = "";
        }}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full gap-2"
        onClick={() => inputRef.current?.click()}
      >
        <Upload className="h-4 w-4" />
        Importar XML do CT-e
      </Button>

      {dados && (
        <div className="space-y-2 text-xs">
          <p className="flex items-center gap-2 font-semibold">
            <FileCheck2 className="h-3.5 w-3.5" />
            CT-e {dados.numero ?? "?"}
            {dados.serie ? ` serie ${dados.serie}` : ""}
          </p>
          <p className="text-muted-foreground">
            {dados.emitente.nome ?? "Transportadora nao identificada"}
            {dados.valor_frete === null ? "" : ` · ${formatCurrency(dados.valor_frete)}`}
            {dados.peso_kg === null ? "" : ` · ${dados.peso_kg} kg`}
          </p>
          {divergencias.length > 0 && (
            <ul className="space-y-1 rounded-lg bg-amber-500/10 p-2 text-amber-200">
              {divergencias.map((d) => (
                <li key={d.campo} className="flex items-start gap-1.5">
                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                  <span>
                    {d.campo}: CT-e {d.noCte} · entrega {d.naEntrega}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Button
            type="button"
            size="sm"
            className="w-full"
            onClick={() => void aplicar()}
            disabled={salvando || !transportadoraId}
          >
            {salvando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Gravar CT-e na entrega
          </Button>
        </div>
      )}
    </div>
  );
}