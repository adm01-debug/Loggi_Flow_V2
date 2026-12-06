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

Esses cadastros são **cópias operacionais**, uma por empresa que o Loggi atende na prática — não o universo de 57 mil empresas do Singu. A chave natural para amarrar os dois lados é o **CNPJ** (`companies.cnpj` do Singu ↔ `clientes.cnpj` do Loggi), e é ela que deve ser usada por qualquer sincronização futura.

Amarração por PK não é possível: são dois bancos independentes, sem FK entre projetos.

## Colaboradores — Departamento Pessoal V3

Nomes e cargos de colaboradores da Promo Brindes vêm do banco do Departamento Pessoal. Nenhuma tela do Loggi Flow deve manter lista própria de funcionários.

## O que fazer ao criar uma tela nova

1. O dado existe no banco dono? Leia de lá (edge function ou integração). Não crie tabela local para o mesmo conceito.
2. Precisa de campo que só a operação do Loggi usa (janela de entrega, restrição de acesso, prazo de coleta)? O campo fica no cadastro local, amarrado pelo CNPJ.
3. Nunca popule tela com dado inventado em produção. Mock só em teste, e nomeado como teste.
