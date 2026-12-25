import * as React from "react";
import { animate } from "framer-motion";
import { useEffect, useState } from "react";

// Animated counter hook with high precision
export function useAnimatedCounter(value: number, duration: number = 1.5) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const controls = animate(0, value, {
      duration,
      ease: [0.34, 1.56, 0.64, 1],
      onUpdate: (v) => setDisplayValue(Math.round(v)),
    });
    return () => controls.stop();
  }, [value, duration]);

  return displayValue;
}

// Ultra-precise Sparkline with tactical aesthetic
export function TacticalSparkline({ data, color }: { data: number[]; color: string }) {
  if (!data || data.length < 2) return null;

  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const width = 100;
  const height = 40;
  const padding = 4;

  const points = data
    .map((val, i) => {
      const x = padding + (i / (data.length - 1)) * (width - 2 * padding);
      const y =
        height - padding - ((val - min) / range) * (height - 2 * padding);
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="relative group/sparkline overflow-visible">
      <svg
        width={width}
        height={height}
        className="overflow-visible filter drop-shadow-[0_0_12px_rgba(var(--primary-rgb),0.5)]"
      >
        <defs>
          <linearGradient
            id={`spark-grad-${color}`}
            x1="0%"
            y1="0%"
            x2="0%"
            y2="100%"
          >
            <stop offset="0%" stopColor={color} stopOpacity="0.4" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <m.path
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 2, ease: "circOut" }}
          d={`M ${points} L ${padding + (width - 2 * padding)},${height} L ${padding},${height} Z`}
          fill={`url(#spark-grad-${color})`}
          className="pointer-events-none"
        />
        <m.polyline
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 2, ease: "circOut" }}
          fill="none"
          stroke={color}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />
        <m.circle
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 1.5, type: "spring", stiffness: 100 }}
          cx={padding + (width - 2 * padding)}
          cy={
            height -
            padding -
            ((data[data.length - 1] - min) / range) * (height - 2 * padding)
          }
          r="4"
          fill={color}
          className="animate-pulse shadow-[0_0_15px_white]"
        />
      </svg>
    </div>
  );
}
