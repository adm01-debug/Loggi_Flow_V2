--
-- Renumerada de 20261210000000 para 20261215103000 ao recuperar o trabalho da branch
-- claude/chore-flags-seed-261209-1810 (ficou sem PR e nunca chegou a main). O conteudo
-- abaixo e o original, sem alteracao; o horario novo so coloca a migration depois da
-- ultima ja aplicada (20261214123000) para a ordem do schema continuar correta.
--
-- Etapa 034 do plano de transportadoras: linhas de flag para o carrier-gateway.
--
-- Sem estas linhas a tela de administracao de feature flags nao tem o que ligar ou
-- desligar, e "desligar uma automacao em um clique" fica sem efeito: o gateway so
-- bloqueia quando encontra a linha com is_enabled = false (flag ausente = liberado,
-- que e o estado normal e mantem o comportamento intacto).
--
-- Todas nascem LIGADAS: a migration registra o que existe, nao muda comportamento.
-- Chave `carrier:<slug>` derruba a transportadora inteira; `carrier:<slug>:<operacao>`
-- derruba so aquela operacao e vence a chave global. Para liberar primeiro para admin,
-- grave metadata {"apenas_admin": true} na linha.
--
-- ON CONFLICT DO NOTHING: quem ja tem a linha com um valor escolhido pelo dono nao e
-- sobrescrito ao rodar a migration de novo noutro ambiente.

INSERT INTO public.feature_flags (key, is_enabled, description) VALUES
  ('carrier:rodonaves', true, 'Transportadora Rodonaves: desliga todas as operacoes de uma vez'),
  ('carrier:lalamove', true, 'Transportadora Lalamove: desliga todas as operacoes de uma vez'),
  ('carrier:melhor-envio', true, 'Transportadora Melhor Envio: desliga todas as operacoes de uma vez'),
  ('carrier:total-express', true, 'Transportadora Total Express: desliga todas as operacoes de uma vez'),
  ('carrier:frota', true, 'Transportadora frota propria: desliga todas as operacoes de uma vez'),
  ('carrier:rodonaves:quote', true, 'Transportadora Rodonaves, operacao cotacao: desliga so esta operacao'),
  ('carrier:rodonaves:book', true, 'Transportadora Rodonaves, operacao cotacao com protocolo: desliga so esta operacao'),
  ('carrier:rodonaves:pickup', true, 'Transportadora Rodonaves, operacao coleta: desliga so esta operacao'),
  ('carrier:rodonaves:track', true, 'Transportadora Rodonaves, operacao rastreio: desliga so esta operacao'),
  ('carrier:rodonaves:proof', true, 'Transportadora Rodonaves, operacao comprovante: desliga so esta operacao'),
  ('carrier:rodonaves:cancel', true, 'Transportadora Rodonaves, operacao cancelamento: desliga so esta operacao'),
  ('carrier:rodonaves:coverage', true, 'Transportadora Rodonaves, operacao cobertura: desliga so esta operacao'),
  ('carrier:rodonaves:invoices', true, 'Transportadora Rodonaves, operacao faturas: desliga so esta operacao'),
  ('carrier:lalamove:quote', true, 'Transportadora Lalamove, operacao cotacao: desliga so esta operacao'),
  ('carrier:lalamove:book', true, 'Transportadora Lalamove, operacao cotacao com protocolo: desliga so esta operacao'),
  ('carrier:lalamove:pickup', true, 'Transportadora Lalamove, operacao coleta: desliga so esta operacao'),
  ('carrier:lalamove:track', true, 'Transportadora Lalamove, operacao rastreio: desliga so esta operacao'),
  ('carrier:lalamove:proof', true, 'Transportadora Lalamove, operacao comprovante: desliga so esta operacao'),
  ('carrier:lalamove:cancel', true, 'Transportadora Lalamove, operacao cancelamento: desliga so esta operacao'),
  ('carrier:lalamove:coverage', true, 'Transportadora Lalamove, operacao cobertura: desliga so esta operacao'),
  ('carrier:lalamove:invoices', true, 'Transportadora Lalamove, operacao faturas: desliga so esta operacao'),
  ('carrier:melhor-envio:quote', true, 'Transportadora Melhor Envio, operacao cotacao: desliga so esta operacao'),
  ('carrier:melhor-envio:book', true, 'Transportadora Melhor Envio, operacao cotacao com protocolo: desliga so esta operacao'),
  ('carrier:melhor-envio:pickup', true, 'Transportadora Melhor Envio, operacao coleta: desliga so esta operacao'),
  ('carrier:melhor-envio:track', true, 'Transportadora Melhor Envio, operacao rastreio: desliga so esta operacao'),
  ('carrier:melhor-envio:proof', true, 'Transportadora Melhor Envio, operacao comprovante: desliga so esta operacao'),
  ('carrier:melhor-envio:cancel', true, 'Transportadora Melhor Envio, operacao cancelamento: desliga so esta operacao'),
  ('carrier:melhor-envio:coverage', true, 'Transportadora Melhor Envio, operacao cobertura: desliga so esta operacao'),
  ('carrier:melhor-envio:invoices', true, 'Transportadora Melhor Envio, operacao faturas: desliga so esta operacao'),
  ('carrier:total-express:quote', true, 'Transportadora Total Express, operacao cotacao: desliga so esta operacao'),
  ('carrier:total-express:book', true, 'Transportadora Total Express, operacao cotacao com protocolo: desliga so esta operacao'),
  ('carrier:total-express:pickup', true, 'Transportadora Total Express, operacao coleta: desliga so esta operacao'),
  ('carrier:total-express:track', true, 'Transportadora Total Express, operacao rastreio: desliga so esta operacao'),
  ('carrier:total-express:proof', true, 'Transportadora Total Express, operacao comprovante: desliga so esta operacao'),
  ('carrier:total-express:cancel', true, 'Transportadora Total Express, operacao cancelamento: desliga so esta operacao'),
  ('carrier:total-express:coverage', true, 'Transportadora Total Express, operacao cobertura: desliga so esta operacao'),
  ('carrier:total-express:invoices', true, 'Transportadora Total Express, operacao faturas: desliga so esta operacao'),
  ('carrier:frota:quote', true, 'Transportadora frota propria, operacao cotacao: desliga so esta operacao'),
  ('carrier:frota:book', true, 'Transportadora frota propria, operacao cotacao com protocolo: desliga so esta operacao'),
  ('carrier:frota:pickup', true, 'Transportadora frota propria, operacao coleta: desliga so esta operacao'),
  ('carrier:frota:track', true, 'Transportadora frota propria, operacao rastreio: desliga so esta operacao'),
  ('carrier:frota:proof', true, 'Transportadora frota propria, operacao comprovante: desliga so esta operacao'),
  ('carrier:frota:cancel', true, 'Transportadora frota propria, operacao cancelamento: desliga so esta operacao'),
  ('carrier:frota:coverage', true, 'Transportadora frota propria, operacao cobertura: desliga so esta operacao'),
  ('carrier:frota:invoices', true, 'Transportadora frota propria, operacao faturas: desliga so esta operacao')
ON CONFLICT (key) DO NOTHING;
