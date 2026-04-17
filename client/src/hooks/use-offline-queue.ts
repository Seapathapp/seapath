import { useState, useEffect, useCallback, useRef } from "react";
import { useNetworkStatus } from "./use-network-status";

const QUEUE_KEY = "seapath_offline_queue";

export type SyncStatus = "idle" | "syncing" | "synced" | "failed";

export interface OfflineQueueItem {
  id: string;
  type: "create_sea_time" | "update_sea_time";
  payload: Record<string, any>;
  timestamp: number;
}

function loadQueue(): OfflineQueueItem[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function saveQueue(items: OfflineQueueItem[]) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
}

export function enqueueOfflineAction(item: Omit<OfflineQueueItem, "id" | "timestamp">) {
  const existing = loadQueue();
  const newItem: OfflineQueueItem = {
    ...item,
    id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
    timestamp: Date.now(),
  };
  saveQueue([...existing, newItem]);
  window.dispatchEvent(new CustomEvent("seapath:queue-updated"));
}

async function replayItem(item: OfflineQueueItem): Promise<void> {
  if (item.type === "create_sea_time") {
    const res = await fetch("/api/sea-time", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(item.payload),
      credentials: "include",
    });
    if (!res.ok) throw new Error("Replay failed");
  } else if (item.type === "update_sea_time") {
    const { id, ...data } = item.payload;
    const res = await fetch(`/api/sea-time/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      credentials: "include",
    });
    if (!res.ok) throw new Error("Replay failed");
  }
}

export function useOfflineQueue() {
  const [queue, setQueue] = useState<OfflineQueueItem[]>(loadQueue);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const networkStatus = useNetworkStatus();
  const prevNetworkStatus = useRef(networkStatus);

  useEffect(() => {
    const handler = () => setQueue(loadQueue());
    window.addEventListener("seapath:queue-updated", handler);
    return () => window.removeEventListener("seapath:queue-updated", handler);
  }, []);

  const addToQueue = useCallback((item: Omit<OfflineQueueItem, "id" | "timestamp">) => {
    const newItem: OfflineQueueItem = {
      ...item,
      id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
      timestamp: Date.now(),
    };
    setQueue((prev) => {
      const updated = [...prev, newItem];
      saveQueue(updated);
      return updated;
    });
  }, []);

  const processQueue = useCallback(async (currentQueue: OfflineQueueItem[]) => {
    if (currentQueue.length === 0) return;
    setSyncStatus("syncing");
    const failed: OfflineQueueItem[] = [];
    for (const item of currentQueue) {
      try {
        await replayItem(item);
      } catch {
        failed.push(item);
      }
    }
    setQueue(failed);
    saveQueue(failed);
    setSyncStatus(failed.length > 0 ? "failed" : "synced");
    setTimeout(() => setSyncStatus("idle"), 3000);
  }, []);

  useEffect(() => {
    if (prevNetworkStatus.current === "offline" && networkStatus === "online") {
      const current = loadQueue();
      if (current.length > 0) {
        processQueue(current);
      }
    }
    prevNetworkStatus.current = networkStatus;
  }, [networkStatus, processQueue]);

  return { queue, queueLength: queue.length, addToQueue, syncStatus };
}
