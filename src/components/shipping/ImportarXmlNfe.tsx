import { useRef, useState } from "react";
import { FileText, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { assertGravou } from "@/lib/conflitoVersao";
import { lerXmlNfe, type DadosNfe } from "@/lib/xmlNfe";

/**
 * Etapa 182: o XML da NF-e preenche chave, valor, peso e volumes da entrega —
 * a operacao nao digita mais dado fiscal. O destinatario vem junto so para
 * conferencia: mudar o endereco da entrega exige decisao humana, entao o
 * componente compara e avisa, nunca sobrescreve.
 */
export function ImportarXmlNfe({
  entregaId,
  onAplicado,
}: {
  entregaId: string;
  onAplicado?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dados, setDados] = useState<DadosNfe | null>(null);
  const [salvando, setSalvando] = useState(false);

  const escolherArquivo = async (arquivo: File | null | undefined) => {
    if (!arquivo) return;
    const resultado = lerXmlNfe(await arquivo.text());
    if (!resultado.ok) {
      setDados(null);
      toast.error("XML da NF-e: " + resultado.erro);
      return;
    }
    setDados(resultado.dados);
  };

  const aplicar = async () => {
    if (!dados) return;
    setSalvando(true);
    try {
      const { error, count } = await supabase
        .from("entregas")
        .update(
          {
            chave_nfe: dados.chave,
            valor_nf: dados.valor_total,
            volumes: dados.volumes,
            peso_kg: dados.peso_bruto_kg,
            updated_at: new Date().toISOString(),
          },
          { count: "exact" },
        )
        .eq("id", entregaId);
      if (error) throw new Error(error.message);
      assertGravou(count, "Aplicar o XML da NF-e");
      toast.success("Dados da NF-e gravados na entrega.");
      setDados(null);
      onAplicado?.();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "erro desconhecido";
      toast.error("Nao foi possivel gravar a NF-e: " + msg);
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
        aria-label="Arquivo XML da NF-e"
        onChange={(e) => {
          // Reset pelo ref, nao por e.target.value: nao reescreve o valor do
          // arquivo de volta no DOM (sink de js/xss-through-dom, CodeQL #26).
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
        Importar XML da NF-e
      </Button>

      {dados && (
        <div className="space-y-2 text-xs">
          <p className="flex items-center gap-2 font-semibold">
            <FileText className="h-3.5 w-3.5" />
            NF {dados.numero ?? "?"}
            {dados.serie ? ` serie ${dados.serie}` : ""}
          </p>
          <p className="break-all text-muted-foreground">
            Chave {dados.chave}
          </p>
          <p className="text-muted-foreground">
            {dados.valor_total === null
              ? "Valor nao informado"
              : formatCurrency(dados.valor_total)}
            {dados.peso_bruto_kg === null
              ? ""
              : ` · ${dados.peso_bruto_kg} kg`}
            {dados.volumes === null ? "" : ` · ${dados.volumes} volumes`}
          </p>
          {dados.destinatario.nome && (
            <p className="text-muted-foreground">
              Destinatario: {dados.destinatario.nome}
              {dados.destinatario.cidade
                ? ` — ${dados.destinatario.cidade}/${dados.destinatario.uf ?? ""}`
                : ""}
            </p>
          )}
          <Button
            type="button"
            size="sm"
            className="w-full"
            onClick={() => void aplicar()}
            disabled={salvando}
          >
            {salvando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Aplicar na entrega
          </Button>
        </div>
      )}
    </div>
  );
}
