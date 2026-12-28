import {
  Gift,
  Award,
  Crown,
  Coffee,
  Shirt,
  Mouse,
  Fuel,
  UtensilsCrossed,
  Package,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

export const iconMap: Record<string, LucideIcon> = {
  Gift,
  Award,
  Crown,
  Coffee,
  Shirt,
  Mouse,
  Fuel,
  UtensilsCrossed,
  Package,
  Sparkles,
};

export const ICONES_RECOMPENSA = [
  { value: "Gift", label: "Presente" },
  { value: "Award", label: "Medalha" },
  { value: "Crown", label: "Coroa" },
  { value: "Coffee", label: "Café" },
  { value: "Shirt", label: "Camiseta" },
  { value: "Mouse", label: "Mouse" },
  { value: "Fuel", label: "Combustível" },
  { value: "UtensilsCrossed", label: "Refeição" },
  { value: "Package", label: "Pacote" },
  { value: "Sparkles", label: "Brilho" },
];

/** As quatro primeiras têm aba própria na loja; "geral" aparece só em "Todos". */
export const CATEGORIAS_RECOMPENSA = [
  { value: "alimentacao", label: "Alimentação" },
  { value: "vestuario", label: "Vestuário" },
  { value: "tecnologia", label: "Tecnologia" },
  { value: "experiencia", label: "Experiências" },
  { value: "geral", label: "Geral" },
];

export const RARIDADES_RECOMPENSA = [
  { value: "common", label: "Comum" },
  { value: "rare", label: "Raro" },
  { value: "epic", label: "Épico" },
  { value: "legendary", label: "Lendário" },
];
