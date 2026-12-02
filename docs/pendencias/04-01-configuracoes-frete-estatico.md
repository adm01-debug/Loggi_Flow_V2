# 4.1 — ConfiguracoesFrete estático (só {})

- **Origem**: seção 4 (blocos) da auditoria 2026-11-20.
- **Detalhe**: Telas estáticas — ConfiguracoesFrete.tsx.
- **Estado real**: verificar na execução (lista os arquivos específicos).
- **Status**: RESOLVIDO (2026-12-02) — a aba automação para de prometer o que não existe
- **Evidência (2026-11-29)**: Confirmado: git log --oneline 99ca866..HEAD -- src/pages/ConfiguracoesFrete.tsx mostra e6c1374 (PR #262, 04-01). Malha e integracoes com persistência real: regioes_atendidas gravado via updateCarrier.mutate (:269,288), coverage_type (:279), freight_integration_mappings com insert/update reais (:159,204,224), NormalizationMapping importado e usado (:60-62,681,1134). Tabelas confirmadas em produção (origin/contexto:docs/contexto/supabase/tables/public/transportadoras.md e freight_integration_mappings.md existem com RLS). Aba automacao confirmada como só estado local: ConfiguracoesFrete.tsx:106-107 'const [autoRetries, setAutoRetries] = useState(true)' e 'const [autoOcr, setAutoOcr] = useState(true)'; grep em todo o arquivo mostra autoRetries/autoOcr usados só nos Switch (:1194-1196,1213), sem nenhuma chamada supabase, sem leitura/gravação em transportadoras.non_api_config nem em nenhuma outra tabela. Max Retries/Intervalo/Timeout seguem literais '3'/'15m'/'60m' (:1245,1251,1257), agora rotulados 'Valores de referência da política de retry padrão do produto' (:1264). Log 'Nexus RPA Status' (:1220) é mock fixo, rotulado 'Simulação de exemplo — consulte o monitor real em Operação & Telemetria' (:1223-1224).
- **Falta (2026-11-29)**: Aba automacao em src/pages/ConfiguracoesFrete.tsx:1166-1268. autoRetries/autoOcr (:106-107) continuam sem persistência e sem consumidor real no backend — hoje o usuário liga/desliga sem efeito algum e o estado se perde ao recarregar.
- **Resolução (2026-12-02)**: a aba **automacao** era o resíduo que faltava. Os dois interruptores
  (`autoRetries` e `autoOcr`) eram `useState(true)` **sem persistência e sem consumidor**: o usuário
  ligava/desligava, nada acontecia, e o estado se perdia ao recarregar.
  - **Por que não persistir em vez de desabilitar**: não existe no backend retentativa automática de
    disparo nem captura automática de PDF/print. A edge `ocr-receipt-processor` existe, mas **ninguém a
    chama sozinha**. Guardar a escolha num banco sem quem a leia só persistiria a mentira — o usuário
    continuaria achando que ligou algo.
  - **O que entra**: os dois cartões ficam (descrevem o plano), os interruptores viraram um selo
    **"Indisponível"**, e a aba abre com um aviso em destaque dizendo que a automação **não está
    implementada** e que antes os controles não tinham efeito nenhum.
- **Falta (do dono)**: se a automação for prioridade, é trabalho de servidor — fila de retentativa para
  falha de disparo e um gatilho que chame `ocr-receipt-processor` ao receber anexo. Aí os interruptores
  voltam, com persistência (as feature flags da ficha `06-04` já servem) e com quem os leia.
