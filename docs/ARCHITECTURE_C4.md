# C4 Architecture Model - LogiFlow

## Level 1: System Context Diagram

```mermaid
graph TD
    User((Usuário LogiFlow))
    System[LogiFlow System]
    Supabase[Supabase Cloud jvfhclubfpxrtrrazrgr]
    Bitrix24[Bitrix24 CRM]
    Lalamove[Lalamove API]
    Rodonaves[Rodonaves API]
    MelhorEnvio[Melhor Envio API]
    WhatsApp[Evolution/A-Ticket WhatsApp]

    User -->|Gerencia Logística| System
    System -->|Persistência & Auth| Supabase
    System -->|Sincroniza Leads/Status| Bitrix24
    System -->|Solicita Entregas| Lalamove
    System -->|Rastreia Cargas| Rodonaves
    System -->|Gera Etiquetas| MelhorEnvio
    System -->|Notificações| WhatsApp
```

## Level 2: Container Diagram

```mermaid
graph TD
    subgraph Frontend [React Application]
        UI[UI Components]
        Hooks[Custom Hooks / Lógica]
        Services[API Services / Supabase Client]
    end

    subgraph Backend [Supabase Cloud jvfhclubfpxrtrrazrgr + Vercel loggi-flow-v2]
        EdgeFuncs[Edge Functions / Deno]
        DB[(PostgreSQL)]
        Storage[Storage / Buckets]
        Auth[Auth Service]
    end

    UI --> Hooks
    Hooks --> Services
    Services --> EdgeFuncs
    Services --> DB
    Services --> Auth
    EdgeFuncs --> DB
    EdgeFuncs --> ExternalAPIs[External APIs]
```

## Level 3: Component Diagram (Logistics Feature)

Não há hook ou service dedicados por feature — a página chama o cliente Supabase direto via
TanStack Query (`src/pages/KanbanEntregas.tsx`).

```mermaid
graph TD
    UI_Entregas[Page: KanbanEntregas]
    Query_Entregas["useQuery/useMutation (TanStack Query)"]
    Supabase_Client[Cliente Supabase]
    RLS_Policy{RLS Policies}
    DB_Table[(Table: entregas)]

    UI_Entregas --> Query_Entregas
    Query_Entregas --> Supabase_Client
    Supabase_Client --> RLS_Policy
    RLS_Policy --> DB_Table
```
