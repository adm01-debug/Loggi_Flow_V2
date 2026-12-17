# ⚠️ ILUSTRATIVO — NÃO É INFRAESTRUTURA APLICADA (revisado em 2026-12-02)
#
# Este arquivo NUNCA foi aplicado e não descreve o projeto real:
#   - nenhum workflow em .github/workflows/ cita terraform ou este arquivo;
#   - o recurso `lovable_project` abaixo não corresponde a nada hoje (o cutover
#     saiu do Lovable Cloud);
#   - o projeto oficial é o Supabase Cloud `jvfhclubfpxrtrrazrgr`
#     (supabase/config.toml:1) e o deploy do front é o Vercel `loggi-flow-v2`.
#
# A fonte de verdade do que existe no banco é o snapshot ao vivo em
# `origin/contexto:docs/contexto/supabase/`. Mantido só como esboço de referência;
# mudar infraestrutura por aqui não tem efeito nenhum.
# Ficha: docs/pendencias/01-24-diagramas-er-c4.md
#
# 🏗️ INFRASTRUCTURE AS CODE (esboço) — SUPABASE & LOVABLE

resource "supabase_project" "logiflow_prod" {
  name             = "LogiFlow Production"
  region           = "sa-east-1" # São Paulo
  organization_id  = var.supabase_org_id
  plan             = "pro"
}

resource "supabase_database_config" "prod_db" {
  project_id = supabase_project.logiflow_prod.id
  
  # Partitioning and performance settings
  statement_timeout = "60s"
  lock_timeout      = "10s"
}

resource "lovable_project" "logiflow" {
  name        = "LogiFlow"
  project_id  = var.lovable_project_id
  environment = "production"
  
  secrets = {
    BITRIX24_WEBHOOK_URL = var.bitrix_webhook
    LALAMOVE_API_KEY     = var.lalamove_key
    RODONAVES_API_TOKEN  = var.rodonaves_token
    UPSTASH_REDIS_URL    = var.redis_url
    SENTRY_DSN           = var.sentry_dsn
  }
}

# Network Security - CSP Headers
resource "supabase_auth_config" "auth" {
  project_id = supabase_project.logiflow_prod.id
  
  uri_allow_list = ["https://logiflow.app", "http://localhost:3000"]
  mfa_enabled    = true
}
