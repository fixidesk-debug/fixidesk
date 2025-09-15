import { DashboardLayout } from "@/components/dashboard/dashboard-layout";
import UnifiedCRMDashboard from "@/components/crm/UnifiedCRMDashboard";

export default function CRM() {
  return (
    <DashboardLayout>
      <UnifiedCRMDashboard />
    </DashboardLayout>
  );
}
