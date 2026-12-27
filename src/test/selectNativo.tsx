import type { ReactNode } from "react";

/**
 * O Select do Radix não abre no jsdom. Para os testes que precisam escolher uma
 * opção: `vi.mock("@/components/ui/select", () => import("@/test/selectNativo"))`.
 */
export function Select({
  value,
  onValueChange,
  children,
}: {
  value?: string;
  onValueChange?: (v: string) => void;
  children?: ReactNode;
}) {
  return (
    <select
      aria-label="select-nativo"
      value={value ?? ""}
      onChange={(e) => onValueChange?.(e.target.value)}
    >
      <option value="">Selecione</option>
      {children}
    </select>
  );
}
export const SelectContent = ({ children }: { children?: ReactNode }) => (
  <>{children}</>
);
export const SelectItem = ({
  value,
  children,
}: {
  value: string;
  children?: ReactNode;
}) => <option value={value}>{children}</option>;
export const SelectTrigger = () => null;
export const SelectValue = () => null;
