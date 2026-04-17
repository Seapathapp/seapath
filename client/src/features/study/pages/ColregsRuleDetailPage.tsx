import { useState, useEffect } from "react";
import { useLocation, Link } from "wouter";
import { ArrowLeft, Bookmark, BookmarkCheck, BookOpen, AlertTriangle, Lightbulb, ChevronRight } from "lucide-react";
import { colregsRules } from "../data/colregsRulesData";
import { isRuleBookmarked, toggleRuleBookmark } from "../services/colregsBookmarkService";
import type { ColregsRulePart } from "../types/study";

interface ColregsRuleDetailPageProps {
  ruleId: string;
}

function partTextColor(part: ColregsRulePart): string {
  const map: Record<ColregsRulePart, string> = {
    A: "#a5b4fc",
    B: "#fde68a",
    C: "#6ee7b7",
    D: "#93c5fd",
    E: "#fca5a5",
    Annex: "#d8b4fe",
  };
  return map[part];
}

function partBadgeColor(part: ColregsRulePart): string {
  const map: Record<ColregsRulePart, string> = {
    A: "rgba(99,102,241,0.25)",
    B: "rgba(245,158,11,0.25)",
    C: "rgba(16,185,129,0.25)",
    D: "rgba(59,130,246,0.25)",
    E: "rgba(239,68,68,0.25)",
    Annex: "rgba(168,85,247,0.25)",
  };
  return map[part];
}

export function ColregsRuleDetailPage({ ruleId }: ColregsRuleDetailPageProps) {
  const [, navigate] = useLocation();
  const [bookmarked, setBookmarked] = useState(false);

  const rule = colregsRules.find((r) => r.id === ruleId);
  const sortedRules = [...colregsRules].sort((a, b) => a.numericOrder - b.numericOrder);
  const sortedIndex = rule ? sortedRules.findIndex((r) => r.id === ruleId) : -1;
  const prevRule = sortedIndex > 0 ? sortedRules[sortedIndex - 1] : null;
  const nextRule = sortedIndex < sortedRules.length - 1 ? sortedRules[sortedIndex + 1] : null;

  useEffect(() => {
    if (ruleId) {
      isRuleBookmarked(ruleId).then(setBookmarked).catch(() => {});
    }
  }, [ruleId]);

  if (!rule) {
    return (
      <div className="min-h-dvh flex items-center justify-center" style={{ background: "#020a18" }}>
        <div className="text-center space-y-3">
          <p className="text-white/50">Rule not found</p>
          <Link href="/study/colregs-book" className="text-sm text-blue-400 underline">
            Back to COLREGS Book
          </Link>
        </div>
      </div>
    );
  }

  async function handleBookmark() {
    const next = await toggleRuleBookmark(rule!.id);
    setBookmarked(next);
  }

  const accentColor = partTextColor(rule.part);
  const badgeColor = partBadgeColor(rule.part);

  return (
    <div className="min-h-dvh" style={{ background: "#020a18" }}>
      <div className="pb-28">
        {/* Sticky header */}
        <div
          className="sticky top-0 z-10 flex items-center gap-3 px-4 py-3"
          style={{ background: "rgba(2,10,24,0.95)", backdropFilter: "blur(12px)", borderBottom: "1px solid rgba(255,255,255,0.06)" }}
        >
          <Link
            href="/study/colregs-book"
            className="w-8 h-8 rounded-xl flex items-center justify-center"
            style={{ background: "rgba(255,255,255,0.06)" }}
          >
            <ArrowLeft className="w-4 h-4 text-white/60" />
          </Link>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold truncate" style={{ color: accentColor }}>{rule.ruleNumber}</p>
            <p className="text-sm font-black text-white truncate">{rule.title}</p>
          </div>
          <button
            onClick={handleBookmark}
            className="w-8 h-8 rounded-xl flex items-center justify-center transition-all"
            style={{ background: bookmarked ? "rgba(129,140,248,0.2)" : "rgba(255,255,255,0.06)" }}
            aria-label={bookmarked ? "Remove bookmark" : "Bookmark rule"}
          >
            {bookmarked ? (
              <BookmarkCheck className="w-4 h-4" style={{ color: "#818cf8" }} />
            ) : (
              <Bookmark className="w-4 h-4 text-white/50" />
            )}
          </button>
        </div>

        <div className="px-4 py-5 space-y-5">
          {/* Hero card */}
          <div
            className="rounded-2xl p-5"
            style={{ background: `linear-gradient(135deg, ${badgeColor}, rgba(255,255,255,0.02))`, border: `1px solid ${accentColor}40` }}
          >
            <div className="flex items-start gap-4">
              <div
                className="w-14 h-14 rounded-xl flex flex-col items-center justify-center shrink-0"
                style={{ background: badgeColor }}
              >
                <span className="text-[9px] font-black uppercase tracking-wider" style={{ color: accentColor, opacity: 0.7 }}>
                  {rule.part === "Annex" ? "ANN" : `PT ${rule.part}`}
                </span>
                <span className="text-xl font-black leading-none" style={{ color: accentColor }}>
                  {rule.ruleNumber.replace("Rule ", "").replace("Annex ", "")}
                </span>
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: accentColor }}>
                  {rule.ruleNumber}
                  {rule.section && ` · ${rule.section}`}
                </p>
                <h2 className="text-lg font-black text-white leading-tight">{rule.title}</h2>
              </div>
            </div>
            <p className="text-sm mt-4 leading-relaxed" style={{ color: "rgba(255,255,255,0.7)" }}>
              {rule.shortSummary}
            </p>
          </div>

          {/* Key Points */}
          {rule.keyPoints.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4" style={{ color: accentColor }} />
                <h3 className="text-xs font-black uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.4)" }}>
                  Key Points
                </h3>
              </div>
              <div
                className="rounded-2xl p-4 space-y-2.5"
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}
              >
                {rule.keyPoints.map((point, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <div
                      className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[10px] font-black"
                      style={{ background: badgeColor, color: accentColor }}
                    >
                      {i + 1}
                    </div>
                    <p className="text-sm leading-relaxed" style={{ color: "rgba(255,255,255,0.75)" }}>
                      {point}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Exam Notes */}
          {rule.examNotes.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-amber-400" />
                <h3 className="text-xs font-black uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.4)" }}>
                  Oral Exam Notes
                </h3>
              </div>
              <div
                className="rounded-2xl p-4 space-y-2.5"
                style={{ background: "rgba(245,158,11,0.05)", border: "1px solid rgba(245,158,11,0.2)" }}
              >
                {rule.examNotes.map((note, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <span className="text-amber-400 shrink-0 mt-0.5">•</span>
                    <p className="text-sm leading-relaxed" style={{ color: "rgba(255,255,255,0.75)" }}>
                      {note}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Common Mistakes */}
          {rule.commonMistakes.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400" />
                <h3 className="text-xs font-black uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.4)" }}>
                  Common Mistakes
                </h3>
              </div>
              <div
                className="rounded-2xl p-4 space-y-2.5"
                style={{ background: "rgba(239,68,68,0.05)", border: "1px solid rgba(239,68,68,0.2)" }}
              >
                {rule.commonMistakes.map((mistake, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <span className="text-red-400 shrink-0 mt-0.5">✗</span>
                    <p className="text-sm leading-relaxed" style={{ color: "rgba(255,255,255,0.75)" }}>
                      {mistake}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Practice button */}
          <Link
            href="/study/topic/topic-colregs"
            className="w-full flex items-center gap-3 rounded-2xl px-4 py-4 text-left transition-all active:scale-[0.98]"
            style={{
              background: "linear-gradient(135deg, rgba(59,130,246,0.2), rgba(6,182,212,0.1))",
              border: "1px solid rgba(59,130,246,0.35)",
            }}
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: "rgba(59,130,246,0.25)" }}
            >
              <BookOpen className="w-5 h-5" style={{ color: "#60a5fa" }} />
            </div>
            <div className="flex-1">
              <p className="text-xs font-black uppercase tracking-wider" style={{ color: "#60a5fa" }}>
                Practice Questions
              </p>
              <p className="text-sm text-white/60">
                Test your knowledge of COLREGs
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-white/30" />
          </Link>

          {/* Prev / Next navigation */}
          <div className="flex gap-3">
            {prevRule ? (
              <Link
                href={`/study/colregs-book/${prevRule.id}`}
                className="flex-1 flex items-center gap-2 rounded-2xl px-3 py-3 text-left"
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}
              >
                <ArrowLeft className="w-4 h-4 shrink-0 text-white/30" />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/30">Previous</p>
                  <p className="text-xs font-semibold text-white/60 truncate">{prevRule.ruleNumber}</p>
                </div>
              </Link>
            ) : (
              <div className="flex-1" />
            )}

            {nextRule ? (
              <Link
                href={`/study/colregs-book/${nextRule.id}`}
                className="flex-1 flex items-center justify-end gap-2 rounded-2xl px-3 py-3 text-right"
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}
              >
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/30">Next</p>
                  <p className="text-xs font-semibold text-white/60 truncate">{nextRule.ruleNumber}</p>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0 text-white/30" />
              </Link>
            ) : (
              <div className="flex-1" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
