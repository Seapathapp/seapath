import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";

export function useMilestones(options?: { refetchInterval?: number | false }) {
  return useQuery({
    queryKey: [api.career.milestones.path],
    queryFn: async () => {
      const res = await fetch(api.career.milestones.path);
      if (!res.ok) return [];
      return res.json();
    },
    refetchInterval: options?.refetchInterval,
  });
}

export function useUpdateTier(options?: { onSuccess?: (tier: string) => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (tier: 'Starter' | 'Pro') => {
      const res = await fetch(api.users.updateTier.path, {
        method: api.users.updateTier.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier }),
      });
      if (!res.ok) throw new Error("Failed to update tier");
      return api.users.updateTier.responses[200].parse(await res.json());
    },
    onSuccess: (data) => {
      queryClient.setQueryData([api.auth.me.path], data);
      queryClient.invalidateQueries({ queryKey: [api.mca.progress.path] });
      queryClient.invalidateQueries({ queryKey: [api.career.milestones.path] });
      toast({
        title: "Subscription Updated",
        description: `You are now on the ${data.subscriptionTier} plan!`,
        className: "bg-primary text-primary-foreground border-primary"
      });
      options?.onSuccess?.(data.subscriptionTier);
    }
  });
}
