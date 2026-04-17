import { useAuth } from "@/hooks/use-auth";
import { normaliseTier } from "@shared/subscriptions";
import { Button } from "@/components/ui/button";
import {
  Loader2, User, Mail, Award, Calendar, BadgeCheck,
  CheckCircle2, Ship, Pencil, Check, X,
  Bell, BellOff, Anchor,
} from "lucide-react";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { useState, useEffect } from "react";
import { isPushSupported, subscribeToPush, unsubscribeFromPush, getCurrentSubscription } from "@/lib/pushNotifications";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@shared/routes";
import type { Certificate, User as UserType } from "@shared/schema";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from "wouter";
import { AvatarPicker } from "@/components/AvatarPicker";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MCAProgressHeroStrip } from "@/components/mca/MCAProgressHeroStrip";

const MCA_POSITIONS = [
  "Deckhand",
  "Yacht Rating",
  "OOW Yacht (<3000GT)",
  "Chief Mate (<3000GT)",
  "Master (<3000GT)",
];

const TIER_CHIP: Record<string, string> = {
  Starter: "bg-slate-600/50 text-slate-200",
  Pro: "bg-blue-500/30 text-blue-200",
};

function SectionHeader({ children, accent = "blue" }: { children: React.ReactNode; accent?: string }) {
  const accentClass = accent === "emerald" ? "bg-emerald-500" : accent === "amber" ? "bg-amber-400" : "bg-blue-500";
  return (
    <div className="flex items-center gap-3 mb-5">
      <div className={`w-1 h-6 rounded-full shrink-0 ${accentClass}`} />
      <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 tracking-tight">{children}</h2>
    </div>
  );
}

function PremiumCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm p-6 ${className}`}>
      {children}
    </div>
  );
}

function InfoRow({ icon: Icon, label, value, action }: {
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 py-3 border-b border-slate-100 dark:border-slate-800 last:border-0">
      <div className="h-9 w-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-slate-500 dark:text-slate-400">
        <Icon style={{ width: 18, height: 18 }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide">{label}</p>
        <div className="text-sm font-semibold text-slate-900 dark:text-slate-50 mt-0.5">{value}</div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export default function Profile() {
  const { user: rawUser, isLoading: authLoading } = useAuth();
  const user = rawUser as UserType | null | undefined;
  const { toast } = useToast();
  const [isEditingRank, setIsEditingRank] = useState(false);
  const [editRank, setEditRank] = useState("");
  const [isEditingDischargeNumber, setIsEditingDischargeNumber] = useState(false);
  const [editDischargeNumber, setEditDischargeNumber] = useState("");
  const [isEditingAvatar, setIsEditingAvatar] = useState(false);
  const [pushSupported, setPushSupported] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);

  useEffect(() => {
    isPushSupported().then((supported) => {
      setPushSupported(supported);
      if (supported) {
        getCurrentSubscription().then((sub) => setPushSubscribed(!!sub));
      }
    });
  }, []);

  const { data: certificates = [], isLoading: certsLoading } = useQuery<Certificate[]>({
    queryKey: [api.certificates.list.path],
  });

  const updatePhotoMutation = useMutation({
    mutationFn: async (profilePhoto: string | null) => {
      const res = await apiRequest("PATCH", "/api/user", { profilePhoto });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.auth.me.path] });
      toast({ title: "Success", description: "Profile photo updated." });
      setIsEditingAvatar(false);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateRankMutation = useMutation({
    mutationFn: async (rank: string) => {
      const res = await apiRequest("PATCH", "/api/user", { rank });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.auth.me.path] });
      toast({ title: "Position updated", description: "Your target position has been saved." });
      setIsEditingRank(false);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateDischargeNumberMutation = useMutation({
    mutationFn: async (dischargeBookNumber: string) => {
      const res = await apiRequest("PATCH", "/api/user", { dischargeBookNumber });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.auth.me.path] });
      toast({ title: "Discharge book number saved", description: "Your discharge book number has been updated." });
      setIsEditingDischargeNumber(false);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  if (authLoading || certsLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) return null;

  const tierLabel = normaliseTier(user.subscriptionTier) ?? "Starter";
  const tierChipClass = TIER_CHIP[tierLabel] ?? TIER_CHIP.Starter;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950/50">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6 pb-24">

        {/* ── PROFILE HERO ── */}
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
                {isEditingAvatar ? (
                  <div className="w-fit">
                    <AvatarPicker
                      value={user.profilePhoto ?? null}
                      onChange={(val) => updatePhotoMutation.mutate(val)}
                      size="lg"
                    />
                    <button
                      onClick={() => setIsEditingAvatar(false)}
                      className="mt-2 text-xs text-white/50 hover:text-white/80 transition-colors flex items-center gap-1"
                    >
                      <X style={{ width: 12, height: 12 }} /> Cancel
                    </button>
                  </div>
                ) : (
                  <div className="relative group w-fit">
                    <div className="h-24 w-24 rounded-2xl ring-2 ring-white/20 overflow-hidden">
                      <Avatar className="h-24 w-24 rounded-2xl">
                        {user.profilePhoto && (
                          <AvatarImage src={user.profilePhoto} alt={user.username} className="rounded-2xl" />
                        )}
                        <AvatarFallback className="rounded-2xl bg-white/10 text-white">
                          <User className="h-10 w-10" />
                        </AvatarFallback>
                      </Avatar>
                    </div>
                    <button
                      onClick={() => setIsEditingAvatar(true)}
                      className="absolute inset-0 rounded-2xl bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Pencil className="h-5 w-5 text-white" />
                    </button>
                  </div>
                )}
              </div>

              {/* Identity */}
              <div className="flex-1 min-w-0">
                <h1 className="text-2xl sm:text-3xl font-bold text-white leading-tight mb-1.5">
                  {user.fullName || user.username}
                </h1>
                <p className="text-sm text-white/60 mb-5">
                  {user.rank || "No position set"} · @{user.username}
                </p>

                {/* Stat chips: certificates held | subscription tier | member since */}
                <div className="flex flex-wrap gap-2.5">
                  <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 ring-1 ring-white/15 backdrop-blur-sm">
                    <BadgeCheck className="h-4 w-4 text-emerald-300 shrink-0" />
                    <span className="text-sm font-bold text-white">{certificates.length}</span>
                    <span className="text-xs text-white/55">certificates</span>
                  </div>
                  <div className={`flex items-center gap-2 px-4 py-2 rounded-xl ring-1 ring-white/10 backdrop-blur-sm ${tierChipClass}`}>
                    <Award className="h-4 w-4 shrink-0" />
                    <span className="text-xs font-bold uppercase tracking-wide">{tierLabel}</span>
                  </div>
                  {user.createdAt && (
                    <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 ring-1 ring-white/15 backdrop-blur-sm">
                      <Calendar className="h-4 w-4 text-blue-300 shrink-0" />
                      <span className="text-xs text-white/70">
                        Member since {format(new Date(user.createdAt), "MMM yyyy")}
                      </span>
                    </div>
                  )}
                </div>

                {/* MCA Progress Strip */}
                <MCAProgressHeroStrip targetPosition={user.rank} />
              </div>
            </div>
          </div>
        </motion.div>

        {/* ── MAIN GRID ── */}
        <div className="flex flex-col md:flex-row gap-6 items-start">

          {/* LEFT — Personal Information */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.08 }}
            className="w-full md:w-5/12 shrink-0"
          >
            <PremiumCard>
              <SectionHeader>Personal Information</SectionHeader>

              <InfoRow
                icon={User}
                label="Full Name"
                value={user.fullName ?? <span className="text-slate-400 font-normal italic">Not specified</span>}
              />
              <InfoRow
                icon={User}
                label="Username"
                value={`@${user.username}`}
              />
              <InfoRow
                icon={Mail}
                label="Email"
                value={user.email}
              />
              <InfoRow
                icon={Calendar}
                label="Date of Birth"
                value={
                  user.dob
                    ? format(new Date(user.dob), "MMMM do, yyyy")
                    : <span className="text-slate-400 font-normal italic">Not specified</span>
                }
              />
              <InfoRow
                icon={Award}
                label="Current Position"
                value={
                  isEditingRank ? (
                    <div className="flex items-center gap-2 mt-0.5">
                      <Select value={editRank} onValueChange={setEditRank}>
                        <SelectTrigger className="h-8 text-sm w-[190px]">
                          <SelectValue placeholder="Select position" />
                        </SelectTrigger>
                        <SelectContent>
                          {MCA_POSITIONS.map((pos) => (
                            <SelectItem key={pos} value={pos}>{pos}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <button
                        className="h-7 w-7 rounded-lg flex items-center justify-center bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 hover:bg-emerald-100 transition-colors disabled:opacity-50"
                        onClick={() => { if (editRank) updateRankMutation.mutate(editRank); }}
                        disabled={updateRankMutation.isPending}
                      >
                        {updateRankMutation.isPending
                          ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          : <Check className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        className="h-7 w-7 rounded-lg flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-400 hover:bg-slate-200 transition-colors"
                        onClick={() => { setIsEditingRank(false); setEditRank(user.rank ?? ""); }}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span>{user.rank ?? <span className="text-slate-400 font-normal italic">Not set</span>}</span>
                  )
                }
                action={
                  !isEditingRank ? (
                    <button
                      onClick={() => { setEditRank(user.rank ?? ""); setIsEditingRank(true); }}
                      className="h-8 w-8 rounded-lg flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                      title="Edit position"
                    >
                      <Pencil style={{ width: 14, height: 14 }} />
                    </button>
                  ) : undefined
                }
              />
            </PremiumCard>
          </motion.div>

          {/* RIGHT — Documents + Notifications + Qualifications */}
          <div className="flex-1 min-w-0 space-y-5">

            {/* Official Documents */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.12 }}
            >
              <PremiumCard>
                <SectionHeader>Official Documents</SectionHeader>
                <p className="text-xs text-slate-500 dark:text-slate-400 -mt-2 mb-4">Store your discharge book number for use in form pre-filling.</p>

                <div className="space-y-2.5">
                  {/* Discharge Book Number */}
                  <div className={`group relative flex overflow-hidden rounded-xl bg-white dark:bg-slate-900 border shadow-sm transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 ${user.dischargeBookNumber ? "border-emerald-100 dark:border-emerald-900/30" : "border-slate-100 dark:border-slate-800"}`}>
                    <div className={`w-1 shrink-0 ${user.dischargeBookNumber ? "bg-emerald-400" : "bg-slate-200 dark:bg-slate-700"}`} />
                    <div className="flex-1 flex items-center gap-4 p-4">
                      <div className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${user.dischargeBookNumber ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400" : "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500"}`}>
                        <Ship style={{ width: 20, height: 20 }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">Discharge Book</p>
                        {isEditingDischargeNumber ? (
                          <div className="flex items-center gap-2 mt-1">
                            <input
                              type="text"
                              value={editDischargeNumber}
                              onChange={(e) => setEditDischargeNumber(e.target.value)}
                              placeholder="Enter book number"
                              className="h-8 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 w-[180px] text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                            />
                            <button
                              className="h-7 w-7 rounded-lg flex items-center justify-center bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 hover:bg-emerald-100 transition-colors disabled:opacity-50"
                              onClick={() => updateDischargeNumberMutation.mutate(editDischargeNumber)}
                              disabled={updateDischargeNumberMutation.isPending}
                            >
                              {updateDischargeNumberMutation.isPending
                                ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                : <Check className="h-3.5 w-3.5" />}
                            </button>
                            <button
                              className="h-7 w-7 rounded-lg flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-400 hover:bg-slate-200 transition-colors"
                              onClick={() => { setIsEditingDischargeNumber(false); setEditDischargeNumber(user.dischargeBookNumber ?? ""); }}
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {user.dischargeBookNumber
                              ? <span className="font-mono text-slate-700 dark:text-slate-300">{user.dischargeBookNumber}</span>
                              : <span className="italic">No number set</span>}
                          </p>
                        )}
                      </div>
                      {!isEditingDischargeNumber && (
                        <button
                          onClick={() => { setEditDischargeNumber(user.dischargeBookNumber ?? ""); setIsEditingDischargeNumber(true); }}
                          className="h-8 w-8 rounded-lg flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 hover:text-blue-600 dark:hover:text-blue-400 transition-colors shrink-0"
                          title="Edit discharge book number"
                        >
                          <Pencil style={{ width: 14, height: 14 }} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </PremiumCard>
            </motion.div>

            {/* Push Notifications */}
            {pushSupported && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.16 }}
              >
                <PremiumCard>
                  <SectionHeader accent={pushSubscribed ? "emerald" : "blue"}>Push Notifications</SectionHeader>

                  <div className={`flex items-center gap-4 p-4 rounded-xl ${pushSubscribed ? "bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30" : "bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800"}`}>
                    <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 ${pushSubscribed ? "bg-emerald-500" : "bg-slate-200 dark:bg-slate-700"}`}>
                      {pushLoading
                        ? <Loader2 className="h-5 w-5 animate-spin text-white" />
                        : pushSubscribed
                        ? <Bell className="h-5 w-5 text-white" />
                        : <BellOff className="h-5 w-5 text-slate-500 dark:text-slate-400" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-semibold ${pushSubscribed ? "text-emerald-800 dark:text-emerald-300" : "text-slate-700 dark:text-slate-300"}`}>
                        {pushSubscribed ? "Notifications active" : "Notifications off"}
                      </p>
                      <p className={`text-xs mt-0.5 ${pushSubscribed ? "text-emerald-600 dark:text-emerald-400" : "text-slate-500 dark:text-slate-400"}`}>
                        {pushSubscribed
                          ? "You'll receive alerts for unverified sea time entries."
                          : "Enable to receive alerts when sea time needs verification."}
                      </p>
                    </div>
                    <Button
                      variant={pushSubscribed ? "outline" : undefined}
                      size="sm"
                      disabled={pushLoading}
                      className={!pushSubscribed
                        ? "shrink-0 bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-md shadow-blue-500/20"
                        : "shrink-0"}
                      onClick={async () => {
                        setPushLoading(true);
                        try {
                          if (pushSubscribed) {
                            const ok = await unsubscribeFromPush();
                            if (ok) {
                              setPushSubscribed(false);
                              toast({ title: "Notifications disabled" });
                            }
                          } else {
                            const sub = await subscribeToPush();
                            if (sub) {
                              setPushSubscribed(true);
                              toast({ title: "Notifications enabled", description: "You'll receive push notifications." });
                              await fetch("/api/push/test", { method: "POST", credentials: "include" });
                            } else {
                              toast({ title: "Permission denied", description: "Please allow notifications in your browser settings.", variant: "destructive" });
                            }
                          }
                        } catch {
                          toast({ title: "Error", description: "Failed to update notification preferences.", variant: "destructive" });
                        } finally {
                          setPushLoading(false);
                        }
                      }}
                    >
                      {pushLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : pushSubscribed ? (
                        <><BellOff className="h-4 w-4 mr-1.5" />Disable</>
                      ) : (
                        <><Bell className="h-4 w-4 mr-1.5" />Enable</>
                      )}
                    </Button>
                  </div>
                </PremiumCard>
              </motion.div>
            )}

            {/* Qualifications & Certifications */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.2 }}
            >
              <PremiumCard>
                <SectionHeader accent="emerald">Qualifications & Certifications</SectionHeader>
                <p className="text-xs text-slate-500 dark:text-slate-400 -mt-2 mb-4">Official maritime certifications from your Certificates tab.</p>

                {certificates.length > 0 ? (
                  <>
                    <div className="space-y-2">
                      {certificates.slice(0, 6).map((cert) => (
                        <div key={`cert-${cert.id}`} className="flex overflow-hidden rounded-xl bg-white dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800 hover:shadow-sm transition-shadow">
                          <div className="w-1 shrink-0 bg-emerald-400" />
                          <div className="flex-1 flex items-center gap-3 p-3.5">
                            <div className="h-9 w-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 flex items-center justify-center shrink-0 text-emerald-600 dark:text-emerald-400">
                              <BadgeCheck style={{ width: 18, height: 18 }} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">{cert.name}</p>
                              <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate">{cert.certificateType?.replace(/_/g, " ")}</p>
                            </div>
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 shrink-0">
                              <CheckCircle2 style={{ width: 10, height: 10 }} />
                              Held
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
                      {certificates.length > 6 && (
                        <p className="text-xs text-slate-400">+{certificates.length - 6} more certificates</p>
                      )}
                      <Button asChild variant="outline" size="sm" className="ml-auto text-xs gap-1.5 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/40 hover:bg-blue-50 dark:hover:bg-blue-950/20">
                        <Link href="/certificates">View all certificates</Link>
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center py-10 text-center">
                    <Anchor className="h-10 w-10 text-slate-300 dark:text-slate-700 mb-3" />
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-1">No certificates recorded yet</p>
                    <p className="text-xs text-slate-400 dark:text-slate-500 mb-4">Add your maritime certifications to build your credential portfolio.</p>
                    <Button asChild size="sm" className="bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-sm text-xs">
                      <Link href="/certificates">
                        <Award className="h-3.5 w-3.5 mr-1.5" />
                        Go to Certificates
                      </Link>
                    </Button>
                  </div>
                )}
              </PremiumCard>
            </motion.div>

          </div>
        </div>
      </div>
    </div>
  );
}
