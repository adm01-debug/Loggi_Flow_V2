# O que falta no sistema (14/12)

**1.330 itens abertos. 239 dependem de decisão, credencial, contrato ou aprovação do dono.**
Lista completa, um item por linha, com evidência `arquivo:linha` e o que falta: [`itens.csv`](itens.csv).
Arquivos órfãos de `src/`: [`orfaos.csv`](orfaos.csv). Números brutos: [`resumo.json`](resumo.json).

Base:
- Auditoria exaustiva de 2026-12-05 (`ac9d6bb`, anexos em `../2026-12-05_auditoria_exaustiva/`).
- 385 commits até `b71d7af` (14/12), cruzados item a item com essa auditoria.
- Banco de produção reconferido ao vivo em 14/12, só leitura.
- Varredura de órfãos na `main` em `bf0caf7`.

Gerado por `node scripts/auditoria/consolidar-itens.mjs` (ver `scripts/auditoria/README.md`).

## Por tipo

| Situação | Itens |
|---|---|
| Planejado e nunca iniciado | 376 |
| Existe, mas falta ligar ou completar | 354 |
| Implementado com falha | 326 |
| Parado ou bloqueado (contrato, conta, custo ou decisão) | 136 |
| Iniciado e abandonado | 59 |
| Bitrix24 (descomissionar) | 39 |
| Não verificável daqui | 33 |
| Regressão: entrou depois de 05/12 | 7 |
| **Total aberto** | **1.330** |

Fechados no levantamento: 448. São 243 já implementados em 05/12, 190 resolvidos pelos commits de 05/12 a 14/12 e 15 obsoletos.

## Por área

| Área | Itens abertos | Dependem do dono |
|---|---|---|
| Transportadoras e integrações (Rodonaves, Lalamove, Melhor Envio, Braspress, Total Express, Correios) | 350 | 76 |
| Infra, CI, testes e deploy | 335 | 43 |
| Segurança, LGPD e acesso | 145 | 24 |
| Mapas e geolocalização | 115 | 46 |
| Telas e UX | 100 | 6 |
| Operação: entregas, coletas, cotação e financeiro | 79 | 14 |
| Dados e banco | 48 | 4 |
| Bitrix24 (descomissionar) | 47 | 11 |
| Outros | 40 | 7 |
| Painéis, IA e indicadores | 31 | 2 |
| Notificações | 19 | 3 |
| Documentação e código morto | 13 | 2 |
| Gamificação | 8 | 1 |

### Tipo × área (itens abertos)

| Área | Com falha | Não verificável | Falta ligar/completar | Bitrix24 | Abandonado | Bloqueado | Nunca iniciado | Regressão | Total |
|---|---|---|---|---|---|---|---|---|---|
| Transportadoras e integrações | 50 | 3 | 102 | 0 | 5 | 65 | 125 | 0 | 350 |
| Infra, CI, testes e deploy | 38 | 6 | 104 | 0 | 5 | 10 | 169 | 3 | 335 |
| Segurança, LGPD e acesso | 62 | 5 | 34 | 0 | 19 | 9 | 13 | 3 | 145 |
| Mapas e geolocalização | 18 | 1 | 13 | 0 | 6 | 43 | 34 | 0 | 115 |
| Telas e UX | 44 | 1 | 33 | 0 | 9 | 1 | 12 | 0 | 100 |
| Operação | 36 | 1 | 28 | 1 | 1 | 2 | 10 | 0 | 79 |
| Dados e banco | 22 | 5 | 12 | 0 | 4 | 1 | 4 | 0 | 48 |
| Bitrix24 | 2 | 0 | 1 | 38 | 3 | 0 | 2 | 1 | 47 |
| Outros | 15 | 5 | 9 | 0 | 2 | 5 | 4 | 0 | 40 |
| Painéis, IA e indicadores | 20 | 3 | 5 | 0 | 1 | 0 | 2 | 0 | 31 |
| Notificações | 8 | 0 | 8 | 0 | 3 | 0 | 0 | 0 | 19 |
| Documentação e código morto | 6 | 3 | 3 | 0 | 1 | 0 | 0 | 0 | 13 |
| Gamificação | 5 | 0 | 2 | 0 | 0 | 0 | 1 | 0 | 8 |

## O que mais pesa no negócio

1. **Deploy de produção travado agora.**
   - Desde 14/12 às 00:05 UTC, todo deploy do projeto `loggi-flow-v2-pro` sai `BLOCKED` no Vercel, de todos os agentes. Exemplos: #1051 (`8af2e05`), #1053 (`ab59c77`), #1055 (`e263a20`), #1056 (`d5c655d`), #1057 (`bf0caf7`).
   - A produção continua no deploy `READY` de `b71d7af` (13/12, 23:50 UTC); nada mergeado depois chegou ao ar.
   - A última alteração do projeto no Vercel é de 14/12 00:05:40 UTC.
   - **Causa:** NÃO VERIFICADO. A API do Vercel devolve só `BLOCKED`, sem log. Hipótese: limite diário de deploys, com mais de 100 deploys entre 13/12 08:31 e 14/12 01:24.
   - Destravar é infra ou custo, então depende do dono.
2. **Credenciais das 5 transportadoras legíveis por qualquer usuário logado (S1).**
   - Ao vivo em 14/12: a policy SELECT `true` continua para `authenticated`, com GRANT de SELECT, INSERT e UPDATE na coluna `credentials`.
   - Somado ao autocadastro aberto (S5), qualquer pessoa da internet chega a esses tokens.
3. **Qualquer um cria conta e muda a própria empresa (S5).** `profiles` aceita UPDATE sem WITH CHECK nem restrição de coluna; ao vivo há 1 identidade Google.
4. **Logística reversa sem alçada (S6).** A policy "Apenas admins…" usa `auth.uid() IS NOT NULL`; segue igual em 14/12.
5. **2FA só na tela (S8).** `exigir_aal2` existe, mas 0 policies a usam, e há 0 fatores MFA cadastrados.
6. **XP e moedas: melhorou, mas segue aberto (S4).** `add_user_xp` agora recusa crédito para outra pessoa, mas ainda aceita qualquer valor para si mesmo, sem teto.
7. **Rastreio automático da Rodonaves nunca roda (regressão REG-02).** Os jobs 116–118 chamam `rodonaves-api` sem autenticação e recebem 401 em toda rodada.
8. **Dinheiro e indicadores ainda errados no código:**
   - a conciliação casa fatura só pelo valor (`useConciliacao.tsx:310-316`);
   - a auto-cura grava `updated_at` como data de entrega (`nexus-auto-healing/index.ts:71,87,116`);
   - a cotação Rodonaves não chega à tela, porque a resposta sai sem `success` (`rodonaves-api/index.ts:3440-3441` × `useRodonavesTracking.tsx:136`);
   - o link "Partilha Segura" gera `?id=`, mas a página pública lê `?code=`.
9. **Operador não trabalha.** O UPDATE de `entregas`, `coletas` e outras tabelas operacionais só vale para admin. O enum `app_role` tem só `admin` e `user` (14/12).
10. **Cutover Lovable ainda ligado.** Os jobs 44 e 45 falham a cada 6 h com "Couldn't resolve host name". O schema `audit_tmp` existe, e o vault guarda a chave de outro projeto.

Produção segue sem operação real em 14/12: 0 entregas, 0 coletas, 0 clientes. Vários defeitos de dado só aparecem no primeiro uso.

## O que fechou de 05/12 a 14/12

190 itens da auditoria saíram da lista. Pelo delta, foram cerca de 260 IDs resolvidos, e 77 melhoraram mas continuam abertos. Os principais:
- as 10 edges abertas passaram a exigir login ou segredo interno (S2);
- XSS do mapa corrigido;
- a cotação Lalamove deixou de ir com coordenada 0,0;
- a seleção de transportadora passou a usar o preço real;
- o ranking passou a respeitar o período;
- o bucket de fotos de ocorrência ficou só para o dono da foto e para admin (S9);
- a previsão de atraso voltou a rodar (job 113);
- o workflow de migration deixou de gravar ".sql";
- ficou uma busca só, filtrada por papel;
- aviso ao sair de formulário preenchido;
- cerca de 130 etapas do plano UX.

Detalhe commit a commit: `../2026-12-05_auditoria_exaustiva/J_delta_pos_0512_parte_00.md` a `_03.md`.

## Regressões (entraram depois de 05/12)

| ID | Problema | Evidência | Situação |
|---|---|---|---|
| REG-01 | Webhook grava "não entregue" como ENTREGUE | `fab4ddc`; `_shared/carrierStatusCanonico.ts:291-302,338-341` | Corrigido no #1056 (`d5c655d`); deploy `BLOCKED` |
| REG-02 | Rastreio RTE automático recebe 401 | `20261212220000_rte_cron_sync_ocorrencia.sql:30,38,46`; `net._http_response` | Aberto (migration, decisão do dono) |
| REG-03 | Duas migrations com a versão `20261207023000` | `f2b5b16` | Aberto |
| REG-04 | Investimento novo em Bitrix24 | `7e286dd`, `5c277a8`, `cb8dc25` | Contra a decisão de descomissionar |
| REG-05 | CORS das edges fecha se faltar `ALLOWED_ORIGINS` | `383eba1` | NÃO VERIFICADO em produção |
| REG-06 | Fila offline sem nada que a alimente | `queueOperation` sem chamador | Aberto |
| REG-07 | Geobloqueio grava regras que nenhum servidor lê | SEG-02 | Aberto |

## Código de `src/` criado e nunca ligado (órfãos)

- **Varredura** (`bf0caf7`): 1.351 arquivos, dos quais 815 são alcançáveis a partir de `src/main.tsx` e 76 são órfãos com export.
- **Classificação:**
  - A, funcionalidade perdida: 1 arquivo + 1 rota;
  - B, substituído por versão viva: 28;
  - C, morto: 33;
  - D, intencional (primitivos shadcn): 14.
- **Mapa do Site (`/mapa`): LIGADO** pelos PRs #1053 e #1057, com permissão por papel. Deploy `BLOCKED`, como no item 1.
- **Guarda de licença do Google Maps (`src/lib/maps/licenca.ts`): BLOQUEADO.** Exige adotar o Google Maps, e `AGENTS.md:22` e `:86` pedem decisão do dono quando há custo ou arquitetura.

Lista completa com evidência: [`orfaos.csv`](orfaos.csv).

## Como ler o `itens.csv`

| Coluna | O que é |
|---|---|
| `anexo`, `anexo_nome` | De onde veio o item (A–I da auditoria de 05/12; J = regressões do delta) |
| `id` / `modulo` | ID do item no anexo (ex.: `RTE-001`, `UX-045`, `#24`, `07-01`) ou módulo do catálogo |
| `item` | O que foi planejado |
| `fonte` | Onde foi planejado (`doc:linha`) |
| `status_0512` | Status medido em 05/12 |
| `delta_1412` | Se um commit posterior resolveu ou melhorou o item, com o hash |
| `aberto` | `sim` = ainda falta |
| `tipo`, `area` | Classificação usada nas tabelas acima |
| `depende_do_dono` | `sim` = bloqueado, ou depende de contrato, custo, credencial ou decisão |
| `evidencia` | `arquivo:linha` ou consulta ao banco que prova o status |
| `o_que_falta` | O que falta fazer ou o efeito no negócio |

## Limites (leia antes de usar os números)

- **Sem deduplicação entre anexos.** O mesmo defeito pode aparecer no relatório de 05/12 (A), numa ficha (B) e no catálogo (H1/H2). Por isso 1.330 é o número de linhas abertas, não de problemas distintos. Filtre por `id` ou `item` para juntar.
- **Etapas agrupadas.** Algumas linhas juntam várias etapas (ex.: `UX-001–007`); o delta só reconhece o primeiro ID do grupo.
- **Base do código.** O status de 05/12 vem de `ac9d6bb`; o delta atualiza até `b71d7af`. Os commits depois disso (#1051, #1053, #1055, #1056, #1057) não foram cruzados item a item.
- **Classificação por área aproximada.** Ela usa o prefixo do ID e palavras-chave.
- **NÃO VERIFICADO:**
  - edge functions publicadas e seus secrets (sem permissão na API do Supabase);
  - telas no navegador (o site exige login do time e está com deploy bloqueado);
  - motivo do bloqueio no Vercel;
  - o secret `ALLOWED_ORIGINS` em produção.
