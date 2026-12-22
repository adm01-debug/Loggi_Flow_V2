import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { MaskedInput } from "@/components/ui/MaskedInput";
import { UFS } from "@/lib/ufs";
import { FreightWebhooksTab } from "@/components/transportadoras/FreightWebhooks";
import { NormalizationMapping } from "@/components/transportadoras/NormalizationMapping";
import type { FormState, NonApiChannel } from "./TransportadorasForm.schema";
import { HomologacaoField } from "./TransportadorasHomologacaoField";

type FormFieldsProps = {
  form: FormState;
  setForm: (valor: FormState | ((anterior: FormState) => FormState)) => void;
  selected: { id: string } | null;
};
export function FormFields({ form, setForm, selected }: FormFieldsProps) {
  return (
    <Tabs defaultValue="geral" className="w-full">
      <TabsList className="grid w-full grid-cols-6 mb-4">
        <TabsTrigger value="geral">Geral</TabsTrigger>
        <TabsTrigger value="api">API</TabsTrigger>
        <TabsTrigger value="automacao">Automação</TabsTrigger>
        <TabsTrigger value="mapeamento">Integração</TabsTrigger>
        <TabsTrigger value="cobertura">Cobertura</TabsTrigger>
        <TabsTrigger value="webhooks">Webhooks</TabsTrigger>
      </TabsList>

      <TabsContent value="geral" className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label htmlFor="transp-razao-social">Razão Social *</Label>
            <Input id="transp-razao-social"
              value={form.razao_social}
              onChange={(e) =>
                setForm({ ...form, razao_social: e.target.value })
              }
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="transp-nome-fantasia">Nome Fantasia *</Label>
            <Input id="transp-nome-fantasia"
              value={form.nome_fantasia}
              onChange={(e) =>
                setForm({ ...form, nome_fantasia: e.target.value })
              }
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label htmlFor="transp-cnpj">CNPJ</Label>
            <MaskedInput id="transp-cnpj"
              maskType="cnpj"
              value={form.cnpj}
              onChange={(e) => setForm({ ...form, cnpj: e.target.value })}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="transp-contato">Contato Comercial</Label>
            <Input id="transp-contato"
              value={form.contato_comercial}
              onChange={(e) =>
                setForm({ ...form, contato_comercial: e.target.value })
              }
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label htmlFor="transp-email">Email Comercial</Label>
            <Input id="transp-email"
              type="email"
              value={form.email_comercial}
              onChange={(e) =>
                setForm({ ...form, email_comercial: e.target.value })
              }
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="transp-whatsapp">WhatsApp</Label>
            <MaskedInput id="transp-whatsapp"
              maskType="phone"
              value={form.whatsapp_operacional}
              onChange={(e) =>
                setForm({ ...form, whatsapp_operacional: e.target.value })
              }
            />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="transp-url-rastreamento">URL Rastreamento</Label>
          <Input id="transp-url-rastreamento"
            value={form.url_rastreamento}
            onChange={(e) =>
              setForm({ ...form, url_rastreamento: e.target.value })
            }
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label htmlFor="transp-score">Nota de desempenho (0 a 100)</Label>
            <Input id="transp-score"
              type="number"
              min={0}
              max={100}
              value={form.score_performance}
              onChange={(e) =>
                setForm({ ...form, score_performance: e.target.value })
              }
            />
            <p className="text-xs text-muted-foreground">
              Usada na recomendação automática enquanto esta transportadora não
              tiver histórico de entregas. Em branco, vale o padrão do sistema.
            </p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="transp-prazo-medio">Prazo médio (dias)</Label>
            <Input id="transp-prazo-medio"
              type="number"
              min={0}
              value={form.prazo_medio_dias}
              onChange={(e) =>
                setForm({ ...form, prazo_medio_dias: e.target.value })
              }
            />
            <p className="text-xs text-muted-foreground">
              Entra na nota de prazo e no corte de SLA: prazo acima do limite da
              regra tira a transportadora da recomendação.
            </p>
          </div>
        </div>
        <HomologacaoField form={form} setForm={setForm} />
        <div className="flex items-center gap-2">
          <Switch
            id="transp-api-propria"
            checked={form.api_disponivel}
            onCheckedChange={(v) => setForm({ ...form, api_disponivel: v })}
          />
          <Label htmlFor="transp-api-propria">Tem API própria de cotação</Label>
        </div>
        <p className="text-xs text-muted-foreground">
          Ligado, a cotação multicanal tenta a API desta transportadora;
          desligado, cai para WhatsApp ou e-mail.
        </p>
        <div className="grid gap-2">
          <Label htmlFor="transp-observacoes">Observações</Label>
          <Textarea
            id="transp-observacoes"
            value={form.observacoes}
            onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
          />
        </div>
      </TabsContent>

      <TabsContent value="api" className="space-y-4">
        <p className="text-sm text-muted-foreground">
          As credenciais de API ficam nos segredos das Edge Functions, nunca
          neste cadastro: a tela lê apenas "configurado" ou "não
          configurado" (etapa 031). O teste de conexão fica em Integrações
          de Transportadoras.
        </p>
      </TabsContent>
      <TabsContent value="automacao" className="space-y-4">
        <div className="grid gap-2">
          <Label htmlFor="transp-canal-cotacao">Canal de Cotação</Label>
          <Select
            value={form.non_api_config.type}
            onValueChange={(v: string) =>
              setForm({
                ...form,
                non_api_config: {
                  ...form.non_api_config,
                  type: v as NonApiChannel,
                },
              })
            }
          >
            <SelectTrigger id="transp-canal-cotacao">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="whatsapp">WhatsApp Business</SelectItem>
              <SelectItem value="email">E-mail Corporativo</SelectItem>
              <SelectItem value="portal">Portal Web (Login)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {form.non_api_config.type === "portal" ? (
          <>
            <div className="grid gap-2">
              <Label htmlFor="transp-portal-url">URL do Portal</Label>
              <Input id="transp-portal-url"
                value={form.non_api_config.portal_url}
                onChange={(e) =>
                  setForm({
                    ...form,
                    non_api_config: {
                      ...form.non_api_config,
                      portal_url: e.target.value,
                    },
                  })
                }
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="transp-portal-user">Usuário de Acesso</Label>
              <Input id="transp-portal-user"
                value={form.non_api_config.portal_user}
                onChange={(e) =>
                  setForm({
                    ...form,
                    non_api_config: {
                      ...form.non_api_config,
                      portal_user: e.target.value,
                    },
                  })
                }
              />
            </div>
          </>
        ) : (
          <>
            <div className="grid gap-2">
              <Label htmlFor="transp-destinatario">
                {form.non_api_config.type === "whatsapp"
                  ? "Número WhatsApp"
                  : "E-mail de Destino"}
              </Label>
              <Input id="transp-destinatario"
                value={form.non_api_config.recipient}
                onChange={(e) =>
                  setForm({
                    ...form,
                    non_api_config: {
                      ...form.non_api_config,
                      recipient: e.target.value,
                    },
                  })
                }
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="transp-template">Template de Mensagem</Label>
              <Textarea id="transp-template"
                placeholder="Olá, gostaria de cotar um frete..."
                value={form.non_api_config.template}
                onChange={(e) =>
                  setForm({
                    ...form,
                    non_api_config: {
                      ...form.non_api_config,
                      template: e.target.value,
                    },
                  })
                }
              />
            </div>
          </>
        )}
      </TabsContent>
      <TabsContent value="mapeamento" className="space-y-4">
        <NormalizationMapping
          carrierId={selected?.id || "new"}
          initialConfig={form.non_api_config?.normalization}
          onSave={(normConfig) =>
            setForm({
              ...form,
              non_api_config: {
                ...form.non_api_config,
                normalization: normConfig,
              },
            })
          }
        />
      </TabsContent>

      <TabsContent value="cobertura" className="space-y-4">
        <div className="grid gap-2">
          <Label id="transp-estados-label">Estados Atendidos (UF)</Label>
          <div
            role="group"
            aria-labelledby="transp-estados-label"
            className="flex flex-wrap gap-2 p-2 border rounded-md max-h-32 overflow-y-auto"
          >
            {UFS.map((uf) => (
              <div
                key={uf}
                className="flex items-center gap-1 bg-secondary/50 px-2 py-1 rounded"
              >
                <Checkbox
                  checked={form.coverage_details.states.includes(uf)}
                  onCheckedChange={(checked) => {
                    const states = checked
                      ? [...form.coverage_details.states, uf]
                      : form.coverage_details.states.filter(
                          (s: string) => s !== uf,
                        );
                    setForm({
                      ...form,
                      coverage_details: { ...form.coverage_details, states },
                    });
                  }}
                />
                <span className="text-xs">{uf}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="transp-cidades">Cidades Específicas (Opcional)</Label>
          <Textarea id="transp-cidades"
            placeholder="Ex: São Paulo, Rio de Janeiro, Curitiba..."
            value={form.coverage_details.cities.join(", ")}
            onChange={(e) =>
              setForm({
                ...form,
                coverage_details: {
                  ...form.coverage_details,
                  cities: e.target.value
                    .split(",")
                    .map((c) => c.trim())
                    .filter((c) => c),
                },
              })
            }
          />
        </div>
      </TabsContent>

      <TabsContent value="webhooks" className="space-y-4">
        <FreightWebhooksTab transportadoraId={selected?.id} />
      </TabsContent>
    </Tabs>
  );
}
