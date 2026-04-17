import { useState, useRef, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useMilestones } from "@/hooks/use-career";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { motion, AnimatePresence } from "framer-motion";
import { ModuleCompletionAnimation } from "@/components/ModuleCompletionAnimation";
import { format, differenceInDays, parseISO, addMonths } from "date-fns";
import {
  Shield,
  ScrollText,
  Plus,
  Trash2,
  Calendar,
  Loader2,
  AlertTriangle,
  Compass,
  Radio,
  BookOpen,
  Anchor,
  ChevronRight,
  Upload,
  FileText,
  Award,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Certificate } from "@shared/schema";
import type { LucideIcon } from "lucide-react";

interface CertDef {
  name: string;
  certificateType: string;
  icon: LucideIcon;
}

interface CertSection {
  title: string;
  certs: CertDef[];
}

const CERT_SECTIONS: CertSection[] = [
  {
    title: "Safety & Medical",
    certs: [
      { name: "STCW Basic Safety Training", certificateType: "stcw", icon: Shield },
      { name: "ENG1 Medical Certificate", certificateType: "eng1", icon: AlertTriangle },
    ],
  },
  {
    title: "Deck Certificates",
    certs: [
      { name: "Navigational Watch Rating Certificate", certificateType: "nwr", icon: Compass },
      { name: "Yacht Rating Certificate", certificateType: "yacht_rating", icon: Anchor },
      { name: "Experienced Deckhand (EDH)", certificateType: "edh", icon: ScrollText },
      { name: "TRB", certificateType: "trb", icon: BookOpen },
    ],
  },
  {
    title: "OOW <3000GT Modules",
    certs: [
      { name: "General Ships Knowledge", certificateType: "general_ships_knowledge", icon: BookOpen },
      { name: "OOW Navigation & Radar", certificateType: "oow_nav_radar", icon: Compass },
      { name: "Proficiency in Survival Craft and Rescue", certificateType: "pscrb", icon: Shield },
      { name: "GMDSS GOC Radio", certificateType: "gmdss_goc", icon: Radio },
      { name: "ECDIS", certificateType: "ecdis", icon: Compass },
      { name: "Human Element, Leadership and Management (Operational Level)", certificateType: "helm_operational", icon: Compass },
    ],
  },
  {
    title: "Chief Mate <3000GT Modules",
    certs: [
      { name: "Yachtmaster Ocean", certificateType: "yachtmaster_ocean", icon: Compass },
      { name: "Proficiency in Medical First Aid", certificateType: "medical_first_aid", icon: Shield },
      { name: "Human Element, Leadership and Management (Management Level)", certificateType: "helm_management", icon: Compass },
      { name: "Advanced Fire Fighting", certificateType: "advanced_fire_fighting", icon: Shield },
    ],
  },
  {
    title: "Master <500GT Modules",
    certs: [
      { name: "Stability for Master Yachts", certificateType: "stability_master_500", icon: Anchor },
      { name: "Business and Law for Master Yachts", certificateType: "business_law_master_500", icon: BookOpen },
      { name: "Proficiency in Medical Care", certificateType: "medical_care", icon: Shield },
    ],
  },
  {
    title: "Master <3000GT Modules",
    certs: [
      { name: "Stability for Master Yachts", certificateType: "stability_master", icon: Anchor },
      { name: "Business and Law for Master Yachts", certificateType: "business_law_master", icon: BookOpen },
      { name: "Navigation, Radar and ARPA Simulator (Management Level)", certificateType: "nav_radar_arpa_management", icon: Radio },
      { name: "Seamanship and Meteorology for Master Yachts", certificateType: "seamanship_met_master", icon: Compass },
      { name: "Proficiency in Medical Care", certificateType: "medical_care", icon: Shield },
      { name: "MCA Celestial Navigation and Written Examination", certificateType: "celestial_nav_exam", icon: Compass },
    ],
  },
];

const RANK_OPTIONS = [
  { value: "OOW_Yacht_3000", label: "OOW Yacht <3000GT" },
  { value: "Chief_Mate_3000", label: "Chief Mate <3000GT" },
  { value: "Master_Yacht_500", label: "Master <500GT" },
  { value: "Master_Yacht_3000", label: "Master <3000GT" },
];

const RANK_REQUIRED_CERTS: Record<string, string[]> = {
  OOW_Yacht_3000: ["stcw", "eng1", "nwr", "yacht_rating", "edh", "trb", "general_ships_knowledge", "oow_nav_radar", "pscrb", "gmdss_goc", "ecdis", "helm_operational"],
  Chief_Mate_3000: ["stcw", "eng1", "nwr", "yacht_rating", "edh", "trb", "general_ships_knowledge", "oow_nav_radar", "pscrb", "gmdss_goc", "ecdis", "helm_operational", "yachtmaster_ocean", "medical_first_aid", "helm_management", "advanced_fire_fighting"],
  Master_Yacht_500: ["stcw", "eng1", "nwr", "yacht_rating", "edh", "trb", "general_ships_knowledge", "oow_nav_radar", "pscrb", "gmdss_goc", "ecdis", "helm_operational", "yachtmaster_ocean", "medical_first_aid", "helm_management", "advanced_fire_fighting", "stability_master_500", "business_law_master_500", "medical_care"],
  Master_Yacht_3000: ["stcw", "eng1", "nwr", "yacht_rating", "edh", "trb", "general_ships_knowledge", "oow_nav_radar", "pscrb", "gmdss_goc", "ecdis", "helm_operational", "yachtmaster_ocean", "medical_first_aid", "helm_management", "advanced_fire_fighting", "stability_master", "business_law_master", "nav_radar_arpa_management", "seamanship_met_master", "medical_care", "celestial_nav_exam"],
};

function calcRankProgress(rank: string, certificates: Certificate[]) {
  const required = RANK_REQUIRED_CERTS[rank] || [];
  const heldTypes = new Set(certificates.map((c) => c.certificateType));
  const nonGroup = required.filter((t) => t !== "nwr" && t !== "yacht_rating");
  const hasGroup = required.includes("nwr") || required.includes("yacht_rating");
  const total = nonGroup.length + (hasGroup ? 1 : 0);
  const done = nonGroup.filter((t) => heldTypes.has(t)).length + (hasGroup && (heldTypes.has("nwr") || heldTypes.has("yacht_rating")) ? 1 : 0);
  return { total, done };
}

const EDH_TOTAL_DAYS = 548;

const CERT_VALIDITY_MONTHS: Record<string, number | null> = {
  stcw: 60,
  eng1: 24,
  nwr: null,
  yacht_rating: null,
  edh: null,
  trb: null,
  general_ships_knowledge: 36,
  oow_nav_radar: 36,
  pscrb: 60,
  gmdss_goc: 60,
  ecdis: null,
  helm_operational: null,
  yachtmaster_ocean: null,
  medical_first_aid: 60,
  helm_management: null,
  advanced_fire_fighting: 60,
  stability_master_500: 36,
  business_law_master_500: 36,
  medical_care: 60,
  stability_master: 36,
  business_law_master: 36,
  nav_radar_arpa_management: 36,
  seamanship_met_master: 36,
  celestial_nav_exam: 12,
};

const ALLOWED_FILE_TYPES = ["image/jpeg", "image/png", "application/pdf"];
const MAX_FILE_SIZE = 5 * 1024 * 1024;

interface StatusInfo {
  label: string;
  color: "green" | "amber" | "red" | "gray";
  isPermanent: boolean;
  effectiveExpiry: Date | null;
  isCalculated: boolean;
}

function getStatusInfo(existing: Certificate | undefined, certType?: string): StatusInfo {
  if (!existing) return { label: "Not Added", color: "gray", isPermanent: false, effectiveExpiry: null, isCalculated: false };
  const validityMonths = certType !== undefined ? CERT_VALIDITY_MONTHS[certType] : undefined;
  const isPermanent = validityMonths === null;
  if (isPermanent) return { label: "Valid", color: "green", isPermanent: true, effectiveExpiry: null, isCalculated: false };
  let effectiveExpiry: Date | null = null;
  let isCalculated = false;
  if (existing.expiryDate) {
    effectiveExpiry = parseISO(existing.expiryDate);
  } else if (existing.issueDate && validityMonths !== undefined && validityMonths !== null) {
    effectiveExpiry = addMonths(parseISO(existing.issueDate), validityMonths);
    isCalculated = true;
  }
  if (effectiveExpiry) {
    const days = differenceInDays(effectiveExpiry, new Date());
    if (days < 0) return { label: "Expired", color: "red", isPermanent: false, effectiveExpiry, isCalculated };
    if (days <= 90) return { label: "Expiring Soon", color: "amber", isPermanent: false, effectiveExpiry, isCalculated };
  }
  return { label: "Valid", color: "green", isPermanent: false, effectiveExpiry, isCalculated };
}

const STATUS_STRIPE: Record<string, string> = {
  green: "bg-emerald-400",
  amber: "bg-amber-400",
  red: "bg-red-400",
  gray: "bg-slate-200 dark:bg-slate-700",
};

const STATUS_ICON_BG: Record<string, string> = {
  green: "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400",
  amber: "bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400",
  red: "bg-red-50 dark:bg-red-950/30 text-red-500 dark:text-red-400",
  gray: "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500",
};

const CARD_BORDER: Record<string, string> = {
  green: "border-emerald-100 dark:border-emerald-900/30",
  amber: "border-amber-100 dark:border-amber-900/30",
  red: "border-red-100 dark:border-red-900/30",
  gray: "border-slate-100 dark:border-slate-800",
};

function StatusChip({ existing, status }: {
  existing: Certificate | undefined;
  status: StatusInfo;
}) {
  if (!existing) {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
        Required
      </span>
    );
  }
  if (status.isPermanent) {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400">
        <Shield style={{ width: 10, height: 10 }} />
        Permanent
      </span>
    );
  }
  if (status.color === "red") {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400">
        <AlertTriangle style={{ width: 10, height: 10 }} />
        Expired
      </span>
    );
  }
  if (status.color === "amber") {
    const daysLeft = status.effectiveExpiry ? differenceInDays(status.effectiveExpiry, new Date()) : null;
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400">
        <Clock style={{ width: 10, height: 10 }} />
        {daysLeft !== null ? `Expiring · ${daysLeft}d` : "Expiring Soon"}
      </span>
    );
  }
  if (existing.fileUrl) {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 style={{ width: 10, height: 10 }} />
        Verified
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
      <CheckCircle2 style={{ width: 10, height: 10 }} />
      Recorded
    </span>
  );
}

export default function Certificates() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [addingCert, setAddingCert] = useState<CertDef | null>(null);
  const [issueDate, setIssueDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingCertId, setUploadingCertId] = useState<number | null>(null);
  const [targetRank, setTargetRank] = useState<string>(() => {
    return localStorage.getItem("cert_target_rank") || "OOW_Yacht_3000";
  });

  const toggleSection = (title: string) => {
    setCollapsedSections(prev => {
      const next = new Set(prev);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });
  };

  const { data: certificates, isLoading } = useQuery<Certificate[]>({
    queryKey: [api.certificates.list.path],
    enabled: !!user,
  });

  const [recentlyAddedId, setRecentlyAddedId] = useState<number | null>(null);

  const createMutation = useMutation({
    mutationFn: async (data: { name: string; certificateType: string; issueDate?: string; expiryDate?: string }) => {
      const res = await apiRequest("POST", api.certificates.create.path, data);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [api.certificates.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.mca.progress.path] });
      const certName = addingCert?.name || "Certificate";
      toast({ title: "Certificate Added", description: `${certName} has been recorded successfully.` });
      if (data?.id) {
        setRecentlyAddedId(data.id);
        setTimeout(() => setRecentlyAddedId(null), 2000);
      }
      setAddingCert(null);
      setIssueDate("");
      setExpiryDate("");
    },
    onError: (error: Error) => {
      const isAuthError = error.message.startsWith("401");
      toast({
        title: isAuthError ? "Sign in required" : "Failed to save certificate",
        description: isAuthError
          ? "Please sign in to record your certificates."
          : error.message,
        variant: "destructive",
      });
      if (isAuthError) {
        setAddingCert(null);
        setIssueDate("");
        setExpiryDate("");
        setTimeout(() => { window.location.href = "/auth"; }, 1500);
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", buildUrl("/api/certificates/:id", { id }));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.certificates.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.mca.progress.path] });
    },
  });

  const uploadFileMutation = useMutation({
    mutationFn: async ({ certId, file }: { certId: number; file: File }) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/certificates/${certId}/upload`, {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Upload failed");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.certificates.list.path] });
      setUploadingCertId(null);
      toast({ title: "File uploaded", description: "Certificate file has been attached." });
    },
    onError: (error: Error) => {
      setUploadingCertId(null);
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    },
  });

  const handleFileUpload = (certId: number) => {
    setUploadingCertId(certId);
    fileInputRef.current?.click();
  };

  const onFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || uploadingCertId === null) return;
    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
      toast({ title: "Invalid file type", description: "Only JPG, PNG, and PDF files are allowed.", variant: "destructive" });
      setUploadingCertId(null);
      e.target.value = "";
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      toast({ title: "File too large", description: "Maximum file size is 5MB.", variant: "destructive" });
      setUploadingCertId(null);
      e.target.value = "";
      return;
    }
    uploadFileMutation.mutate({ certId: uploadingCertId, file });
    e.target.value = "";
  };

  const { data: milestones } = useMilestones();

  const getCertForType = (type: string): Certificate | undefined => {
    return certificates?.find((c) => c.certificateType === type);
  };

  const completedPositionsWithMissingCerts = (() => {
    if (!milestones || !certificates) return [];
    const positionCertMap: Record<string, string[]> = {
      "Navigational Watch Rating": ["stcw", "eng1", "nwr"],
      "Yacht Rating": ["stcw", "eng1", "yacht_rating"],
      "OOW Yacht (<3000GT)": ["stcw", "eng1", "edh", "trb", "general_ships_knowledge", "oow_nav_radar", "pscrb", "gmdss_goc", "ecdis", "helm_operational"],
      "Chief Mate (<3000GT)": ["yachtmaster_ocean", "medical_first_aid", "helm_management", "advanced_fire_fighting"],
      "Master (<3000GT)": ["stability_master", "business_law_master", "nav_radar_arpa_management", "seamanship_met_master", "medical_care", "helm_management", "celestial_nav_exam"],
    };
    const uploadedTypes = new Set(certificates.map((c: Certificate) => c.certificateType));
    return (milestones as any[])
      .filter((m: any) => m.achievedAt)
      .map((m: any) => {
        const requiredCerts = positionCertMap[m.title] || [];
        const missing = requiredCerts.filter(c => !uploadedTypes.has(c));
        return missing.length > 0 ? { title: m.title, missing } : null;
      })
      .filter(Boolean) as { title: string; missing: string[] }[];
  })();

  const handleAdd = () => {
    if (!addingCert || !issueDate) return;
    createMutation.mutate({
      name: addingCert.name,
      certificateType: addingCert.certificateType,
      issueDate,
      expiryDate: expiryDate || undefined,
    });
  };

  const rankProgress = (() => {
    const { total, done } = calcRankProgress(targetRank, certificates || []);
    return { total, done, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
  })();

  const expiringCount = useMemo(() => {
    if (!certificates) return 0;
    return certificates.filter(cert => {
      const s = getStatusInfo(cert, cert.certificateType);
      return s.color === "amber";
    }).length;
  }, [certificates]);

  const visibleSections = CERT_SECTIONS.map((section) => {
    const rankCerts = RANK_REQUIRED_CERTS[targetRank] || [];
    const filteredCerts = section.certs.filter((c) => rankCerts.includes(c.certificateType));
    return { ...section, certs: filteredCerts };
  }).filter((s) => s.certs.length > 0);

  const RING_R = 50;
  const circumference = 2 * Math.PI * RING_R;
  const strokeOffset = circumference * (1 - rankProgress.pct / 100);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[40vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950/50">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6 pb-24">

        {/* ── SIGN-IN BANNER ── */}
        {!user && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm"
          >
            <div className="flex items-center gap-4 p-5">
              <div className="h-12 w-12 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 flex items-center justify-center shrink-0 shadow-md shadow-blue-500/20">
                <Anchor className="h-6 w-6 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Track your maritime credentials</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Sign in to build your certificate portfolio and track expiry dates.</p>
              </div>
              <a href="/auth">
                <Button className="shrink-0 bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white font-semibold border-0 shadow-md shadow-blue-500/20 px-5">
                  Sign in to continue
                </Button>
              </a>
            </div>
          </motion.div>
        )}

        {/* ── HERO ── */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="relative overflow-hidden rounded-2xl text-white"
          style={{ background: "linear-gradient(135deg, #0c1b3a 0%, #132756 45%, #182f6b 100%)" }}
        >
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_15%_0%,rgba(99,179,255,0.20)_0%,transparent_60%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_88%_100%,rgba(56,132,255,0.14)_0%,transparent_55%)]" />
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />

          <div className="relative p-8 sm:p-10">
            <div className="flex items-start gap-6">
              <div className="flex-1 min-w-0">
                {/* Icon + title */}
                <div className="flex items-center gap-3.5 mb-4">
                  <div className="h-12 w-12 rounded-xl bg-white/10 backdrop-blur-sm ring-1 ring-white/20 flex items-center justify-center shrink-0">
                    <Award className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-white leading-tight tracking-tight">Certificate Portfolio</h1>
                    <p className="text-sm text-white/65 mt-0.5">Your professional credential record</p>
                  </div>
                </div>

                {/* 3-stat pills */}
                <div className="flex flex-wrap gap-2.5 mt-5">
                  <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 backdrop-blur-sm ring-1 ring-white/15">
                    <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
                    <span className="text-sm font-bold text-white">{rankProgress.done}</span>
                    <span className="text-xs text-white/55">completed</span>
                  </div>
                  <div className={`flex items-center gap-2 px-4 py-2 rounded-xl backdrop-blur-sm ring-1 ${rankProgress.total - rankProgress.done > 0 ? "bg-white/10 ring-white/15" : "bg-white/[0.05] ring-white/8"}`}>
                    <div className={`h-4 w-4 rounded-full border-2 shrink-0 ${rankProgress.total - rankProgress.done > 0 ? "border-slate-300" : "border-white/25"}`} />
                    <span className={`text-sm font-bold ${rankProgress.total - rankProgress.done > 0 ? "text-white" : "text-white/40"}`}>{rankProgress.total - rankProgress.done}</span>
                    <span className="text-xs text-white/55">missing</span>
                  </div>
                  <div className={`flex items-center gap-2 px-4 py-2 rounded-xl backdrop-blur-sm ring-1 ${expiringCount > 0 ? "bg-amber-500/20 ring-amber-400/30" : "bg-white/[0.05] ring-white/8"}`}>
                    <Clock className={`h-4 w-4 shrink-0 ${expiringCount > 0 ? "text-amber-300" : "text-white/25"}`} />
                    <span className={`text-sm font-bold ${expiringCount > 0 ? "text-amber-200" : "text-white/35"}`}>{expiringCount}</span>
                    <span className={`text-xs ${expiringCount > 0 ? "text-amber-300/70" : "text-white/30"}`}>expiring soon</span>
                  </div>
                </div>

                {/* Insight line */}
                <p className="mt-3.5 text-xs text-white/40 font-medium leading-relaxed">
                  {expiringCount > 0 && rankProgress.total - rankProgress.done === 0
                    ? `All certificates complete — ${expiringCount} expiring within 90 days`
                    : rankProgress.total - rankProgress.done === 0
                    ? `All ${rankProgress.total} certificates complete for ${RANK_OPTIONS.find(r => r.value === targetRank)?.label}`
                    : expiringCount > 0
                    ? `${rankProgress.total - rankProgress.done} missing · ${expiringCount} expiring soon for ${RANK_OPTIONS.find(r => r.value === targetRank)?.label}`
                    : `${rankProgress.total - rankProgress.done} certificate${rankProgress.total - rankProgress.done === 1 ? "" : "s"} missing for ${RANK_OPTIONS.find(r => r.value === targetRank)?.label}`}
                </p>
              </div>

              {/* Progress ring */}
              <div className="relative shrink-0 w-[120px] h-[120px]">
                <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                  <circle cx="60" cy="60" r={RING_R} fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="9" />
                  <motion.circle
                    cx="60" cy="60" r={RING_R}
                    fill="none"
                    stroke="white"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    initial={{ strokeDashoffset: circumference }}
                    animate={{ strokeDashoffset: strokeOffset }}
                    transition={{ duration: 1.3, ease: "easeOut", delay: 0.3 }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-black text-white leading-none">{rankProgress.pct}%</span>
                  <span className="text-[9px] font-semibold text-white/40 uppercase tracking-widest mt-1">done</span>
                </div>
              </div>
            </div>

            {/* Pathway chips */}
            <div className="mt-6 pt-5 border-t border-white/10">
              <p className="text-[10px] font-semibold text-white/35 uppercase tracking-widest mb-3">Working towards</p>
              <div className="flex flex-wrap gap-2">
                {RANK_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => {
                      setTargetRank(opt.value);
                      localStorage.setItem("cert_target_rank", opt.value);
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-150 ${
                      targetRank === opt.value
                        ? "bg-white text-slate-900 shadow-md"
                        : "bg-white/10 text-white/60 hover:bg-white/18 hover:text-white ring-1 ring-white/10"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Completed positions with missing certs */}
        {completedPositionsWithMissingCerts.length > 0 && (
          <div className="space-y-2">
            {completedPositionsWithMissingCerts.map((pos) => (
              <div
                key={pos.title}
                className="flex items-start gap-3 p-4 rounded-xl bg-white dark:bg-slate-900 shadow-sm border-l-4 border-amber-400 border border-slate-100 dark:border-slate-800"
              >
                <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Certificates required for <span className="text-amber-600 dark:text-amber-400">{pos.title}</span>
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Missing: {pos.missing.map(c => c.replace(/_/g, " ")).join(", ")}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── CERTIFICATE SECTIONS ── */}
        <div className="space-y-10">
          {visibleSections.map((section, sectionIndex) => {
            const isCollapsed = collapsedSections.has(section.title);
            const hasNwrGroup = section.certs.some(c => c.certificateType === "nwr") && section.certs.some(c => c.certificateType === "yacht_rating");
            const nonGroupCerts = hasNwrGroup ? section.certs.filter(c => c.certificateType !== "nwr" && c.certificateType !== "yacht_rating") : section.certs;
            const nwrGroupComplete = hasNwrGroup && (!!getCertForType("nwr") || !!getCertForType("yacht_rating"));
            const sectionCertCount = nonGroupCerts.filter(c => getCertForType(c.certificateType)).length + (nwrGroupComplete ? 1 : 0);
            const sectionTotal = nonGroupCerts.length + (hasNwrGroup ? 1 : 0);
            const sectionComplete = sectionCertCount === sectionTotal && sectionTotal > 0;

            return (
              <div key={section.title}>
                {sectionIndex > 0 && (
                  <div className="h-px bg-gradient-to-r from-transparent via-slate-200 dark:via-slate-700/50 to-transparent mb-8 -mx-1" />
                )}
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: sectionIndex * 0.06 }}
                  className="space-y-3"
                >
                  {/* Section header */}
                  <button
                    onClick={() => toggleSection(section.title)}
                    className="w-full flex items-center gap-3 group py-1"
                  >
                    <div className={`w-1 h-6 rounded-full shrink-0 transition-colors ${sectionComplete ? "bg-emerald-500" : "bg-blue-500"}`} />
                    <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex-1 text-left tracking-tight">{section.title}</h2>
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${
                      sectionComplete
                        ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400"
                        : sectionCertCount > 0
                        ? "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                    }`}>
                      {sectionComplete && <CheckCircle2 className="h-2.5 w-2.5" />}
                      {sectionCertCount}/{sectionTotal}
                    </span>
                    <motion.div animate={{ rotate: isCollapsed ? 0 : 90 }} transition={{ duration: 0.2 }}>
                      <ChevronRight className="h-4 w-4 text-muted-foreground/50 group-hover:text-muted-foreground transition-colors" />
                    </motion.div>
                  </button>

                  <AnimatePresence initial={false}>
                    {!isCollapsed && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22 }}
                        style={{ overflow: "hidden" }}
                      >
                        <div className="space-y-2.5 pt-1">
                          {section.certs.map((certDef) => {
                            const existing = getCertForType(certDef.certificateType);
                            const Icon = certDef.icon;
                            const isEdh = certDef.certificateType === "edh";
                            const isNwrGroup = certDef.certificateType === "nwr" || certDef.certificateType === "yacht_rating";
                            const nwrAlternativeHeld = isNwrGroup && !existing && (getCertForType("nwr") || getCertForType("yacht_rating"));
                            const status = getStatusInfo(existing, certDef.certificateType);

                            if (existing) {
                              return (
                                <motion.div
                                  key={certDef.certificateType}
                                  initial={{ opacity: 0, x: -6 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ duration: 0.2 }}
                                  className={`group relative flex overflow-hidden rounded-xl bg-white dark:bg-slate-900 shadow-sm border ${CARD_BORDER[status.color]} transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 hover:ring-1 hover:ring-slate-200/80 dark:hover:ring-slate-700/50`}
                                >
                                  {/* Left accent stripe */}
                                  <div className={`w-1 shrink-0 ${STATUS_STRIPE[status.color]}`} />

                                  <div className="flex-1 flex items-start gap-4 p-4">
                                    {/* Icon badge */}
                                    <div className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${STATUS_ICON_BG[status.color]}`}>
                                      <Icon style={{ width: 20, height: 20 }} />
                                    </div>

                                    {/* Content */}
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-start gap-2 flex-wrap">
                                        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50 leading-tight flex-1 min-w-0">
                                          {certDef.name}
                                        </h3>
                                        <div className="flex items-center gap-1.5 shrink-0 mt-0.5">
                                          {isNwrGroup && (
                                            <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400">
                                              alt.
                                            </span>
                                          )}
                                          {(status.color === "green" || status.color === "gray") && (
                                            <ModuleCompletionAnimation
                                              isCompleted={true}
                                              justCompleted={recentlyAddedId === existing.id}
                                              size="sm"
                                            />
                                          )}
                                          <StatusChip existing={existing} status={status} />
                                        </div>
                                      </div>

                                      {/* Dates row */}
                                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                                        {existing.issueDate && (
                                          <div className="flex items-center gap-1.5 text-[12px] text-slate-600 dark:text-slate-400">
                                            <Calendar className="h-3.5 w-3.5" />
                                            <span>Issued {format(parseISO(existing.issueDate), "MMM yyyy")}</span>
                                          </div>
                                        )}
                                        {status.isPermanent ? (
                                          <div className="flex items-center gap-1.5 text-[12px] text-emerald-600 dark:text-emerald-400">
                                            <Shield className="h-3.5 w-3.5" />
                                            <span>Permanent qualification</span>
                                          </div>
                                        ) : status.effectiveExpiry ? (() => {
                                          const daysLeft = differenceInDays(status.effectiveExpiry, new Date());
                                          const col = daysLeft < 0
                                            ? "text-red-600 dark:text-red-400 font-semibold"
                                            : daysLeft <= 30 ? "text-red-500 dark:text-red-400"
                                            : daysLeft <= 90 ? "text-amber-600 dark:text-amber-400"
                                            : "text-emerald-600 dark:text-emerald-400";
                                          const prefix = status.isCalculated ? "Est. expiry" : (daysLeft < 0 ? "Expired" : "Expires");
                                          const detail = daysLeft < 0
                                            ? `${Math.abs(daysLeft)}d ago`
                                            : daysLeft <= 90 ? `in ${daysLeft}d` : "";
                                          return (
                                            <div className={`flex items-center gap-1.5 text-[12px] ${col}`}>
                                              <Calendar className="h-3.5 w-3.5" />
                                              <span>
                                                {prefix}: {format(status.effectiveExpiry, "MMM yyyy")}{detail ? ` (${detail})` : ""}
                                              </span>
                                            </div>
                                          );
                                        })() : null}
                                      </div>

                                      {/* EDH progress */}
                                      {isEdh && existing.issueDate && (
                                        <div className="mt-2.5">
                                          {(() => {
                                            const elapsed = Math.min(differenceInDays(new Date(), parseISO(existing.issueDate)), EDH_TOTAL_DAYS);
                                            const pct = Math.min(100, (elapsed / EDH_TOTAL_DAYS) * 100);
                                            return (
                                              <>
                                                <div className="text-[11px] text-slate-400 dark:text-slate-500 mb-1.5">{elapsed} / {EDH_TOTAL_DAYS} days service time</div>
                                                <div className="h-1.5 w-full max-w-xs bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                                                </div>
                                              </>
                                            );
                                          })()}
                                        </div>
                                      )}
                                    </div>

                                    {/* Actions — always visible on touch, hover-reveal on pointer devices */}
                                    <div className="flex items-center gap-1 shrink-0 self-start mt-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-150">
                                      {existing.fileUrl ? (
                                        <a
                                          href={existing.fileUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="h-8 w-8 rounded-lg flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-blue-50 dark:hover:bg-blue-950/30 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                                          title="View file"
                                        >
                                          <FileText className="h-3.5 w-3.5" />
                                        </a>
                                      ) : (
                                        <button
                                          className="h-8 w-8 rounded-lg flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 hover:text-blue-600 dark:hover:text-blue-400 transition-colors disabled:opacity-40"
                                          disabled={uploadFileMutation.isPending && uploadingCertId === existing.id}
                                          onClick={() => handleFileUpload(existing.id)}
                                          title="Upload file"
                                        >
                                          {uploadFileMutation.isPending && uploadingCertId === existing.id
                                            ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                            : <Upload className="h-3.5 w-3.5" />}
                                        </button>
                                      )}
                                      <button
                                        className="h-8 w-8 rounded-lg flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-500 dark:hover:text-red-400 transition-colors disabled:opacity-40"
                                        disabled={deleteMutation.isPending}
                                        onClick={() => deleteMutation.mutate(existing.id)}
                                        title="Remove certificate"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                </motion.div>
                              );
                            }

                            /* ── MISSING / NOT-HELD ── */
                            return (
                              <motion.div
                                key={certDef.certificateType}
                                initial={{ opacity: 0, x: -6 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ duration: 0.2 }}
                              >
                                {nwrAlternativeHeld ? (
                                  /* NWR alternative already satisfied */
                                  <div className="flex overflow-hidden rounded-xl bg-emerald-50/40 dark:bg-emerald-950/10 border border-emerald-100 dark:border-emerald-900/30 opacity-55">
                                    <div className="w-1 shrink-0 bg-emerald-300 dark:bg-emerald-700" />
                                    <div className="flex-1 flex items-center gap-4 p-4">
                                      <div className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-500">
                                        <Icon style={{ width: 20, height: 20 }} />
                                      </div>
                                      <div className="flex-1 min-w-0">
                                        <h3 className="text-base font-medium text-slate-600 dark:text-slate-400 truncate">{certDef.name}</h3>
                                      </div>
                                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 shrink-0">
                                        Satisfied
                                      </span>
                                    </div>
                                  </div>
                                ) : (
                                  /* Standard missing cert — clickable */
                                  <button
                                    className="w-full text-left flex overflow-hidden rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-200 dark:hover:border-blue-800 hover:bg-blue-50/20 dark:hover:bg-blue-950/10 transition-all duration-150 group"
                                    onClick={() => {
                                      if (!user) { window.location.href = "/auth"; return; }
                                      setAddingCert(certDef); setIssueDate(""); setExpiryDate("");
                                    }}
                                  >
                                    <div className="w-1 shrink-0 bg-slate-200 dark:bg-slate-700 group-hover:bg-blue-300 dark:group-hover:bg-blue-700 transition-colors" />
                                    <div className="flex-1 flex items-center gap-4 p-4">
                                      <div className="h-11 w-11 rounded-xl flex items-center justify-center shrink-0 bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 group-hover:bg-blue-50 dark:group-hover:bg-blue-950/30 group-hover:text-blue-500 transition-colors">
                                        <Icon style={{ width: 20, height: 20 }} />
                                      </div>
                                      <div className="flex-1 min-w-0">
                                        <h3 className="text-base font-medium text-slate-600 dark:text-slate-300 truncate">{certDef.name}</h3>
                                        {isNwrGroup && (
                                          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">One of two alternatives required</p>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-2 shrink-0">
                                        <StatusChip existing={undefined} status={status} />
                                        <div className="h-8 w-8 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-400 group-hover:bg-blue-100 dark:group-hover:bg-blue-900/40 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-all">
                                          <Plus className="h-3.5 w-3.5" />
                                        </div>
                                      </div>
                                    </div>
                                  </button>
                                )}
                              </motion.div>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.pdf"
        className="hidden"
        onChange={onFileSelected}
      />

      {/* Add Certificate Dialog */}
      <Dialog
        open={!!addingCert}
        onOpenChange={(open) => {
          if (!open) { setAddingCert(null); setIssueDate(""); setExpiryDate(""); }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-950/30 flex items-center justify-center ring-1 ring-blue-100 dark:ring-blue-900/40">
                {addingCert && <addingCert.icon className="h-5 w-5 text-blue-600 dark:text-blue-400" />}
              </div>
              <div>
                <DialogTitle className="text-base font-bold">{addingCert?.name}</DialogTitle>
                <p className="text-xs text-muted-foreground mt-0.5">Enter the dates from your certificate document.</p>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="issueDate" className="flex items-center gap-1.5 text-xs font-semibold">
                <CalendarCheck className="h-3.5 w-3.5 text-muted-foreground" />
                Issue Date <span className="text-red-500">*</span>
              </Label>
              <Input
                id="issueDate"
                type="date"
                value={issueDate}
                onChange={(e) => {
                  const newIssueDate = e.target.value;
                  setIssueDate(newIssueDate);
                  if (addingCert && newIssueDate) {
                    const validityMonths = CERT_VALIDITY_MONTHS[addingCert.certificateType];
                    if (validityMonths !== undefined && validityMonths !== null) {
                      setExpiryDate(format(addMonths(parseISO(newIssueDate), validityMonths), "yyyy-MM-dd"));
                    } else if (validityMonths === null) {
                      setExpiryDate("");
                    }
                  } else {
                    setExpiryDate("");
                  }
                }}
                className="h-9 text-sm"
                required
              />
            </div>

            {addingCert && CERT_VALIDITY_MONTHS[addingCert.certificateType] === null ? (
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40 text-xs text-emerald-700 dark:text-emerald-400">
                <Shield className="h-3.5 w-3.5 shrink-0" />
                Permanent qualification — no expiry date applies.
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="expiryDate" className="flex items-center gap-1.5 text-xs font-semibold">
                  <CalendarClock className="h-3.5 w-3.5 text-muted-foreground" />
                  Expiry Date
                </Label>
                <Input
                  id="expiryDate"
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="h-9 text-sm"
                />
                <p className="text-[11px] text-muted-foreground">
                  {addingCert && CERT_VALIDITY_MONTHS[addingCert.certificateType]
                    ? "Auto-filled from issue date — you can override if your document differs."
                    : "Optional — enter if your certificate has an expiry date."}
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => { setAddingCert(null); setIssueDate(""); setExpiryDate(""); }}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleAdd}
                disabled={!issueDate || createMutation.isPending}
                className="bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-md shadow-blue-500/20"
              >
                {createMutation.isPending && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
                Save Certificate
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
