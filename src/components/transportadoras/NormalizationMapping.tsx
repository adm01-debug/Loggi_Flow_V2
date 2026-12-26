import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Wand2,
  Save,
  Hash,
  Calendar,
  MessageSquare,
  Play,
  Loader2,
} from "lucide-react";
import { formatCurrency, parseLocaleNumber } from "@/lib/formatters";
import { toast } from "sonner";
import { invokeEdge } from "@/lib/edgeClient";
import { log } from "@/utils/logSeguro";

export type NormalizationConfig = {
  price_pattern?: string;
  term_pattern?: string;
  fallback_strategy?: string;
  ai_prompt?: string;
};

// Local regex extraction for instant preview feedback (mirrors the edge function).
function extractWithRegex(
  text: string,
  config: NormalizationConfig,
): { price: number | null; days: number | null } {
  let price: number | null = null;
  let days: number | null = null;
  if (config.price_pattern) {
    const m = text.match(new RegExp(config.price_pattern, "i"));
    if (m && m[1]) price = parseLocaleNumber(m[1]);
  }
  if (config.term_pattern) {
    const m = text.match(new RegExp(config.term_pattern, "i"));
    if (m && m[1]) days = parseInt(m[1], 10);
  }
  return { price, days };
}

interface NormalizationMappingProps {
  carrierId: string;
  initialConfig?: NormalizationConfig;
  onSave: (config: NormalizationConfig) => void;
}

export function NormalizationMapping({
  carrierId,
  initialConfig,
  onSave,
}: NormalizationMappingProps) {
  const [isTesting, setIsTesting] = useState(false);
  const [testText, setTestText] = useState("");
  const [testResult, setTestResult] = useState<{
    price: number | null;
    days: number | null;
  } | null>(null);
  const [config, setConfig] = useState(
    initialConfig || {
      price_pattern: "valor|preço|R\\$\\s*(\\d+[,.]\\d+)",
      term_pattern: "prazo|dias|(\\d+)\\s*dias",
      fallback_strategy: "ai_extraction", // ai_extraction, regex, manual
      ai_prompt:
        "Extraia o valor do frete e o prazo de entrega deste texto em formato JSON: { 'price': number, 'days': number }",
    },
  );

  const handleTest = async () => {
    if (!testText) {
      toast.error("Insira um texto para testar");
      return;
    }

    setIsTesting(true);
    setTestResult(null);

    try {
      // First, try local regex simulation for instant feedback
      let { price, days } = extractWithRegex(testText, config);

      // If missing data and AI enabled, call the edge function
      if ((!price || !days) && config.fallback_strategy !== "regex") {
        const data = await invokeEdge("normalize-freight-response", {
          text: testText,
          transportadora_id: carrierId === "new" ? undefined : carrierId,
        });
        price = data.price;
        days = data.days;
      }

      setTestResult({ price, days });
      toast.success("Teste concluído!");
    } catch (error) {
      log.error("falha ao processar a resposta do teste", { error });
      toast.error("Erro ao processar resposta");
    } finally {
      setIsTesting(false);
    }
  };

  const handleSave = () => {
    onSave(config);
    toast.success("Mapeamento de resposta salvo!");
  };

  return (
    <Card className="border-none shadow-none bg-transparent">
      <CardHeader className="px-0 pt-0">
        <CardTitle className="text-lg flex items-center gap-2">
          <Wand2 className="w-5 h-5 text-primary" />
          Mapeamento Inteligente de Respostas
        </CardTitle>
      </CardHeader>
      <CardContent className="px-0 space-y-6">
        <div className="grid gap-4">
          <div className="space-y-2">
            <Label htmlFor="normalization-mapping-padrao-de-valor-regex">
              <Hash className="w-4 h-4 text-muted-foreground" />
              Padrão de Valor (Regex)
            </Label>
            <Input
              id="normalization-mapping-padrao-de-valor-regex"
              placeholder="Ex: R\$\s*(\d+[,.]\d+)"
              value={config.price_pattern}
              onChange={(e) =>
                setConfig({ ...config, price_pattern: e.target.value })
              }
            />
            <p className="text-xs text-muted-foreground">
              Expressão regular para identificar o preço na resposta.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="normalization-mapping-padrao-de-prazo-regex">
              <Calendar className="w-4 h-4 text-muted-foreground" />
              Padrão de Prazo (Regex)
            </Label>
            <Input
              id="normalization-mapping-padrao-de-prazo-regex"
              placeholder="Ex: (\d+)\s*dias"
              value={config.term_pattern}
              onChange={(e) =>
                setConfig({ ...config, term_pattern: e.target.value })
              }
            />
            <p className="text-xs text-muted-foreground">
              Expressão regular para identificar o prazo (em dias).
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="normalization-mapping-estrategia-de-extracao">
              <MessageSquare className="w-4 h-4 text-muted-foreground" />
              Estratégia de Extração
            </Label>
            <Select
              value={config.fallback_strategy}
              onValueChange={(v) =>
                setConfig({ ...config, fallback_strategy: v })
              }
            >
              <SelectTrigger id="normalization-mapping-estrategia-de-extracao">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="regex">Somente Regex (Rápido)</SelectItem>
                <SelectItem value="ai_extraction">
                  Inteligência Artificial (Preciso)
                </SelectItem>
                <SelectItem value="hybrid">Híbrido (Regex → IA)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {config.fallback_strategy !== "regex" && (
            <div className="space-y-2 animate-in fade-in slide-in-from-top-1">
              <Label htmlFor="normalization-mapping-instrucoes-para-ia-prompt">
                Instruções para IA (Prompt)
              </Label>
              <Textarea
                id="normalization-mapping-instrucoes-para-ia-prompt"
                value={config.ai_prompt}
                onChange={(e) =>
                  setConfig({ ...config, ai_prompt: e.target.value })
                }
                className="h-24 text-sm"
              />
              <p className="text-xs text-muted-foreground">
                A IA usará estas instruções para normalizar respostas complexas
                de WhatsApp ou E-mail.
              </p>
            </div>
          )}
        </div>

        <div className="space-y-4 pt-4 border-t">
          <Label
            htmlFor="normalization-mapping-simular-resposta"
            className="text-sm font-semibold"
          >
            Simular Resposta (WhatsApp/Email)
          </Label>
          <div className="flex gap-2">
            <Textarea
              id="normalization-mapping-simular-resposta"
              placeholder="Cole aqui a resposta da transportadora para testar o mapeamento..."
              value={testText}
              onChange={(e) => setTestText(e.target.value)}
              className="text-xs h-20"
            />
            <Button
              aria-label="Testar mapeamento"
              size="icon"
              variant="outline"
              onClick={handleTest}
              disabled={isTesting}
              className="shrink-0 h-20"
            >
              {isTesting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
            </Button>
          </div>

          {testResult && (
            <div className="p-3 bg-muted/50 rounded-lg flex justify-around animate-in zoom-in-95">
              <div className="text-center">
                <p className="text-xs uppercase text-muted-foreground font-bold">
                  Valor
                </p>
                <p className="text-lg font-black text-primary">
                  {testResult.price ? formatCurrency(testResult.price) : "???"}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs uppercase text-muted-foreground font-bold">
                  Prazo
                </p>
                <p className="text-lg font-black text-primary">
                  {testResult.days ? `${testResult.days} dias` : "???"}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="pt-4 border-t">
          <Button onClick={handleSave} className="w-full gap-2">
            <Save className="w-4 h-4" /> Salvar Parametrização
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
