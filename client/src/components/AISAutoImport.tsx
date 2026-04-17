import { useState, useMemo, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { type Vessel, VESSEL_POSITIONS } from "@shared/schema";
import { Loader2, Ship, Navigation, CheckCircle2, AlertTriangle, Satellite } from "lucide-react";

interface AutoEntryPreview {
  date: string;
  serviceType: string;
  distanceNm: number;
  movementHours: number;
  avgSog: number;
  validationScore: number;
  trackPointCount: number;
  skipped: boolean;
  skipReason?: string;
  flagged: boolean;
}

interface AISAutoImportProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vessels: Vessel[];
  initialVessel?: Vessel | null;
  initialDateRange?: { startDate: string; endDate: string } | null;
}

const SEA_DAY_TYPE_LABELS: Record<string, { label: string; color: string }> = {
  actual_sea_day: { label: "Actual Sea Day", color: "bg-blue-100 text-blue-700 border-blue-200" },
  anchor_day: { label: "Anchor Day", color: "bg-teal-100 text-teal-700 border-teal-200" },
  onboard_service_day: { label: "Onboard Service", color: "bg-cyan-100 text-cyan-700 border-cyan-200" },
  yard_day: { label: "Yard Day", color: "bg-orange-100 text-orange-700 border-orange-200" },
  non_qualifying_day: { label: "Non-Qualifying", color: "bg-gray-100 text-gray-600 border-gray-200" },
  standby_day: { label: "Standby Day", color: "bg-amber-100 text-amber-700 border-amber-200" },
};

export function AISAutoImport({ open, onOpenChange, vessels, initialVessel, initialDateRange }: AISAutoImportProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [selectedVesselId, setSelectedVesselId] = useState<string>("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [position, setPosition] = useState("Deckhand");
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [previews, setPreviews] = useState<AutoEntryPreview[]>([]);
  const [editedTypes, setEditedTypes] = useState<Record<string, string>>({});
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [hasAnalyzed, setHasAnalyzed] = useState(false);
  const [noData, setNoData] = useState(false);

  useEffect(() => {
    if (open && initialVessel) {
      setSelectedVesselId(String(initialVessel.id));
      if (initialDateRange) {
        setStartDate(initialDateRange.startDate);
        setEndDate(initialDateRange.endDate);
      }
      setPreviews([]);
      setEditedTypes({});
      setHasAnalyzed(false);
      setNoData(false);
      setReplaceExisting(false);
    }
  }, [open, initialVessel, initialDateRange]);

  const vesselsWithImo = useMemo(() => vessels.filter(v => v.imo), [vessels]);

  const selectedVessel = useMemo(() => {
    if (!selectedVesselId) return null;
    return vessels.find(v => v.id === parseInt(selectedVesselId)) || null;
  }, [selectedVesselId, vessels]);

  const handleAnalyze = async () => {
    if (!selectedVessel?.imo || !startDate || !endDate) {
      toast({ title: "Missing Fields", description: "Please select a vessel with IMO and date range.", variant: "destructive" });
      return;
    }

    setIsAnalyzing(true);
    setNoData(false);
    setPreviews([]);
    setEditedTypes({});
    setHasAnalyzed(false);

    try {
      const res = await fetch("/api/seatime/auto-entry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vesselId: selectedVessel.id,
          imo: selectedVessel.imo,
          startDate,
          endDate,
          position,
          confirm: false,
          replaceExisting,
        }),
      });

      if (res.status === 404) {
        setNoData(true);
        setHasAnalyzed(true);
        return;
      }

      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Analysis failed" }));
        throw new Error(err.message || err.error || "Analysis failed");
      }

      const data = await res.json();

      const validEntries = (data.entries || []).filter((e: AutoEntryPreview) => !e.skipped);
      if (validEntries.length === 0) {
        setNoData(true);
        setHasAnalyzed(true);
        return;
      }

      setPreviews(validEntries);
      setHasAnalyzed(true);
    } catch (err: any) {
      toast({ title: "Analysis Failed", description: err.message, variant: "destructive" });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleImport = async () => {
    if (!selectedVessel?.imo || previews.length === 0) return;

    setIsImporting(true);

    try {
      const overrides = Object.keys(editedTypes).length > 0 ? editedTypes : undefined;

      const res = await fetch("/api/seatime/auto-entry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vesselId: selectedVessel.id,
          imo: selectedVessel.imo,
          startDate,
          endDate,
          position,
          confirm: true,
          typeOverrides: overrides,
          replaceExisting,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Import failed" }));
        throw new Error(err.message || "Import failed");
      }

      const data = await res.json();

      queryClient.invalidateQueries({ queryKey: [api.seaTime.list.path] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      queryClient.invalidateQueries({ queryKey: ["/api/mca/progress"] });

      if (data._warning) {
        toast({
          title: "AIS Unavailable",
          description: data._warning,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Import Complete",
          description: `${data.entriesCreated} sea time entries created from AIS data.`,
        });
      }

      setPreviews([]);
      setHasAnalyzed(false);
      setEditedTypes({});
      onOpenChange(false);
    } catch (err: any) {
      toast({ title: "Import Failed", description: err.message, variant: "destructive" });
    } finally {
      setIsImporting(false);
    }
  };

  const handleTypeChange = (date: string, newType: string) => {
    setEditedTypes(prev => ({ ...prev, [date]: newType }));
  };

  const getDisplayType = (preview: AutoEntryPreview) => {
    return editedTypes[preview.date] || preview.serviceType;
  };

  const totalDays = previews.length;
  const totalDistance = previews.reduce((sum, p) => sum + (p.distanceNm || 0), 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Satellite className="h-5 w-5 text-blue-600" />
            AIS Auto Import
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-3">
            <div className="space-y-2">
              <Label>Vessel (with IMO)</Label>
              <Select value={selectedVesselId} onValueChange={setSelectedVesselId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a vessel..." />
                </SelectTrigger>
                <SelectContent>
                  {vesselsWithImo.length === 0 ? (
                    <SelectItem value="none" disabled>No vessels with IMO found</SelectItem>
                  ) : (
                    vesselsWithImo.map(v => (
                      <SelectItem key={v.id} value={String(v.id)}>
                        {v.name} — IMO: {v.imo}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Start Date</Label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>End Date</Label>
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Position on Vessel</Label>
              <Select value={position} onValueChange={setPosition}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {VESSEL_POSITIONS.map((pos) => (
                    <SelectItem key={pos} value={pos}>{pos}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/30">
              <div className="space-y-0.5">
                <Label htmlFor="replace-existing" className="text-sm font-medium">Replace existing entries</Label>
                <p className="text-xs text-muted-foreground">
                  Deletes any existing entries in this date range for the selected vessel and replaces them with AIS-classified entries.
                </p>
              </div>
              <Switch
                id="replace-existing"
                checked={replaceExisting}
                onCheckedChange={setReplaceExisting}
              />
            </div>

            <Button
              onClick={handleAnalyze}
              disabled={isAnalyzing || !selectedVesselId || !startDate || !endDate}
              className="w-full gap-2"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing AIS Track...
                </>
              ) : (
                <>
                  <Satellite className="h-4 w-4" />
                  Analyze AIS Track
                </>
              )}
            </Button>
          </div>

          {noData && hasAnalyzed && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800 p-4 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-amber-800 dark:text-amber-400">AIS data unavailable</p>
                <p className="text-xs text-amber-700 dark:text-amber-500 mt-1">
                  No AIS track data found for this vessel and date range. Manual entry is still available.
                </p>
              </div>
            </div>
          )}

          {previews.length > 0 && (
            <>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Badge variant="secondary" className="gap-1">
                    <Ship className="h-3 w-3" />
                    {totalDays} days
                  </Badge>
                  {totalDistance > 0 && (
                    <Badge variant="secondary" className="gap-1">
                      <Navigation className="h-3 w-3" />
                      {totalDistance.toFixed(1)} NM
                    </Badge>
                  )}
                </div>
              </div>

              <div className="border rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="text-left px-3 py-2 font-medium text-xs">Date</th>
                        <th className="text-left px-3 py-2 font-medium text-xs">Service Type</th>
                        <th className="text-right px-3 py-2 font-medium text-xs">Distance</th>
                        <th className="text-right px-3 py-2 font-medium text-xs">Mvmt Hrs</th>
                        <th className="text-right px-3 py-2 font-medium text-xs">Confidence</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previews.map((preview) => {
                        const displayType = getDisplayType(preview);
                        const typeInfo = SEA_DAY_TYPE_LABELS[displayType] || { label: displayType, color: "bg-gray-100 text-gray-600" };

                        return (
                          <tr key={preview.date} className="border-t hover:bg-muted/20">
                            <td className="px-3 py-2 text-xs font-medium whitespace-nowrap">
                              {new Date(preview.date + "T00:00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                            </td>
                            <td className="px-3 py-2">
                              <Select
                                value={displayType}
                                onValueChange={(val) => handleTypeChange(preview.date, val)}
                              >
                                <SelectTrigger className="h-7 text-xs w-[160px]">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {Object.entries(SEA_DAY_TYPE_LABELS).map(([key, info]) => (
                                    <SelectItem key={key} value={key} className="text-xs">
                                      {info.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </td>
                            <td className="px-3 py-2 text-xs text-right text-muted-foreground">
                              {preview.distanceNm > 0 ? `${preview.distanceNm.toFixed(1)} NM` : "—"}
                            </td>
                            <td className="px-3 py-2 text-xs text-right text-muted-foreground">
                              {preview.movementHours > 0 ? `${preview.movementHours.toFixed(1)}h` : "—"}
                            </td>
                            <td className="px-3 py-2 text-right">
                              <Badge
                                variant="secondary"
                                className={`text-[10px] ${
                                  preview.validationScore >= 80 ? "bg-green-100 text-green-700" :
                                  preview.validationScore >= 50 ? "bg-amber-100 text-amber-700" :
                                  "bg-red-100 text-red-700"
                                }`}
                              >
                                {preview.validationScore}%
                              </Badge>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <Button
                onClick={handleImport}
                disabled={isImporting}
                className="w-full gap-2 bg-green-600 hover:bg-green-700 text-white"
              >
                {isImporting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Importing...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Approve & Import {previews.length} Entries
                  </>
                )}
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
