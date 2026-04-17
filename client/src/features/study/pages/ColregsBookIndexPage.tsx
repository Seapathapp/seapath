import { useState, useEffect, useMemo } from "react";
import { useLocation, Link } from "wouter";
import { ArrowLeft, BookOpen, Bookmark, BookmarkCheck, Search, X } from "lucide-react";
import { colregsRules } from "../data/colregsRulesData";
import { getBookmarkedRuleIds, toggleRuleBookmark } from "../services/colregsBookmarkService";
import type { ColregsRule, ColregsRulePart } from "../types/study";

type FilterPart = "All" | ColregsRulePart | "Saved";

const PART_FILTERS: FilterPart[] = ["All", "A", "B", "C", "D", "E", "Annex", "Saved"];

const PART_LABELS: Record<ColregsRulePart, string> = {
  A: "Part A",
  B: "Part B",
  C: "Part C",
  D: "Part D",
  E: "Part E",
  Annex: "Annexes",
};

const PART_DESCRIPTIONS: Record<ColregsRulePart, string> = {
  A: "General",
  B: "Steering & Sailing",
  C: "Lights & Shapes",
  D: "Sound & Light Signals",
  E: "Exemptions",
  Annex: "Technical Annexes",
};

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

export function ColregsBookIndexPage() {
  const [, navigate] = useLocation();
  const [activeFilter, setActiveFilter] = useState<FilterPart>("All");
  const [search, setSearch] = useState("");
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);

  useEffect(() => {
    getBookmarkedRuleIds().then(setBookmarkedIds).catch(() => {});
  }, []);

  const filteredRules = useMemo<ColregsRule[]>(() => {
    let rules = [...colregsRules].sort((a, b) => a.numericOrder - b.numericOrder);

    if (activeFilter === "Saved") {
      rules = rules.filter((r) => bookmarkedIds.includes(r.id));
    } else if (activeFilter !== "All") {
      rules = rules.filter((r) => r.part === activeFilter);
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      rules = rules.filter(
        (r) =>
          r.ruleNumber.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.shortSummary.toLowerCase().includes(q) ||
          r.tags.some((t) => t.includes(q))
      );
    }
    return rules;
  }, [activeFilter, search, bookmarkedIds]);

  async function handleBookmark(e: React.MouseEvent, ruleId: string) {
    e.stopPropagation();
    await toggleRuleBookmark(ruleId);
    const updated = await getBookmarkedRuleIds();
    setBookmarkedIds(updated);
  }

  return (
    <div className="min-h-dvh" style={{ background: "#020a18" }}>
      <div className="p-4 pb-28 space-y-4">
        {/* Header */}
        <div className="flex items-center gap-3 pt-1">
          <Link
            href="/study"
            className="w-8 h-8 rounded-xl flex items-center justify-center"
            style={{ background: "rgba(255,255,255,0.06)" }}
          >
            <ArrowLeft className="w-4 h-4 text-white/60" />
          </Link>
          <div className="flex-1">
            <h1 className="text-base font-black text-white tracking-tight">COLREGS Book</h1>
            <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.35)" }}>
              {colregsRules.length} rules &amp; annexes
            </p>
          </div>
          <BookOpen className="w-5 h-5" style={{ color: "#818cf8" }} />
        </div>

        {/* Search */}
        <div
          className="flex items-center gap-2 px-3 py-2.5 rounded-xl"
          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}
        >
          <Search className="w-4 h-4 shrink-0" style={{ color: "rgba(255,255,255,0.3)" }} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by rule number or keyword…"
            className="flex-1 bg-transparent text-sm text-white placeholder-white/30 outline-none"
          />
          {search && (
            <button onClick={() => setSearch("")}>
              <X className="w-4 h-4 text-white/30" />
            </button>
          )}
        </div>

        {/* Filter chips */}
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 scrollbar-none">
          {PART_FILTERS.map((f) => {
            const active = activeFilter === f;
            return (
              <button
                key={f}
                onClick={() => setActiveFilter(f)}
                className="shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-all"
                style={{
                  background: active ? "rgba(129,140,248,0.25)" : "rgba(255,255,255,0.05)",
                  border: active ? "1px solid rgba(129,140,248,0.5)" : "1px solid rgba(255,255,255,0.08)",
                  color: active ? "#c7d2fe" : "rgba(255,255,255,0.45)",
                }}
              >
                {f === "Saved" ? (
                  <span className="flex items-center gap-1">
                    <Bookmark className="w-3 h-3" />
                    Saved
                    {bookmarkedIds.length > 0 && ` (${bookmarkedIds.length})`}
                  </span>
                ) : f === "All" ? (
                  "All Rules"
                ) : f === "Annex" ? (
                  "Annexes"
                ) : f in PART_LABELS ? (
                  `Part ${f}`
                ) : (
                  f
                )}
              </button>
            );
          })}
        </div>

        {/* Part header (when filtering by part) */}
        {activeFilter !== "All" && activeFilter !== "Saved" && activeFilter in PART_LABELS && (
          <div
            className="rounded-xl px-4 py-3"
            style={{ background: `${partBadgeColor(activeFilter as ColregsRulePart)}40`, border: `1px solid ${partBadgeColor(activeFilter as ColregsRulePart)}` }}
          >
            <p className="text-xs font-black uppercase tracking-widest" style={{ color: partTextColor(activeFilter as ColregsRulePart) }}>
              Part {activeFilter} — {PART_DESCRIPTIONS[activeFilter as ColregsRulePart]}
            </p>
          </div>
        )}

        {/* Empty states */}
        {filteredRules.length === 0 && activeFilter === "Saved" && (
          <div className="text-center py-16 space-y-2">
            <Bookmark className="w-8 h-8 mx-auto" style={{ color: "rgba(255,255,255,0.15)" }} />
            <p className="text-sm" style={{ color: "rgba(255,255,255,0.3)" }}>No saved rules yet</p>
            <p className="text-xs" style={{ color: "rgba(255,255,255,0.2)" }}>Tap the bookmark icon on any rule to save it here</p>
          </div>
        )}

        {filteredRules.length === 0 && activeFilter !== "Saved" && search && (
          <div className="text-center py-16">
            <p className="text-sm" style={{ color: "rgba(255,255,255,0.3)" }}>No rules match &ldquo;{search}&rdquo;</p>
          </div>
        )}

        {/* Rule list */}
        <div className="space-y-2">
          {filteredRules.map((rule) => {
            const isBookmarked = bookmarkedIds.includes(rule.id);
            return (
              <div
                key={rule.id}
                className="w-full rounded-2xl px-4 py-3.5 flex items-center gap-3 transition-all active:scale-[0.98] cursor-pointer"
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}
                onClick={() => navigate(`/study/colregs-book/${rule.id}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === "Enter" && navigate(`/study/colregs-book/${rule.id}`)}
              >
                {/* Rule number badge */}
                <div
                  className="shrink-0 w-12 h-12 rounded-xl flex flex-col items-center justify-center"
                  style={{ background: partBadgeColor(rule.part) }}
                >
                  <span className="text-[9px] font-black uppercase tracking-wider" style={{ color: partTextColor(rule.part), opacity: 0.7 }}>
                    {rule.part === "Annex" ? "ANN" : `PT ${rule.part}`}
                  </span>
                  <span className="text-base font-black leading-none" style={{ color: partTextColor(rule.part) }}>
                    {rule.ruleNumber.replace("Rule ", "").replace("Annex ", "")}
                  </span>
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: partTextColor(rule.part) }}>
                      {rule.ruleNumber}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-white leading-snug truncate">{rule.title}</p>
                  <p className="text-xs mt-0.5 line-clamp-1" style={{ color: "rgba(255,255,255,0.4)" }}>
                    {rule.shortSummary}
                  </p>
                </div>

                {/* Bookmark button */}
                <button
                  onClick={(e) => handleBookmark(e, rule.id)}
                  className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center transition-all"
                  style={{ background: isBookmarked ? "rgba(129,140,248,0.2)" : "rgba(255,255,255,0.04)" }}
                  aria-label={isBookmarked ? "Remove bookmark" : "Bookmark rule"}
                >
                  {isBookmarked ? (
                    <BookmarkCheck className="w-4 h-4" style={{ color: "#818cf8" }} />
                  ) : (
                    <Bookmark className="w-4 h-4 text-white/30" />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
