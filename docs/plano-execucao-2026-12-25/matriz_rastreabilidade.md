# Matriz de rastreabilidade — Plano de 200 etapas, Loggi Flow V2

Todo ID aberto aparece com as etapas que o tratam. A última etapa listada é a que fecha o ID. As etapas de verificação de onda e E197 passam por todos e não são repetidas aqui. Quem conclui a etapa troca o estado por `resolvido (Exxx)`.

| ID | Item planejado | Estado | Etapas |
|---|---|---|---|
| #1 | Só o próprio usuário ganha XP/moedas (ficha… | parcial | E015 |
| #3 | Só admin aprova devolução | aberto | E013 |
| #4 | Cancelar coleta RTE com confirmação (ficha… | parcial | E106 |
| #10 | Melhor Envio com medidas reais | aberto | E101 |
| #11 | Widget de IA sem números inventados (doc… | aberto | E034 |
| #12 | Painel sem dado não inventa | resolvido (E035/E036) | E036 |
| #14 | Conciliação não aprova duplicado | parcial | E086 |
| #15 | Operador comum muda status de… | aberto | E078 |
| #25 | Taxa de rollback real | aberto | E058 |
| #26 | Crons de rollback e métricas versionados | aberto | E057 |
| #28 | Uma retenção para rate_limit_logs | aberto | E057 |
| #29 | Circuit breaker correto | aberto | E074 |
| #31 | Ocorrência de coleta RTE funciona | parcial | E105 |
| #35 | Conciliação automática salva | aberto | E085 |
| #36 | +XP do frete interno chega | aberto | E152 |
| #38 | WhatsApp acha transportadora | aberto | E102 |
| #42 | "Forçar retentativa" reenvia | parcial | E149 |
| #44 | "Motor de IA" com métrica própria | parcial | E039 |
| #45 | Confiança do geocode | aberto | E156 |
| #46 | Sem pino falso | parcial | E051 |
| #58 | PWA não recarrega sozinho | parcial | E166 |
| #61 | Busca abre o registro | parcial | E167 |
| #62 | Sessão não derruba formulário | parcial | E165 |
| #63 | Relatório de segurança honesto | aberto | E191 |
| #64 | Manuais dos agentes corretos | parcial | E192 |
| #65 | `regras-dominio.md` correto | parcial | E192 |
| #66 | Contexto gerado correto | aberto | E187 |
| #67 | Seed válido | parcial | E186 |
| #69 | Validação compartilhada tela↔servidor | parcial | E169 |
| #70 | Playbook sobre `error_events` | aberto | E191 |
| #71 | `_regras-de-negocio.md` atual | aberto | E192 |
| #72 | ESTADO_ATUAL sobre Mapbox | parcial | E193 |
| #74 | Auditoria em todas as tabelas | parcial | E092 |
| #77 | Marcadores dos achados de QA | parcial | E022 |
| #78 | Prontidão para produção | aberto | E193 |
| #79 | Webhooks de transportadora disparam | parcial | E065 |
| O-01 | Push dispara (05-06 RESOLVIDO) | parcial | E067 |
| O-06 | "Economia Garantida" sem IA/Bitrix falsos… | resolvido (E044) | E044 |
| O-08 | 2FA no servidor (07-01 RESOLVIDO) | bloqueado | E017 |
| O-10 | Alerta de rollback (10-04 RESOLVIDO) | parcial | E058 |
| O-12 | SLO sem cron fantasma (01-21) | aberto | E194 |
| O-14 | C4 nível 3 (01-24) | parcial | E194 |
| O-16 | Selos "10/10" (1120-S12/ESTADO-R7/INV-WCAG) | parcial | E191 |
| O-17 | IDs de SPA Bitrix (SWEEP-INTEGRACAO) | aberto | E195 |
| O-18 | Encarregado LGPD real (LGPD-DPO) | bloqueado | E176 |
| O-19 | RPO coerente (DR) | aberto | E194 |
| O-20 | ADR-0001 atual | aberto | E194 |
| O-21 | Coletas "tempo real" (INV-COLETAS) | parcial | E072 |
| O-22 | Login por passkey (INV-PASSKEYS) | parcial | E173 |
| O-23 | Validação de entrada nas edges (MELH-7.2) | parcial | E169 |
| O-25 | Erro interno não vaza (B-06) | parcial | E022 |
| O-27 | Cliente Rodonaves (02-11) | bloqueado | E111 |
| O-29 | Trava de versão na conciliação (RN-CONC-02) | aberto | E087 |
| O-30 | QA-288/294/280 com [x] incompleto | parcial | E073 |
| S2-01 | Cópia do banco Lovable a cada 6 h;… | aberto | E004, E028 |
| S2-03 | Multiempresa `organization_id` | bloqueado | E082 |
| S2-08 | "no-swipe" | parcial | E163 |
| M-08 | `cancelOrder` Lalamove | aberto | E127 |
| A-11 | ESTADO_ATUAL diz `VITE_MAPBOX_TOKEN` presente | aberto | E193 |
| A-13 | B-06 "RESOLVIDO" ainda vaza erro | parcial | E022 |
| A-14 | SystemPulse repete a latência do banco nos 4… | parcial | E039 |
| A-15 | Aviso de sessão de hora em hora | aberto | E165 |
| A-20 | `onActionComplete` antes da resposta RTE | aberto | E106 |
| A-23 | `regras-dominio.md` sobre versão em coletas | aberto | E192 |
| A-24 | Migrations fora do histórico (rel. §2) | parcial | E001, E056 |
| A-25 | `exigir_aal2` aplicada e sem uso | bloqueado | E017 |
| 01-07 | API pública | bloqueado | E181 |
| 01-17 | Prazo Rodonaves no calendário | bloqueado | E096 |
| 01-18 | Purge de soft delete | bloqueado | E177 |
| 01-19 | Logout geral (admin) e playbook | bloqueado | E032 |
| 01-20 | Log de leitura de dado pessoal (LGPD) | parcial | E176 |
| 01-21 | Monitor de uptime | bloqueado | E178 |
| 02-11 | Rodonaves: ações de cliente | bloqueado | E111 |
| 02-13 | add_user_xp liberado ao usuário | parcial | E015 |
| 03-03 | SystemPulse sem valor fixo | parcial | E039 |
| 03-06 | Timeline do MissionDetail | parcial | E052 |
| 03-20 | Retentativa real | parcial | E149 |
| 03-23 | Recomendações de IA reais | aberto | E034 |
| 03-24 | Clima no assistente | bloqueado | E062 |
| 03-25 | Clima no predict-delays | bloqueado | E062 |
| 05-05 | WhatsApp (Evolution) | bloqueado | E076 |
| 05-06 | Push | parcial | E067 |
| 05-09 | OpenWeather | bloqueado | E062 |
| 05-12 | Ingestão de entregas/coletas | bloqueado | E083 |
| 05-14 | VITE_BITRIX24_WEBHOOK | bloqueado | E009 |
| 06-02 | Webhooks de saída | parcial | E065 |
| 06-07 | Preferências de notificação | parcial | E068 |
| 07-01 | 2FA no servidor | bloqueado | E017 |
| 07-03 | Matriz de permissões | bloqueado | E081 |
| 07-05 | Gestão de sessões | parcial | E032 |
| 07-09 | Rate limit | parcial | E023 |
| 07-10 | Circuit breaker | aberto | E074 |
| 07-19 | CSP sem unsafe | parcial | E026 |
| 09-08 | Crons duplicados | aberto | E057 |
| 09-11 | Zod compartilhado | parcial | E169 |
| 09-13 | Seed válido | parcial | E186 |
| 10-01 | SLOs | bloqueado | E178 |
| 10-03 | error_events | parcial | E073 |
| 10-04 | Alerta de rollback/WAL | parcial | E058 |
| 10-06 | Drill de restore | bloqueado | E031 |
| 10-07 | Staging | bloqueado | E179 |
| 11-05 | Ciclos (madge) | parcial | E182 |
| 11-12 | Magic bytes nos importers | parcial | E168 |
| _linha-de-base | Piso de regressão | aberto | E192 |
| _regras-de-negocio | Regras extraídas | aberto | E192 |
| _ordem | Ordem/placar do backlog | aberto | E192 |
| UI-Index-02 | Recomendações de IA reais | aberto | E034 |
| UI-Index-03 | Nexus Score real | resolvido (E043) | E043 |
| UI-Index-04 | Otimizar rotas no mapa do painel | resolvido (E041) | E041 |
| UI-Index-05 | Gráfico de volume por hora | aberto | E039 |
| UI-Index-06 | Ação "REBOOT_OBD_GATEWAY" na anomalia | resolvido (E041) | E041 |
| UI-Index-08 | Status do sinal e do GPS no HUD | parcial | E040 |
| UI-MapaRotas-03 | Telemetria BIOSYNC | aberto | E042 |
| UI-MapaRotas-04 | Entrega sem endereço não vira pino | parcial | E051 |
| UI-RastreamentoRealTime-03 | Dados do veículo reais | parcial | E040 |
| UI-RastreamentoPublico-01 | Erro distinto de "não achado" | resolvido (E050) | E050 |
| UI-CotacaoFrete-02 | Texto da aba "IA Recomendação" | resolvido (E044) | E044 |
| UI-CotacaoFrete-03 | Modelos, favoritos e histórico de cotação | parcial | E139 |
| UI-RotasTransportadoras-01 | Selecionar a transportadora da rota | parcial | E167 |
| UI-AlertasCusto-01 | Criar alerta de custo como configurado | aberto | E069 |
| UI-ConciliacaoAutomatica-02 | Casamento confiável fatura × entrega | parcial | E086 |
| UI-ConciliacaoFinanceira-01 | Conciliação sem duplicidade e da mesma… | parcial | E086 |
| UI-ConciliacaoFinanceira-02 | Exclusão lógica | aberto | E087, E088 |
| UI-LogisticaReversa-01 | Só admin aprova devolução | aberto | E013 |
| UI-GerenciamentoUsuarios-02 | Gestão completa de usuários | parcial | E011, E012 |
| UI-Seguranca-01 | Bloqueio de IP, país e tentativas no login | parcial | E018 |
| UI-Seguranca-03 | Matriz de permissões | aberto | E081 |
| UI-Seguranca-04 | Login por passkey | aberto | E173 |
| UI-GestaoMelhorEnvio-01 | Webhooks do Melhor Envio | parcial | E066 |
| UI-GestaoRodonaves-02 | Atualizar a tela após a ação | aberto | E106 |
| UI-AutomacaoRegras-01 | Regras automáticas no servidor | parcial | E063 |
| UI-ConfiguracoesFrete-01 | Fluxo RPA (retentativa e captura de PDF) | aberto | E053 |
| UI-InteligenciaFrete-01 | Economia potencial por consolidação | resolvido (E035/E036) | E035 |
| UI-DashboardExecutivo-01 | Metas configuráveis | aberto | E037 |
| UI-AuditTrail-01 | Mostrar erro de carga | resolvido (E050) | E050 |
| UI-Despachos-01 | Histórico do Kanban gravado | aberto | E049 |
| UI-LojaRecompensas-01 | XP e moedas só pelo servidor | parcial | E015 |
| UI-Morto-04 | Schemas Zod compartilhados | parcial | E168 |
| UI-Morto-05 | Componentes shadcn sem uso | parcial | E172 |
| F01 | `accuracy-meta-monitor`: alerta diário de… | parcial | E172 |
| F05 | `carrier-webhook-receiver`: webhook genérico… | bloqueado | E102 |
| F07 | `check-rate-limit`: consulta de rate limit | parcial | E023 |
| F19 | `ingest-biosync`: telemetria de batimento do… | bloqueado | E042 |
| F20 | `lalamove-api`: cotação, criar, consultar,… | parcial | E125 |
| F22 | `lalamove-webhook`: eventos de status da… | nv | E125 |
| F23 | `lgpd-erase-user`: apagar titular (LGPD) | parcial | E175 |
| F28 | `nexus-auto-healing`: reparo de… | parcial | E047 |
| F29 | `nexus-webhook-receiver`: gateway de… | bloqueado | E102 |
| F30 | `normalize-freight-response`: extrair… | parcial | E019 |
| F31 | `notify-client-status`: WhatsApp ao cliente… | parcial | E076 |
| F32 | `ocr-receipt-processor`: OCR de comprovante | parcial | E180 |
| F33 | `predict-delays`: previsão de atraso com IA | parcial | E019 |
| F35 | `push-send`: notificação push | parcial | E067 |
| F37 | `rodonaves-api`: gateway completo RTE | parcial | E021 |
| F40 | `secure-store`: cifrar/decifrar campo | parcial | E023 |
| F44 | `validate-login`: bloqueio por… | parcial | E018 |
| F46 | `whatsapp-notification`: WhatsApp de… | parcial | E019 |
| D03 | `public-api` | bloqueado | E181 |
| D08 | Schemas Zod nas edges… | parcial | E169 |
| GMAPS-001 | Projeto Google Cloud com faturamento | bloqueado | E162 |
| GMAPS-002–005 | APIs por lote, chaves separadas, segredos,… | bloqueado | E162 |
| GMAPS-006 | Tirar `.env` do repo público, revogar… | parcial | E027 |
| GMAPS-008 | ADR "provedores de mapa alternáveis" | aberto | E162 |
| GMAPS-009 | Corrigir docs desatualizadas (Mapbox ✅) | parcial | E193 |
| GMAPS-010 | Simular volume e escolher modelo de cobrança | bloqueado | E162 |
| GMAPS-012 | Tabela `map_provider_settings` [DDL] | aberto | E162 |
| GMAPS-013–014 | Hook `useMapProvider` e tela "Provedor de… | aberto | E162 |
| GMAPS-015 | Edge `maps-gateway` (JWT, rate-limit, CORS) | parcial | E155 |
| GMAPS-016 | Medidor `map_usage_events` [DDL] | aberto | E162 |
| GMAPS-017 | Guarda de custo automática | bloqueado | E162 |
| GMAPS-021 | Cadastro de pontos de origem… | parcial | E137 |
| GMAPS-022–026 | Coordenadas em… | aberto | E154 |
| GMAPS-027–029 | Revalidação de coordenadas, RLS das tabelas… | aberto | E154 |
| GMAPS-030 | Geocodificar a base existente | aberto | E155 |
| GMAPS-031 | Geocoding API no gateway | bloqueado | E162 |
| GMAPS-032 | Geocodificação reversa (arrastar pino) | aberto | E156 |
| GMAPS-033 | Address Validation API | bloqueado | E162 |
| GMAPS-034 | Selo de confiança do endereço | aberto | E156 |
| GMAPS-035–037 | Autocomplete Places, UI Kit, Place Details | bloqueado | E162 |
| GMAPS-038 | Consulta de CEP pelo servidor | aberto | E155 |
| GMAPS-039 | Fila de endereços problemáticos | aberto | E156 |
| GMAPS-040 | Fim do pino falso | parcial | E051 |
| GMAPS-041–044 | Maps JS, estilo na nuvem, marcadores… | bloqueado | E162 |
| GMAPS-045 | Trânsito real | bloqueado | E162 |
| GMAPS-046 | Rotas reais e popups seguros | parcial | E040 |
| GMAPS-047–050 | Street View, componentes web, 3D, Map Tiles | bloqueado | E162 |
| GMAPS-051–060 | Paridade Mapbox (conta, adaptador,… | bloqueado | E162 |
| GMAPS-061–069 | Routes API, trânsito, ETA na entrega [DDL],… | bloqueado | E162 |
| GMAPS-070 | `MapaRotas` com dados reais | parcial | E042 |
| GMAPS-071 | Modelo de frota e roteiro [DDL] | aberto | E161 |
| GMAPS-072–077 | Route Optimization (1 e vários veículos,… | bloqueado | E162 |
| GMAPS-078–080 | Tela "Planejar roteiro", reotimização,… | aberto | E161 |
| GMAPS-081 | Página do motorista com GPS | aberto | E161 |
| GMAPS-082–083 | Geolocation API e Roads API/rumo real | bloqueado | E162 |
| GMAPS-084, 086, 087 | Mobilidade/ativos, Navigation Connect, SDK… | bloqueado | E162 |
| GMAPS-085 | Abrir navegação no celular (Maps URLs,… | aberto | E157 |
| GMAPS-088 | Cerca de chegada | aberto | E161 |
| GMAPS-089 | Comprovante de entrega com localização | parcial | E161 |
| GMAPS-090 | Time Zone API | bloqueado | E162 |
| GMAPS-092 | Escolha de transportadora com distância real | bloqueado | E162 |
| GMAPS-093 | Regras de modal por distância [DDL] | aberto | E160 |
| GMAPS-094 | Área de mesmo dia com Isochrones | bloqueado | E162 |
| GMAPS-095 | Mapa de cobertura real ("quem atende este… | parcial | E150 |
| GMAPS-096 | Custo do frete interno | aberto | E160 |
| GMAPS-097–098 | Cotação com km/tempo; auditoria de frete por… | bloqueado | E162 |
| GMAPS-099 | Unidade de transportadora mais próxima | bloqueado | E162 |
| GMAPS-100 | Horário de funcionamento do destino | bloqueado | E162 |
| GMAPS-101 | Rastreamento público com mapa e ETA | parcial | E158 |
| GMAPS-102–106 | Proteção da página pública, Static Maps,… | bloqueado | E162 |
| GMAPS-107 | ETA e chegada por WhatsApp | parcial | E076 |
| GMAPS-108 | Confirmação de endereço pelo cliente | aberto | E159 |
| GMAPS-109–110 | Relatório com mapa estático; fotos do local | bloqueado | E162 |
| GMAPS-111 | Weather API (comparar com OpenWeather) | bloqueado | E062 |
| GMAPS-112 | Camada de clima real no mapa | parcial | E062 |
| GMAPS-113 | Zonas de risco com dados reais | bloqueado | E062 |
| GMAPS-114–118 | Air Quality, Pollen, Elevation, Solar,… | bloqueado | E162 |
| GMAPS-119 | Previsão de atraso com fatores reais | parcial | E019 |
| GMAPS-120 | Alertas de risco na rota | parcial | E062 |
| GMAPS-121–122 | Datasets API; estilo orientado por dados | bloqueado | E162 |
| GMAPS-124–128 | Places Aggregate, Places Insights,… | bloqueado | E162 |
| GMAPS-129 | Painéis por geografia (OTIF/SLA por… | aberto | E147 |
| GMAPS-130 | Estudo de localização de CD | bloqueado | E162 |
| GMAPS-131 | Grounding com Google Maps no assistente | bloqueado | E162 |
| GMAPS-132–134 | MCP de agente, Code Assist, habilidades do… | bloqueado | E162 |
| GMAPS-135–140 | Kit agêntico, token agêntico, otimização/AI… | bloqueado | E162 |
| GMAPS-141–144 | Testes unitários, de contrato, E2E;… | parcial | E163 |
| GMAPS-145 | Revisão de segurança (inclui injeção no… | parcial | E163 |
| GMAPS-146 | LGPD da localização do motorista | parcial | E161 |
| GMAPS-147 | Desempenho | parcial | E163 |
| GMAPS-148 | Guia de incidente de mapa | aberto | E163 |
| GMAPS-149–150 | Entrada em produção e revisão pós-implantação | bloqueado | E162 |
| UX-108–110 | Mensagens de erro úteis (2 lotes); erro de… | parcial | E170 |
| UX-114–115 | Skeleton com forma; bloqueio de duplo clique | parcial | E171 |
| UX-167 | Teste em aparelho real | bloqueado | E188 |
| RTE-013–023 | Colunas fiscais em `entregas`; tabelas… | parcial | E104 |
| RTE-029 | Idempotência nas escritas | parcial | E115 |
| RTE-031 | Credenciais só no servidor | parcial | E007, E008 |
| RTE-033 | Fila pgmq | aberto | E141 |
| RTE-040 | Biblioteca de embalagens `[DDL]` | aberto | E138 |
| RTE-041 | Cotação com protocolo no fechamento | parcial | E109 |
| RTE-042 | `OriginCityId` resolvido | parcial | E104 |
| RTE-043 | Origem configurável | parcial | E137 |
| RTE-046 | Fator de cubagem `[RTE]` | parcial | E103, E111 |
| RTE-047 | Distância e custo por km | parcial | E140 |
| RTE-050 | Cotação em lote | parcial | E141 |
| RTE-067 | Validação do comprovante | bloqueado | E180 |
| RTE-070 | Comprovantes em lote `[RTE]` | bloqueado | E111 |
| RTE-071 | Comprovante de ocorrência `[RTE]` | bloqueado | E111 |
| RTE-072 | Informação do destino `[RTE]` | bloqueado | E111 |
| RTE-075 | Datas antes de agendar | parcial | E105 |
| RTE-076 | Coleta por protocolo | parcial | E107 |
| RTE-079 | Consultar coleta | parcial | E107 |
| RTE-080 | Reagendar `[RTE]` | bloqueado | E111 |
| RTE-082 | Ocorrência e finalização | parcial | E105 |
| RTE-086 | Agenda de coletas | parcial | E151 |
| RTE-090 | Endereços e pessoa `[RTE]` | bloqueado | E111 |
| RTE-095 | Autoatendimento `[RTE]` | bloqueado | E106, E111 |
| RTE-097 | Pedidos com frete cobrado `[RTE]` | bloqueado | E111 |
| RTE-098 | Reserva pelo portal `[AVALIAR]` | bloqueado | E099 |
| RTE-101 | Cotado × cobrado | parcial | E086 |
| RTE-102 | Conferência de peso | parcial | E142 |
| RTE-103, 104 | Contestação; exportar ao financeiro | parcial | E143 |
| RTE-108 | PREFAT/DOCCOB `[RTE][AVALIAR]` | bloqueado | E111 |
| RTE-109 | Pedido formal de escopo | bloqueado | E099 |
| RTE-110 | Matriz de escopo viva | parcial | E110 |
| RTE-111 | Contatos técnico e comercial | bloqueado | E099 |
| RTE-112 | Descoberta semanal de endpoints | aberto | E110 |
| RTE-114 | Relato de bugs à RTE | bloqueado | E099 |
| RTE-115, 116 | DataStudio; PIX `[RTE][AVALIAR]` | bloqueado | E099 |
| RTE-117 | Registro de pedidos `[DDL]` | aberto | E126 |
| RTE-120 | Escolha de veículo | aberto | E129 |
| RTE-121 | Pedido a partir da cotação | aberto | E127 |
| RTE-122, 123 | Pedido agendado; várias paradas | aberto | E129 |
| RTE-124 | Webhook com todos os status | parcial | E128 |
| RTE-125 | Motorista e posição | parcial | E128 |
| RTE-126 | Comprovante Lalamove | aberto | E128 |
| RTE-127 | Cancelamento e reatribuição | aberto | E127 |
| RTE-128 | Gorjeta e acréscimos | aberto | E129 |
| RTE-129 | Conciliação Lalamove | parcial | E130 |
| RTE-130 | Regra de uso Lalamove | aberto | E129 |
| RTE-133 | Dimensões reais | aberto | E101 |
| RTE-134 | Carrinho, compra e etiqueta automáticos | parcial | E132 |
| RTE-135 | Etiqueta na expedição | parcial | E131 |
| RTE-136 | Rastreio ME | parcial | E133 |
| RTE-137 | Saldo | parcial | E131 |
| RTE-138 | Cancelamento de etiqueta | parcial | E130 |
| RTE-139 | Logística reversa ME | parcial | E134 |
| RTE-140 | Agências | parcial | E131 |
| RTE-141 | NF-e na etiqueta | aberto | E131 |
| RTE-142 | Conciliação ME | aberto | E130 |
| RTE-143–152 | Credenciais, adaptador, CEP, cotação,… | bloqueado | E135 |
| RTE-154 | Simulação na venda, protocolo no fechamento | parcial | E109 |
| RTE-158 | Registro da decisão | parcial | E095 |
| RTE-159 | Tela multicanal | parcial | E101 |
| RTE-160–162 | Várias origens; frota própria; aprendizado | parcial | E140 |
| RTE-163 | Ranking de transportadoras | parcial | E140 |
| RTE-166 | Aviso de atraso | parcial | E076 |
| RTE-167, 168 | Confirmação de endereço; bot | aberto | E159 |
| RTE-173, 174 | Devolução automática; indenização | parcial | E144, E145 |
| RTE-177, 178 | Etiqueta CODE-128C; setor e filial | aberto | E112 |
| RTE-179 | Homologação da etiqueta `[RTE]` | bloqueado | E112 |
| RTE-180, 181 | NOTFIS; OCOREN `[RTE]` | bloqueado | E111 |
| RTE-183, 184 | CONEMB; DOCCOB/PREFAT `[RTE]` | bloqueado | E111 |
| RTE-185, 186 | XML do CT-e; pacote de documentos | parcial | E148 |
| RTE-187 | Trocar credenciais expostas | bloqueado | E009 |
| RTE-188 | Documentação sem segredos | parcial | E099 |
| RTE-189 | Pipeline verde | nv | E001 |
| RTE-191 | Testes de contrato | parcial | E099 |
| RTE-192 | Teste controlado em produção | bloqueado | E003, E060, E061 |
| RTE-193 | Testes ponta a ponta | parcial | E186 |
| RTE-194 | Observabilidade por transportadora | parcial | E114 |
| RTE-195–197 | Cobertura de dados; RLS/LGPD das tabelas… | parcial | E177 |
| RTE-199, 200 | Entrada por etapas; revisão de 30 dias | bloqueado | E060, E061 |
| BRP-001 | Trocar a senha Braspress `[SEGREDO]` `[BRP]` | bloqueado | E009, E118 |
| BRP-004 | Varredura de vazamento | nv | E027, E118 |
| BRP-005 | Credencial de homologação `[BRP]` | bloqueado | E118 |
| BRP-006 | Segredos no Supabase `[SEGREDO]` | bloqueado | E003, E118 |
| BRP-007 | Autenticação no MCP HTTP | nv | E005, E020 |
| BRP-008 | Log sem proxy nem credencial | nv | E020 |
| BRP-009 | Confirmar a conta `[BRP]` | bloqueado | E124 |
| BRP-010 | Cadastro real da Braspress `[DDL]` | bloqueado | E117 |
| BRP-012 | Contatos operacionais | aberto | E117 |
| BRP-014 a 015 | Dicionário Braspress `[DDL]` … Configuração… | parcial | E104 |
| BRP-016 | Origens com CNPJ | parcial | E137 |
| BRP-017 | Feature flags Braspress | parcial | E117 |
| BRP-022 | Teste do formato aceito `[BRP]` | bloqueado | E118 |
| BRP-041 a 042 | Braspress na cotação multicanal … Sair do… | parcial | E117 |
| BRP-043 | Cotação gravada | parcial | E121 |
| BRP-044 a 049 | Origem certa … Peso cubado local | parcial | E122 |
| BRP-050 | Validade correta | aberto | E121 |
| BRP-051 | Cache do dia | aberto | E122 |
| BRP-052 a 054 | Recotação no fechamento … Cotação em lote | aberto | E122 |
| BRP-055 | Cotação na venda | parcial | E123 |
| BRP-057 a 062 | Comparação com tabela … Mínimo e taxa | parcial | E123 |
| BRP-065 | Tomador certo | parcial | E118 |
| BRP-070 | Número do pedido na Braspress | bloqueado | E124 |
| BRP-071 a 086 | Cron de sincronização … Frete sem pedido | parcial | E119 |
| BRP-088 | Rastreio público | parcial | E056 |
| BRP-089 | Link oficial de reserva | parcial | E189 |
| BRP-092 | Métricas de prazo | parcial | E147 |
| BRP-094 a 098 | Fechar sozinho … Caixa de entrada do SAC… | parcial | E124 |
| BRP-100 a 103 | Comprovante via portal `[AVALIAR]` …… | parcial | E124 |
| BRP-106 | Comprovante por API `[BRP]` | bloqueado | E124 |
| BRP-107 | Como a filial recebe coleta `[BRP]` | bloqueado | E124 |
| BRP-108 a 114 | Pedido de coleta gerado … Coleta via portal… | parcial | E124 |
| BRP-115 | API de coleta `[BRP]` | bloqueado | E124 |
| BRP-116 | Etiqueta Braspress `[BRP]` | bloqueado | E124 |
| BRP-122 | EDI de cobrança `[BRP]` `[AVALIAR]` | bloqueado | E124 |
| BRP-123 | EDI de ocorrências `[BRP]` `[AVALIAR]` | bloqueado | E124 |
| BRP-124 a 128 | Vencimentos … Dossiê de negociação | parcial | E142 |
| BRP-130 | Correções B4–B8 | nv | E020 |
| BRP-134 | Scripts e docs | nv | E020 |
| BRP-135 | Remover o inventado | nv | E020 |
| BRP-136 a 138 | Rastreio em lote … Tool "frete do pedido" | parcial | E020 |
| BRP-139 | Anotações corretas | nv | E020 |
| BRP-140 | Deploy | nv | E005, E020 |
| BRP-141 | Testes | nv | E020 |
| BRP-142 | Observabilidade | nv | E020 |
| BRP-143 | Lista oficial | bloqueado | E135 |
| BRP-144 | Seed real | aberto | E045 |
| BRP-145 | Correios: contrato `[CONTRATO]` | bloqueado | E135 |
| BRP-146 a 150 | Correios: preço e prazo … Correios: faturas | bloqueado | E135 |
| BRP-151 | Jadlog: contrato `[CONTRATO]` | bloqueado | E135 |
| BRP-152 a 154 | Jadlog: cotação … Jadlog: rastreio | bloqueado | E135 |
| BRP-155 | Jadlog: comprovante `[AVALIAR]` | bloqueado | E135 |
| BRP-156 | Jadlog: conciliação | bloqueado | E135 |
| BRP-157 | Jamef: acesso `[CONTRATO]` `[AVALIAR]` | bloqueado | E135 |
| BRP-158 a 161 | Jamef: cotação … Jamef: canal manual | bloqueado | E135 |
| BRP-162 | Azul Cargo: acesso `[CONTRATO]` `[AVALIAR]` | bloqueado | E135 |
| BRP-163 a 165 | Azul Cargo: cotação aérea … Azul Cargo:… | bloqueado | E135 |
| BRP-166 | Loggi: acesso `[CONTRATO]` `[AVALIAR]` | bloqueado | E135 |
| BRP-167 a 169 | Loggi: coleta e etiqueta … Loggi: conciliação | bloqueado | E135 |
| BRP-171 | Sem API: leitura da resposta | parcial | E102 |
| BRP-173 | Sem API: EDI `[AVALIAR]` | bloqueado | E124 |
| BRP-175 | Braspress no motor | parcial | E100 |
| BRP-176 | Restrições Braspress | parcial | E100 |
| BRP-177 | Desempenho real | parcial | E120 |
| BRP-178 | RTE × Braspress por rota | parcial | E147 |
| BRP-179 | Registro da decisão | parcial | E095 |
| BRP-180 a 181 | WhatsApp por marco … Aviso de atraso | parcial | E120 |
| BRP-183 a 188 | Resumo diário … Simulador | parcial | E120 |
| BRP-189 a 200 | CI medido no início … Revisão de 30 dias | parcial | E118 |
| FRONT-038 | Migrar `carrier-webhook-receiver` | parcial | E075 |
| FRONT-110 | Job `Contract Tests` `[CI → dono]` | parcial | E182 |
| FRONT-111 | Deno para valer `[CI → dono]` | parcial | E182 |
| FRONT-120 | Versão por parceiro `[DDL]` | bloqueado | E056 |
| FRONT-123 | Painel de versões | parcial | E056 |
| FRONT-124 | Desligar v1 | bloqueado | E075 |
| FRONT-160 | a11y automatizada | aberto | E182 |
| FRONT-170 | `size-limit` e ciclos no CI `[CI → dono]` | aberto | E182 |
| FRONT-172 | CSP endurecida `[CI → dono]` | parcial | E026 |
| FRONT-174 | Sourcemaps e release no Sentry `[SEGREDO]` | aberto | E184 |
| FRONT-181 | Gates de segurança atualizados `[CI → dono]` | parcial | E182 |
| FRONT-182 | CI sem repetição `[CI → dono]` | aberto | E182 |
| FRONT-183 | Deploy de edge com gate `[CI → dono]` | parcial | E183 |
| FRONT-184 | Pin de SHA e baseline `[CI → dono]` | aberto | E183 |
| FRONT-185 | Proteção da `main` `[AVALIAR]` `[DONO]` | bloqueado | E183 |
| FRONT-186 | ESLint mais forte | parcial | E187 |
| FRONT-190 | Fechamento e ratchet | aberto | E182 |
| 1.1–1.2 | Rodonaves: enum e tipo dos status | nv | E104 |
| 1.5 | RLS permissiva | aberto | E014 |
| 2.3 | Prazo RTE no calendário | parcial | E096 |
| 2.7 | WhatsApp ao cliente via… | bloqueado | E076 |
| 3.4 | Loja de recompensas | parcial | E015 |
| 4.2 | Índices | parcial | E091 |
| 4.5 | Service worker | parcial | E166 |
| 5.1 | Responsivo | parcial | E171 |
| 5.3 | Contraste do tema | nv | E182 |
| 6.4 | Documentação de API | bloqueado | E181 |
| 6.5 | "Todos os hooks consultam dado real" | parcial | E034 |
| 7.1 | Rate limit | parcial | E023 |
| 7.2 | Validação de input | parcial | E169 |
| 7.3 | Audit trail | parcial | E014 |
| PER-5 | "Dashboards <5 ms" | nv | E188 |
| REL-1 | "Dashboard 100% real-time, sem mocks" | parcial | E034 |
| REL-3 | "Lighthouse 10/10" | nv | E188 |
| REL-4 | "Integridade 10/10 real-time total" | resolvido (E035/E036) | E036 |
| INV-1 | Coletas "Status Real-time" | parcial | E072 |
| INV-2 | PWA offline | parcial | E166 |
| INV-3 | IA "Gemini 2.0 Flash" | aberto | E196 |
| INV-4 | Loja de prêmios em produção | parcial | E015 |
| INV-5 | Motor de automação | parcial | E063 |
| INV-7 | MFA e passkeys | parcial | E173 |
| INV-9 | Dashboard real-time | parcial | E072 |
| INV-10 | ConciliacaoFinanceira com `useLogisticsCosts` | aberto | E196 |
| INV-12 | GestaoBox | parcial | E151 |
| INV-13 | "Status geral 10/10" | parcial | E191 |
| PRD-1 | 61 rotas | parcial | E193 |
| PRD-8 | 28 crons, `ai_delay_predictions`=0,… | aberto | E084 |
| OLD-1128-03 | Fechar autocadastro e Google sem domínio | aberto | E010 |
| OLD-1128-04 | Teste de RLS que pega policy aberta (ficha… | aberto | E025 |
| OLD-1128-05 | Proteção contra força bruta no servidor | parcial | E018 |
| OLD-1128-08 | CSP sem curinga de script | aberto | E026 |
| OLD-1128-10 | Testes de regra de frete, OTIF e XP | parcial | E186 |
| OLD-1128-13 | Avisar falha da main também quando cancela… | aberto | E185 |
| OLD-1128-14 | Regras de automação gravadas com os nomes… | parcial | E064 |
| OLD-1128-16 | Backup lógico da produção e DR verdadeiro | aberto | E030 |
| OLD-1128-17 | Contrato que obriga toda edge nova a ter auth | parcial | E024 |
| OLD-0902-01 | Tornar o repositório privado (P0) | bloqueado | E029 |
| OLD-ADR-0001 | Decimal.js em todo cálculo financeiro | parcial | E089 |
| OLD-ADR-0008 | Código organizado por domínio em… | parcial | E181 |
| OLD-QA-A09 | `ingest-biosync` com produtor real | aberto | E042 |
| OLD-README-01 | README fiel ao projeto | parcial | E196 |
| OLD-CHANGELOG-01 | Changelog acompanha as entregas | aberto | E196 |
| OLD-1128-25 | Login Google tratado como pendência… | aberto | E010 |
| DB-NEW-02 | Uma das funções chamadas por cron devolve… | parcial | E073 |
| DB-NEW-03 | `risk_zones` nunca recebeu linha, apesar do… | bloqueado | E003, E062 |
| DB-NEW-04 | Cadastro de transportadoras afirma que Total… | aberto | E045 |
| DB-NEW-05 | Ninguém tem 2FA | bloqueado | E004, E017 |
| DB-NEW-06 | Papéis de domínio inexistentes | aberto | E004, E081 |
| DB-NEW-08 | O vault guarda em `service_role_key` uma… | nv | E028 |
| DB-NEW-07 | Histórico de migrations fora do padrão | parcial | E059 |
| H1-002 | Mudar status pela lista (unitário e em lote) | parcial | E078 |
| H1-003 | Excluir entrega (exclusão lógica) | parcial | E048 |
| H1-005 | Cancelar entrega | aberto | E093, E094 |
| H1-008 | Ler NF/comprovante por OCR | bloqueado | E180 |
| H1-009 | Entrada automática de pedidos (sem digitar) | bloqueado | E083 |
| H1-010 | Data efetiva de entrega confiável | parcial | E047 |
| H1-011 | Previsão de entrega pelo prazo da… | bloqueado | E096 |
| H1-015 | Editar coleta com trava de versão | aberto | E078, E079 |
| H1-016 | Avançar status (aguardando → solicitada → em… | aberto | E078 |
| H1-017 | Conferir volumes e detectar divergência de… | parcial | E078 |
| H1-018 | Data efetiva da coleta confiável | parcial | E047 |
| H1-021 | Cancelar coleta interna | aberto | E093, E094 |
| H1-022 | Lista em tempo real | parcial | E072 |
| H1-023 | Modo Lalamove (on-demand) × transportadora | parcial | E127 |
| H1-024 | Agenda de coletas no calendário | parcial | E151 |
| H1-025 | Alerta de coleta não realizada | parcial | E071 |
| H1-027 | Mudar status / editar | parcial | E078 |
| H1-029 | Ganhar XP ao concluir frete interno | aberto | E152 |
| H1-030 | Custo do frete interno (km × custo) | aberto | E160 |
| H1-031 | Isolamento por empresa (multiempresa) | bloqueado | E082 |
| H1-033 | Resolver / editar ocorrência | parcial | E078 |
| H1-034 | Ocorrência criada sozinha a partir do… | parcial | E113 |
| H1-036 | Ações sugeridas, responsável e prazo | parcial | E146 |
| H1-038 | Indenização por avaria/extravio | parcial | E144 |
| H1-039 | Mover entrega no Kanban com regra de… | aberto | E078, E079 |
| H1-040 | Avançar despacho na tela "Cotação e Despacho" | aberto | E078 |
| H1-041 | Histórico das movimentações do Kanban | parcial | E049 |
| H1-042 | Alocar/liberar entregas nos 16 boxes… | parcial | E080 |
| H1-046 | Aprovar, marcar em trânsito e receber (só… | aberto | E013 |
| H1-047 | Registrar estorno com alçada | parcial | E145 |
| H1-049 | Devolução automática a partir de ocorrência | parcial | E145 |
| H1-050 | Reversa pelo Melhor Envio ligada à… | aberto | E134 |
| H1-055 | Coordenadas do endereço do cliente | aberto | E154 |
| H1-060 | Coordenadas do endereço de coleta | aberto | E154 |
| H1-063 | Guardar credenciais de API só no servidor | aberto | E007, E008 |
| H1-064 | Marcar "API disponível"/"homologada" com… | aberto | E045 |
| H1-069 | Rotas/faixas de CEP por transportadora… | parcial | E150 |
| H1-071 | Mensagem de WhatsApp da transportadora… | aberto | E102 |
| H1-073 | Excluir tabela sem perder histórico | aberto | E087, E088 |
| H1-074 | Peso cubado e dimensões | parcial | E103 |
| H1-075 | Biblioteca de embalagens | aberto | E138 |
| H1-076 | Regras de restrição e preferência (por… | parcial | E139 |
| H1-077 | Fluxo RPA de cotação (retentativa, captura… | aberto | E053 |
| H1-079 | Selecionar a cotação e seguir para o despacho | parcial | E080 |
| H1-080 | Histórico, favoritos e modelos de carga | parcial | E139 |
| H1-081 | Cotações salvas | parcial | E090 |
| H1-082 | Simulador de cenários | parcial | E140 |
| H1-083 | Cotar Rodonaves na aba própria | bloqueado | E060, E061 |
| H1-084 | Texto "Economia garantida / IA / histórico… | resolvido (E044) | E044 |
| H1-089 | Cotar Rodonaves no multicanal | bloqueado | E060, E061 |
| H1-091 | Cotar Melhor Envio com medidas reais | aberto | E101 |
| H1-092 | Canal "API" só para quem tem API | aberto | E045 |
| H1-093 | Ler resposta de transportadora sem API… | parcial | E102 |
| H1-094 | Receber cotação por webhook assinado da… | bloqueado | E102 |
| H1-095 | Painel de cotações e "Forçar retentativa" | parcial | E149 |
| H1-099 | Registrar a decisão de frete | parcial | E095 |
| H1-100 | Escolha com distância real | bloqueado | E162 |
| H1-101 | Simulação na venda e protocolo no fechamento | parcial | E109 |
| H1-102 | Várias origens, frota própria e aprendizado | parcial | E140 |
| H1-103 | Cotar frete (simulação) | bloqueado | E060, E061 |
| H1-104 | Cotação TMS com protocolo (fechamento) | parcial | E109 |
| H1-105 | Calcular prazo de entrega | bloqueado | E060, E061 |
| H1-106 | Verificar se a RTE atende o CEP | bloqueado | E060, E061 |
| H1-107 | Rastrear frete por NF/protocolo | bloqueado | E060, E061 |
| H1-108 | Atualizar status das entregas RTE sozinho | bloqueado | E060, E061 |
| H1-110 | Consultar comprovante de entrega | parcial | E108 |
| H1-111 | Baixar comprovantes em lote | parcial | E108 |
| H1-112 | Agendar coleta manual | parcial | E107 |
| H1-113 | Ver datas disponíveis para coleta | parcial | E105 |
| H1-114 | Consultar coleta | parcial | E107 |
| H1-115 | Reagendar coleta | bloqueado | E106, E111 |
| H1-116 | Cancelar coleta com confirmação e motivo | parcial | E106 |
| H1-117 | Ocorrência e finalização de coleta | parcial | E105 |
| H1-118 | Reenvio Express e coleta automática | aberto | E106 |
| H1-119 | Cadastrar cliente e endereço na RTE | bloqueado | E111 |
| H1-121 | Autoatendimento RTE | bloqueado | E106, E111 |
| H1-122 | Pedidos com frete cobrado | bloqueado | E111 |
| H1-123 | Detectar atrasos em dias úteis e exceções | parcial | E113 |
| H1-124 | Monitor de saúde e SLO dos gateways | parcial | E046 |
| H1-125 | Testar conexão em Configurações | aberto | E046 |
| H1-126 | Desligar botões de ação sem escopo (matriz) | parcial | E106 |
| H1-130 | Etiqueta CODE-128 | aberto | E112 |
| H1-131 | EDI (NOTFIS, OCOREN, CONEMB, DOCCOB/PREFAT) | bloqueado | E111 |
| H1-132 | Pedido formal de escopo à RTE | bloqueado | E099 |
| H1-133 | Criar pedido a partir da cotação | aberto | E127 |
| H1-134 | Cancelar pedido pelo sistema | aberto | E127 |
| H1-135 | Acompanhar motorista no mapa | parcial | E051 |
| H1-136 | Receber status por webhook | nv | E125 |
| H1-137 | Registro próprio de pedidos | aberto | E126 |
| H1-139 | Pedido agendado, várias paradas, veículo,… | aberto | E129 |
| H1-140 | Conciliação Lalamove | aberto | E126 |
| H1-141 | Proteger a edge de pedido pago | parcial | E021 |
| H1-142 | Cotar no painel ME | parcial | E101 |
| H1-143 | Carrinho, compra e etiqueta | parcial | E021, E131 |
| H1-144 | Imprimir etiquetas em lote | parcial | E131 |
| H1-145 | Rastreio automático (webhook ME) | aberto | E133 |
| H1-146 | Cancelar etiqueta com estorno registrado | aberto | E130 |
| H1-147 | Escolher agência | parcial | E131 |
| H1-148 | NF-e na etiqueta | aberto | E131 |
| H1-149 | Conciliação ME | aberto | E130 |
| H1-152 | Credenciais, CEP, cotação, coleta, rastreio,… | bloqueado | E135 |
| H1-153 | Contrato e acesso à API | bloqueado | E135 |
| H1-154 | Preço e prazo, etiqueta, rastreio e faturas | bloqueado | E135 |
| H1-155 | Trocar senha, credencial de homologação,… | bloqueado | E009 |
| H1-156 | Proteger o servidor MCP Braspress (senha de… | nv | E005, E020 |
| H1-157 | Cadastro real da Braspress | bloqueado | E117 |
| H1-159 | Cotação Braspress no multicanal e gravada | parcial | E117 |
| H1-160 | Rastreio Braspress (sync, tela, público) | parcial | E119 |
| H1-161 | Ocorrência, SAC e comprovante Braspress | parcial | E124 |
| H1-162 | Coleta e etiqueta Braspress | bloqueado | E124 |
| H1-163 | Faturas e conciliação Braspress | parcial | E142 |
| H1-164 | Braspress no motor de escolha | parcial | E100 |
| H1-165 | Cotação pelo MCP externo sem perder zeros à… | nv | E020 |
| H1-166 | Webhook genérico de transportadora atualiza… | bloqueado | E102 |
| H1-167 | Status canônico único entre transportadoras | parcial | E097 |
| H1-169 | Não criar duas coletas/pedidos no clique… | parcial | E115 |
| H1-170 | Saber por que uma chamada à transportadora… | parcial | E114 |
| H1-171 | Desligar automação por transportadora sem… | parcial | E114 |
| H1-172 | Jadlog, Jamef, Azul Cargo e Loggi | bloqueado | E135 |
| H1-174 | Mapa em tempo real de uma entrega | parcial | E040 |
| H1-175 | Linha do tempo de eventos da entrega | parcial | E056 |
| H1-176 | Mapa de rotas com entrega no lugar certo | parcial | E051 |
| H1-178 | Trânsito e clima no mapa | parcial | E062 |
| H1-179 | Zonas de risco por clima | bloqueado | E062 |
| H1-182 | Roteirização / otimizar rotas | parcial (E041 resolvido) | E041, E162 |
| H1-183 | Página do motorista com GPS | aberto | E161 |
| H1-185 | Telemetria BIOSYNC do motorista | bloqueado | E042 |
| H1-186 | Protocolo "REBOOT_OBD_GATEWAY" no veículo | resolvido (E041) | E041 |
| H1-187 | Cliente consulta por código, NF ou número… | resolvido (E050) | E050 |
| H1-190 | WhatsApp ao cliente na mudança de status | bloqueado | E076 |
| H1-191 | Aviso de atraso ao cliente | bloqueado | E076 |
| H1-192 | Webhook de status para o sistema do cliente | parcial | E066 |
| H1-193 | Cliente confirma o endereço | aberto | E159 |
| H1-195 | Importar fatura da transportadora (CSV/Excel) | parcial | E168 |
| H1-196 | Casar fatura × entrega (cotado × cobrado) | parcial | E086 |
| H1-197 | Gravar a conciliação com segurança | parcial | E087, E088 |
| H1-198 | Excluir conciliação sem perder registro | aberto | E087, E088 |
| H1-199 | Conciliação automática | aberto | E085 |
| H1-201 | Painel de custos por transportadora | parcial | E147 |
| H1-202 | Economia potencial por consolidação | resolvido (E035/E036) | E035 |
| H1-203 | Contestar cobrança e exportar ao financeiro | parcial | E143 |
| H1-205 | Conta em decimal exato (sem erro de centavos) | parcial | E089 |
| H1-208 | Criar alerta (valor máximo/mínimo/variação,… | aberto | E069 |
| H1-209 | Notificar quando o custo passa do limite | aberto | E070 |
| H1-212 | Agendar relatório por e-mail (entregas,… | parcial | E054 |
| H1-219 | Dashboard executivo com metas configuráveis | aberto | E037 |
| H1-222 | Operador muda status operacional | aberto | E078 |
| H1-223 | Papéis de domínio (operador, motorista,… | bloqueado | E081 |
| H1-225 | Só conta autorizada acessa a base operacional | parcial | E010 |
| H1-226 | Exclusão lógica em tudo que tem histórico | parcial | E087, E088 |
| H1-227 | Registro excluído não entra em KPI nem… | parcial | E054 |
| H1-228 | Edição concorrente (quem salva por último… | parcial | E090 |
| H1-230 | Fator de cubagem da transportadora | bloqueado | E103 |
| H1-233 | OTIF correto | parcial | E038 |
| H1-234 | Painel sem número inventado | parcial | E034 |
| H1-235 | XP por coleta, entrega e frete interno… | aberto | E152 |
| H1-236 | XP e moedas só pelo servidor (sem crédito… | parcial | E015 |
| H1-238 | 2FA exigido no servidor | bloqueado | E017 |
| H1-239 | Regras automáticas "se X então Y" | parcial | E064 |
| H1-243 | Tela, menu, cartão de configuração e botão… | parcial | E195 |
| H2-003 | AUT-03 Criar conta só para pessoa autorizada… | aberto | E010 |
| H2-004 | AUT-04 Entrar com Google | aberto | E010 |
| H2-007 | AUT-07 Tela de login sem promessa falsa | resolvido (E044) | E044 |
| H2-010 | MFA-02 Pedir o código 2FA no login | bloqueado | E017 |
| H2-011 | MFA-03 2FA obrigatório para administrador | aberto | E016 |
| H2-012 | MFA-04 Entrar com passkey (biometria do… | parcial | E173 |
| H2-013 | SES-01 Ver e encerrar meus aparelhos… | parcial | E032 |
| H2-014 | SES-02 Sessão expira sem derrubar o que foi… | parcial | E165 |
| H2-016 | SES-04 Derrubar todas as sessões num… | aberto | E032 |
| H2-018 | PAP-01 Admin abre as telas de admin,… | parcial | E079 |
| H2-021 | PAP-04 Operador (papel `user`) muda status… | parcial | E078 |
| H2-022 | PAP-05 Papéis de domínio (operador,… | bloqueado | E081 |
| H2-023 | PAP-06 Matriz de permissões por tela e ação | bloqueado | E081 |
| H2-024 | PAP-07 Só admin aprova devolução e estorno | aberto | E013 |
| H2-025 | PAP-08 Isolamento por empresa (usuário não… | bloqueado | E082 |
| H2-028 | USR-03 Convidar usuário | aberto | E011, E012 |
| H2-029 | USR-04 Desativar ou remover usuário | parcial | E011, E012 |
| H2-031 | SEG-01 Bloquear login após muitas tentativas | parcial | E018 |
| H2-032 | SEG-02 Bloquear acesso por país ou IP | parcial | E018 |
| H2-033 | SEG-03 Ver histórico de tentativas de login | parcial | E014 |
| H2-037 | SEG-07 Trilha de auditoria (quem mudou o quê) | resolvido (E050) | E050 |
| H2-038 | SEG-08 Registrar quem leu dado pessoal | parcial | E176 |
| H2-039 | SEG-09 Credenciais das transportadoras… | aberto | E007, E008 |
| H2-040 | SEG-10 Funções do servidor só para quem pode… | parcial | E024 |
| H2-043 | SEG-13 Limite de requisições por IP | parcial | E023 |
| H2-045 | SEG-15 Site não aceita script de terceiros… | parcial | E026 |
| H2-046 | SEG-16 Cifrar campos sensíveis | parcial | E174 |
| H2-047 | SEG-17 Backup próprio da produção | aberto | E030 |
| H2-048 | SEG-18 Teste de restauração do backup | bloqueado | E031 |
| H2-049 | SEG-19 Repositório privado | bloqueado | E029 |
| H2-050 | SEG-20 Teste automático de RLS que reprova… | aberto | E025 |
| H2-051 | LGP-01 Atender pedido de exclusão do titular | parcial | E175 |
| H2-052 | LGP-02 Encarregado de dados (DPO) real | bloqueado | E176 |
| H2-054 | LGP-04 Prazo de guarda e expurgo do que foi… | bloqueado | E177 |
| H2-055 | DSH-01 Números reais no painel inicial | resolvido (E035/E036) | E036 |
| H2-057 | DSH-03 Painel OTIF por transportadora | parcial | E038 |
| H2-060 | DSH-06 Metas do painel executivo… | aberto | E037 |
| H2-062 | DSH-08 Criar alerta de custo | aberto | E069 |
| H2-063 | DSH-09 Disparar alerta de custo quando o… | aberto | E070 |
| H2-065 | DSH-11 Economia por consolidação de frete | resolvido (E035/E036) | E035 |
| H2-072 | DSH-18 Prazo da Rodonaves no calendário | bloqueado | E096 |
| H2-073 | DSH-19 Painéis atualizam sozinhos (tempo… | parcial | E072 |
| H2-075 | DSH-21 Gráfico de volume por hora | aberto | E039 |
| H2-076 | DSH-22 Status de sinal e GPS no HUD | parcial | E040 |
| H2-078 | ANA-02 Previsão de atraso sob demanda | parcial | E019 |
| H2-079 | ANA-03 Clima entra na previsão de atraso | bloqueado | E062 |
| H2-081 | ANA-05 Clima no assistente | bloqueado | E062 |
| H2-083 | ANA-07 Recomendações do widget inteligente… | aberto | E034 |
| H2-084 | ANA-08 Acurácia das previsões, meta e resumo… | parcial | E084 |
| H2-085 | ANA-09 Causa raiz e ROI das ações contra… | nv | E188 |
| H2-088 | ANA-12 Ler comprovante por OCR | parcial | E180 |
| H2-089 | ANA-13 Zonas de risco por clima | bloqueado | E062 |
| H2-090 | ANA-14 Auto-cura de dados (Nexus) | parcial | E047 |
| H2-091 | ANA-15 Log tático do Nexus | parcial | E073 |
| H2-092 | ANA-16 Executar protocolo Nexus no veículo | resolvido (E041) | E041 |
| H2-093 | ANA-17 Nexus Score do usuário | resolvido (E043) | E043 |
| H2-095 | ANA-19 Telemetria biométrica do motorista… | bloqueado | E042 |
| H2-097 | MAP-02 Pino no endereço certo (sem pino… | parcial | E051 |
| H2-098 | MAP-03 Transformar endereço em coordenada | parcial | E155 |
| H2-101 | MAP-06 Camada de clima no mapa | parcial | E062 |
| H2-103 | MAP-08 Otimizar e roteirizar rotas | parcial (E041 resolvido) | E041, E162 |
| H2-104 | MAP-09 Trocar provedor de mapa… | bloqueado | E162 |
| H2-105 | MAP-10 Cadastrar pontos de origem (centros… | parcial | E137 |
| H2-106 | MAP-11 Coordenadas em clientes, fornecedores… | aberto | E154 |
| H2-107 | MAP-12 Ajustar o local arrastando o pino | aberto | E156 |
| H2-110 | MAP-15 Rastreio em tempo real com balão… | parcial | E040 |
| H2-112 | MAP-17 Mapa e previsão de chegada na página… | parcial | E158 |
| H2-113 | MAP-18 Mapa de cobertura (quem atende este… | aberto | E150 |
| H2-115 | GAM-01 Ganhar XP pelo trabalho (coleta… | aberto | E152 |
| H2-116 | GAM-02 XP e moedas só pelo servidor (sem… | parcial | E015 |
| H2-117 | GAM-03 Subir de nível | parcial | E152 |
| H2-118 | GAM-04 Ganhar conquista por desempenho | parcial | E015 |
| H2-123 | GAM-09 Resgatar prêmio na loja | parcial | E015 |
| H2-124 | GAM-10 Cadastrar prêmios e dar baixa no… | parcial | E153 |
| H2-127 | NOT-02 Excluir notificação com confirmação | parcial | E068 |
| H2-128 | NOT-03 Notificação que ninguém forja | aberto | E014 |
| H2-129 | NOT-04 Respeitar minhas preferências de… | parcial | E068 |
| H2-130 | NOT-05 Push no celular | parcial | E003, E067 |
| H2-132 | NOT-07 WhatsApp ao cliente quando o status… | bloqueado | E076 |
| H2-133 | NOT-08 WhatsApp de alerta de atraso para a… | parcial | E076 |
| H2-134 | NOT-09 Enviar WhatsApp avulso pela tela | parcial | E019 |
| H2-136 | REG-01 Criar regra "se o status mudar, então… | parcial | E063 |
| H2-138 | REG-03 Ação "enviar e-mail" | aberto | E064 |
| H2-139 | REG-04 Ações de XP, moedas e WhatsApp nas… | parcial | E064 |
| H2-144 | REG-09 Exclusão lógica (nada some de verdade) | parcial | E087, E088 |
| H2-146 | REG-11 Apagar de vez o que está na lixeira | bloqueado | E177 |
| H2-147 | REG-12 Aviso de edição simultânea | parcial | E090 |
| H2-150 | REG-15 Contas de dinheiro sem erro de centavo | parcial | E089 |
| H2-151 | REG-16 Banco impede valor negativo ou… | parcial | E091 |
| H2-152 | REG-17 Teste automático de frete, OTIF e XP | parcial | E186 |
| H2-159 | CFG-07 Status real das integrações | parcial | E046 |
| H2-167 | CFG-15 Uma busca global que acha telas e… | parcial | E167 |
| H2-172 | PWA-03 Atualizar versão sem perder o que foi… | parcial | E166 |
| H2-174 | PWA-05 Consultar dados sem internet | aberto | E166 |
| H2-178 | PWA-09 Arrastar o mapa no celular sem voltar… | parcial | E163 |
| H2-179 | OBS-01 Ser avisado se o site cair (monitor… | bloqueado | E178 |
| H2-186 | OBS-08 Alerta de rollback e WAL | parcial | E058 |
| H2-188 | OBS-10 Metas de disponibilidade do produto… | bloqueado | E178 |
| H2-189 | OBS-11 Erros de tela chegam ao Sentry | parcial | E184 |
| H2-190 | OBS-12 Registrar falha de integração | parcial | E073 |
| H2-194 | OBS-16 Quality gate atualizado | parcial | E172 |
| H2-196 | OBS-18 Agendamentos (crons) sob controle de… | aberto | E057 |
| H2-198 | OBS-20 Documentação da API | bloqueado | E181 |
| H2-199 | OBS-21 Registro de decisões técnicas (ADR) | parcial | E087, E088 |
| H2-200 | OBS-22 Aviso de falha do deploy da `main` | aberto | E185 |
| H2-209 | BTX-09 Revogar o token antigo do webhook do… | bloqueado | E009 |
| H2-210 | BTX-10 IDs de SPA, alertas e chaves Bitrix… | parcial | E195 |
| H2-211 | BTX-11 Etapas de plano ligadas ao Bitrix | aberto | E195 |
| FRONT-038·I | Migrar `carrier-webhook-receiver`… | parcial | E075 |
| FRONT-110·I | Job `Contract Tests` bloqueante (`npm run… | parcial | E182 |
| FRONT-123·I | Painel de versões em `GestaoWebhooks`… | parcial | E056 |
| FRONT-124·I | Desligar v1 após 30 dias sem uso (decisão do… | bloqueado | E075 |
| FRONT-160·I | `@axe-core/playwright` em… | aberto | E182 |
| FRONT-182·I | CI sem repetição (`ci-nexus.yml`) +… | aberto | E182 |

## Itens do documento-mestre e do README de 14/12 (IDs próprios ou derivados)

| ID | Item | Destino |
|---|---|---|
| S1 | Credenciais das transportadoras legíveis por usuário comum | E004, E007, E008, E033 |
| S2 | Edge functions sem conferir quem chama | E024 (guarda no CI); as 10 edges foram fechadas em 786e307c |
| S3 | Servidor Braspress sem senha de entrada | E005, E020 |
| S4 | XP e moedas sem limite | E015 |
| S5 | Cadastro aberto; perfil podia trocar de organização | E010 (cadastro aberto); a troca de organização foi fechada em 58277e7 |
| S6 | Qualquer usuário aprova devolução e estorno | E004, E013, E033 |
| S7 | Bloqueio de login só no navegador | E018 |
| S8 | 2FA só na tela | E004, E016, E017 |
| S9 | Fotos de ocorrência podiam ser apagadas por qualquer logado | fora do plano: resolvido depois da auditoria (9401fef) |
| S10 | Logs e notificações forjáveis | E004, E014, E033 |
| S11 | WhatsApp da empresa com texto livre | E019 |
| S12 | Sem backup próprio; CSP com curinga | E026, E030, E031 |
| OBS-M41-01 | Conciliação casa só pelo valor e ignora erro de gravação | E085, E086 |
| OBS-M41-02 | "R$ 1.500" virava R$ 1,50 no servidor | fora do plano: resolvido depois da auditoria (#1082, 6b8c589b) |
| OBS-M41-03 | "Melhor custo-benefício" ignorava preço | fora do plano: resolvido depois da auditoria (4b10364); o que falta no motor está em E140 |
| OBS-M41-04 | Painel inventa números | E034, E035, E036 |
| OBS-M41-05 | OTIF somava entregas excluídas | fora do plano: resolvido depois da auditoria (migration 20261214123000); fórmula única em E038 |
| OBS-M41-06 | Alerta de custo grava outra coisa | E069, E070 |
| OBS-M41-07 | Ranking ignorava o período | fora do plano: resolvido depois da auditoria (4a98170d) |
| OBS-M42-01 | Auto-cura inventa data de entrega | E047 |
| OBS-M42-02 | Webhook marcava "saiu" e "não entregue" como entregue | fora do plano: resolvido depois da auditoria (d5c655d); dicionário único em E097 |
| OBS-M42-03 | Cotação dizia "enviado" sem enviar | fora do plano: resolvido depois da auditoria; reenvio real em E149 |
| OBS-M42-04 | Lalamove cotada em 0,0; Melhor Envio com caixa fixa | Lalamove resolvida (RTE-119); caixa fixa em E101 |
| OBS-M42-05 | Cotação Rodonaves quebrada | E060, E061, E103 |
| OBS-M42-06 | Link "Partilha Segura" abria vazio | fora do plano: resolvido depois da auditoria (1d30b1ae) |
| OBS-M42-07 | Rastreio Rodonaves não roda sozinho | E060 (falta credencial na edge); duplicação de ocorrência em E113 |
| OBS-M42-08 | Cancelar coleta Rodonaves em 1 clique | fora do plano: resolvido depois da auditoria (RTE-081); botão sem permissão em E106 |
| OBS-M42-09 | Três ações Rodonaves com campos trocados | E105 |
| OBS-M43-01 | Previsão de atraso recebia 401 | fora do plano: resolvido depois da auditoria (job 113) |
| OBS-M43-02 | Operador não muda status | E078 |
| OBS-M43-03 | Admin não trocava papel de usuário | fora do plano: resolvido depois da auditoria (d1bf72e5) |
| OBS-M43-04 | Regra "enviar e-mail" sempre falha | E064 |
| OBS-M43-05 | Aviso de status ao cliente | E076 |
| OBS-M43-06 | Log tático não gravava | fora do plano: resolvido depois da auditoria (9c21ef74) |
| OBS-M43-07 | Zonas de risco vazias | E062 |
| OBS-M43-08 | sla_alerts sem produtor; freight_webhooks sem consumidor | fora do plano: resolvido depois da auditoria (47e24755 e 37eff2cf); reenvio em E066 |
| OBS-M43-09 | Coletas fora do tempo real | E072 |
| OBS-M43-10 | Monitor com 1 de 8 sempre offline | fora do plano: resolvido depois da auditoria (6858898) |
| OBS-M43-11 | Total Express e Correios como "API homologada" | E045 |
| OBS-M43-12 | Webhook do Melhor Envio só no navegador | E133, E066 |
| OBS-M43-13 | "Testar conexão" Rodonaves e saúde falsa | E046 |
| OBS-M43-14 | F5 em /admin e menus de admin | menus resolvidos (H2-019); o resto de H2-018 está na matriz |
| OBS-M43-15 | Formulário perdido; exclusão em 1 clique | fora do plano: resolvido depois da auditoria (ConfirmProvider montado); rascunho na sessão expirada em E165 |
| OBS-M43-16 | Cadastro aceitava CNPJ e e-mail inválidos | fora do plano: resolvido depois da auditoria (44c779a5); planilha em E168 |
| OBS-M43-17 | PWA: ícones e recarga sozinha | ícones resolvidos (8209ee1d); recarga em E166 |
| OBS-M5-01 | aplicar-migration gravava ".sql" | fora do plano: resolvido depois da auditoria (b019851) |
| OBS-M5-02 | Crons fora do controle de versão | E057, E058 |
| OBS-M5-03 | Cópia Lovable ainda ligada | E028 |
| OBS-M5-04 | Retenção dupla de rate_limit_logs | E057 |
| OBS-M5-05 | Histórico de migrations fora do padrão | E059 |
| OBS-M5-06 | Teste de RLS não consegue falhar | E025 |
| OBS-M5-07 | Frete, OTIF e XP sem teste; bundle pesado | E186, E182 |
| OBS-M5-08 | Erro de tela não chegava ao Sentry | fora do plano: resolvido depois da auditoria (OLD-1128-06); falta a linha do código, em E184 |
| OBS-M5-09 | 81 arquivos de código morto; tabelas sem uso | E172, E192, E082 |
| OBS-M6-01 | Bitrix24: descomissionar | código já saiu; documentos em E195 |
| OBS-M7-01 | Documentos que afirmam coisa falsa | E191, E192, E194, E196 |
| OBS-M8-01 | Itens não verificados pela auditoria (segredos, Vercel, Braspress, Auth) | E002, E003, E005, E010 |
| OBS-1412-01 | Produção na Vercel deixando de receber merges por cota (README 14/12) | E002, E006 |
| OBS-PLANOS | 5 planos antigos no repositório com etapas repetidas e abertas | E197, E200 |
| OBS-DOC-MESTRE | Auditoria-mestre de 05/12 e consolidado de 14/12 precisam do estado final | E198–E200 |
| OBS-D-01 | Lalamove: paradas ausentes derrubam a cotação com erro genérico (`lalamove-api/index.ts:147`) | E125 |
| OBS-D-02 | Melhor Envio devolve a mensagem interna do erro (`melhor-envio-api/index.ts:428`) | E022 |
| OBS-D-03 | Alerta de atraso por WhatsApp repete a cada rodada nova (`predict-delays/index.ts:475-496`) | E019 |
| OBS-D-04 | Sete versões da biblioteca do Supabase nas edges (56 imports em 25/12) | E187 |
| OBS-D-05 | Deploy das funções usa a ferramenta em versão `latest` (`deploy-functions.yml:41`) | E183 |
| OBS-D-06 | Simulador do monitor de acurácia só usado por teste | E172 |
| OBS-D-07 | `integracoes.md:55` cita o A-Ticket, que não é o canal usado | E192 |
| OBS-D-08 | Consulta de país do login por endereço sem criptografia (`validate-login/index.ts:36`) | E018 |
| OBS-J-01 | Dois ADRs com o número 0017 | E194 |
| OBS-J-02 | `vercel.json:24` bloqueia GPS, o que impediria a página do motorista | E161 |
| OBS-J-03 | Secret `ALLOWED_ORIGINS`: se faltar, o navegador perde o acesso às edges | E003 |
| OBS-J-04 | Duas migrations com a mesma versão 20261207023000 | fora do plano: resolvido depois da auditoria (0 versões repetidas em `supabase/migrations` em 25/12) |
