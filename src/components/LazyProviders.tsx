import { ReactNode } from "react";
import { AchievementProvider } from "@/hooks/gamification/useAchievementNotifications";
import { AchievementNotificationContainer } from "@/components/achievements/AchievementNotification";
import { TimezoneProvider } from "@/hooks/common/useTimezone";
import { SessionTimeoutWarning } from "@/components/security/SessionTimeoutWarning";
import { NewDeviceDetector } from "@/components/security/NewDeviceDetector";
import { SecurityPushNotificationProvider } from "@/components/security/SecurityPushNotificationProvider";
import { DbRegressionAlerts } from "@/features/db-observability";
import { LiveRegionProvider } from "@/components/accessibility/LiveRegion";
import { ReducedMotionProvider } from "@/components/accessibility/ReducedMotion";

interface Props {
  children: ReactNode;
}

function LazyProviders({ children }: Props) {
  return (
    <ReducedMotionProvider>
      <LiveRegionProvider>
        <TimezoneProvider>
          <AchievementProvider>
            <AchievementNotificationContainer />
            <SessionTimeoutWarning />
            <NewDeviceDetector />
            <SecurityPushNotificationProvider />
            <DbRegressionAlerts />
            {children}
          </AchievementProvider>
        </TimezoneProvider>
      </LiveRegionProvider>
    </ReducedMotionProvider>
  );
}

export default LazyProviders;
