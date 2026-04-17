import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, Lock, ArrowRight, Anchor, ChevronRight, X, AlertCircle, Target, TrendingUp } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  DECK_NODES,
  CareerNode,
  ComplianceKey,
  NodeStatus,
} from "./careerNodeData";

interface PositionCompletion {
  id: number;
  userId: number;
  certification: string;
  positionKey?: string;
  status: string;
  completedAt: string | null;
  cocNumber: string | null;
  cocAuthority: string | null;
  cocIssueDate: string | null;
  cocVerifiedAt: string | null;
}

interface EligibilityInfo {
  certificationType: string;
  isEligible: boolean;
  overallProgress: number;
  certificatesMissing: string[];
}

export interface ComplianceData {
  certificationType: string;
  qualifyingSeaDays: number;
  actualSeaDays: number;
  bridgeWatchDays: number;
  yachtServiceMonths: number;
  onboardServiceDays: number;
  engineeringSeaDays: number;
  engineeringWatchkeepingDays: number;
  overallProgress: number;
  isEligible: boolean;
  certificatesMissing: string[];
}

function getComplianceValue(data: ComplianceData, key: ComplianceKey): number {
  return data[key];
}

interface MCACareerPathwayTreeProps {
  eligibilityData?: EligibilityInfo[];
  complianceData?: ComplianceData[];
}

function isNodeCompleted(node: CareerNode, completions: PositionCompletion[]): boolean {
  if (!node.certType && node.id === "deckhand") return true;
  const certType = node.certType?.toLowerCase() ?? "";
  return completions.some((c) => {
    if (c.status !== "completed") return false;
    if (c.positionKey) {
      const pk = c.positionKey.toLowerCase();
      if (pk === certType || pk.replace(/_/g, " ") === certType) return true;
    }
    const certLower = (c.certification ?? "").toLowerCase();
    if (!certLower) return false;
    return (
      certLower === certType ||
      certLower.includes(certType) ||
      certType.includes(certLower) ||
      node.aliases.some((a) => certLower.includes(a.toLowerCase()))
    );
  });
}

function arePrerequisitesMet(
  node: CareerNode,
  allNodes: CareerNode[],
  completions: PositionCompletion[]
): boolean {
  if (node.prerequisites.length === 0) return true;
  return node.prerequisites.some((prereqId) => {
    const prereqNode = allNodes.find((n) => n.id === prereqId);
    if (!prereqNode) return false;
    if (prereqNode.isParallel && prereqNode.parallelGroup) {
      const groupNodes = allNodes.filter((n) => n.parallelGroup === prereqNode.parallelGroup);
      return groupNodes.some((gn) => isNodeCompleted(gn, completions));
    }
    return isNodeCompleted(prereqNode, completions);
  });
}

function getNodeStatus(
  node: CareerNode,
  completions: PositionCompletion[],
  eligibilityData: EligibilityInfo[] | undefined,
  allNodes: CareerNode[]
): NodeStatus {
  if (isNodeCompleted(node, completions)) return "complete";

  const eligInfo = eligibilityData?.find((e) => e.certificationType === node.certType);
  const prereqsMet = arePrerequisitesMet(node, allNodes, completions);

  if (!prereqsMet) return "locked";

  if (eligInfo && eligInfo.overallProgress >= 100 && eligInfo.isEligible) return "in-progress";
  if (eligInfo && eligInfo.overallProgress > 0) return "in-progress";

  return "next";
}

function StatusBadge({ status }: { status: NodeStatus }) {
  switch (status) {
    case "complete":
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-400 uppercase tracking-wide">
          <CheckCircle2 className="h-2.5 w-2.5" />
          Complete
        </span>
      );
    case "in-progress":
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-400 uppercase tracking-wide">
          <TrendingUp className="h-2.5 w-2.5" />
          In Progress
        </span>
      );
    case "next":
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary uppercase tracking-wide">
          <Target className="h-2.5 w-2.5" />
          Next
        </span>
      );
    case "locked":
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-muted text-muted-foreground/60 uppercase tracking-wide">
          <Lock className="h-2.5 w-2.5" />
          Locked
        </span>
      );
  }
}

function StatusIcon({ status, pathway }: { status: NodeStatus; pathway: "deck" | "engineering" }) {
  const engColor = "text-orange-500 dark:text-orange-400";
  switch (status) {
    case "complete":
      return (
        <div className="h-9 w-9 rounded-full bg-green-100 dark:bg-green-900/40 flex items-center justify-center shrink-0 ring-2 ring-green-300 dark:ring-green-700">
          <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
        </div>
      );
    case "in-progress":
      return (
        <div className={`h-9 w-9 rounded-full flex items-center justify-center shrink-0 ring-2 ${pathway === "engineering" ? "bg-orange-100 dark:bg-orange-900/30 ring-orange-300 dark:ring-orange-700" : "bg-blue-100 dark:bg-blue-900/30 ring-blue-300 dark:ring-blue-700"}`}>
          <TrendingUp className={`h-5 w-5 ${pathway === "engineering" ? engColor : "text-blue-600 dark:text-blue-400"}`} />
        </div>
      );
    case "next":
      return (
        <div className={`h-9 w-9 rounded-full flex items-center justify-center shrink-0 ring-2 ${pathway === "engineering" ? "bg-orange-100 dark:bg-orange-900/30 ring-orange-400/40" : "bg-primary/10 ring-primary/40"}`}>
          <Target className={`h-5 w-5 ${pathway === "engineering" ? engColor : "text-primary"}`} />
        </div>
      );
    case "locked":
      return (
        <div className="h-9 w-9 rounded-full bg-muted/60 flex items-center justify-center shrink-0">
          <Lock className="h-4 w-4 text-muted-foreground/40" />
        </div>
      );
  }
}

function NodeProgressStat({
  node,
  compliance,
  pathway,
}: {
  node: CareerNode;
  compliance: ComplianceData | undefined;
  pathway: "deck" | "engineering";
}) {
  if (!compliance || node.requirements.length === 0) return null;
  const primaryReq = node.requirements[0];
  if (!primaryReq || primaryReq.required === 0) return null;
  const current = getComplianceValue(compliance, primaryReq.key);
  const pct = Math.min(100, Math.round((current / primaryReq.required) * 100));
  const met = current >= primaryReq.required;
  return (
    <div className="mt-1.5 space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-muted-foreground">{primaryReq.label}</span>
        <span className={`text-[11px] font-semibold tabular-nums ${met ? "text-green-600 dark:text-green-400" : "text-muted-foreground"}`}>
          {current} / {primaryReq.required} {primaryReq.unit}
        </span>
      </div>
      <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ${met ? "bg-green-500" : pathway === "engineering" ? "bg-orange-500" : "bg-primary"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

interface NodeDetailDrawerProps {
  node: CareerNode;
  status: NodeStatus;
  complianceData: ComplianceData | undefined;
  onClose: () => void;
  pathway: "deck" | "engineering";
}

function NodeDetailDrawer({ node, status, complianceData, onClose, pathway }: NodeDetailDrawerProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <motion.div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
      <motion.div
        className="relative z-10 w-full max-w-lg bg-background border border-border rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 60, opacity: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
      >
        <div className={`px-5 pt-5 pb-4 border-b border-border ${
          status === "complete" ? "bg-green-50 dark:bg-green-950/30"
          : status === "in-progress" ? pathway === "engineering" ? "bg-orange-50 dark:bg-orange-950/20" : "bg-blue-50 dark:bg-blue-950/20"
          : status === "next" ? "bg-primary/5"
          : "bg-muted/30"
        }`}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <StatusBadge status={status} />
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">
                  {node.pathway === "deck" ? "Deck" : "Engineering"} Pathway
                </span>
              </div>
              <h2 className="text-lg font-bold text-foreground leading-tight">{node.title}</h2>
              {node.certType && (
                <p className="text-xs text-muted-foreground mt-0.5">MCA CoC — {node.certType.replace(/_/g, " ")}</p>
              )}
            </div>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 hover:bg-muted/60 transition-colors shrink-0"
              aria-label="Close"
            >
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto flex-1 px-5 py-4 space-y-5">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-2">What is this?</h3>
            <p className="text-sm text-foreground/80 leading-relaxed">{node.beginnerDescription}</p>
          </div>

          {node.requirements.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">Progress toward requirements</h3>
              <div className="space-y-4">
                {node.requirements.map((req) => {
                  const current = complianceData ? getComplianceValue(complianceData, req.key) : 0;
                  const pct = Math.min(100, Math.round((current / req.required) * 100));
                  const met = current >= req.required;
                  return (
                    <div key={req.key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">{req.label}</span>
                        <span className={`text-xs font-semibold tabular-nums ${met ? "text-green-600 dark:text-green-400" : "text-muted-foreground"}`}>
                          {current} / {req.required} {req.unit}
                        </span>
                      </div>
                      <div className="h-2.5 w-full bg-muted rounded-full overflow-hidden">
                        <motion.div
                          className={`h-full rounded-full ${met ? "bg-gradient-to-r from-green-500 to-emerald-400" : pathway === "engineering" ? "bg-gradient-to-r from-orange-500 to-amber-400" : "bg-gradient-to-r from-blue-500 to-cyan-400"}`}
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.7, ease: "easeOut" }}
                        />
                      </div>
                      {!met && current > 0 && (
                        <p className="text-[11px] text-muted-foreground">
                          {req.required - current} more {req.unit} needed
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {status === "locked" && (
            <div className="rounded-xl bg-muted/40 border border-border/60 p-3.5 flex items-start gap-2.5">
              <Lock className="h-4 w-4 text-muted-foreground/60 mt-0.5 shrink-0" />
              <p className="text-sm text-muted-foreground">
                Complete the previous step in the pathway to unlock this certification.
              </p>
            </div>
          )}

          {node.certType && (
            <div className="pt-1">
              <a
                href="/mca-progress"
                className={`w-full flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${
                  pathway === "engineering"
                    ? "bg-orange-500 hover:bg-orange-600 text-white"
                    : "bg-primary hover:bg-primary/90 text-primary-foreground"
                }`}
              >
                View compliance details
                <ChevronRight className="h-4 w-4" />
              </a>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

function buildRecommendationBanner(
  nodes: CareerNode[],
  completions: PositionCompletion[],
  eligibilityData: EligibilityInfo[] | undefined,
  complianceData: ComplianceData[] | undefined,
  _pathway: "deck"
): { title: string; subtitle: string; missing: string[] } | null {
  const pathwayNodes = nodes.filter((n) => n.pathway === "deck");

  const candidates = pathwayNodes.filter((n) => {
    const status = getNodeStatus(n, completions, eligibilityData, nodes);
    return status === "next" || status === "in-progress";
  });

  if (candidates.length === 0) return null;

  const scored = candidates.map((n) => {
    const eligInfo = eligibilityData?.find((e) => e.certificationType === n.certType);
    const compliance = complianceData?.find((c) => c.certificationType === n.certType);
    const progress = eligInfo?.overallProgress ?? 0;
    const remaining = n.requirements.reduce((sum, req) => {
      const current = compliance ? getComplianceValue(compliance, req.key) : 0;
      return sum + Math.max(0, req.required - current);
    }, 0);
    return { node: n, progress, remaining };
  });
  scored.sort((a, b) => {
    if (b.progress !== a.progress) return b.progress - a.progress;
    return a.remaining - b.remaining;
  });
  const { node: target } = scored[0];

  const eligInfo = eligibilityData?.find((e) => e.certificationType === target.certType);
  const compliance = complianceData?.find((c) => c.certificationType === target.certType);

  const missing: string[] = [];
  if (target.requirements.length > 0 && compliance) {
    for (const req of target.requirements) {
      const current = getComplianceValue(compliance, req.key);
      if (current < req.required) {
        missing.push(`${req.required - current} more ${req.unit} of ${req.label.toLowerCase()}`);
      }
    }
  }

  if (eligInfo?.certificatesMissing && eligInfo.certificatesMissing.length > 0) {
    missing.push(`missing certificates: ${eligInfo.certificatesMissing.join(", ")}`);
  }

  if (missing.length === 0 && target.requirements.length === 0) {
    return {
      title: `Your next step is ${target.title}`,
      subtitle: "Complete the MCA-approved course for this certification to progress.",
      missing: [],
    };
  }

  const progress = eligInfo?.overallProgress ?? 0;

  return {
    title: `Your next step is ${target.title}`,
    subtitle:
      progress > 0
        ? `You're ${Math.round(progress)}% of the way there.`
        : "Here's what you need to unlock this certification:",
    missing,
  };
}

function NodeCard({
  node,
  status,
  pathway,
  compliance,
  onTap,
}: {
  node: CareerNode;
  status: NodeStatus;
  pathway: "deck" | "engineering";
  compliance: ComplianceData | undefined;
  onTap: () => void;
}) {
  const cardBg =
    status === "complete"
      ? "border border-green-200 dark:border-green-800 bg-green-50/60 dark:bg-green-950/20"
      : status === "in-progress"
      ? pathway === "engineering"
        ? "border-2 border-orange-400 dark:border-orange-600 bg-orange-50/40 dark:bg-orange-950/15 shadow-sm"
        : "border-2 border-blue-400 dark:border-blue-600 bg-blue-50/40 dark:bg-blue-950/15 shadow-sm"
      : status === "next"
      ? pathway === "engineering"
        ? "border-2 border-orange-300 dark:border-orange-700 bg-orange-50/20 dark:bg-orange-950/10 shadow-sm"
        : "border-2 border-primary/50 bg-primary/5 shadow-sm"
      : "border border-border/50 bg-card/50 opacity-55";

  return (
    <button
      className={`w-full text-left rounded-xl p-3.5 transition-all cursor-pointer hover:opacity-90 active:scale-[0.99] ${cardBg}`}
      onClick={onTap}
      aria-label={`Open details for ${node.title}`}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5">
          <StatusIcon status={status} pathway={pathway} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-sm font-semibold leading-tight ${
              status === "complete" ? "text-green-700 dark:text-green-400"
              : status === "in-progress" ? pathway === "engineering" ? "text-orange-700 dark:text-orange-300" : "text-blue-700 dark:text-blue-300"
              : status === "next" ? pathway === "engineering" ? "text-orange-700 dark:text-orange-400" : "text-primary"
              : "text-muted-foreground/60"
            }`}>
              {node.title}
            </span>
            <StatusBadge status={status} />
          </div>
          {(status === "in-progress" || status === "next") && compliance && (
            <NodeProgressStat node={node} compliance={compliance} pathway={pathway} />
          )}
          {status === "locked" && (
            <p className="text-[11px] text-muted-foreground/50 mt-0.5">Complete previous step to unlock</p>
          )}
          {(status === "complete" || (!compliance && status !== "locked")) && node.certType && (
            <p className="text-[11px] text-muted-foreground/60 mt-0.5">Tap to view details</p>
          )}
        </div>
        <ChevronRight className="h-4 w-4 text-muted-foreground/40 shrink-0 mt-1" />
      </div>
    </button>
  );
}

export function MCACareerPathwayTree({
  eligibilityData,
  complianceData,
}: MCACareerPathwayTreeProps) {
  const { data: positionCompletions = [] } = useQuery<PositionCompletion[]>({
    queryKey: ["/api/position-completions"],
  });

  const [selectedNode, setSelectedNode] = useState<CareerNode | null>(null);

  const deckNodes = DECK_NODES;

  const getStatus = (node: CareerNode) =>
    getNodeStatus(node, positionCompletions, eligibilityData, deckNodes);

  const getCompliance = (node: CareerNode): ComplianceData | undefined =>
    node.certType ? complianceData?.find((c) => c.certificationType === node.certType) : undefined;

  const recommendation = buildRecommendationBanner(
    deckNodes,
    positionCompletions,
    eligibilityData,
    complianceData,
    "deck"
  );

  const selectedNodeStatus = selectedNode ? getStatus(selectedNode) : "locked";
  const selectedCompliance = selectedNode ? getCompliance(selectedNode) : undefined;

  function renderConnector(status: NodeStatus, pathway: "deck" | "engineering") {
    const isCompleted = status === "complete";
    const color = isCompleted
      ? "bg-green-300/70 dark:bg-green-700/50"
      : pathway === "engineering"
      ? "bg-orange-200/60 dark:bg-orange-800/40"
      : "bg-border/50";
    return (
      <div className="flex justify-center py-0.5" aria-hidden="true">
        <div className={`w-0.5 h-5 ${color} rounded-full`} />
      </div>
    );
  }

  function renderPathwayNodes(nodes: CareerNode[], pathway: "deck" | "engineering") {
    const parallelGroups: Record<string, CareerNode[]> = {};
    const seenGroups = new Set<string>();

    type Item = CareerNode | { group: string; nodes: CareerNode[] };
    const orderedItems: Item[] = [];

    for (const node of nodes) {
      if (node.isParallel && node.parallelGroup) {
        if (!seenGroups.has(node.parallelGroup)) {
          seenGroups.add(node.parallelGroup);
          parallelGroups[node.parallelGroup] = [];
          orderedItems.push({ group: node.parallelGroup, nodes: [] });
        }
        parallelGroups[node.parallelGroup].push(node);
      } else {
        orderedItems.push(node);
      }
    }

    const finalItems: Item[] = orderedItems.map((item) => {
      if ("group" in item) {
        return { group: item.group, nodes: parallelGroups[item.group] };
      }
      return item;
    });

    return (
      <div className="space-y-0">
        {finalItems.map((item, idx) => {
          const isLast = idx === finalItems.length - 1;

          if ("group" in item) {
            const groupNodes = item.nodes;
            const anyInProgress = groupNodes.some((n) => getStatus(n) === "in-progress");
            const anyNext = groupNodes.some((n) => getStatus(n) === "next");
            const anyComplete = groupNodes.some((n) => getStatus(n) === "complete");
            const borderClass = anyInProgress || anyNext
              ? pathway === "engineering"
                ? "border-2 border-orange-300 dark:border-orange-700"
                : "border-2 border-primary/40"
              : anyComplete
              ? "border border-green-200 dark:border-green-800"
              : "border border-dashed border-border/50";

            return (
              <div key={item.group}>
                <div className={`rounded-xl overflow-hidden ${borderClass}`}>
                  <div className={`px-3.5 py-2 border-b border-inherit flex items-center gap-1.5 ${anyComplete ? "bg-green-50/50 dark:bg-green-950/20" : "bg-muted/20"}`}>
                    <ArrowRight className={`h-3 w-3 ${anyNext || anyInProgress ? pathway === "engineering" ? "text-orange-500" : "text-primary" : "text-muted-foreground/50"}`} />
                    <span className={`text-[10px] font-bold uppercase tracking-wide ${anyNext || anyInProgress ? pathway === "engineering" ? "text-orange-600 dark:text-orange-400" : "text-primary" : "text-muted-foreground/60"}`}>
                      Choose one route
                    </span>
                  </div>
                  <div className="divide-y divide-border/40">
                    {groupNodes.map((node) => {
                      const st = getStatus(node);
                      const compliance = getCompliance(node);
                      return (
                        <button
                          key={node.id}
                          className={`w-full text-left p-3.5 flex items-start gap-3 transition-all hover:opacity-90 active:scale-[0.99] cursor-pointer ${
                            st === "complete" ? "bg-green-50/40 dark:bg-green-950/15"
                            : st === "in-progress" ? pathway === "engineering" ? "bg-orange-50/30 dark:bg-orange-950/10" : "bg-blue-50/30 dark:bg-blue-950/10"
                            : st === "next" ? pathway === "engineering" ? "bg-orange-50/20 dark:bg-orange-950/5" : "bg-primary/5"
                            : "opacity-55"
                          }`}
                          onClick={() => setSelectedNode(node)}
                          aria-label={`Open details for ${node.title}`}
                        >
                          <div className="mt-0.5">
                            <StatusIcon status={st} pathway={pathway} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`text-sm font-semibold leading-tight ${
                                st === "complete" ? "text-green-700 dark:text-green-400"
                                : st === "in-progress" ? pathway === "engineering" ? "text-orange-700 dark:text-orange-300" : "text-blue-700 dark:text-blue-300"
                                : st === "next" ? pathway === "engineering" ? "text-orange-700 dark:text-orange-400" : "text-primary"
                                : "text-muted-foreground/60"
                              }`}>{node.title}</span>
                              <StatusBadge status={st} />
                            </div>
                            {(st === "in-progress" || st === "next") && compliance && (
                              <NodeProgressStat node={node} compliance={compliance} pathway={pathway} />
                            )}
                            {st === "locked" && (
                              <p className="text-[11px] text-muted-foreground/50 mt-0.5">Tap to view details</p>
                            )}
                          </div>
                          <ChevronRight className="h-4 w-4 text-muted-foreground/40 shrink-0 mt-1" />
                        </button>
                      );
                    })}
                  </div>
                </div>
                {!isLast && renderConnector(anyComplete ? "complete" : "locked", pathway)}
              </div>
            );
          }

          const node = item as CareerNode;
          const st = getStatus(node);
          const compliance = getCompliance(node);
          return (
            <div key={node.id}>
              <NodeCard
                node={node}
                status={st}
                pathway={pathway}
                compliance={compliance}
                onTap={() => setSelectedNode(node)}
              />
              {!isLast && renderConnector(st, pathway)}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <>
      <Card className="overflow-hidden">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Anchor className="h-4 w-4 text-primary" />
            <CardTitle className="text-base font-semibold">MCA Career Roadmap</CardTitle>
            <span className="text-[10px] text-muted-foreground/60 font-medium ml-1">MSN 1858 Deck</span>
          </div>
        </CardHeader>

        <CardContent className="pt-0 space-y-3">
          {recommendation && (
            <motion.div
              key="deck-banner"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="rounded-xl border-2 border-primary/30 bg-gradient-to-br from-primary/8 via-primary/5 to-transparent p-3.5"
            >
              <div className="flex items-start gap-2.5">
                <div className="h-7 w-7 rounded-full bg-primary/15 flex items-center justify-center shrink-0 mt-0.5">
                  <Target className="h-3.5 w-3.5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-primary/70 mb-0.5">What should I do next?</p>
                  <p className="text-sm font-semibold text-foreground leading-snug">{recommendation.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{recommendation.subtitle}</p>
                  {recommendation.missing.length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {recommendation.missing.map((m, i) => (
                        <li key={i} className="flex items-start gap-1.5 text-[11px] text-foreground/70">
                          <AlertCircle className="h-3 w-3 text-amber-500 mt-0.5 shrink-0" />
                          <span className="capitalize">{m}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {renderPathwayNodes(deckNodes, "deck")}
        </CardContent>
      </Card>

      <AnimatePresence>
        {selectedNode && (
          <NodeDetailDrawer
            node={selectedNode}
            status={selectedNodeStatus}
            complianceData={selectedCompliance}
            onClose={() => setSelectedNode(null)}
            pathway={selectedNode.pathway}
          />
        )}
      </AnimatePresence>
    </>
  );
}
