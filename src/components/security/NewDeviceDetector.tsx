import { useRegistrarSessao } from "@/hooks/auth/useDeviceSessions";
import { useNewDeviceDetection } from "@/hooks/auth/useNewDeviceDetection";

export function NewDeviceDetector() {
  // This hook automatically checks for new devices on mount
  useNewDeviceDetection();
  useRegistrarSessao();

  // This is a utility component, it doesn't render anything
  return null;
}
