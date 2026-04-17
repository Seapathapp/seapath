import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { api } from "@shared/routes";
import { type InsertVessel, type Vessel } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

function useDebouncedValue(value: string, delay: number): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export interface VesselSearchResult {
  id: number;
  name: string;
  imo: string | null;
  mmsi: string | null;
  flag: string | null;
  type: string | null;
  length: string | null;
  imageUrl: string | null;
  grossTonnage: number | null;
  score?: number;
}

export interface VesselSearchResponse {
  local: VesselSearchResult[];
  datalastic: VesselSearchResult[];
}

export function useVesselSearch(query: string) {
  const debouncedQuery = useDebouncedValue(query, 400);
  const isDebouncing = query !== debouncedQuery;

  const result = useQuery<VesselSearchResponse>({
    queryKey: [api.vessels.search.path, debouncedQuery],
    queryFn: async () => {
      if (!debouncedQuery || debouncedQuery.length < 2) return { local: [], datalastic: [] };
      const res = await fetch(`${api.vessels.search.path}?query=${encodeURIComponent(debouncedQuery)}`);
      if (!res.ok) throw new Error("Failed to search vessels");
      return res.json();
    },
    enabled: debouncedQuery.length >= 2,
  });

  return { ...result, debouncedQuery, isDebouncing };
}

export function useRecentVessels() {
  return useQuery<Vessel[]>({
    queryKey: ["/api/vessels/recent"],
    queryFn: async () => {
      const res = await fetch("/api/vessels/recent");
      if (!res.ok) return [];
      return res.json();
    },
    staleTime: 60_000,
  });
}

export function useCreateVessel() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: InsertVessel) => {
      const res = await fetch(api.vessels.create.path, {
        method: api.vessels.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create vessel");
      return api.vessels.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      toast({ title: "Vessel Added", description: "New vessel available for logging time." });
    }
  });
}
