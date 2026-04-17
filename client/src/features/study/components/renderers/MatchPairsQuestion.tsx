import { useState, useMemo } from "react";
import type { StudyQuestion } from "../../types/study";

interface MatchPairsQuestionProps {
  question: StudyQuestion;
  value: Record<string, string>;
  onChange: (value: Record<string, string>) => void;
  disabled: boolean;
}

const PAIR_COLORS = [
  { border: "#60a5fa", bg: "rgba(96,165,250,0.14)",  text: "#93c5fd" },
  { border: "#4ade80", bg: "rgba(74,222,128,0.14)",  text: "#86efac" },
  { border: "#f472b6", bg: "rgba(244,114,182,0.14)", text: "#f9a8d4" },
  { border: "#fb923c", bg: "rgba(251,146,60,0.14)",  text: "#fdba74" },
  { border: "#a78bfa", bg: "rgba(167,139,250,0.14)", text: "#c4b5fd" },
  { border: "#34d399", bg: "rgba(52,211,153,0.14)",  text: "#6ee7b7" },
];

export function MatchPairsQuestion({ question, value, onChange, disabled }: MatchPairsQuestionProps) {
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);

  if (!question.matchPairs) return null;

  const rightItems = useMemo(() => {
    const items = question.matchPairs!.map((p) => ({ id: p.id, text: p.right }));
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }, [question.id]);

  const usedRightIds = new Set(Object.values(value));

  const pairIndexByLeftId: Record<string, number> = {};
  const pairIndexByRightId: Record<string, number> = {};
  let idx = 0;
  for (const [leftId, rightId] of Object.entries(value)) {
    pairIndexByLeftId[leftId] = idx;
    pairIndexByRightId[rightId] = idx;
    idx++;
  }

  const handleLeftClick = (pairId: string) => {
    if (disabled) return;
    setSelectedLeft(selectedLeft === pairId ? null : pairId);
  };

  const handleRightClick = (pairId: string) => {
    if (disabled || !selectedLeft) return;
    const updated = { ...value };
    const existingKey = Object.entries(updated).find(([, v]) => v === pairId)?.[0];
    if (existingKey) delete updated[existingKey];
    updated[selectedLeft] = pairId;
    onChange(updated);
    setSelectedLeft(null);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <p style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", fontWeight: 500 }}>
        Tap a left item to select it, then tap its match on the right
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {/* Left column */}
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <p style={{ fontSize: 9, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.15em", color: "rgba(255,255,255,0.22)", textAlign: "center", marginBottom: 2 }}>
            Item
          </p>
          {question.matchPairs.map((pair) => {
            const isSelected = selectedLeft === pair.id;
            const matchIdx = pairIndexByLeftId[pair.id];
            const isMatched = matchIdx !== undefined;
            const c = isMatched ? PAIR_COLORS[matchIdx % PAIR_COLORS.length] : null;

            return (
              <button
                key={pair.id}
                type="button"
                disabled={disabled}
                onClick={() => handleLeftClick(pair.id)}
                style={{
                  position: "relative",
                  width: "100%",
                  padding: "10px 28px 10px 10px",
                  borderRadius: 12,
                  textAlign: "left",
                  fontSize: 12,
                  fontWeight: 600,
                  lineHeight: 1.35,
                  transition: "all 0.15s",
                  color: isSelected ? "#ffffff" : c ? c.text : "rgba(255,255,255,0.75)",
                  background: isSelected
                    ? "rgba(59,130,246,0.22)"
                    : c
                    ? c.bg
                    : "rgba(255,255,255,0.055)",
                  border: isSelected
                    ? "2px solid #3b82f6"
                    : c
                    ? `2px solid ${c.border}`
                    : "2px solid rgba(255,255,255,0.1)",
                  boxShadow: isSelected ? "0 0 14px rgba(59,130,246,0.28)" : "none",
                  cursor: disabled ? "default" : "pointer",
                }}
              >
                {pair.left}
                {(isMatched || isSelected) && (
                  <span style={{
                    position: "absolute",
                    top: 6, right: 6,
                    width: 18, height: 18,
                    borderRadius: "50%",
                    background: isSelected ? "#3b82f6" : c!.border,
                    color: "#fff",
                    fontSize: 9,
                    fontWeight: 900,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}>
                    {isSelected ? "→" : matchIdx + 1}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Right column */}
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <p style={{ fontSize: 9, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.15em", color: "rgba(255,255,255,0.22)", textAlign: "center", marginBottom: 2 }}>
            Match
          </p>
          {rightItems.map((item) => {
            const matchIdx = pairIndexByRightId[item.id];
            const isMatched = matchIdx !== undefined;
            const c = isMatched ? PAIR_COLORS[matchIdx % PAIR_COLORS.length] : null;
            const isAvailable = !!selectedLeft && !isMatched;

            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled || !selectedLeft}
                onClick={() => handleRightClick(item.id)}
                style={{
                  position: "relative",
                  width: "100%",
                  padding: "10px 28px 10px 10px",
                  borderRadius: 12,
                  textAlign: "left",
                  fontSize: 12,
                  fontWeight: 600,
                  lineHeight: 1.35,
                  transition: "all 0.15s",
                  color: c ? c.text : isAvailable ? "rgba(255,255,255,0.8)" : "rgba(255,255,255,0.38)",
                  background: c
                    ? c.bg
                    : isAvailable
                    ? "rgba(255,255,255,0.07)"
                    : "rgba(255,255,255,0.03)",
                  border: c
                    ? `2px solid ${c.border}`
                    : isAvailable
                    ? "2px solid rgba(255,255,255,0.2)"
                    : "2px solid rgba(255,255,255,0.07)",
                  opacity: !c && !selectedLeft ? 0.5 : 1,
                  cursor: disabled || !selectedLeft ? "default" : "pointer",
                }}
              >
                {item.text}
                {isMatched && (
                  <span style={{
                    position: "absolute",
                    top: 6, right: 6,
                    width: 18, height: 18,
                    borderRadius: "50%",
                    background: c!.border,
                    color: "#fff",
                    fontSize: 9,
                    fontWeight: 900,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}>
                    {matchIdx + 1}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Pair count progress */}
      {question.matchPairs.length > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 2 }}>
          <div style={{ flex: 1, height: 3, borderRadius: 2, background: "rgba(255,255,255,0.07)", overflow: "hidden" }}>
            <div style={{
              height: "100%",
              borderRadius: 2,
              background: "linear-gradient(90deg, #3b82f6, #06b6d4)",
              width: `${(Object.keys(value).length / question.matchPairs.length) * 100}%`,
              transition: "width 0.3s",
            }} />
          </div>
          <span style={{ fontSize: 10, fontWeight: 700, color: "rgba(255,255,255,0.3)" }}>
            {Object.keys(value).length}/{question.matchPairs.length}
          </span>
        </div>
      )}
    </div>
  );
}
