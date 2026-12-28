import { useState, useEffect, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, X, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Componente de Input de Busca
 *
 * @module components/SearchInput
 */

interface SearchInputProps {
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  isLoading?: boolean;
  debounceMs?: number;
  className?: string;
  showClear?: boolean;
}

/**
 * O valor externo e acompanhado comparando a prop com a ultima prop vista em vez
 * de `setState` dentro de um efeito: o efeito rodaria a cada mudanca de `value` e
 * brigaria com o que o usuario esta digitando.
 */
export function SearchInput({
  value: externalValue,
  onChange,
  placeholder = 'Buscar...',
  isLoading = false,
  debounceMs = 300,
  className,
  showClear = true,
}: SearchInputProps) {
  const [internalValue, setInternalValue] = useState(externalValue ?? '');
  const [valorExternoVisto, setValorExternoVisto] = useState(externalValue);

  if (externalValue !== valorExternoVisto) {
    setValorExternoVisto(externalValue);
    if (externalValue !== undefined && externalValue !== internalValue) {
      setInternalValue(externalValue);
    }
  }

  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      if (internalValue !== externalValue) {
        onChangeRef.current(internalValue);
      }
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [internalValue, debounceMs, externalValue]);

  const handleClear = () => {
    setInternalValue('');
    onChange('');
  };

  return (
    <div className={cn('relative', className)}>
      {/* E015: o icone vai pela prop leftIcon do Input, nao como <Search absolute>
          solto antes dele — input.test.tsx reprova esse padrao. */}
      <Input
        type="text"
        value={internalValue}
        onChange={(e) => setInternalValue(e.target.value)}
        placeholder={placeholder}
        leftIcon={<Search className="h-4 w-4" />}
        className="pr-10"
      />
      <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
        {isLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        {showClear && internalValue && !isLoading && (
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={handleClear}
          >
            <X className="h-4 w-4" />
            <span className="sr-only">Limpar busca</span>
          </Button>
        )}
      </div>
    </div>
  );
}

export default SearchInput;