/* eslint-disable no-empty, no-useless-escape */
import { supabase } from "@/integrations/supabase/client";
import { z } from "zod";

// O IP do login nao e mais buscado no navegador: api.ipify.org era um terceiro
// recebendo o IP do usuario a cada abertura da tela e, pior, o valor ia no corpo
// de validate-login — quem chamasse a function direto escolhia o proprio IP e
// passava por cima de geobloqueio e lista de acesso. Quem resolve isso agora e
// supabase/functions/_shared/ipCliente.ts, nos headers da requisicao.

export interface ValidateLoginResult {
  allowed: boolean;
  reason?: string;
  lockout_ends_at?: string;
  remaining_seconds?: number;
  failure_count?: number;
}

export async function validateLoginIP(
  email: string,
): Promise<ValidateLoginResult> {
  try {
    const { data, error } = await supabase.functions.invoke("validate-login", {
      body: { email, user_agent: navigator.userAgent },
    });
    if (error) return { allowed: true };
    return data as ValidateLoginResult;
  } catch {
    return { allowed: true };
  }
}

export async function logLoginAttempt(
  email: string,
  success: boolean,
  failureReason?: string,
): Promise<void> {
  try {
    await supabase.functions.invoke("log-login-attempt", {
      body: {
        email,
        user_agent: navigator.userAgent,
        success,
        failure_reason: failureReason,
      },
    });
  } catch {}
}

export const loginSchema = z.object({
  email: z.string().email("Email inválido"),
  password: z.string().min(6, "Senha deve ter no mínimo 6 caracteres"),
});

export const signupSchema = z.object({
  email: z.string().email("Email inválido"),
  password: z
    .string()
    .min(8, "Senha deve ter no mínimo 8 caracteres")
    .regex(
      /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/,
      "Senha deve conter pelo menos um caractere especial",
    ),
  fullName: z.string().min(2, "Nome deve ter no mínimo 2 caracteres"),
});
