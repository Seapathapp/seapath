import { useState, useCallback } from "react";
import { useLocation, Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { FeatureGate } from "@/components/FeatureGate";
import { hasFeatureAccessForUser } from "@shared/subscriptions";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  ArrowLeft, ClipboardCheck, Mic, Timer, Eye,
} from "lucide-react";
import { useQuestionQueue } from "../hooks/useQuestionQueue";
import { createSession } from "../services/studySessionService";
import { syllabusWorlds } from "../data/syllabusWorldsData";
import type { StudySessionSettings, SyllabusWorldId } from "../types/study";

interface MockOption {
  id: string;
  title: string;
  description: string;
  questionCount: number;
  mode: "mock_exam" | "oral";
  icon: React.ReactNode;
}

const MOCK_OPTIONS: MockOption[] = [
  {
    id: "short",
    title: "Short Mock",
    description: "Quick 15-question exam simulation",
    questionCount: 15,
    mode: "mock_exam",
    icon: <ClipboardCheck className="w-5 h-5 text-blue-400" />,
  },
  {
    id: "full",
    title: "Full Mock",
    description: "Complete 30-question exam simulation",
    questionCount: 30,
    mode: "mock_exam",
    icon: <ClipboardCheck className="w-5 h-5 text-cyan-400" />,
  },
  {
    id: "oral",
    title: "Oral Mock",
    description: "Oral prompt questions only",
    questionCount: 15,
    mode: "oral",
    icon: <Mic className="w-5 h-5 text-teal-500" />,
  },
];

const WORLD_CHIPS: { id: SyllabusWorldId | "all"; label: string; emblem: string }[] = [
  { id: "all", label: "Full Syllabus", emblem: "📚" },
  { id: "navigation", label: "Navigation", emblem: "🧭" },
  { id: "emergencies", label: "Emergencies", emblem: "⚠️" },
  { id: "ship_operations", label: "Ship Operations", emblem: "🏴" },
];

export function StudyMockExamPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { buildQueue } = useQuestionQueue();
  const [timed, setTimed] = useState(true);
  const [revealImmediately, setRevealImmediately] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [selectedWorld, setSelectedWorld] = useState<SyllabusWorldId | "all">("all");

  const startMock = useCallback(async (option: MockOption) => {
    if (isStarting) return;
    setIsStarting(true);

    try {
      const settings: StudySessionSettings = {
        questionCount: option.questionCount,
        timed,
        revealExplanationImmediately: revealImmediately,
        oralOnly: option.mode === "oral",
        worldId: selectedWorld === "all" ? undefined : selectedWorld,
      };

      const { questionIds, topicIds } = await buildQueue(option.mode, settings);
      if (questionIds.length === 0) {
        setIsStarting(false);
        return;
      }

      const session = await createSession(option.mode, questionIds, topicIds, settings);
      navigate(`/study/session/${session.id}`);
    } catch (err) {
      console.error("Failed to start mock exam:", err);
      setIsStarting(false);
    }
  }, [buildQueue, navigate, timed, revealImmediately, isStarting, selectedWorld]);

  if (!hasFeatureAccessForUser(user, "full_study")) {
    return <FeatureGate feature="full_study" />;
  }

  const selectedWorldData = selectedWorld !== "all"
    ? syllabusWorlds.find((w) => w.id === selectedWorld)
    : null;

  return (
    <div className="min-h-dvh" style={{ background: "#020a18" }}>
    <div className="p-4 space-y-5 pb-28">
      <div className="flex items-center gap-2 pt-1">
        <Link
          href="/study"
          className="w-8 h-8 rounded-full flex items-center justify-center text-white/60 hover:text-white transition-colors"
          style={{ background: "rgba(255,255,255,0.07)" }}
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <h1 className="text-lg font-black text-white">Mock Challenge</h1>
      </div>

      {/* World scope selector */}
      <div className="space-y-2">
        <p className="text-[10px] font-black uppercase tracking-widest px-0.5" style={{ color: "rgba(255,255,255,0.4)" }}>
          Exam Scope
        </p>
        <div className="flex gap-2 flex-wrap">
          {WORLD_CHIPS.map((chip) => {
            const isActive = selectedWorld === chip.id;
            return (
              <button
                key={chip.id}
                onClick={() => setSelectedWorld(chip.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all"
                style={isActive ? {
                  background: chip.id === "all" ? "rgba(59,130,246,0.25)" : (syllabusWorlds.find(w => w.id === chip.id)?.gradient ?? "rgba(255,255,255,0.15)"),
                  border: `1px solid ${chip.id === "all" ? "rgba(59,130,246,0.5)" : "rgba(255,255,255,0.3)"}`,
                  color: "#fff",
                } : {
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  color: "rgba(255,255,255,0.5)",
                }}
              >
                <span>{chip.emblem}</span>
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>
        {selectedWorldData && (
          <p className="text-[11px] px-0.5" style={{ color: "rgba(255,255,255,0.35)" }}>
            Questions limited to <span className="text-white/60 font-semibold">{selectedWorldData.title}</span> topics only
          </p>
        )}
      </div>

      {/* Settings */}
      <div
        className="rounded-2xl p-4 space-y-4"
        style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Timer className="w-4 h-4 text-white/40" />
            <Label htmlFor="timed-toggle" className="text-sm font-medium text-white/80 cursor-pointer">
              Timed Mode
            </Label>
          </div>
          <Switch id="timed-toggle" checked={timed} onCheckedChange={setTimed} />
        </div>
        <div className="h-px" style={{ background: "rgba(255,255,255,0.06)" }} />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-white/40" />
            <Label htmlFor="reveal-toggle" className="text-sm font-medium text-white/80 cursor-pointer">
              Reveal Explanations Immediately
            </Label>
          </div>
          <Switch id="reveal-toggle" checked={revealImmediately} onCheckedChange={setRevealImmediately} />
        </div>
      </div>

      {/* Mode options */}
      <div className="space-y-3">
        {MOCK_OPTIONS.map((option) => (
          <div
            key={option.id}
            className="rounded-2xl overflow-hidden"
            style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}
          >
            <div className="flex items-center gap-4 p-4">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                style={{ background: "rgba(255,255,255,0.08)" }}
              >
                {option.icon}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-white">{option.title}</p>
                <p className="text-xs text-white/45 mt-0.5">{option.description}</p>
                <p className="text-[10px] text-white/30 mt-0.5">{option.questionCount} questions{selectedWorld !== "all" ? " · scoped to world" : ""}</p>
              </div>
              <Button
                size="sm"
                onClick={() => startMock(option)}
                disabled={isStarting}
                className="shrink-0 text-white border-0"
                style={{ background: "linear-gradient(135deg, #1d4ed8, #0891b2)" }}
              >
                Start
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
    </div>
  );
}
