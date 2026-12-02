# Configuração de Integrações - Loggi Flow

## 📋 Visão Geral

Este documento descreve como configurar as integrações externas do sistema Loggi Flow.

---

## 🚚 Lalamove

### Obter Credenciais

1. Acesse [Lalamove Developer Portal](https://developers.lalamove.com/)
2. Crie uma conta de desenvolvedor
3. Obtenha as credenciais:
   - `API_KEY`: Chave de API
   - `API_SECRET`: Segredo para assinatura HMAC

### Configurar no Supabase

```bash
# Via Supabase CLI
supabase secrets set LALAMOVE_API_KEY=your_api_key
supabase secrets set LALAMOVE_API_SECRET=your_api_secret
# LALAMOVE_ENV nao e lida por nenhuma function (conferido em 2026-12-02).
# O ambiente e decidido no servidor: por padrao PRODUCAO. Para sandbox, fora do
# projeto oficial, use LALAMOVE_SANDBOX=true (ver _shared/lalamoveAmbiente.ts).
# A URL base, quando precisa mudar, e LALAMOVE_BASE_URL.
supabase secrets set LALAMOVE_BASE_URL=https://rest.lalamove.com
```

### Registrar Webhook

Configure o webhook no painel Lalamove para receber atualizações:

```
URL: https://[PROJECT_REF].supabase.co/functions/v1/lalamove-webhook
Method: POST
Events: ORDER_STATUS_CHANGED, DRIVER_LOCATION_UPDATED
```

---

## 🗺️ Mapbox

### Obter Token

1. Acesse [Mapbox](https://account.mapbox.com/)
2. Crie uma conta ou faça login
3. Vá em "Access Tokens"
4. Copie o token público ou crie um novo

### NÃO configure Mapbox (revisado em 2026-12-02)

Não existe mais token de mapa neste projeto. O token herdado do Lovable foi **revogado** e a edge function
`get-mapbox-token` foi **removida** (etapa 295 / achado S-08). Os mapas usam **MapLibre GL** com estilos
públicos sem token (`src/lib/mapStyles.ts`), e a geocodificação é OSM (Nominatim + Photon) com apoio do
ViaCEP, pela edge `geocode-address` — sem secret nenhum. Criar `MAPBOX_ACCESS_TOKEN` de novo só reintroduz
custo e um segredo para vazar. Ficha: `docs/pendencias/05-08-mapbox-mapas.md`.

---

## 🔐 Variáveis de Ambiente Necessárias

### Supabase Edge Functions

| Variável              | Descrição                                                                | Obrigatório             |
| --------------------- | ------------------------------------------------------------------------ | ----------------------- |
| `LALAMOVE_API_KEY`    | Chave API Lalamove                                                       | Sim (para rastreamento) |
| `LALAMOVE_API_SECRET` | Segredo Lalamove                                                         | Sim (para rastreamento) |
| `LALAMOVE_BASE_URL`   | URL base da API (default `https://rest.lalamove.com`)                    | Não                     |
| `LALAMOVE_SANDBOX`    | `true` liga o sandbox **fora** do projeto oficial `jvfhclubfpxrtrrazrgr` | Não (default: produção) |

> `LALAMOVE_ENV` e `MAPBOX_ACCESS_TOKEN` saíram desta lista em 2026-12-02 (ficha 01-23):
> a primeira nunca foi lida por nenhuma function; a segunda não existe mais — o token foi revogado e
> `get-mapbox-token` removida (etapa 295 / S-08). Os mapas usam MapLibre com estilos sem token
> (`src/lib/mapStyles.ts`).

### Como Verificar

```bash
# Listar secrets configurados
supabase secrets list

# Testar Edge Function (exemplo com uma que existe hoje)
curl -X POST 'https://[PROJECT_REF].supabase.co/functions/v1/geocode-address' \
  -H 'Authorization: Bearer [ANON_KEY]' \
  -H 'Content-Type: application/json' \
  -d '{"endereco":"Av Paulista 1000, Sao Paulo"}'
```

---

## 📡 Webhooks n8n — NÃO IMPLEMENTADO (revisado em 2026-12-02)

> **Nada abaixo existe no projeto.** `grep -rn n8n src supabase` acha apenas o cartão de status em
> `src/pages/Configuracoes.tsx` e a variável de exemplo `VITE_N8N_WEBHOOK_URL` (que nenhum código lê).
> Não há edge function, hook, tabela nem trigger de n8n, e a função `notify_n8n_webhook()` do exemplo
> **não existe no banco oficial**. O SQL abaixo é receita, não descrição: rodá-lo é DDL em produção.
> Implementar ou abandonar o n8n é decisão do dono — ficha `docs/pendencias/01-06-n8n-integration.md`.
>
> Para webhook de saída que **existe**, use `client_webhooks` + a edge `webhook-status`
> (ficha 06-02).

Para integrar com n8n, seria preciso configurar webhooks que disparam em eventos específicos:

### Eventos Disponíveis

| Evento             | Tabela        | Trigger                      |
| ------------------ | ------------- | ---------------------------- |
| Nova Coleta        | `coletas`     | INSERT                       |
| Coleta Atualizada  | `coletas`     | UPDATE                       |
| Nova Entrega       | `entregas`    | INSERT                       |
| Entrega Finalizada | `entregas`    | UPDATE (status = 'entregue') |
| Nova Ocorrência    | `ocorrencias` | INSERT                       |

### Exemplo de Trigger para n8n

```sql
-- Criar função para chamar webhook
CREATE OR REPLACE FUNCTION notify_n8n_webhook()
RETURNS trigger AS $$
DECLARE
  webhook_url TEXT := 'https://seu-n8n.com/webhook/loggi-flow';
BEGIN
  -- Enviar para n8n via pg_net (extensão Supabase)
  PERFORM net.http_post(
    url := webhook_url,
    body := jsonb_build_object(
      'table', TG_TABLE_NAME,
      'event', TG_OP,
      'old', OLD,
      'new', NEW
    )
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Aplicar em coletas
CREATE TRIGGER notify_n8n_coletas
AFTER INSERT OR UPDATE ON coletas
FOR EACH ROW EXECUTE FUNCTION notify_n8n_webhook();
```

---

## 🔗 Integração Bitrix24

### Webhook Principal

```
URL: https://promobrindes.bitrix24.com.br/rest/1/[WEBHOOK_CODE]/
```

### SPAs Relacionadas

| SPA       | EntityTypeId | Prefixo     |
| --------- | ------------ | ----------- |
| EXPEDIÇÃO | 1502         | UF_CRM_194_ |
| LALAMOVE  | 1690         | UF_CRM_276_ |

### Sincronização Recomendada

Configure no n8n:

1. Trigger: Supabase Database Change
2. HTTP Request: POST para Bitrix24 REST API
3. Mapeamento de campos conforme documentação SPA

---

## ✅ Checklist de Configuração

- [ ] Criar conta Lalamove Developer
- [ ] Obter API Key e Secret Lalamove
- [ ] Configurar secrets no Supabase
- [ ] Registrar webhook Lalamove
- [ ] Testar Edge Functions
- [ ] Configurar webhooks n8n (opcional)
- [ ] Configurar integração Bitrix24 (opcional)

---

## 🆘 Troubleshooting

### Erro "LALAMOVE_API_KEY not set"

```bash
supabase secrets set LALAMOVE_API_KEY=your_key
supabase functions deploy lalamove-tracking
```

### Mapas não carregam

Não há token envolvido (MapLibre + estilos públicos). Verifique nesta ordem:

1. `connect-src` da CSP no `index.html` libera o host do estilo (`npm run validate:csp`);
2. a resposta do estilo em `src/lib/mapStyles.ts` (um 403 do provedor derruba o mapa inteiro);
3. para endereço que não vira ponto no mapa, a edge `geocode-address` (OSM/ViaCEP), não o mapa.

### Webhooks não disparam

1. Verificar URL do webhook
2. Verificar se extensão `pg_net` está habilitada
3. Verificar logs do Supabase

---

_Última atualização: Dezembro 2024_
