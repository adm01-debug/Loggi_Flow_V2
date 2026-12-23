import React, { useEffect, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";

interface VirtualizedListProps<T> {
  items: T[];
  renderItem: (item: T, index: number) => React.ReactNode;
  estimateSize?: number;
  overscan?: number;
  className?: string;
  onScroll?: (event: React.UIEvent<HTMLDivElement>) => void;
}

export function VirtualizedList<T>({
  items,
  renderItem,
  estimateSize = 100,
  overscan = 5,
  className = "",
  onScroll,
}: VirtualizedListProps<T>) {
  const parentRef = useRef<HTMLDivElement>(null);
  // Sem altura calculada (jsdom, SSR ou container oculto) nao existe janela de
  // rolagem para virtualizar: nesses casos a lista inteira e' renderizada.
  const [semLayout, setSemLayout] = useState(false);

  useEffect(() => {
    const el = parentRef.current;
    if (!el) return;
    const medir = () => setSemLayout(el.clientHeight === 0);
    medir();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(medir);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // @tanstack/react-virtual devolve funcoes fechadas sobre estado interno que o
  // React Compiler nao consegue memoizar com seguranca; o componente funciona
  // normalmente, apenas fica fora da otimizacao automatica.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => estimateSize,
    overscan,
  });

  return (
    <div
      ref={parentRef}
      className={`overflow-auto relative ${className}`}
      style={{ height: "100%", width: "100%" }}
      onScroll={onScroll}
    >
      {semLayout ? (
        <div>
          {items.map((item, index) => (
            <div key={index}>{renderItem(item, index)}</div>
          ))}
        </div>
      ) : (
        <div
          style={{
            height: `${virtualizer.getTotalSize()}px`,
            width: "100%",
            position: "relative",
          }}
        >
          {virtualizer.getVirtualItems().map((virtualItem) => (
            <div
              key={virtualItem.key}
              data-index={virtualItem.index}
              ref={virtualizer.measureElement}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                transform: `translateY(${virtualItem.start}px)`,
              }}
            >
              {renderItem(items[virtualItem.index], virtualItem.index)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
