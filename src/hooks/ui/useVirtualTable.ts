import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef } from "react";

interface UseVirtualTableOptions {
  count: number;
  estimateSize?: number;
  overscan?: number;
}

export function useVirtualTable({
  count,
  estimateSize = 60,
  overscan = 5,
}: UseVirtualTableOptions) {
  const parentRef = useRef<HTMLDivElement>(null);

  // @tanstack/react-virtual devolve funcoes fechadas sobre estado interno que o
  // React Compiler nao consegue memoizar com seguranca; o hook funciona
  // normalmente, apenas fica fora da otimizacao automatica.
  // eslint-disable-next-line react-hooks/incompatible-library
  const rowVirtualizer = useVirtualizer({
    count,
    getScrollElement: () => parentRef.current,
    estimateSize: () => estimateSize,
    overscan,
  });

  return {
    parentRef,
    rowVirtualizer,
    virtualItems: rowVirtualizer.getVirtualItems(),
    totalSize: rowVirtualizer.getTotalSize(),
    scrollToIndex: rowVirtualizer.scrollToIndex,
  };
}
