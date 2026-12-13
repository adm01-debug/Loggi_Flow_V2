import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Lock, Copy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type AcaoCriptografia = "encrypt" | "decrypt";

/**
 * `secure-store` (AES-GCM, FIELD_ENCRYPTION_KEY) existe desde a etapa P11
 * para cifrar/decifrar PII sob demanda e nenhuma tela o chamava — a
 * capacidade ficava restrita a testes e documentação de API.
 */
export function SecureStorePanel() {
  const [acao, setAcao] = useState<AcaoCriptografia>("encrypt");
  const [valor, setValor] = useState("");
  const [resultado, setResultado] = useState("");
  const [enviando, setEnviando] = useState(false);

  const executar = async () => {
    if (!valor.trim()) {
      toast.error("Informe um valor");
      return;
    }
    setEnviando(true);
    setResultado("");
    try {
      const { data, error } = await supabase.functions.invoke("secure-store", {
        body: { action: acao, value: valor },
      });
      if (error) throw error;
      const saida =
        acao === "encrypt"
          ? (data as { ciphertext?: string })?.ciphertext
          : (data as { plaintext?: string })?.plaintext;
      if (!saida) throw new Error("Resposta sem resultado");
      setResultado(saida);
      toast.success(acao === "encrypt" ? "Valor cifrado" : "Valor decifrado");
    } catch (erro: unknown) {
      toast.error(
        "Falha na operação: " +
          (erro instanceof Error ? erro.message : String(erro)),
      );
    } finally {
      setEnviando(false);
    }
  };

  const copiar = () => {
    void navigator.clipboard
      ?.writeText(resultado)
      .then(() => toast.success("Resultado copiado"));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Lock className="h-5 w-5" /> Criptografia de PII
        </CardTitle>
        <CardDescription>
          Cifra ou decifra um valor avulso com a chave de criptografia do
          sistema (AES-GCM). Uso administrativo pontual — nada aqui é salvo.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-3 items-end flex-wrap">
          <div className="space-y-1">
            <label className="text-xs text-muted-foreground uppercase font-bold">
              Ação
            </label>
            <Select
              value={acao}
              onValueChange={(v) => setAcao(v as AcaoCriptografia)}
            >
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="encrypt">Cifrar</SelectItem>
                <SelectItem value="decrypt">Decifrar</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button onClick={executar} disabled={enviando}>
            {enviando && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Executar
          </Button>
        </div>

        <div className="space-y-1">
          <label className="text-xs text-muted-foreground uppercase font-bold">
            {acao === "encrypt" ? "Texto plano" : "Texto cifrado"}
          </label>
          <Textarea
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            placeholder={
              acao === "encrypt"
                ? "Ex.: um CPF ou dado sensível"
                : "Cole aqui o valor cifrado"
            }
            rows={3}
            maxLength={8192}
          />
        </div>

        {resultado && (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-xs text-muted-foreground uppercase font-bold">
                Resultado
              </label>
              <Button variant="ghost" size="sm" onClick={copiar}>
                <Copy className="h-3.5 w-3.5 mr-1.5" /> Copiar
              </Button>
            </div>
            <Textarea value={resultado} readOnly rows={3} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
