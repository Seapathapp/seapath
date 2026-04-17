import { useState, useEffect } from "react";
import { useLocation, Link } from "wouter";
import { ArrowLeft, BarChart3, Trophy, TrendingUp, TrendingDown, Clock, CheckCircle2, Globe, Users } from "lucide-react";
import { TopicProgressCard } from "../components/TopicProgressCard";
import { useStudyProgress } from "../hooks/useStudyProgress";
import { useAuth } from "@/hooks/use-auth";
import { LEVEL_THRESHOLDS } from "../types/study";

function StatCard({ value, label, color }: { value: number | string; label: string; color?: string }) {
  return (
    <div
      className="flex flex-col items-center justify-center rounded-xl py-4 px-2"
      style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}
    >
      <p className="text-2xl font-black text-white" style={{ color: color ?? "white" }}>{value}</p>
      <p className="text-[10px] text-white/45 mt-0.5">{label}</p>
    </div>
  );
}

function getRankTitle(xp: number): string {
  let title = LEVEL_THRESHOLDS[0].title;
  for (const t of LEVEL_THRESHOLDS) {
    if (xp >= t.xpRequired) title = t.title;
    else break;
  }
  return title;
}

interface LeaderboardEntry {
  id: number;
  username: string;
  fullName: string | null;
  studyXp: number | null;
  studyStreak: number | null;
}

function LeaderboardRow({ entry, rank, isMe }: { entry: LeaderboardEntry; rank: number; isMe: boolean }) {
  const xp = entry.studyXp ?? 0;
  const streak = entry.studyStreak ?? 0;
  const title = getRankTitle(xp);
  const displayName = entry.fullName || entry.username;

  return (
    <div
      className="flex items-center gap-3 py-3 px-4 rounded-xl transition-colors"
      style={{
        background: isMe ? "rgba(59,130,246,0.15)" : "rgba(255,255,255,0.04)",
        border: isMe ? "1px solid rgba(59,130,246,0.4)" : "1px solid rgba(255,255,255,0.07)",
      }}
    >
      <div className="w-7 shrink-0 text-center">
        {rank <= 3 ? (
          <span className="text-lg">{rank === 1 ? "🥇" : rank === 2 ? "🥈" : "🥉"}</span>
        ) : (
          <span className="text-xs font-black text-white/40 tabular-nums">#{rank}</span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-white truncate">
          {displayName}
          {isMe && <span className="ml-1.5 text-[10px] font-black text-blue-400 uppercase tracking-wide">(you)</span>}
        </p>
        <p className="text-[10px] text-white/40">{title}</p>
      </div>
      {streak > 0 && (
        <div className="shrink-0 flex items-center gap-0.5">
          <span className="text-sm">🔥</span>
          <span className="text-xs font-black text-orange-400 tabular-nums">{streak}</span>
        </div>
      )}
      <div className="text-right shrink-0">
        <p className="text-sm font-black text-blue-300 tabular-nums">{xp.toLocaleString()}</p>
        <p className="text-[10px] text-white/30">XP</p>
      </div>
    </div>
  );
}

type LeaderboardScope = "global" | "friends";

function LeaderboardTab({ currentUserId, initialScope = "global" }: { currentUserId: number; initialScope?: LeaderboardScope }) {
  const [scope, setScope] = useState<LeaderboardScope>(initialScope);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setEntries([]);
    fetch(`/api/study/leaderboard/${scope}`, { credentials: "include" })
      .then(r => r.ok ? r.json() : [])
      .then((data: LeaderboardEntry[]) => {
        if (!cancelled) setEntries(data);
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [scope]);

  const myIndex = entries.findIndex(e => e.id === currentUserId);
  const myEntry = myIndex >= 0 ? entries[myIndex] : null;
  const topEntries = entries.slice(0, 20);
  const myRank = myIndex + 1;
  const myIsInTop20 = myIndex >= 0 && myIndex < 20;

  return (
    <div className="space-y-4">
      {/* Sub-tab switcher */}
      <div
        className="flex gap-1 p-1 rounded-xl"
        style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.07)" }}
      >
        {(["global", "friends"] as LeaderboardScope[]).map(s => (
          <button
            key={s}
            onClick={() => setScope(s)}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all"
            style={scope === s
              ? { background: "linear-gradient(135deg, #1d4ed8, #0891b2)", color: "white", boxShadow: "0 2px 8px rgba(29,78,216,0.35)" }
              : { color: "rgba(255,255,255,0.4)" }
            }
          >
            {s === "global" ? <Globe className="w-3 h-3" /> : <Users className="w-3 h-3" />}
            {s === "global" ? "Global" : "Friends"}
          </button>
        ))}
      </div>

      {/* List */}
      {isLoading ? (
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-14 rounded-xl animate-pulse" style={{ background: "rgba(255,255,255,0.05)" }} />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="text-center py-10">
          <p className="text-white/40 text-sm">
            {scope === "friends"
              ? "No accepted friends yet. Complete sessions to earn XP and invite crew!"
              : "No study data yet. Be the first to earn XP!"}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {topEntries.map((entry, i) => (
            <LeaderboardRow key={entry.id} entry={entry} rank={i + 1} isMe={entry.id === currentUserId} />
          ))}
          {/* Show current user below if they're outside top 20 */}
          {myEntry && !myIsInTop20 && (
            <>
              <div className="flex items-center gap-2 py-1">
                <div className="flex-1 h-px" style={{ background: "rgba(255,255,255,0.06)" }} />
                <span className="text-[10px] text-white/30">···</span>
                <div className="flex-1 h-px" style={{ background: "rgba(255,255,255,0.06)" }} />
              </div>
              <LeaderboardRow entry={myEntry} rank={myRank} isMe />
            </>
          )}
        </div>
      )}
    </div>
  );
}

type PageTab = "stats" | "leaderboard";

export function StudyProgressPage() {
  const [, navigate] = useLocation();
  const search = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const initialTab = (search.get("tab") === "leaderboard" ? "leaderboard" : "stats") as PageTab;
  const initialScope = (search.get("scope") === "friends" ? "friends" : "global") as "global" | "friends";
  const [tab, setTab] = useState<PageTab>(initialTab);
  const { isLoading, overview, weakTopics, strongTopics, topics } = useStudyProgress();
  const { user } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-dvh p-4 space-y-4" style={{ background: "#020a18" }}>
        <div className="h-8 rounded-lg animate-pulse" style={{ background: "rgba(255,255,255,0.06)" }} />
        <div className="h-48 rounded-xl animate-pulse" style={{ background: "rgba(255,255,255,0.06)" }} />
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="min-h-dvh p-4 text-center pt-20" style={{ background: "#020a18" }}>
        <p className="text-white/40 text-sm">No study data yet. Start studying to track your progress!</p>
        <Link
          href="/study"
          className="mt-4 text-xs font-bold text-amber-400 px-4 py-2 rounded-full"
          style={{ background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.3)" }}
        >
          Go to Study
        </Link>
      </div>
    );
  }

  const accuracyPercent = Math.round(overview.accuracy * 100);

  return (
    <div className="min-h-dvh" style={{ background: "#020a18" }}>
      <div className="p-4 space-y-5 pb-28">
        {/* Header */}
        <div className="flex items-center gap-2 pt-1">
          <Link
            href="/study"
            className="w-8 h-8 rounded-full flex items-center justify-center text-white/60 hover:text-white transition-colors"
            style={{ background: "rgba(255,255,255,0.07)" }}
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <h1 className="text-lg font-black text-white">Progress</h1>
        </div>

        {/* Page tabs */}
        <div
          className="flex gap-1 p-1 rounded-xl"
          style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.07)" }}
        >
          {([
            { key: "stats", icon: <BarChart3 className="w-3.5 h-3.5" />, label: "Stats" },
            { key: "leaderboard", icon: <Trophy className="w-3.5 h-3.5" />, label: "Leaderboard" },
          ] as const).map(({ key, icon, label }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold transition-all"
              style={tab === key
                ? { background: "linear-gradient(135deg, #1d4ed8, #0891b2)", color: "white", boxShadow: "0 2px 8px rgba(29,78,216,0.35)" }
                : { color: "rgba(255,255,255,0.4)" }
              }
            >
              {icon}
              {label}
            </button>
          ))}
        </div>

        {tab === "stats" && (
          <>
            {/* Overview stats */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <BarChart3 className="w-3.5 h-3.5 text-blue-400" />
                <span className="text-[10px] font-black uppercase tracking-widest text-white/40">Overview</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <StatCard value={overview.totalAttempted} label="Attempted" />
                <StatCard value={overview.totalCorrect} label="Correct" color="#4ade80" />
                <StatCard value={`${accuracyPercent}%`} label="Accuracy" color="#93c5fd" />
              </div>

              {/* Accuracy bar */}
              <div
                className="mt-3 rounded-xl p-4"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}
              >
                <div className="flex justify-between text-xs text-white/50 mb-2">
                  <span>Overall Accuracy</span>
                  <span className="font-bold text-white">{accuracyPercent}%</span>
                </div>
                <div className="h-2 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.08)" }}>
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${accuracyPercent}%`,
                      background: accuracyPercent >= 70
                        ? "linear-gradient(90deg, #22c55e, #16a34a)"
                        : "linear-gradient(90deg, #f59e0b, #ef4444)",
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Mastered / Due cards */}
            <div className="grid grid-cols-2 gap-3">
              <div
                className="rounded-xl p-4 flex flex-col items-center gap-1"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}
              >
                <Trophy className="w-5 h-5 text-amber-400" />
                <p className="text-2xl font-black text-white">{overview.masteredCount}</p>
                <p className="text-[10px] text-white/40">Mastered</p>
              </div>
              <div
                className="rounded-xl p-4 flex flex-col items-center gap-1"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}
              >
                <Clock className="w-5 h-5 text-blue-400" />
                <p className="text-2xl font-black text-white">{overview.dueReviewCount}</p>
                <p className="text-[10px] text-white/40">Due Reviews</p>
              </div>
            </div>

            {/* Strong topics */}
            {strongTopics.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 px-0.5 mb-2">
                  <TrendingUp className="w-3.5 h-3.5 text-green-400" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-white/40">Strongest Topics</span>
                </div>
                {strongTopics.map((sp) => {
                  const topic = topics.find((t) => t.id === sp.topicId);
                  if (!topic) return null;
                  const pct = Math.round(sp.accuracy * 100);
                  return (
                    <button
                      key={sp.topicId}
                      onClick={() => navigate(`/study/topic/${sp.topicId}`)}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-left transition-all active:scale-[0.98]"
                      style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)" }}
                    >
                      <span className="text-base leading-none select-none">{topic.emblem}</span>
                      <span className="flex-1 text-xs font-semibold text-white/70 truncate">{topic.title}</span>
                      <span className="text-xs font-black tabular-nums" style={{ color: "#4ade80" }}>{pct}%</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Weak topics */}
            {weakTopics.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 px-0.5 mb-2">
                  <TrendingDown className="w-3.5 h-3.5 text-red-400" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-white/40">Weakest Topics</span>
                </div>
                {weakTopics.map((wp) => {
                  const topic = topics.find((t) => t.id === wp.topicId);
                  if (!topic) return null;
                  const pct = Math.round(wp.accuracy * 100);
                  return (
                    <button
                      key={wp.topicId}
                      onClick={() => navigate(`/study/topic/${wp.topicId}`)}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-left transition-all active:scale-[0.98]"
                      style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)" }}
                    >
                      <span className="text-base leading-none select-none">{topic.emblem}</span>
                      <span className="flex-1 text-xs font-semibold text-white/70 truncate">{topic.title}</span>
                      <span className="text-xs font-black tabular-nums" style={{ color: "#f87171" }}>{pct}%</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Recent sessions */}
            {overview.recentSessions.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 px-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-white/40">Recent Sessions</span>
                </div>
                <div className="space-y-2">
                  {overview.recentSessions.map((session) => {
                    const date = new Date(session.startedAt);
                    const dateLabel = date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
                    const modeLabel =
                      session.mode === "mock_exam" ? "Mock Exam" :
                      session.mode === "quick_drill" ? "Quick Fire" :
                      session.mode.charAt(0).toUpperCase() + session.mode.slice(1);
                    return (
                      <div
                        key={session.id}
                        className="flex items-center justify-between py-3 px-4 rounded-xl"
                        style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.07)" }}
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-white truncate">{modeLabel}</p>
                          <p className="text-[10px] text-white/40">{dateLabel}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-black text-white">{session.score}%</p>
                          <p className="text-[10px] text-white/40">
                            {session.correctCount}/{session.questionIds.length}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}

        {tab === "leaderboard" && user && (
          <LeaderboardTab currentUserId={user.id} initialScope={initialScope} />
        )}
      </div>
    </div>
  );
}
