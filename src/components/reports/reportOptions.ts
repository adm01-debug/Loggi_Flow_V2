import { BarChart3, ClipboardList, DollarSign, Package, Target, Truck } from "lucide-react";

export const REPORT_TYPES = [
  { value: "entregas", label: "Entregas", icon: Package },
  { value: "coletas", label: "Coletas", icon: Truck },
  { value: "custos", label: "Custos Logísticos", icon: DollarSign },
  { value: "sla", label: "SLA Performance", icon: Target },
  { value: "expedicao_diaria", label: "Resumo da Expedição", icon: ClipboardList },
];

export const FREQUENCIES = [
  { value: "daily", label: "Diário" },
  { value: "weekly", label: "Semanal" },
  { value: "monthly", label: "Mensal" },
];

export const DAYS_OF_WEEK = [
  { value: 0, label: "Domingo" },
  { value: 1, label: "Segunda" },
  { value: 2, label: "Terça" },
  { value: 3, label: "Quarta" },
  { value: 4, label: "Quinta" },
  { value: 5, label: "Sexta" },
  { value: 6, label: "Sábado" },
];

export const getReportIcon = (type: string) =>
  REPORT_TYPES.find((r) => r.value === type)?.icon || BarChart3;

export const getFrequencyLabel = (freq: string) =>
  FREQUENCIES.find((f) => f.value === freq)?.label || freq;
