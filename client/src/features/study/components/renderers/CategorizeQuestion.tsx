import { CheckCircle2 } from "lucide-react";
import type { StudyQuestion } from "../../types/study";

interface CategorizeQuestionProps {
  question: StudyQuestion;
  value: Record<string, string>;
  onChange: (value: Record<string, string>) => void;
  disabled: boolean;
}

const CAT_COLORS = [
  { border: "rgba(56,189,248,0.55)",  bg: "rgba(56,189,248,0.13)",  text: "#7dd3fc", fill: "#0ea5e9" },
  { border: "rgba(167,139,250,0.55)", bg: "rgba(167,139,250,0.13)", text: "#c4b5fd", fill: "#8b5cf6" },
  { border: "rgba(251,191,36,0.55)",  bg: "rgba(251,191,36,0.13)",  text: "#fde68a", fill: "#d97706" },
  { border: "rgba(52,211,153,0.55)",  bg: "rgba(52,211,153,0.13)",  text: "#6ee7b7", fill: "#059669" },
  { border: "rgba(248,113,113,0.55)", bg: "rgba(248,113,113,0.13)", text: "#fca5a5", fill: "#dc2626" },
  { border: "rgba(251,146,60,0.55)",  bg: "rgba(251,146,60,0.13)",  text: "#fdba74", fill: "#ea580c" },
];

export function CategorizeQuestion({ question, value, onChange, disabled }: CategorizeQuestionProps) {
  if (!question.categorizeItems || !question.categories) return null;

  const catColorMap: Record<string, typeof CAT_COLORS[0]> = {};
  question.categories.forEach((cat, i) => {
    catColorMap[cat.id] = CAT_COLORS[i % CAT_COLORS.length];
  });

  const handleAssign = (itemId: string, categoryId: string) => {
    if (disabled) return;
    const current = value[itemId];
    if (current === categoryId) {
      const updated = { ...value };
      delete updated[itemId];
      onChange(updated);
    } else {
      onChange({ ...value, [itemId]: categoryId });
    }
  };

  const assigned = Object.keys(value).length;
  const total = question.categorizeItems.length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>

      {/* Category legend */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {question.categories.map((cat) => {
          const c = catColorMap[cat.id];
          const count = Object.values(value).filter((v) => v === cat.id).length;
          return (
            <span
              key={cat.id}
              style={{
                padding: "4px 10px",
                borderRadius: 20,
                fontSize: 10,
                fontWeight: 700,
                background: c.bg,
                color: c.text,
                border: `1.5px solid ${c.border}`,
                letterSpacing: "0.02em",
                display: "flex",
                alignItems: "center",
                gap: 4,
              }}
            >
              {cat.label}
              {count > 0 && (
                <span style={{
                  width: 14, height: 14, borderRadius: "50%",
                  background: c.fill, color: "#fff",
                  fontSize: 8, fontWeight: 900,
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>
                  {count}
                </span>
              )}
            </span>
          );
        })}
      </div>

      <p style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", fontWeight: 500 }}>
        Tap the correct category for each item
      </p>

      {/* Items */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {question.categorizeItems.map((item) => {
          const assignedCatId = value[item.id];
          const assignedColor = assignedCatId ? catColorMap[assignedCatId] : null;

          return (
            <div
              key={item.id}
              style={{
                borderRadius: 14,
                border: assignedColor
                  ? `1.5px solid ${assignedColor.border}`
                  : "1.5px solid rgba(255,255,255,0.09)",
                background: assignedColor
                  ? assignedColor.bg
                  : "rgba(255,255,255,0.04)",
                padding: "12px 14px",
                transition: "all 0.18s",
              }}
            >
              {/* Item label */}
              <p style={{
                fontSize: 13,
                fontWeight: 700,
                color: "rgba(255,255,255,0.92)",
                marginBottom: 10,
                lineHeight: 1.4,
              }}>
                {item.label}
              </p>

              {/* Category chips */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {question.categories!.map((cat) => {
                  const isSelected = assignedCatId === cat.id;
                  const c = catColorMap[cat.id];
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleAssign(item.id, cat.id)}
                      style={{
                        padding: "5px 12px",
                        borderRadius: 20,
                        fontSize: 11,
                        fontWeight: 700,
                        border: `1.5px solid ${isSelected ? c.fill : c.border}`,
                        background: isSelected ? c.fill : "rgba(255,255,255,0.04)",
                        color: isSelected ? "#ffffff" : c.text,
                        cursor: disabled ? "default" : "pointer",
                        transition: "all 0.15s",
                        display: "flex",
                        alignItems: "center",
                        gap: 4,
                      }}
                    >
                      {isSelected && <CheckCircle2 size={11} />}
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Progress bar */}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ flex: 1, height: 3, borderRadius: 2, background: "rgba(255,255,255,0.07)", overflow: "hidden" }}>
          <div style={{
            height: "100%",
            borderRadius: 2,
            background: "linear-gradient(90deg, #3b82f6, #06b6d4)",
            width: `${(assigned / total) * 100}%`,
            transition: "width 0.3s",
          }} />
        </div>
        <span style={{ fontSize: 10, fontWeight: 700, color: "rgba(255,255,255,0.3)" }}>
          {assigned}/{total}
        </span>
      </div>
    </div>
  );
}
