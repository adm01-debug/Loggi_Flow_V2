// Seeders de catalogo (usuarios, clientes, fornecedores, transportadoras, coletas,
// entregas, ocorrencias). Separado de seed-database.ts (max-lines 400).
import {
  garantirUsuario,
  inserirFaltantes,
  upsertRows,
  type Row,
} from "./seed-infra";
import {
  CIDADES_BRASIL,
  COMPANY_FANTASIAS,
  COMPANY_RAZOES,
  DAYS_AGO,
  DAYS_AHEAD,
  REAL_NAMES,
  STATUS_ENVIO,
  fakeCNPJ,
  fakePhone,
  pick,
} from "./seed-fixtures";

export async function seedProfilesAndUsers(): Promise<string> {
  console.log("\n📋 profiles + user_roles + user_levels");
  // Reaproveita o admin@loggiflow se já existir; senão cria um admin fake.
  // Buscar por email evita anexar o perfil admin ao primeiro usuário da lista
  // (que pode ser um usuário comum em re-execuções do seed).
  const adminId = await garantirUsuario("admin@loggiflow.com.br", "Admin Demo");

  const profiles: Row[] = [
    {
      id: adminId,
      email: "admin@loggiflow.com.br",
      full_name: "Admin Demo",
      cargo: "Administrador",
    },
  ];
  const roles: Row[] = [{ user_id: adminId, role: "admin" }];
  const levels: Row[] = [];

  // Cria 3 usuários adicionais para popular user_levels/achievements
  for (let i = 0; i < 3; i++) {
    const email = `user${i + 1}@loggiflow.com.br`;
    const userId = await garantirUsuario(email, REAL_NAMES[i]);
    profiles.push({
      id: userId,
      email,
      full_name: REAL_NAMES[i],
      cargo: "Operador",
    });
    roles.push({ user_id: userId, role: "user" });
    levels.push({
      user_id: userId,
      current_xp: 250 + i * 100,
      total_xp: 500 + i * 200,
      level: 2 + i,
      coins: 150 + i * 50,
      streak_days: 3 + i,
    });
  }

  await upsertRows("profiles", "id", profiles);
  await upsertRows("user_roles", "user_id,role", roles);
  await upsertRows("user_levels", "user_id", levels);

  return adminId;
}

export async function seedClientes(): Promise<string[]> {
  console.log("\n📋 clientes");
  const rows = COMPANY_RAZOES.slice(0, 10).map((razao, i) => {
    const [cidade, estado] = pick(CIDADES_BRASIL);
    return {
      razao_social: razao,
      nome_fantasia: COMPANY_FANTASIAS[i],
      cnpj: fakeCNPJ(1, i + 1),
      contato_nome: pick(REAL_NAMES),
      contato_email: `contato@${COMPANY_FANTASIAS[i].toLowerCase().replace(/\s+/g, "")}.com.br`,
      contato_telefone: fakePhone(),
      endereco_completo: `Av. ${pick(REAL_NAMES).split(" ")[1]}, ${100 + i * 10}`,
      cidade,
      estado,
      cep: `${10000 + i * 1000}-${100 + i * 10}`,
      horario_entrega: "08:00 - 18:00",
    };
  });
  return await inserirFaltantes("clientes", ["cnpj"], rows);
}

export async function seedFornecedores(): Promise<string[]> {
  console.log("\n📋 fornecedores");
  const rows = COMPANY_RAZOES.slice(2, 12).map((razao, i) => {
    const [cidade, estado] = pick(CIDADES_BRASIL);
    return {
      razao_social: razao,
      nome_fantasia: `${COMPANY_FANTASIAS[(i + 4) % 12]} Supply`,
      cnpj: fakeCNPJ(2, i + 1),
      contato_nome: pick(REAL_NAMES),
      contato_email: `compras@${COMPANY_FANTASIAS[(i + 4) % 12].toLowerCase()}.com.br`,
      contato_telefone: fakePhone(),
      endereco_completo: `Rua das Indústrias, ${200 + i * 15}`,
      cidade,
      estado,
      cep: `${20000 + i * 1000}-${200 + i * 10}`,
    };
  });
  return await inserirFaltantes("fornecedores", ["cnpj"], rows);
}

export async function seedTransportadoras(): Promise<string[]> {
  console.log("\n📋 transportadoras");
  const transportadoras = [
    {
      razao_social: "Transportes Rápido Sul",
      nome_fantasia: "Rápido Sul",
      cnpj: fakeCNPJ(3, 1),
      email_comercial: "contato@rapidosul.com.br",
      contato_comercial: "(11) 99999-0001",
      prazo_medio_dias: 3,
    },
    {
      razao_social: "Expresso Nacional",
      nome_fantasia: "Expresso Nacional",
      cnpj: fakeCNPJ(3, 2),
      email_comercial: "vendas@expressonacional.com.br",
      contato_comercial: "(21) 99999-0002",
      prazo_medio_dias: 2,
    },
    {
      razao_social: "Loggi Própria",
      nome_fantasia: "Loggi",
      cnpj: fakeCNPJ(3, 3),
      email_comercial: "operacoes@loggi.com",
      contato_comercial: "(11) 99999-0003",
      prazo_medio_dias: 4,
    },
    {
      razao_social: "TransCargo Brasil",
      nome_fantasia: "TransCargo",
      cnpj: fakeCNPJ(3, 4),
      email_comercial: "contato@transcargo.com.br",
      contato_comercial: "(31) 99999-0004",
      prazo_medio_dias: 3,
    },
    {
      razao_social: "Veloz Express",
      nome_fantasia: "Veloz Express",
      cnpj: fakeCNPJ(3, 5),
      email_comercial: "vendas@velozexpress.com.br",
      contato_comercial: "(41) 99999-0005",
      prazo_medio_dias: 1,
    },
    {
      razao_social: "Atlas Cargas",
      nome_fantasia: "Atlas",
      cnpj: fakeCNPJ(3, 6),
      email_comercial: "contato@atlaslog.com.br",
      contato_comercial: "(51) 99999-0006",
      prazo_medio_dias: 5,
    },
    {
      razao_social: "Polar Log",
      nome_fantasia: "Polar Log",
      cnpj: fakeCNPJ(3, 7),
      email_comercial: "operacional@polarlog.com.br",
      contato_comercial: "(61) 99999-0007",
      prazo_medio_dias: 3,
    },
    {
      razao_social: "Rota Certa",
      nome_fantasia: "Rota Certa",
      cnpj: fakeCNPJ(3, 8),
      email_comercial: "contato@rotacerta.com.br",
      contato_comercial: "(71) 99999-0008",
      prazo_medio_dias: 4,
    },
  ];
  return await inserirFaltantes("transportadoras", ["cnpj"], transportadoras);
}

export async function seedColetas(fornecedorIds: string[]): Promise<string[]> {
  console.log("\n📋 coletas");
  const STATUS_COLETA = [
    "aguardando_liberacao",
    "solicitada",
    "em_transito",
    "chegou_expedicao",
    "conferencia_ok",
    "divergencia",
    "finalizada",
  ] as const;
  const rows = Array.from({ length: 12 }, (_, i) => ({
    numero_coleta: `SEED-COL-${String(i + 1).padStart(3, "0")}`,
    fornecedor_id: fornecedorIds[i % fornecedorIds.length],
    data_prevista_coleta: DAYS_AGO((i % 7) - 2),
    endereco_coleta: `Av. Principal, ${100 + i * 10}, São Paulo, SP`,
    status: STATUS_COLETA[i % STATUS_COLETA.length],
    qtd_volumes: 1 + (i % 5),
    peso_estimado_kg: 5 + i * 2.5,
    observacoes: i % 3 === 0 ? "Carga frágil" : null,
  }));
  return await inserirFaltantes("coletas", ["numero_coleta"], rows);
}

export async function seedEntregas(
  clienteIds: string[],
  transportadoraIds: string[],
): Promise<string[]> {
  console.log("\n📋 entregas");
  const rows = Array.from({ length: 15 }, (_, i) => ({
    numero_entrega: `SEED-ENT-${String(i + 1).padStart(3, "0")}`,
    cliente_id: clienteIds[i % clienteIds.length],
    transportadora_id: transportadoraIds[i % transportadoraIds.length],
    codigo_rastreamento: `BRSEED${String(i + 1).padStart(7, "0")}`,
    status: STATUS_ENVIO[i % STATUS_ENVIO.length],
    data_despacho: DAYS_AGO(i % 14),
    previsao_entrega: DAYS_AHEAD((i % 7) + 1),
    data_entrega_efetiva: i < 5 ? DAYS_AGO(i) : null,
    endereco_entrega: `Rua ${pick(REAL_NAMES).split(" ")[1]}, ${50 + i * 7}, São Paulo, SP`,
    valor_frete: 25 + i * 8.5,
  }));
  return await inserirFaltantes("entregas", ["numero_entrega"], rows);
}

export async function seedOcorrencias(entregaIds: string[]): Promise<void> {
  console.log("\n📋 ocorrencias");
  const tipos = [
    "avaria",
    "atraso",
    "extravio",
    "endereco_incorreto",
    "ausente",
    "recusa",
  ] as const;
  const rows = entregaIds.slice(0, 8).map((entregaId, i) => ({
    entrega_id: entregaId,
    tipo_ocorrencia: tipos[i % tipos.length],
    descricao: `Ocorrência ${tipos[i % tipos.length]} registrada automaticamente`,
    resolvida: i % 3 === 0,
    acao_tomada: i % 3 === 0 ? "Ação corretiva tomada" : null,
  }));
  await inserirFaltantes(
    "ocorrencias",
    ["entrega_id", "tipo_ocorrencia"],
    rows,
  );
}

export async function seedCotacoes(
  entregaIds: string[],
  transportadoraIds: string[],
): Promise<void> {
  console.log("\n📋 cotacoes_frete");
  const rows = Array.from({ length: 10 }, (_, i) => ({
    entrega_id: entregaIds[i % entregaIds.length],
    transportadora_id: transportadoraIds[i % transportadoraIds.length],
    valor: 30 + i * 12,
    prazo_dias: 1 + (i % 5),
    observacoes: i % 2 === 0 ? "Frete competitivo" : null,
  }));
  await inserirFaltantes(
    "cotacoes_frete",
    ["entrega_id", "transportadora_id"],
    rows,
  );
}
