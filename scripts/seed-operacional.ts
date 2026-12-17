// Seeders operacionais (conciliacoes, notificacoes, catalogo de ocorrencias, auditoria).
// Separado de seed-database.ts (max-lines 400).
import { inserirFaltantes } from "./seed-infra";
import { DAYS_AGO, NOW } from "./seed-fixtures";

export async function seedConciliacoes(userId: string): Promise<void> {
  console.log("\n📋 conciliacoes");
  const TIPOS = [
    "faturas_entregas",
    "custos_previstos_realizados",
    "pagamentos_notas",
  ] as const;
  const STATUS_CONC = [
    "rascunho",
    "em_andamento",
    "concluida",
    "arquivada",
  ] as const;
  const rows = Array.from({ length: 8 }, (_, i) => ({
    tipo: TIPOS[i % TIPOS.length],
    nome: `Conciliação ${i + 1}`,
    descricao: `Período de conciliação ${i + 1}`,
    periodo_inicio: DAYS_AGO(30 - i * 3),
    periodo_fim: DAYS_AGO(i * 3),
    status: STATUS_CONC[i % STATUS_CONC.length],
    total_itens_importados: 10 + i * 2,
    total_itens_conciliados: 8 + i,
    total_divergencias: i,
    valor_total_importado: 5000 + i * 500,
    valor_total_sistema: 5000 + i * 480,
    diferenca_total: i * 20,
    created_by: userId,
  }));
  await inserirFaltantes("conciliacoes", ["nome"], rows);
}

export async function seedNotifications(userId: string): Promise<void> {
  console.log("\n📋 notifications");
  const rows = [
    {
      user_id: userId,
      title: "Nova coleta agendada",
      message: "Coleta #1234 agendada para hoje às 14h",
      type: "info",
      read: false,
    },
    {
      user_id: userId,
      title: "Entrega concluída",
      message: "Envio para São Paulo foi entregue",
      type: "success",
      read: false,
    },
    {
      user_id: userId,
      title: "Alerta de SLA",
      message: "1 envio próximo do vencimento de SLA",
      type: "warning",
      read: true,
    },
    {
      user_id: userId,
      title: "Conquista desbloqueada!",
      message: "Você desbloqueou 'Maratonista' +100 XP",
      type: "achievement",
      read: false,
    },
    {
      user_id: userId,
      title: "Custo acima do esperado",
      message: "Frete SP→RJ 15% acima da média",
      type: "warning",
      read: false,
    },
  ];
  await inserirFaltantes("notifications", ["user_id", "title"], rows);
}

export async function seedOcorrenciasCatalog(): Promise<void> {
  console.log("\n📋 ip_access_rules + geo_blocking_rules");
  await inserirFaltantes(
    "ip_access_rules",
    ["ip_pattern", "rule_type"],
    [
      {
        rule_type: "blacklist",
        ip_pattern: "0.0.0.0",
        is_active: false,
        description: "Placeholder",
      },
    ],
  );
  await inserirFaltantes(
    "geo_blocking_rules",
    ["country_code"],
    [
      {
        country_code: "BR",
        country_name: "Brasil",
        rule_type: "block",
        is_active: false,
        description: "Placeholder",
      },
    ],
  );
}

export async function seedAuditAndLogs(userId: string): Promise<void> {
  console.log("\n📋 audit_logs + system_heartbeat");
  const acoes = ["INSERT", "UPDATE", "DELETE"] as const;
  await inserirFaltantes(
    "audit_logs",
    ["record_id", "table_name"],
    Array.from({ length: 5 }, (_, i) => ({
      user_id: userId,
      action: acoes[i % acoes.length],
      table_name: "clientes",
      record_id: `seed-${i + 1}`,
      new_data: { source: "seed" },
    })),
  );
  await inserirFaltantes(
    "system_heartbeat",
    ["service_name"],
    [
      {
        service_name: "api",
        status: "operational",
        last_check: NOW(),
        version: "1.0.0",
        metadata: { env: "dev" },
      },
    ],
    "service_name",
  );
}
