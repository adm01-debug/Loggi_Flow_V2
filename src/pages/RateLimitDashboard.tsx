import { MainLayout } from "@/components/layout/MainLayout";
import { RateLimitDashboardPanel } from "@/components/security/RateLimitDashboardPanel";
import { PageHeader } from "@/components/common/PageHeader";
import { Gauge } from "lucide-react";

export default function RateLimitDashboard() {
  return (
    <MainLayout>
      <div className="space-y-6">
        <PageHeader
          title="Rate Limiting Dashboard"
          description="Monitore e gerencie limites de requisições por IP"
          icon={Gauge}
        />
        <RateLimitDashboardPanel />
      </div>
    </MainLayout>
  );
}
