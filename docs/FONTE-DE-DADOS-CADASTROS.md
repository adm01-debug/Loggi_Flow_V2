# Fonte única de dados: cadastros de clientes, fornecedores, transportadoras e colaboradores

Medido em **06/12/2026** direto nos bancos de produção (REST + `information_schema`).
Nenhum número aqui é estimativa.

## Regra

| Domínio | Banco dono | Projeto Supabase | Tabela |
|---|---|---|---|
| Empresas (clientes, fornecedores, transportadoras) | **Singu V2** | `pgxfvjmuubtbowutlide` | `companies` + `contacts` |
| Produtos, variações, personalizações, preços | **Promo Gifts V4** | `doufsxqlfjyuvxuezpln` | `products`, `product_variants`, ... |
| Colaboradores e cargos | **Departamento Pessoal V3** | ver `AGENTS.md` do DP | ver `docs/` do DP |

Qualquer tela que precise desses dados lê do banco dono. **Não existe cópia local, nem cadastro paralelo, nem dado de exemplo** nesses domínios — mock ali é bug, não atalho.

## O modelo é sincronização, não cópia

A fonte é uma por domínio (Singu V2 para empresas/contatos, Promo Gifts V4 para produtos e personalização, Departamento Pessoal V3 para colaboradores). Quem precisa do dado **espelha** a fonte por rotina. Cópia manual, uma vez por tela, vira duas verdades sobre o mesmo fornecedor: o Singu muda o telefone, a cotação no Loggi continua ligando para o número velho. A regra vale para todo domínio e todo sistema consumidor, não só o Loggi.

Três regras que todo espelho precisa cumprir:

1. **Direção do dado.** Existe campo que vem da fonte e campo que só o consumidor tem. O espelho sobrescreve só o primeiro; o segundo nunca é tocado pela rotina. Se os dois lados têm o mesmo campo, a fonte ganha e a diferença é rejeitada no consumidor, não mesclada.
2. **Chave natural.** O registro só casa pela chave de negócio, nunca pela PK. Não casou → **exceção explícita** (relatório de divergência), jamais linha nova duplicada.
3. **Desativação, não exclusão.** Registro apagado na fonte é desativado no espelho (`deleted_at`). O histórico do consumidor não pode perder o que referenciava o registro.

O **mecanismo** (leitura REST da fonte, banco-a-banco ou rotina agendada) é decisão de arquitetura por integração: envolve chave de serviço da fonte, agenda e custo.

O mapa completo, com contagens de linhas e colunas relevantes por papel, está em `Singu_V2/docs/FONTE-DE-DADOS-PRODUTOS-E-CADASTROS.md`. Este documento registra apenas **o que o Loggi Flow precisa** e como o cadastro local se relaciona com a fonte.

## Empresas e contatos — Singu V2

Não são três cadastros. `companies` é uma tabela só, com três papéis booleanos:

| Papel | Filtro |
|---|---|
| Cliente | `companies.is_customer = true` |
| Fornecedor | `companies.is_supplier = true` (extensão 1:1 em `suppliers`) |
| Transportadora | `companies.is_carrier = true` (extensão 1:1 em `carriers`) |

Contatos: `contacts` não distingue papel; o vínculo é `contacts.company_id`, e o papel é o da empresa.
`clients` (legado) está vazia: não usar.

## O que existe hoje no Loggi Flow

O Loggi Flow tem cadastros **próprios**, com campos que a operação de entrega exige e que a fonte não tem:

| Tabela local | Colunas | Papel no Loggi |
|---|---|---|
| `clientes` | `razao_social`, `nome_fantasia`, `cnpj`, `endereco_completo`, `cep`, `cidade`, `estado`, `contato_nome`, `contato_email`, `contato_telefone`, `horario_entrega`, `restricoes_entrega`, `deleted_at` | destinatário do envio |
| `transportadoras` | ver `src/integrations/supabase/types.ts` | quem executa a entrega (cotação, coleta, rastreio) |
| `fornecedores` | ver `src/integrations/supabase/types.ts` | origem da mercadoria (coleta) |

Esses cadastros são **espelhos operacionais**, um por empresa que o Loggi atende na prática — não o universo de 57 mil empresas do Singu. A chave natural é o **CNPJ** (`companies.cnpj` do Singu ↔ `clientes.cnpj` do Loggi); é ela que a rotina de sincronização usa, e CNPJ divergente ou ausente é exceção reportada, não duplicata.

Amarração por PK não é possível: são dois bancos independentes, sem FK entre projetos.

Quais campos o espelho puxa da fonte e quais são só do Loggi:

| Vem do Singu (a rotina sobrescreve) | Só do Loggi (a rotina nunca toca) |
|---|---|
| `razao_social`, `nome_fantasia`, `cnpj`, `endereco_completo`, `cep`, `cidade`, `estado`, `contato_nome`, `contato_email`, `contato_telefone` | `horario_entrega`, `restricoes_entrega` |
| Transportadora: tipo, estados/cidades atendidos, prazos e tabela de frete (`carriers.*`) | Preferência operacional de qual transportadora usar por trecho |

## Produtos e personalização — Promo Gifts V4

## Produtos e personalização — Promo Gifts V4

Tudo que é **o que se entrega** e **como pode ser personalizado** vem do Promo Gifts (`doufsxqlfjyuvxuezpln`). O Loggi não mantém catálogo, nem descrição de produto, nem tabela de preço de gravação.

| O que | Tabela no Promo Gifts | Chave natural |
|---|---|---|
| Produto (ficha, dimensões, caixa, NCM/fiscal, cores, imagens, material) | `products` | `bitrix_product_id` / SKU |
| Variações e cores | `colors`, `color_swatches`, `combined_sizes` (dentro de `products`) e tabelas de variante | SKU do produto |
| Técnicas de personalização disponíveis | `personalization_techniques` (`code`, `name`) | `code` da técnica |
| Técnica aplicável a produto/local | `personalization_technique_mappings`, `product_component_location_techniques` | produto + técnica + local |
| Preço de personalização por faixa de quantidade | `product_customization_prices` (`min_qty[]`, `price[]`, `currency`, `handling_cost`, `max_stitches`, `table_code`) | produto + técnica + local |

Consequência prática: cotação de frete no Loggi usa **peso e dimensão de caixa** de `products` (`box_weight_kg`, `box_length_cm`, `box_width_cm`, `box_height_cm`), não um campo digitado no Loggi. Se o peso muda no Promo Gifts, a cotação do Loggi acompanha pela sincronização — nunca por ajuste manual nos dois lados.

## Colaboradores — Departamento Pessoal V3

Nomes e cargos de colaboradores da Promo Brindes vêm do banco do Departamento Pessoal. Nenhuma tela do Loggi Flow deve manter lista própria de funcionários; a lista usada (ex.: responsável por uma coleta) é espelho da fonte pela mesma regra de sincronização. Cargo e lotação também são do DP — o Loggi referencia, não reescreve.

## O que fazer ao criar uma tela nova

1. O dado existe no banco dono? Leia de lá (edge function ou rotina de sincronização). Não crie tabela local para o mesmo conceito.
2. Precisa de campo que só o consumidor usa (janela de entrega, restrição de acesso, prazo de coleta)? O campo fica no espelho local, amarrado pela chave natural, e a rotina nunca o sobrescreve.
3. Nunca popule tela com dado inventado em produção. Mock só em teste, e nomeado como teste.
4. Tela que edita campo da fonte **escreve na fonte**, não no espelho. Editar o espelho cria a segunda verdade que este documento existe para evitar.
