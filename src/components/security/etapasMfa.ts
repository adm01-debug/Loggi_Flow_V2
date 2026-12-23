import { type Step } from "@/components/common/StepProgress";

/**
 * Etapas 086/087 do plano de UX: a ativação do 2FA mostra "Etapa X de 2" com o
 * mesmo `StepProgress` dos outros fluxos multietapa, para o usuário saber
 * quanto falta antes de começar.
 *
 * As duas etapas foram escritas em `MFAEnroll.tsx`, que nunca foi montado em
 * tela nenhuma — as etapas ficaram marcadas como fechadas com base num arquivo
 * que o usuário jamais viu. O texto é o daquele arquivo; o que muda é o lugar:
 * agora vive aqui e é consumido pelo fluxo vivo (o card de `TwoFactorSetup`,
 * que é a etapa 1, e o `ConfigurarMfaDialog`, que é a etapa 2).
 */
export const ETAPAS_MFA: Step[] = [
  {
    id: "preparar",
    title: "Preparar o aplicativo",
    description: "Baixar o autenticador e continuar",
  },
  {
    id: "confirmar",
    title: "Confirmar o codigo",
    description: "Escanear o QR e digitar os 6 digitos",
  },
];
