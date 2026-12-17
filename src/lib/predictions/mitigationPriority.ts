/**
 * Prioridade de uma mitigação. Mora em módulo próprio porque é o único tipo que
 * `mitigationRecommender` e `mitigationROI` compartilham — deixá-lo em um deles
 * cria dependência circular entre os dois.
 */
export type MitigationPriority = "alta" | "media" | "baixa";
