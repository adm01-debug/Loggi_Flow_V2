import { useEffect, useState } from "react";
import { animate } from "framer-motion";

// Animated counter hook with high precision
function useAnimatedCounter(value: number, duration: number = 1.5) {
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

export { useAnimatedCounter };
