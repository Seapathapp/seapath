import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { type InsertSeaTime } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { enqueueOfflineAction } from "@/hooks/use-offline-queue";

export type InsertSeaTimeClient = Omit<InsertSeaTime, "userId">;

function isNetworkError(err: unknown): boolean {
  return err instanceof TypeError && !navigator.onLine;
}

export function useSeaTime() {
  return useQuery({
    queryKey: [api.seaTime.list.path],
    queryFn: async () => {
      const res = await fetch(api.seaTime.list.path);
      if (!res.ok) throw new Error("Failed to fetch sea time");
      return await res.json();
    },
  });
}

export function useCreateSeaTime() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: InsertSeaTimeClient) => {
      const res = await fetch(api.seaTime.create.path, {
        method: api.seaTime.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        const msg = body?.errors?.[0]?.message || body?.errors?.[0] || body?.message || "Failed to create entry";
        throw new Error(typeof msg === "string" ? msg : "Failed to create entry");
      }
      return await res.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: [api.seaTime.list.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/sea-time/breakdown-stats"] });
      if (data?._warning) {
        toast({ title: "AIS Unavailable", description: data._warning, variant: "destructive" });
      } else {
        toast({ title: "Entry Added", description: "Your sea time has been logged." });
      }
    },
    onError: (err: Error, variables: InsertSeaTimeClient) => {
      if (isNetworkError(err)) {
        enqueueOfflineAction({ type: "create_sea_time", payload: variables as Record<string, any> });
        toast({ title: "Saved offline", description: "No connection — this entry will sync when you reconnect.", variant: "default" });
      } else {
        toast({ title: "Error", description: err.message, variant: "destructive" });
      }
    }
  });
}

interface ContractWithLeaveData extends Partial<InsertSeaTime> {
  leavePeriods: Array<{ startDate: string; endDate: string }>;
}

interface ContractWithLeaveResponse {
  mainEntry: Record<string, unknown>;
  leaveEntries: Array<Record<string, unknown>>;
}

export function useCreateContractWithLeave() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation<ContractWithLeaveResponse, Error, ContractWithLeaveData>({
    mutationFn: async (data) => {
      const res = await fetch("/api/sea-time/with-leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        const msg = body?.message || body?.errors?.[0] || "Failed to create contract with leave";
        throw new Error(typeof msg === "string" ? msg : "Failed to create contract with leave");
      }
      return await res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [api.seaTime.list.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/sea-time/breakdown-stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      queryClient.invalidateQueries({ queryKey: ["/api/mca/progress"] });
      const leaveCount = data.leaveEntries?.length || 0;
      toast({
        title: "Contract Logged",
        description: `Service entry created with ${leaveCount} leave period${leaveCount !== 1 ? "s" : ""}.`,
      });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });
}

export function useUpdateSeaTime() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Record<string, any> }) => {
      const res = await fetch(`/api/sea-time/${id}`, {
        method: 'PUT',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update entry");
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.seaTime.list.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      queryClient.invalidateQueries({ queryKey: ["/api/mca/progress"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sea-time/breakdown-stats"] });
      toast({ title: "Entry Updated", description: "Sea time entry has been updated." });
    },
    onError: (err: Error, variables: { id: number; data: Record<string, any> }) => {
      if (isNetworkError(err)) {
        enqueueOfflineAction({ type: "update_sea_time", payload: { id: variables.id, ...variables.data } });
        toast({ title: "Saved offline", description: "No connection — this update will sync when you reconnect.", variant: "default" });
      } else {
        toast({ title: "Error", description: err.message, variant: "destructive" });
      }
    }
  });
}

export function useDeleteSeaTime() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (entryId: number) => {
      const res = await fetch(`/api/sea-time/${entryId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error("Failed to delete entry");
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.seaTime.list.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      queryClient.invalidateQueries({ queryKey: ["/api/mca/progress"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sea-time/breakdown-stats"] });
      toast({ title: "Entry Deleted", description: "Sea time entry has been removed." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  });
}

export function useDeleteSingleDay() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ entryId, date }: { entryId: number; date: string }) => {
      const res = await fetch(`/api/sea-time/${entryId}/day/${date}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error("Failed to remove day");
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.seaTime.list.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      queryClient.invalidateQueries({ queryKey: ["/api/mca/progress"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sea-time/breakdown-stats"] });
      toast({ title: "Day Removed", description: "The selected day has been removed from the entry." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  });
}

export function useBulkReclassify() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: { vesselId: number; startDate: string; endDate: string; newSeaDayType: string; fromSeaDayType?: string }) => {
      const res = await fetch("/api/sea-time/bulk-reclassify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to reclassify entries");
      }
      return await res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [api.seaTime.list.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      queryClient.invalidateQueries({ queryKey: ["/api/mca/progress"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sea-time/breakdown-stats"] });
      toast({ title: "Entries Reclassified", description: `${data.updatedCount} entries updated.` });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });
}

export function useDeleteVessel() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (vesselId: number) => {
      const res = await fetch(`/api/vessels/${vesselId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error("Failed to remove vessel");
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.seaTime.list.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      queryClient.invalidateQueries({ queryKey: ["/api/mca/progress"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sea-time/breakdown-stats"] });
      toast({ title: "Vessel Removed", description: "Vessel and its entries have been removed." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  });
}

export function useUpdateVessel() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: { name?: string; flag?: string; vesselType?: string; vesselLength?: number | null; imo?: string } }) => {
      const res = await fetch(`/api/vessels/${id}`, {
        method: 'PUT',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.message || "Failed to update vessel");
      }
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.seaTime.list.path] });
      toast({ title: "Vessel Updated", description: "Vessel details have been saved." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  });
}

export function useExportVesselCSV() {
  const { toast } = useToast();

  return async (vesselId: number, vesselName: string) => {
    try {
      const res = await fetch(`/api/vessels/${vesselId}/export`);
      if (!res.ok) throw new Error("Failed to export data");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${vesselName.replace(/[^a-zA-Z0-9]/g, "_")}_sea_time.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      toast({ title: "Export Complete", description: "CSV file has been downloaded." });
    } catch (err: any) {
      toast({ title: "Error", description: err.message || "Failed to export", variant: "destructive" });
    }
  };
}

export function useRecalculateVessel() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ vesselId, startDate, endDate }: { vesselId: number; startDate: string; endDate: string }) => {
      const res = await fetch(`/api/vessels/${vesselId}/recalculate`, {
        method: 'POST',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startDate, endDate }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({ message: "Failed to recalculate" }));
        throw new Error(data.message || "Failed to recalculate");
      }
      return await res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [api.seaTime.list.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      queryClient.invalidateQueries({ queryKey: ["/api/mca/progress"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sea-time/breakdown-stats"] });
      toast({ title: "Recalculation Complete", description: `${data.updatedCount} entries updated.` });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  });
}

export function useGenerateTestimonial() {
  const { toast } = useToast();
  
  return useMutation({
    mutationFn: async () => {
      const res = await fetch(api.seaTime.testimonial.path);
      if (!res.ok) throw new Error("Failed to generate testimonial");
      return await res.json();
    },
    onSuccess: () => {
      toast({ title: "Generated", description: "Testimonial ready for download." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  });
}
