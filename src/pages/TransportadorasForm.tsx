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
            <Label>Razão Social *</Label>
            <Input
              value={form.razao_social}
              onChange={(e) =>
                setForm({ ...form, razao_social: e.target.value })
              }
            />
          </div>
          <div className="grid gap-2">
            <Label>Nome Fantasia *</Label>
            <Input
              value={form.nome_fantasia}
              onChange={(e) =>
                setForm({ ...form, nome_fantasia: e.target.value })
              }
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label>CNPJ</Label>
            <MaskedInput
              maskType="cnpj"
              value={form.cnpj}
              onChange={(e) => setForm({ ...form, cnpj: e.target.value })}
            />
          </div>
          <div className="grid gap-2">
            <Label>Contato Comercial</Label>
            <Input
              value={form.contato_comercial}
              onChange={(e) =>
                setForm({ ...form, contato_comercial: e.target.value })
              }
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label>Email Comercial</Label>
            <Input
              type="email"
              value={form.email_comercial}
              onChange={(e) =>
                setForm({ ...form, email_comercial: e.target.value })
              }
            />
          </div>
          <div className="grid gap-2">
            <Label>WhatsApp</Label>
            <MaskedInput
              maskType="phone"
              value={form.whatsapp_operacional}
              onChange={(e) =>
                setForm({ ...form, whatsapp_operacional: e.target.value })
              }
            />
          </div>
        </div>
        <div className="grid gap-2">
          <Label>URL Rastreamento</Label>
          <Input
            value={form.url_rastreamento}
            onChange={(e) =>
              setForm({ ...form, url_rastreamento: e.target.value })
            }
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label>Nota de desempenho (0 a 100)</Label>
            <Input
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
            <Label>Prazo médio (dias)</Label>
            <Input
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
        <div className="flex items-center gap-2">
          <Switch
            checked={form.homologada}
            onCheckedChange={(v) => setForm({ ...form, homologada: v })}
          />
          <Label>Homologada</Label>
        </div>
        <div className="flex items-center gap-2">
          <Switch
            checked={form.api_disponivel}
            onCheckedChange={(v) => setForm({ ...form, api_disponivel: v })}
          />
          <Label>Tem API própria de cotação</Label>
        </div>
        <p className="text-xs text-muted-foreground">
          Ligado, a cotação multicanal tenta a API desta transportadora;
          desligado, cai para WhatsApp ou e-mail.
        </p>
        <div className="grid gap-2">
          <Label>Observações</Label>
          <Textarea
            value={form.observacoes}
            onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
          />
        </div>
      </TabsContent>

      <TabsContent value="api" className="space-y-4">
        <div className="grid gap-2">
          <Label>Endpoint API</Label>
          <Input
            placeholder="https://api.transportadora.com/v1"
            value={form.credentials.endpoint}
            onChange={(e) =>
              setForm({
                ...form,
                credentials: { ...form.credentials, endpoint: e.target.value },
              })
            }
          />
        </div>
        <div className="grid gap-2">
          <Label>API Key / Token</Label>
          <Input
            type="password"
            value={form.credentials.api_key}
            onChange={(e) =>
              setForm({
                ...form,
                credentials: { ...form.credentials, api_key: e.target.value },
              })
            }
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="grid gap-2">
            <Label>Usuário API</Label>
            <Input
              value={form.credentials.api_user}
              onChange={(e) =>
                setForm({
                  ...form,
                  credentials: {
                    ...form.credentials,
                    api_user: e.target.value,
                  },
                })
              }
            />
          </div>
          <div className="grid gap-2">
            <Label>Senha API</Label>
            <Input
              type="password"
              value={form.credentials.api_password}
              onChange={(e) =>
                setForm({
                  ...form,
                  credentials: {
                    ...form.credentials,
                    api_password: e.target.value,
                  },
                })
              }
            />
          </div>
        </div>
      </TabsContent>

      <TabsContent value="automacao" className="space-y-4">
        <div className="grid gap-2">
          <Label>Canal de Cotação</Label>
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
            <SelectTrigger>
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
              <Label>URL do Portal</Label>
              <Input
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
              <Label>Usuário de Acesso</Label>
              <Input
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
              <Label>
                {form.non_api_config.type === "whatsapp"
                  ? "Número WhatsApp"
                  : "E-mail de Destino"}
              </Label>
              <Input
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
              <Label>Template de Mensagem</Label>
              <Textarea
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
          <Label>Estados Atendidos (UF)</Label>
          <div className="flex flex-wrap gap-2 p-2 border rounded-md max-h-32 overflow-y-auto">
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
          <Label>Cidades Específicas (Opcional)</Label>
          <Textarea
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
