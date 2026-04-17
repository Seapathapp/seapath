import { useQuery } from "@tanstack/react-query";
import { useRoute, Link } from "wouter";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { User, Award, Calendar, Loader2, ArrowLeft, Lock } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { normaliseTier } from "@shared/subscriptions";
import { MCAProgressHeroStrip } from "@/components/mca/MCAProgressHeroStrip";
import { useAuth } from "@/hooks/use-auth";

const TIER_CHIP: Record<string, string> = {
  Starter: "bg-slate-600/50 text-slate-200",
  Pro: "bg-blue-500/30 text-blue-200",
};

interface PublicUserData {
  id: number;
  username: string;
  fullName: string | null;
  rank: string;
  profilePhoto: string | null;
  subscriptionTier: string;
  createdAt: string | null;
  mcaSummary: {
    targetPosition: string | null;
    qualifyingSeaDays: number;
    requiredSeaDays: number;
    overallProgress: number;
    isEligible: boolean;
  } | null;
}

export default function PublicProfile() {
  const [, params] = useRoute("/profile/:userId");
  const userId = params?.userId ? parseInt(params.userId, 10) : null;
  const { user: currentUser } = useAuth();

  const { data, isLoading, error } = useQuery<PublicUserData>({
    queryKey: [`/api/users/${userId}/public`],
    queryFn: async () => {
      const res = await fetch(`/api/users/${userId}/public`, { credentials: "include" });
      if (res.status === 403) throw new Error("private");
      if (!res.ok) throw new Error("not_found");
      return res.json();
    },
    enabled: !!userId && !!currentUser,
  });

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950/50 flex items-center justify-center p-6">
        <div className="text-center max-w-sm">
          <Lock className="h-10 w-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-600 dark:text-slate-400 mb-4">Sign in to view crew profiles</p>
          <Link href="/auth">
            <button className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 transition-all">
              Sign in
            </button>
          </Link>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    const isPrivate = (error as Error).message === "private";
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950/50 flex items-center justify-center p-6">
        <div className="text-center max-w-sm">
          <Lock className="h-10 w-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-600 dark:text-slate-400 mb-1">
            {isPrivate ? "This profile is private" : "Profile not found"}
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-500 mb-4">
            {isPrivate
              ? "This crew member has set their profile to private."
              : "We couldn't find this crew member."}
          </p>
          <Link href="/social">
            <button className="flex items-center gap-1.5 mx-auto text-sm text-blue-500 hover:text-blue-600 transition-colors">
              <ArrowLeft className="h-4 w-4" />
              Back to Crew Network
            </button>
          </Link>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const tierLabel = normaliseTier(data.subscriptionTier) ?? "Starter";
  const tierChipClass = TIER_CHIP[tierLabel] ?? TIER_CHIP.Starter;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950/50">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 pb-24 space-y-4">

        {/* Back link */}
        <Link href="/social">
          <button className="flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors mb-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Crew Network
          </button>
        </Link>

        {/* Hero Card */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="relative overflow-hidden rounded-2xl text-white"
          style={{ background: "linear-gradient(135deg, #0c1b3a 0%, #132756 45%, #182f6b 100%)" }}
        >
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_15%_0%,rgba(99,179,255,0.18)_0%,transparent_60%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_90%_100%,rgba(56,132,255,0.12)_0%,transparent_55%)]" />
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />

          <div className="relative p-7 sm:p-10">
            <div className="flex flex-col sm:flex-row items-start gap-6">

              {/* Avatar */}
              <div className="shrink-0">
                <div className="h-24 w-24 rounded-2xl ring-2 ring-white/20 overflow-hidden">
                  <Avatar className="h-24 w-24 rounded-2xl">
                    {data.profilePhoto && (
                      <AvatarImage src={data.profilePhoto} alt={data.username} className="rounded-2xl" />
                    )}
                    <AvatarFallback className="rounded-2xl bg-white/10 text-white">
                      <User className="h-10 w-10" />
                    </AvatarFallback>
                  </Avatar>
                </div>
              </div>

              {/* Identity */}
              <div className="flex-1 min-w-0">
                <h1 className="text-2xl sm:text-3xl font-bold text-white leading-tight mb-1.5">
                  {data.fullName || data.username}
                </h1>
                <p className="text-sm text-white/60 mb-5">
                  {data.rank || "No position set"} · @{data.username}
                </p>

                {/* Stat chips */}
                <div className="flex flex-wrap gap-2.5">
                  <div className={`flex items-center gap-2 px-4 py-2 rounded-xl ring-1 ring-white/10 backdrop-blur-sm ${tierChipClass}`}>
                    <Award className="h-4 w-4 shrink-0" />
                    <span className="text-xs font-bold uppercase tracking-wide">{tierLabel}</span>
                  </div>
                  {data.createdAt && (
                    <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 ring-1 ring-white/15 backdrop-blur-sm">
                      <Calendar className="h-4 w-4 text-blue-300 shrink-0" />
                      <span className="text-xs text-white/70">
                        Member since {format(new Date(data.createdAt), "MMM yyyy")}
                      </span>
                    </div>
                  )}
                </div>

                {/* MCA Progress Strip */}
                {data.mcaSummary && (
                  <MCAProgressHeroStrip
                    publicData={{ mcaSummary: data.mcaSummary }}
                  />
                )}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Read-only notice */}
        <p className="text-xs text-slate-400 dark:text-slate-500 text-center">
          This is a read-only public profile. Only the hero summary is visible to other crew members.
        </p>

      </div>
    </div>
  );
}
