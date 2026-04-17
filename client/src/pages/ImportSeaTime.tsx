import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Upload, FileSpreadsheet, AlertTriangle, CheckCircle, XCircle,
  ArrowLeft, Ship, Calendar, Anchor, Loader2, Info, Sparkles,
} from "lucide-react";

const SERVICE_TYPE_OPTIONS = [
  { value: "actual_sea_day", label: "Actual Sea Day" },
  { value: "onboard_service_day", label: "Onboard Service" },
  { value: "yard_day", label: "Yard Day" },
  { value: "standby_day", label: "Standby Day" },
  { value: "anchor_day", label: "Anchor Day" },
  { value: "non_qualifying_day", label: "Non-Qualifying" },
];

const SERVICE_TYPE_COLORS: Record<string, string> = {
  actual_sea_day: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  onboard_service_day: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  yard_day: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  standby_day: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
  anchor_day: "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-300",
  non_qualifying_day: "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300",
  unknown: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
};

interface DraftEntry {
  rowIndex: number;
  sheetName: string;
  vesselName: string;
  matchedVesselId: number | null;
  matchedVesselName: string | null;
  startDate: string | null;
  endDate: string | null;
  serviceText: string;
  serviceType: string;
  confidence: number;
  confidenceReason: string;
  days: number;
  flagged: boolean;
  flagReason: string;
}

interface SheetSummary {
  name: string;
  entries: number;
  skipped: boolean;
  skipReason?: string;
}

interface ParseResult {
  entries: DraftEntry[];
  summary: {
    totalRows: number;
    flaggedCount: number;
    totalDays: number;
    byType: Record<string, number>;
  };
  detectionMethod: string;
  sheets: SheetSummary[];
}

export default function ImportSeaTime() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [draftEntries, setDraftEntries] = useState<DraftEntry[]>([]);
  const [defaultVesselId, setDefaultVesselId] = useState<number | null>(null);
  const [removedRows, setRemovedRows] = useState<Set<string>>(new Set());

  const { data: vessels } = useQuery<any[]>({
    queryKey: ["/api/vessels"],
    enabled: !!user,
  });

  const parseMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/sea-time/import/parse", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Upload failed");
      }
      return res.json() as Promise<ParseResult>;
    },
    onSuccess: (data) => {
      setParseResult(data);
      setDraftEntries(data.entries);
      setRemovedRows(new Set());
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (entries: any[]) => {
      const res = await fetch("/api/sea-time/import/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Approval failed");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sea-time"] });
      navigate("/sea-time");
    },
  });

  const handleFileSelect = (file: File) => {
    parseMutation.mutate(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  };

  const entryKey = (e: DraftEntry) => `${e.sheetName}-${e.rowIndex}`;

  const updateEntryType = (key: string, newType: string) => {
    setDraftEntries(prev => prev.map(e => {
      if (entryKey(e) !== key) return e;
      const isClassificationFlag = e.flagReason.includes("confidence") || e.flagReason.includes("auto-classify");
      return {
        ...e,
        serviceType: newType,
        confidence: 100,
        confidenceReason: "Manually selected by user",
        flagged: isClassificationFlag ? false : e.flagged,
        flagReason: isClassificationFlag ? "" : e.flagReason,
      };
    }));
  };

  const removeEntry = (key: string) => {
    setRemovedRows(prev => new Set([...Array.from(prev), key]));
  };

  const restoreEntry = (key: string) => {
    setRemovedRows(prev => {
      const next = new Set(prev);
      next.delete(key);
      return next;
    });
  };

  const activeEntries = draftEntries.filter(e => !removedRows.has(entryKey(e)));
  const approvableEntries = activeEntries.filter(e => !e.flagged && e.startDate);
  const flaggedEntries = activeEntries.filter(e => e.flagged);

  const handleApprove = () => {
    const toApprove = approvableEntries.map(e => ({
      vesselId: e.matchedVesselId || defaultVesselId!,
      startDate: e.startDate!,
      endDate: e.endDate || e.startDate!,
      serviceType: e.serviceType,
      days: e.days,
    }));
    approveMutation.mutate(toApprove);
  };

  const allHaveVessel = approvableEntries.every(e => e.matchedVesselId || defaultVesselId);
  const canApprove = approvableEntries.length > 0 && allHaveVessel && !approveMutation.isPending;

  if (!user) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Please sign in to import sea time.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate("/sea-time")} className="gap-1.5">
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <span className="bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 p-1.5 rounded-lg">
              <Sparkles className="h-5 w-5 text-white" />
            </span>
            <span className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 bg-clip-text text-transparent">
              Sea Import AI
            </span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Upload an Excel or CSV file to bulk import historical sea service records
          </p>
        </div>
      </div>

      {!parseResult && (
        <>
          <Card>
            <CardContent className="p-6">
              <div
                className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer ${
                  dragOver ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50"
                }`}
                onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                {parseMutation.isPending ? (
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 className="h-10 w-10 text-primary animate-spin" />
                    <p className="font-medium">Parsing file...</p>
                    <p className="text-sm text-muted-foreground">Classifying service types and checking MCA compliance</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-3">
                    <Upload className="h-10 w-10 text-muted-foreground" />
                    <p className="font-medium">Drop your file here or click to browse</p>
                    <p className="text-sm text-muted-foreground">
                      Supports .xlsx, .xls, and .csv files (max 10MB)
                    </p>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept=".xlsx,.xls,.csv"
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) handleFileSelect(file);
                  }}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <Info className="h-4 w-4" />
                Expected File Format
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm border">
                  <thead>
                    <tr className="bg-muted/50">
                      <th className="text-left p-2 border-b font-medium">Vessel</th>
                      <th className="text-left p-2 border-b font-medium">Start Date</th>
                      <th className="text-left p-2 border-b font-medium">End Date</th>
                      <th className="text-left p-2 border-b font-medium">Service Type</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr>
                      <td className="p-2 border-b">M/Y Example</td>
                      <td className="p-2 border-b">01/03/2024</td>
                      <td className="p-2 border-b">15/03/2024</td>
                      <td className="p-2 border-b">Sea passage</td>
                    </tr>
                    <tr>
                      <td className="p-2 border-b">M/Y Example</td>
                      <td className="p-2 border-b">16/03/2024</td>
                      <td className="p-2 border-b">20/03/2024</td>
                      <td className="p-2 border-b">At anchor</td>
                    </tr>
                    <tr>
                      <td className="p-2">M/Y Example</td>
                      <td className="p-2">21/03/2024</td>
                      <td className="p-2">30/04/2024</td>
                      <td className="p-2">Yard / refit</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-muted-foreground mt-3">
                Column headers should contain keywords like "Vessel", "Start", "End", "Service/Type/Description".
                Dates can be in DD/MM/YYYY, MM/DD/YYYY, or YYYY-MM-DD format. The service column is used to auto-classify
                entries (sea, yard, standby, anchor, etc).
              </p>
            </CardContent>
          </Card>

          {parseMutation.isError && (
            <Card className="border-red-300">
              <CardContent className="p-4 flex items-center gap-2 text-red-600">
                <XCircle className="h-5 w-5 shrink-0" />
                <p className="text-sm">{(parseMutation.error as Error).message}</p>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {parseResult && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card>
              <CardContent className="p-4 text-center">
                <p className="text-2xl font-bold">{activeEntries.length}</p>
                <p className="text-xs text-muted-foreground">Total Entries</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <p className="text-2xl font-bold text-green-600">{approvableEntries.length}</p>
                <p className="text-xs text-muted-foreground">Ready</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <p className="text-2xl font-bold text-amber-600">{flaggedEntries.length}</p>
                <p className="text-xs text-muted-foreground">Flagged</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <p className="text-2xl font-bold">{approvableEntries.reduce((s, e) => s + e.days, 0)}</p>
                <p className="text-xs text-muted-foreground">Total Days</p>
              </CardContent>
            </Card>
          </div>

          {!allHaveVessel && (
            <Card className="border-primary">
              <CardContent className="p-4 space-y-3">
                <p className="text-sm font-medium flex items-center gap-2">
                  <Ship className="h-4 w-4" />
                  Assign a vessel for entries without a match
                </p>
                <Select
                  value={defaultVesselId ? String(defaultVesselId) : ""}
                  onValueChange={v => setDefaultVesselId(parseInt(v))}
                >
                  <SelectTrigger className="w-full max-w-sm">
                    <SelectValue placeholder="Select a vessel..." />
                  </SelectTrigger>
                  <SelectContent>
                    {vessels?.map((v: any) => (
                      <SelectItem key={v.id} value={String(v.id)}>
                        {v.name} {v.flag ? `(${v.flag})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>
          )}

          {parseResult.sheets && parseResult.sheets.length > 1 && (
            <Card>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-muted-foreground mb-2 flex items-center gap-1.5">
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Sheets detected in workbook
                </p>
                <div className="flex flex-wrap gap-2">
                  {parseResult.sheets.map((s) => (
                    <Badge
                      key={s.name}
                      variant={s.skipped ? "outline" : "secondary"}
                      className={`text-xs ${s.skipped ? "opacity-50" : ""}`}
                    >
                      {s.name}
                      {s.skipped
                        ? ` — skipped (${s.skipReason})`
                        : ` (${s.entries} entries)`}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Draft Entries</CardTitle>
                {parseResult.detectionMethod && (
                  <Badge variant="outline" className={`text-[10px] font-normal ${
                    parseResult.detectionMethod === "document"
                      ? "border-amber-300 text-amber-600 dark:border-amber-700 dark:text-amber-400"
                      : parseResult.detectionMethod === "inferred"
                      ? "border-purple-300 text-purple-600 dark:border-purple-700 dark:text-purple-400"
                      : "border-green-300 text-green-600 dark:border-green-700 dark:text-green-400"
                  }`}>
                    <Sparkles className="h-3 w-3 mr-1" />
                    {parseResult.detectionMethod === "document"
                      ? "Parsed from document text"
                      : parseResult.detectionMethod === "inferred"
                      ? "Columns inferred from data"
                      : "Columns detected via headers"}
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-2 font-medium text-xs">Row</th>
                      {parseResult.sheets && parseResult.sheets.length > 1 && (
                        <th className="text-left p-2 font-medium text-xs">Sheet</th>
                      )}
                      <th className="text-left p-2 font-medium text-xs">Vessel</th>
                      <th className="text-left p-2 font-medium text-xs">Period</th>
                      <th className="text-left p-2 font-medium text-xs">Days</th>
                      <th className="text-left p-2 font-medium text-xs">Service Type</th>
                      <th className="text-left p-2 font-medium text-xs">Status</th>
                      <th className="text-left p-2 font-medium text-xs w-10"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {draftEntries.map((entry, idx) => {
                      const eKey = entryKey(entry);
                      const isRemoved = removedRows.has(eKey);
                      return (
                        <tr
                          key={eKey}
                          className={`border-b transition-colors ${
                            isRemoved ? "opacity-30 line-through" :
                            entry.flagged ? "bg-amber-50/50 dark:bg-amber-950/10" : ""
                          }`}
                        >
                          <td className="p-2 text-muted-foreground text-xs">{entry.rowIndex}</td>
                          {parseResult.sheets && parseResult.sheets.length > 1 && (
                            <td className="p-2 text-xs text-muted-foreground truncate max-w-[100px]" title={entry.sheetName}>
                              {entry.sheetName}
                            </td>
                          )}
                          <td className="p-2">
                            <div className="text-xs">
                              {entry.matchedVesselName ? (
                                <span className="text-green-600">{entry.matchedVesselName}</span>
                              ) : entry.vesselName ? (
                                <span className="text-amber-600">{entry.vesselName}</span>
                              ) : (
                                <span className="text-muted-foreground italic">—</span>
                              )}
                            </div>
                          </td>
                          <td className="p-2 text-xs whitespace-nowrap">
                            {entry.startDate || "—"}
                            {entry.endDate && entry.endDate !== entry.startDate && ` → ${entry.endDate}`}
                          </td>
                          <td className="p-2 text-xs font-medium">{entry.days}</td>
                          <td className="p-2">
                            <div className="flex items-center gap-1.5">
                              {!isRemoved ? (
                                <Select
                                  value={entry.serviceType}
                                  onValueChange={v => updateEntryType(eKey, v)}
                                >
                                  <SelectTrigger className="h-7 text-xs w-40">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {SERVICE_TYPE_OPTIONS.map(opt => (
                                      <SelectItem key={opt.value} value={opt.value} className="text-xs">
                                        {opt.label}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              ) : (
                                <span className="text-xs text-muted-foreground">{entry.serviceType}</span>
                              )}
                              {!isRemoved && entry.confidence != null && (
                                <span
                                  className={`inline-flex items-center text-[10px] font-medium px-1.5 py-0.5 rounded-full cursor-help ${
                                    entry.confidence >= 80
                                      ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                                      : entry.confidence >= 60
                                      ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                                      : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                                  }`}
                                  title={entry.confidenceReason || `AI confidence: ${entry.confidence}%`}
                                >
                                  {entry.confidence}%
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="p-2">
                            {entry.flagged && !isRemoved ? (
                              <div className="flex items-center gap-1">
                                <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                                <span className="text-xs text-amber-600 max-w-[180px] truncate" title={entry.flagReason}>
                                  {entry.flagReason}
                                </span>
                              </div>
                            ) : !isRemoved ? (
                              <div className="flex items-center gap-1">
                                <CheckCircle className="h-3.5 w-3.5 text-green-500" />
                                <span className="text-xs text-green-600">OK</span>
                              </div>
                            ) : null}
                          </td>
                          <td className="p-2">
                            {isRemoved ? (
                              <Button variant="ghost" size="sm" className="h-6 text-xs px-2" onClick={() => restoreEntry(eKey)}>
                                Undo
                              </Button>
                            ) : (
                              <Button variant="ghost" size="sm" className="h-6 text-xs px-2 text-red-500 hover:text-red-700" onClick={() => removeEntry(eKey)}>
                                <XCircle className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <div className="flex items-center justify-between gap-4">
            <Button
              variant="outline"
              onClick={() => {
                setParseResult(null);
                setDraftEntries([]);
                setRemovedRows(new Set());
                setDefaultVesselId(null);
              }}
            >
              Start Over
            </Button>

            <div className="flex items-center gap-3">
              {flaggedEntries.length > 0 && (
                <p className="text-sm text-amber-600">
                  {flaggedEntries.length} flagged entries will be skipped
                </p>
              )}
              <Button
                onClick={handleApprove}
                disabled={!canApprove}
                className="gap-2"
              >
                {approveMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle className="h-4 w-4" />
                )}
                Approve & Import {approvableEntries.length} Entries
              </Button>
            </div>
          </div>

          {approveMutation.isError && (
            <Card className="border-red-300">
              <CardContent className="p-4 flex items-center gap-2 text-red-600">
                <XCircle className="h-5 w-5 shrink-0" />
                <p className="text-sm">{(approveMutation.error as Error).message}</p>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
