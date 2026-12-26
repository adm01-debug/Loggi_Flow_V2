// Hooks - barrel export
// ============================================

// SO os modulos que o produto importa daqui. O resto do repositorio importa
// cada hook direto (`@/hooks/logistics/useFreightQuotation`), e um `export *`
// para modulo sem leitor nao e codigo morto inofensivo: ele derruba todo o
// grafo do modulo em toda tela que toca o barril. Ao aposentar um import de
// `@/hooks`, tire tambem a linha correspondente aqui.
export { useIntegrationValidation } from "./security/useIntegrationValidation";

export {
  useAchievementNotifications,
  AchievementProvider,
} from "./gamification/useAchievementNotifications";

export * from "./notifications/useNotificationPreferences";

export * from "./logistics/useFreightQuotation";
export * from "./logistics/useQuotationFlow";
export * from "./logistics/useConciliacao";
export * from "./logistics/useTransportadoraRotas";
export * from "./logistics/useCotacoesMulticanal";
export * from "./logistics/useLogisticaReversaReal";

export { useToast, toast } from "./ui/use-toast";
