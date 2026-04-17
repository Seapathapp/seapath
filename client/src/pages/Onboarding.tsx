import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AvatarPicker } from "@/components/AvatarPicker";
import { ArrowRight, Loader2, Check } from "lucide-react";

const RANKS = [
  "Deckhand", "Yacht Rating", "Officer of the Watch", "Chief Mate", "Master",
  "Steward/Stewardess", "Chief Steward/Stewardess", "Chef",
];

const TARGET_QUALIFICATIONS = [
  "OOW Yacht <3000GT",
  "Chief Mate <3000GT",
  "Master <500GT",
  "Master <3000GT",
];

const inputCls = [
  "w-full h-11 rounded-xl px-4 text-[14px] font-medium",
  "bg-muted border border-border",
  "text-foreground placeholder:text-muted-foreground placeholder:font-normal",
  "focus:outline-none focus:border-cyan-500/60 focus:bg-background focus:ring-2 focus:ring-cyan-500/15",
  "transition-all duration-150",
].join(" ");

const labelCls = "block text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground mb-1.5";

const STEPS = [
  { label: "Your role" },
  { label: "About you" },
  { label: "Profile" },
];

async function patchUser(data: Record<string, unknown>) {
  const res = await fetch("/api/user", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to update profile");
  return res.json();
}

export default function OnboardingPage() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const [rank, setRank] = useState(user?.rank ?? "Deckhand");
  const [target, setTarget] = useState(user?.targetPosition ?? "");
  const [dob, setDob] = useState("");
  const [phone, setPhone] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);

  const { toast } = useToast();
  const firstName = user?.fullName?.split(" ")[0] || user?.username || "there";

  async function saveAndAdvance(data: Record<string, unknown>, nextStep: number) {
    const hasFields = Object.keys(data).length > 0;
    if (hasFields) {
      setSaving(true);
      try {
        const updated = await patchUser(data);
        queryClient.setQueryData([api.auth.me.path], updated);
      } catch {
        toast({ title: "Could not save", description: "Please try again.", variant: "destructive" });
        setSaving(false);
        return;
      }
      setSaving(false);
    }
    if (nextStep >= STEPS.length) {
      setLocation("/");
    } else {
      setStep(nextStep);
    }
  }

  function skipToEnd() {
    setLocation("/");
  }

  return (
    <div className="min-h-dvh flex items-center justify-center relative overflow-hidden bg-background">
      {/* Maritime chart texture */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-[0.14]" aria-hidden="true">
        <defs>
          <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" fill="none" stroke="currentColor" strokeWidth="0.5" className="text-border" />
          </pattern>
          <pattern id="coarsegrid" width="240" height="240" patternUnits="userSpaceOnUse">
            <rect width="240" height="240" fill="url(#grid)" />
            <path d="M 240 0 L 0 0 0 240" fill="none" stroke="currentColor" strokeWidth="1" className="text-border" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#coarsegrid)" />
        {[120, 360, 600, 840].map((x) =>
          [120, 300, 480, 660].map((y) => (
            <g key={`${x}-${y}`}>
              <line x1={x - 5} y1={y} x2={x + 5} y2={y} stroke="currentColor" strokeWidth="0.6" className="text-border" />
              <line x1={x} y1={y - 5} x2={x} y2={y + 5} stroke="currentColor" strokeWidth="0.6" className="text-border" />
            </g>
          ))
        )}
        <path d="M 80 700 Q 380 180 920 310" fill="none" stroke="currentColor" strokeWidth="1.1" strokeDasharray="6 10" className="text-border opacity-50" />
      </svg>

      {/* Atmospheric overlay */}
      <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(ellipse 65% 55% at 50% 38%, hsl(var(--background) / 0.75) 0%, transparent 100%)" }} />

      {/* Card container */}
      <div className="relative z-10 w-full max-w-[440px] mx-auto px-4 py-10" style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", justifyContent: "center" }}>

        {/* Progress steps */}
        <div className="flex items-center justify-center gap-2 mb-6">
          {STEPS.map((s, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className="flex flex-col items-center gap-1">
                <div
                  className={[
                    "w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-bold transition-all duration-300",
                    i <= step
                      ? "bg-brand-gradient-135 text-white"
                      : "bg-muted border border-border text-muted-foreground",
                  ].join(" ")}
                  style={i === step ? { boxShadow: "0 0 0 4px rgba(59,130,246,0.2), 0 0 20px rgba(14,116,200,0.25)" } : undefined}
                >
                  {i < step ? <Check className="w-4 h-4" /> : i + 1}
                </div>
                <span
                  className={[
                    "text-[9px] font-bold uppercase tracking-wider",
                    i === step ? "text-primary" : "text-muted-foreground",
                  ].join(" ")}
                >
                  {s.label}
                </span>
              </div>
              {i < STEPS.length - 1 && (
                <div
                  className={[
                    "w-12 h-[2px] mb-4 rounded-full transition-all duration-300",
                    i < step ? "bg-brand-gradient" : "bg-border",
                  ].join(" ")}
                />
              )}
            </div>
          ))}
        </div>

        {/* Card */}
        <div
          className="w-full rounded-2xl overflow-hidden bg-card border border-border"
          style={{
            boxShadow: "0 32px 80px rgba(0,5,20,0.2), 0 0 60px rgba(0,100,180,0.07)",
            backdropFilter: "blur(20px)",
          }}
        >
          {/* Top accent line */}
          <div className="h-[2px] w-full bg-brand-accent-line" />

          <div className="px-8 pt-7 pb-8 sm:px-10 sm:pt-8 sm:pb-9">

            {/* Wordmark */}
            <div className="flex items-end justify-between mb-7">
              <span className="text-[27px] font-black tracking-tight leading-none text-brand-gradient">
                SeaPath
              </span>
              <span className="text-[9px] font-bold uppercase tracking-[0.18em] pb-0.5 text-muted-foreground">
                Maritime Platform
              </span>
            </div>

            {/* Divider */}
            <div className="h-px mb-7 bg-border" />

            {/* ── STEP 0: Rank + Target ── */}
            {step === 0 && (
              <div>
                <h2 className="text-[22px] font-black mb-1.5 text-foreground">
                  Welcome aboard, {firstName}
                </h2>
                <p className="text-[13px] mb-6 font-medium text-muted-foreground">
                  Tell us about your role so we can tailor your MCA progress tracking.
                </p>

                <div className="space-y-4">
                  <div>
                    <label className={labelCls}>Current Rank</label>
                    <Select value={rank} onValueChange={setRank}>
                      <SelectTrigger className="h-11 rounded-xl text-[14px] font-medium bg-muted border-border text-foreground">
                        <SelectValue placeholder="Select your rank" />
                      </SelectTrigger>
                      <SelectContent>
                        {RANKS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className={labelCls}>
                      Target Qualification{" "}
                      <span className="normal-case font-normal tracking-normal text-muted-foreground">optional</span>
                    </label>
                    <Select value={target} onValueChange={setTarget}>
                      <SelectTrigger className="h-11 rounded-xl text-[14px] font-medium bg-muted border-border text-foreground">
                        <SelectValue placeholder="What are you working towards?" />
                      </SelectTrigger>
                      <SelectContent>
                        {TARGET_QUALIFICATIONS.map((q) => <SelectItem key={q} value={q}>{q}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <button
                  onClick={() => saveAndAdvance({ rank, ...(target ? { targetPosition: target } : {}) }, 1)}
                  disabled={saving}
                  className="w-full h-11 rounded-xl text-[13.5px] font-bold text-white flex items-center justify-center gap-2 mt-6 transition-all duration-150 bg-brand-gradient"
                  style={{ opacity: saving ? 0.7 : 1, boxShadow: "0 4px 20px rgba(14,116,200,0.38)" }}
                >
                  {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</> : <>Continue <ArrowRight className="w-4 h-4" /></>}
                </button>

                <button type="button" onClick={skipToEnd}
                  className="w-full mt-3 text-center text-[12px] font-medium transition-colors text-muted-foreground hover:text-foreground">
                  Skip setup — I'll do this later
                </button>
              </div>
            )}

            {/* ── STEP 1: Date of Birth ── */}
            {step === 1 && (
              <div>
                <h2 className="text-[22px] font-black mb-1.5 text-foreground">
                  When were you born?
                </h2>
                <p className="text-[13px] mb-6 font-medium text-muted-foreground">
                  Your date of birth is required for MCA sea service testimonials.
                </p>

                <div>
                  <label htmlFor="dob" className={labelCls}>Date of Birth</label>
                  <input
                    id="dob" type="date" value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className={inputCls}
                  />
                </div>

                <button
                  onClick={() => saveAndAdvance(dob ? { dob } : {}, 2)}
                  disabled={saving}
                  className="w-full h-11 rounded-xl text-[13.5px] font-bold text-white flex items-center justify-center gap-2 mt-6 transition-all duration-150 bg-brand-gradient"
                  style={{ opacity: saving ? 0.7 : 1, boxShadow: "0 4px 20px rgba(14,116,200,0.38)" }}
                >
                  {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</> : <>Continue <ArrowRight className="w-4 h-4" /></>}
                </button>

                <button type="button" onClick={() => setStep(2)}
                  className="w-full mt-3 text-center text-[12px] font-medium transition-colors text-muted-foreground hover:text-foreground">
                  Skip for now
                </button>
              </div>
            )}

            {/* ── STEP 2: Phone + Avatar ── */}
            {step === 2 && (
              <div>
                <h2 className="text-[22px] font-black mb-1.5 text-foreground">
                  Almost done
                </h2>
                <p className="text-[13px] mb-6 font-medium text-muted-foreground">
                  Add a phone number and profile photo — both are completely optional.
                </p>

                <div className="space-y-4">
                  <div>
                    <label className={labelCls}>
                      Phone Number{" "}
                      <span className="normal-case font-normal tracking-normal text-muted-foreground">optional</span>
                    </label>
                    <input
                      type="tel" value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+44 7700 900000"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className={labelCls}>
                      Profile Photo{" "}
                      <span className="normal-case font-normal tracking-normal text-muted-foreground">optional</span>
                    </label>
                    <AvatarPicker value={photo} onChange={setPhoto} compact />
                  </div>
                </div>

                <button
                  onClick={() => saveAndAdvance({
                    ...(phone ? { phone } : {}),
                    ...(photo ? { profilePhoto: photo } : {}),
                  }, 3)}
                  disabled={saving}
                  className="w-full h-11 rounded-xl text-[13.5px] font-bold text-white flex items-center justify-center gap-2 mt-6 transition-all duration-150 bg-brand-gradient"
                  style={{ opacity: saving ? 0.7 : 1, boxShadow: "0 4px 20px rgba(14,116,200,0.38)" }}
                >
                  {saving
                    ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</>
                    : <><Check className="w-4 h-4" /> Finish setup</>}
                </button>

                <button type="button" onClick={skipToEnd}
                  className="w-full mt-3 text-center text-[12px] font-medium transition-colors text-muted-foreground hover:text-foreground">
                  Skip — take me to the dashboard
                </button>
              </div>
            )}

          </div>
        </div>

        {/* Footer note */}
        <p className="text-center text-[11px] mt-6 text-muted-foreground">
          You can always update these details later in your profile.
        </p>
      </div>
    </div>
  );
}
