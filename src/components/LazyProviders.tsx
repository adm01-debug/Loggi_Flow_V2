import { ReactNode } from "react";
import { AchievementProvider } from "@/hooks/gamification/useAchievementNotifications";
import { AchievementNotificationContainer } from "@/components/achievements/AchievementNotification";
import { TimezoneProvider } from "@/hooks/common/useTimezone";
import { SessionTimeoutWarning } from "@/components/security/SessionTimeoutWarning";
import { NewDeviceDetector } from "@/components/security/NewDeviceDetector";
import { SecurityPushNotificationProvider } from "@/components/security/SecurityPushNotificationProvider";
import { SLAMonitorProvider } from "@/components/notifications/SLAMonitorProvider";
import { DbRegressionAlerts } from "@/features/db-observability";
import { LiveRegionProvider } from "@/components/accessibility/LiveRegion";
import { ReducedMotionProvider } from "@/components/accessibility/ReducedMotion";
import { MotionSeguro } from "@/components/accessibility/MotionSeguro";

interface Props {
  children: ReactNode;
}

function LazyProviders({ children }: Props) {
  return (
    <ReducedMotionProvider>
      <MotionSeguro>
        <LiveRegionProvider>
          <TimezoneProvider>
            <AchievementProvider>
              <AchievementNotificationContainer />
              <SessionTimeoutWarning />
              <NewDeviceDetector />
              <SecurityPushNotificationProvider />
              <SLAMonitorProvider />
              <DbRegressionAlerts />
              {children}
            </AchievementProvider>
          </TimezoneProvider>
        </LiveRegionProvider>
      </MotionSeguro>
    </ReducedMotionProvider>
  );
}

export default LazyProviders;
