import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { ArrowRight, Loader2 } from "lucide-react";

function deriveUsername(email: string): string {
  return email.split("@")[0].toLowerCase().replace(/[^a-z0-9]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "") || "user";
}

const inputCls = [
  "w-full h-10 rounded-lg px-3.5 text-[13.5px] font-medium",
  "bg-muted border border-border",
  "text-foreground placeholder:text-muted-foreground placeholder:font-normal",
  "focus:outline-none focus:border-blue-400/60 focus:bg-background focus:ring-2 focus:ring-blue-400/15",
  "transition-all duration-150",
].join(" ");

const labelCls = "block text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground mb-1.5";

const TAGLINE_PHRASES = [
  { text: "Track sea time", color: "text-blue-600" },
  { text: "Study smarter",  color: "text-cyan-600" },
  { text: "Progress faster", color: "text-cyan-700" },
];

export default function AuthPage() {
  const { user, login, register, isPending } = useAuth();
  const [, setLocation] = useLocation();
  const [tab, setTab] = useState<"login" | "register">("login");
  const [formData, setFormData] = useState({
    username: "", email: "", password: "", fullName: "",
  });

  useEffect(() => {
    if (user) setLocation("/");
  }, [user, setLocation]);

  if (user) return null;

  const update = (key: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setFormData((prev) => ({ ...prev, [key]: e.target.value }));

  const updateFullName = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/(?:^|\s)\S/g, (c) => c.toUpperCase());
    setFormData((prev) => ({ ...prev, fullName: val }));
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    login({ email: formData.email, password: formData.password }, { onSuccess: () => setLocation("/") });
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    const username = deriveUsername(formData.email);
    register(
      { username, email: formData.email, password: formData.password, fullName: formData.fullName, rank: "Deckhand" },
      { onSuccess: () => setLocation("/onboarding") }
    );
  };

  const isRegisterTab = tab === "register";

  return (
    <div className="min-h-dvh flex items-center justify-center relative overflow-hidden bg-background">
      {/* Subtle maritime chart texture */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-20" aria-hidden="true">
        <defs>
          <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" fill="none" stroke="currentColor" strokeWidth="0.5" className="text-border" />
          </pattern>
          <pattern id="coarsegrid" width="240" height="240" patternUnits="userSpaceOnUse">
            <rect width="240" height="240" fill="url(#grid)" />
            <path d="M 240 0 L 0 0 0 240" fill="none" stroke="currentColor" strokeWidth="0.9" className="text-border" />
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
        <path d="M 80 700 Q 380 180 920 310" fill="none" stroke="currentColor" strokeWidth="1.1" strokeDasharray="6 10" className="text-border opacity-70" />
      </svg>

      {/* Subtle radial overlay */}
      <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(ellipse 70% 55% at 50% 40%, hsl(var(--background) / 0.55) 0%, transparent 100%)" }} />

      {/* Card container */}
      <div className="relative z-10 w-full max-w-[400px] mx-auto px-4 py-10" style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <div
          className="w-full rounded-2xl overflow-hidden bg-card border border-border"
          style={{ boxShadow: "0 4px 6px -1px rgba(14,30,60,0.06), 0 20px 50px rgba(14,30,60,0.09), 0 2px 4px rgba(14,30,60,0.04)" }}
        >
          {/* Card top accent line */}
          <div className="h-[2px] w-full bg-brand-accent-line" />

          <div className="px-8 pt-7 pb-8 sm:px-10 sm:pt-8 sm:pb-9">

            {/* Wordmark + eyebrow */}
            <div className="flex items-end justify-between mb-8">
              <span className="text-[27px] font-black tracking-tight leading-none text-brand-gradient">
                SeaPath
              </span>
              <span className="text-[9px] font-bold uppercase tracking-[0.18em] pb-0.5 text-muted-foreground">
                Maritime Platform
              </span>
            </div>

            {/* Tab switcher */}
            <div className="flex mb-7 gap-1 rounded-xl p-[3px] bg-muted border border-border">
              {(["login", "register"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={[
                    "flex-1 py-[7px] text-[12px] font-bold rounded-[9px] transition-all duration-200",
                    tab === t
                      ? "bg-brand-gradient text-white shadow-[0_2px_12px_rgba(14,116,200,0.3)]"
                      : "text-muted-foreground",
                  ].join(" ")}
                  style={{ letterSpacing: "0.01em" }}
                >
                  {t === "login" ? "Sign In" : "Create Account"}
                </button>
              ))}
            </div>

            {/* ── LOGIN ── */}
            {tab === "login" && (
              <form onSubmit={handleLogin} className="flex flex-col">
                <div className="mb-7">
                  <h1 className="text-[25px] font-black leading-[1.1] tracking-tight text-foreground">
                    Welcome back
                  </h1>
                  <p className="text-[13px] mt-1.5 font-medium text-muted-foreground">
                    Continue your maritime progress.
                  </p>
                </div>

                <div className="h-px mb-6 bg-border" />

                <div className="space-y-4">
                  <div>
                    <label htmlFor="login-email" className={labelCls}>Email</label>
                    <input
                      id="login-email" type="email" data-testid="input-login-email"
                      placeholder="john@example.com" value={formData.email}
                      onChange={update("email")} required autoComplete="email"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label htmlFor="login-password" className={labelCls}>Password</label>
                    <input
                      id="login-password" type="password" data-testid="input-login-password"
                      placeholder="Your password" value={formData.password}
                      onChange={update("password")} required autoComplete="current-password"
                      className={inputCls}
                    />
                  </div>

                  <button
                    type="submit" disabled={isPending} data-testid="button-login"
                    className="w-full h-11 rounded-xl text-[13.5px] font-bold text-white flex items-center justify-center gap-2 transition-all duration-150 bg-brand-gradient"
                    style={{ opacity: isPending ? 0.7 : 1, boxShadow: "0 4px 20px rgba(14,116,200,0.32)" }}
                  >
                    {isPending
                      ? <><Loader2 className="w-4 h-4 animate-spin" /> Signing in…</>
                      : <>Sign In <ArrowRight className="w-4 h-4" /></>}
                  </button>
                </div>

                <p className="text-center text-[11.5px] mt-6 text-muted-foreground">
                  No account?{" "}
                  <button type="button" onClick={() => setTab("register")} className="font-semibold text-primary">
                    Create one
                  </button>
                </p>
              </form>
            )}

            {/* ── REGISTER ── */}
            {isRegisterTab && (
              <form onSubmit={handleRegister} className="flex flex-col">
                <div className="mb-2">
                  <h1 className="text-[25px] font-black leading-[1.1] tracking-tight text-foreground">
                    Create your<br />account
                  </h1>
                </div>

                {/* Tagline */}
                <div className="flex items-center gap-0 mb-6 mt-3">
                  {TAGLINE_PHRASES.map((p, i) => (
                    <span key={p.text} className="flex items-center">
                      <span className={`text-[11px] font-semibold tracking-wide ${p.color}`}>
                        {p.text}
                      </span>
                      {i < TAGLINE_PHRASES.length - 1 && (
                        <span className="mx-1.5 select-none font-light text-[14px] text-muted-foreground">·</span>
                      )}
                    </span>
                  ))}
                </div>

                <div className="h-px mb-6 bg-border" />

                <div className="space-y-4">
                  <div>
                    <label htmlFor="fullName" className={labelCls}>Full Name</label>
                    <input id="fullName" data-testid="input-register-fullname"
                      placeholder="John Smith" value={formData.fullName}
                      onChange={updateFullName} required autoCapitalize="words" className={inputCls} />
                  </div>

                  <div>
                    <label htmlFor="email" className={labelCls}>Email</label>
                    <input id="email" type="email" data-testid="input-register-email"
                      placeholder="john@example.com" value={formData.email}
                      onChange={update("email")} required autoComplete="email"
                      className={inputCls} />
                  </div>

                  <div>
                    <label htmlFor="password" className={labelCls}>Password</label>
                    <input id="password" type="password" data-testid="input-register-password"
                      placeholder="Create a strong password" value={formData.password}
                      onChange={update("password")} required autoComplete="new-password"
                      className={inputCls} />
                  </div>

                  <input type="hidden" data-testid="input-register-username" value={deriveUsername(formData.email)} readOnly />

                  <button
                    type="submit" disabled={isPending} data-testid="button-register"
                    className="w-full h-11 rounded-xl text-[13.5px] font-bold text-white flex items-center justify-center gap-2 transition-all duration-150 mt-1 bg-brand-gradient"
                    style={{ opacity: isPending ? 0.7 : 1, boxShadow: "0 4px 20px rgba(14,116,200,0.32)" }}
                  >
                    {isPending
                      ? <><Loader2 className="w-4 h-4 animate-spin" /> Creating account…</>
                      : <>Create account <ArrowRight className="w-4 h-4" /></>}
                  </button>
                </div>

                <p className="text-center text-[11px] mt-5 font-medium tracking-wide uppercase text-muted-foreground" style={{ letterSpacing: "0.08em" }}>
                  Free to sign up · No card required
                </p>

                <p className="text-center text-[11.5px] mt-3 text-muted-foreground">
                  Already have an account?{" "}
                  <button type="button" onClick={() => setTab("login")} className="font-semibold text-primary">
                    Sign in
                  </button>
                </p>
              </form>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}
