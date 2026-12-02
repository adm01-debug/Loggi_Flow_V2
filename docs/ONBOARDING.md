# Onboarding do Desenvolvedor (LogiFlow 10/10)

## Checklist Inicial (Objetivo: < 4h)

1. **Clone**: git clone <repo>
2. **Dependências**: npm install
3. **Ambiente**: cp .env.example .env (solicitar secrets ao admin)
4. **Local DB**: supabase start (requer Docker)
5. **Seeds**: supabase db reset (aplica migrations + seeds)
6. **Vite**: npm run dev

## Padrões de Código

- Máximo 400 linhas por arquivo — aviso do ESLint (`max-lines: warn 400`), dentro do orçamento de
  `.warning-budget.json`; 67 arquivos legados suprimem a regra. Arquivo novo nasce abaixo de 400.
- React Query para todos os estados assíncronos.
- Hooks para lógica de negócio, Componentes para UI.
