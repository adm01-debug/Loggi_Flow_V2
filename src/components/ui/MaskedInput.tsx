import React, { forwardRef } from 'react';
import { Input } from './input';
import { cn } from '@/lib/utils';
import { maskCNPJ, maskPhone, maskCEP, maskCPFCNPJ } from '@/lib/formatters';

interface MaskedInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  maskType: 'cnpj' | 'cpf-cnpj' | 'phone' | 'cep';
  error?: boolean;
}

/** Teclado certo no celular: documento e CEP sao numeros, telefone abre o de ligacao. */
const TECLADO_POR_MASCARA: Record<MaskedInputProps["maskType"], "numeric" | "tel"> = {
  cnpj: "numeric",
  "cpf-cnpj": "numeric",
  cep: "numeric",
  phone: "tel",
};

export const MaskedInput = forwardRef<HTMLInputElement, MaskedInputProps>(
  ({ maskType, onChange, className, error, ...props }, ref) => {
    const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
      let value = e.target.value;
      
      switch (maskType) {
        case 'cnpj':
          value = maskCNPJ(value);
          break;
        case 'cpf-cnpj':
          value = maskCPFCNPJ(value);
          break;
        case 'phone':
          value = maskPhone(value);
          break;
        case 'cep':
          value = maskCEP(value);
          break;
      }
      
      // Update the event value to be formatted
      e.target.value = value;
      if (onChange) onChange(e);
    };

    return (
      <Input
        inputMode={TECLADO_POR_MASCARA[maskType]}
        {...props}
        ref={ref}
        onChange={handleInput}
        className={cn(
          error && "border-destructive focus-visible:ring-destructive",
          className
        )}
      />
    );
  }
);

MaskedInput.displayName = 'MaskedInput';
