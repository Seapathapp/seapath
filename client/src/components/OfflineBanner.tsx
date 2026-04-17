import { WifiOff, RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import { useNetworkStatus } from "@/hooks/use-network-status";
import { type SyncStatus } from "@/hooks/use-offline-queue";

interface OfflineBannerProps {
  syncStatus: SyncStatus;
  queueLength: number;
}

export function OfflineBanner({ syncStatus, queueLength }: OfflineBannerProps) {
  const networkStatus = useNetworkStatus();
  const isOffline = networkStatus === "offline";

  if (!isOffline && syncStatus === "idle") return null;

  if (isOffline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="w-full px-4 py-2 flex items-center justify-center gap-2 text-[12px] font-semibold"
        style={{ background: "#1e293b", color: "#f8fafc" }}
      >
        <WifiOff className="h-3.5 w-3.5 shrink-0" />
        <span>
          You're offline
          {queueLength > 0 && (
            <> — {queueLength} change{queueLength !== 1 ? "s" : ""} will sync when you reconnect</>
          )}
        </span>
      </div>
    );
  }

  if (syncStatus === "syncing") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="w-full px-4 py-2 flex items-center justify-center gap-2 text-[12px] font-semibold"
        style={{ background: "#1d4ed8", color: "#ffffff" }}
      >
        <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" />
        <span>Syncing offline changes…</span>
      </div>
    );
  }

  if (syncStatus === "synced") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="w-full px-4 py-2 flex items-center justify-center gap-2 text-[12px] font-semibold"
        style={{ background: "#16a34a", color: "#ffffff" }}
      >
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>All changes synced</span>
      </div>
    );
  }

  if (syncStatus === "failed") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="w-full px-4 py-2 flex items-center justify-center gap-2 text-[12px] font-semibold"
        style={{ background: "#dc2626", color: "#ffffff" }}
      >
        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
        <span>Sync failed — some changes could not be saved. Will retry when online.</span>
      </div>
    );
  }

  return null;
}
