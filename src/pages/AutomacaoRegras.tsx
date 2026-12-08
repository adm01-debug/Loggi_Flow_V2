import { MainLayout } from "@/components/layout/MainLayout";
import { BusinessRulesManager } from "@/components/automation/BusinessRulesManager";
import { RuleExecutionLogs } from "@/components/automation/RuleExecutionLogs";
import { PageHeader } from "@/components/common/PageHeader";
import { Zap } from "lucide-react";

export default function AutomacaoRegras() {
  return (
    <MainLayout>
      <div className="space-y-6">
        <PageHeader
          title="Automação de Regras"
          description="Configure regras automáticas sem programação"
          icon={Zap}
        />
        <BusinessRulesManager />
        <RuleExecutionLogs />
      </div>
    </MainLayout>
  );
}
