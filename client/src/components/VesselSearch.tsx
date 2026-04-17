import { useState, useRef, useEffect } from "react";
import { useVesselSearch, useRecentVessels } from "@/hooks/use-vessels";
import type { VesselSearchResult } from "@/hooks/use-vessels";
import { Input } from "@/components/ui/input";
import { Search, Plus, Ship, Sailboat, ShipWheel, X, Anchor } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { type Vessel } from "@shared/schema";
import { cn } from "@/lib/utils";

// ─── Vessel type icon system ──────────────────────────────────────────────────

type IconConfig = { Icon: typeof Ship; bg: string; iconColor: string };

function vesselTypeIcon(type: string | null | undefined): IconConfig {
  const t = (type ?? "").toLowerCase();
  if (/sail(?:ing)?\s?yacht|\bsy\b|sail/.test(t)) {
    return { Icon: Sailboat, bg: "bg-teal-100 dark:bg-teal-900/40", iconColor: "text-teal-600 dark:text-teal-400" };
  }
  if (/cargo|tanker|ferry|trawler|fishing|bulk|container|supply|offshore|tug|dredg/.test(t)) {
    return { Icon: ShipWheel, bg: "bg-slate-100 dark:bg-slate-800", iconColor: "text-slate-500 dark:text-slate-400" };
  }
  return { Icon: Ship, bg: "bg-blue-100 dark:bg-blue-900/40", iconColor: "text-blue-600 dark:text-blue-400" };
}

// ─── Flag emoji helpers ────────────────────────────────────────────────────────

function isoToEmoji(iso: string): string {
  return Array.from(iso.toUpperCase())
    .map((c) => String.fromCodePoint(0x1f1e0 + c.charCodeAt(0) - 65))
    .join("");
}

const NAME_TO_ISO: Record<string, string> = {
  "cayman islands": "KY", cayman: "KY",
  malta: "MT",
  bermuda: "BM",
  "marshall islands": "MH",
  bahamas: "BS", "the bahamas": "BS",
  panama: "PA",
  "british virgin islands": "VG", bvi: "VG",
  "isle of man": "IM",
  gibraltar: "GI",
  liberia: "LR",
  cyprus: "CY",
  "united kingdom": "GB", uk: "GB", "great britain": "GB",
  italy: "IT",
  france: "FR",
  monaco: "MC",
  "united states": "US", usa: "US",
  australia: "AU",
  "new zealand": "NZ",
  netherlands: "NL",
  germany: "DE",
  spain: "ES",
  greece: "GR",
  norway: "NO",
  denmark: "DK",
  sweden: "SE",
  "antigua and barbuda": "AG", antigua: "AG",
  "st. vincent and the grenadines": "VC", "saint vincent": "VC", "st vincent": "VC",
  vanuatu: "VU",
  "cook islands": "CK",
  belize: "BZ",
  portugal: "PT",
  singapore: "SG",
  "hong kong": "HK",
  jersey: "JE",
  guernsey: "GG",
  "channel islands": "JE",
  bahrain: "BH",
  "saudi arabia": "SA",
  uae: "AE", "united arab emirates": "AE",
  qatar: "QA",
};

function countryToEmoji(flag: string | null | undefined): { emoji: string; name: string } {
  if (!flag) return { emoji: "", name: "" };
  const trimmed = flag.trim();
  const upper = trimmed.toUpperCase();
  if (/^[A-Z]{2}$/.test(upper)) {
    return { emoji: isoToEmoji(upper), name: trimmed };
  }
  const iso = NAME_TO_ISO[trimmed.toLowerCase()];
  if (iso) return { emoji: isoToEmoji(iso), name: trimmed };
  return { emoji: "", name: trimmed };
}

// ─── Query mode detection ─────────────────────────────────────────────────────

function getQueryMode(query: string): "imo" | "mmsi" | "name" | null {
  const q = query.trim();
  if (q.length < 2) return null;
  if (/^\d{7}$/.test(q)) return "imo";
  if (/^\d{9}$/.test(q)) return "mmsi";
  return "name";
}

// ─── Type conversion helpers ──────────────────────────────────────────────────

function toVessel(v: VesselSearchResult): Vessel {
  return {
    id: v.id,
    name: v.name,
    imo: v.imo ?? null,
    mmsi: v.mmsi ?? null,
    flag: typeof v.flag === "string" ? v.flag : null,
    imageUrl: v.imageUrl ?? null,
    grossTonnage: v.grossTonnage ?? null,
    vesselType: v.type ?? null,
    vesselLength: v.length && parseFloat(v.length) > 1 ? parseInt(v.length, 10) || null : null,
    aisIngestionStatus: null,
  };
}

function recentToSearchResult(v: Vessel): VesselSearchResult {
  return {
    id: v.id,
    name: v.name,
    imo: v.imo ?? null,
    mmsi: v.mmsi ?? null,
    flag: v.flag ?? null,
    type: v.vesselType ?? null,
    length: v.vesselLength ? String(v.vesselLength) : null,
    imageUrl: v.imageUrl ?? null,
    grossTonnage: v.grossTonnage ?? null,
  };
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div className="flex items-center gap-3 px-3 py-3 animate-pulse">
      <div className="h-14 w-14 rounded-lg bg-muted flex-shrink-0" />
      <div className="flex-1 space-y-2 min-w-0">
        <div className="flex gap-2">
          <div className="h-4 bg-muted rounded w-1/2" />
          <div className="h-4 bg-muted rounded w-16" />
        </div>
        <div className="h-3 bg-muted rounded w-2/3" />
        <div className="h-3 bg-muted rounded w-1/3" />
      </div>
    </div>
  );
}

function VesselThumbnail({
  type,
  imageUrl,
  name,
  className,
}: {
  type: string | null | undefined;
  imageUrl: string | null | undefined;
  name: string;
  className?: string;
}) {
  const [imgError, setImgError] = useState(false);
  const { Icon, bg, iconColor } = vesselTypeIcon(type);
  if (imageUrl && !imgError) {
    return (
      <img
        src={imageUrl}
        alt={name}
        className={cn("rounded-lg object-cover flex-shrink-0", className)}
        onError={() => setImgError(true)}
      />
    );
  }
  return (
    <div className={cn("rounded-lg flex items-center justify-center flex-shrink-0", bg, className)}>
      <Icon className={cn("h-6 w-6", iconColor)} />
    </div>
  );
}

function AISBadge({ hasImo }: { hasImo: boolean }) {
  return hasImo ? (
    <span className="inline-flex items-center text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">
      AIS
    </span>
  ) : (
    <span className="inline-flex items-center text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
      No AIS
    </span>
  );
}

function VesselCard({
  vessel,
  isActive,
  onSelect,
  itemRef,
}: {
  vessel: VesselSearchResult;
  isActive: boolean;
  onSelect: (v: VesselSearchResult) => void;
  itemRef?: (el: HTMLDivElement | null) => void;
}) {
  const { emoji, name: flagName } = countryToEmoji(vessel.flag);
  const displayLength = vessel.length && parseFloat(vessel.length) > 1 ? `${vessel.length}m` : "—";
  const specs = [
    vessel.imo ? `IMO ${vessel.imo}` : null,
    displayLength,
    vessel.grossTonnage ? `${vessel.grossTonnage.toLocaleString()} GT` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      ref={itemRef}
      className={cn(
        "flex items-center gap-3 px-3 py-3 cursor-pointer transition-colors border-b border-border/40 last:border-0",
        isActive ? "bg-primary/10" : "hover:bg-muted/60"
      )}
      onMouseDown={(e) => {
        e.preventDefault();
        onSelect(vessel);
      }}
    >
      <VesselThumbnail
        type={vessel.type}
        imageUrl={vessel.imageUrl}
        name={vessel.name}
        className="h-14 w-14"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2 flex-wrap">
          <p className="font-semibold text-sm leading-tight">{vessel.name}</p>
          {vessel.type && (
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 shrink-0 leading-none">
              {vessel.type}
            </Badge>
          )}
        </div>
        {(flagName || specs) && (
          <p className="text-xs text-muted-foreground mt-0.5 truncate">
            {emoji && <span className="mr-1">{emoji}</span>}
            {flagName && <span>{flagName}</span>}
            {flagName && specs && <span className="mx-1.5 opacity-40">·</span>}
            {specs && <span>{specs}</span>}
          </p>
        )}
        <div className="mt-1">
          <AISBadge hasImo={!!vessel.imo} />
        </div>
      </div>
    </div>
  );
}

function RecentChips({
  vessels,
  onSelect,
  activeIndex,
  chipRefs,
}: {
  vessels: Vessel[];
  onSelect: (v: Vessel) => void;
  activeIndex: number;
  chipRefs?: (el: HTMLButtonElement | null, i: number) => void;
}) {
  return (
    <div className="px-3 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
        Your vessels
      </p>
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {vessels.map((v, i) => {
          const { Icon, bg, iconColor } = vesselTypeIcon(v.vesselType);
          const isActive = i === activeIndex;
          return (
            <button
              key={v.id}
              ref={(el) => chipRefs?.(el, i)}
              className={cn(
                "flex items-center gap-1.5 px-2.5 py-1.5 rounded-full transition-colors whitespace-nowrap shrink-0 text-xs font-medium",
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted hover:bg-muted/70"
              )}
              onMouseDown={(e) => {
                e.preventDefault();
                onSelect(v);
              }}
            >
              <div className={cn("h-5 w-5 rounded-full flex items-center justify-center shrink-0", isActive ? "bg-primary-foreground/20" : bg)}>
                {v.imageUrl ? (
                  <img src={v.imageUrl} alt={v.name} className="h-5 w-5 rounded-full object-cover" />
                ) : (
                  <Icon className={cn("h-3 w-3", isActive ? "text-primary-foreground" : iconColor)} />
                )}
              </div>
              {v.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

interface VesselSearchProps {
  onSelect: (vessel: Vessel | null) => void;
  selectedVessel?: Vessel;
}

export function VesselSearch({ onSelect, selectedVessel }: VesselSearchProps) {
  const [query, setQuery] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [showManualEntry, setShowManualEntry] = useState(false);
  const [manualName, setManualName] = useState("");
  const [manualImo, setManualImo] = useState("");
  const [manualFlag, setManualFlag] = useState("");

  const containerRef = useRef<HTMLDivElement>(null);
  const activeItemRef = useRef<HTMLDivElement | null>(null);
  const chipButtonRefs = useRef<Map<number, HTMLButtonElement>>(new Map());

  const { data: searchResults, isLoading, isError, debouncedQuery, isDebouncing } =
    useVesselSearch(query);
  const { data: recentVessels } = useRecentVessels();

  const hasQuery = debouncedQuery.length >= 2;
  const isSearching = isLoading || isDebouncing;
  const queryMode = getQueryMode(query);

  const localResults = searchResults?.local ?? [];
  const datalasticResults = searchResults?.datalastic ?? [];

  const mergedResults = (() => {
    if (!hasQuery || (!localResults.length && !datalasticResults.length)) return [];
    const all = [
      ...localResults.map((v) => ({ ...v, _src: "local" as const })),
      ...datalasticResults.map((v) => ({ ...v, _src: "datalastic" as const })),
    ];
    return all.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  })();

  const showRecent = !hasQuery && !isDebouncing && (recentVessels?.length ?? 0) > 0;
  const hasResults = mergedResults.length > 0;
  const hasPanelContent = isSearching || isError || hasResults || showRecent ||
    (hasQuery && !isSearching && !isError && !hasResults);
  const showDropdown = isFocused && !showManualEntry && hasPanelContent;

  useEffect(() => {
    setActiveIndex(-1);
  }, [debouncedQuery]);

  useEffect(() => {
    if (showRecent && activeIndex >= 0) {
      const chip = chipButtonRefs.current.get(activeIndex);
      chip?.scrollIntoView({ block: "nearest", inline: "nearest" });
    } else if (!showRecent && activeItemRef.current) {
      activeItemRef.current.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex, showRecent]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsFocused(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (vessel: VesselSearchResult) => {
    onSelect(toVessel(vessel));
    setQuery("");
    setIsFocused(false);
    setActiveIndex(-1);
  };

  const handleSelectRecent = (vessel: Vessel) => {
    onSelect(vessel);
    setQuery("");
    setIsFocused(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown) return;

    const items = showRecent
      ? (recentVessels ?? []).map(recentToSearchResult)
      : mergedResults;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, items.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, -1));
    } else if (e.key === "Enter" && activeIndex >= 0 && items[activeIndex]) {
      e.preventDefault();
      handleSelect(items[activeIndex]);
    } else if (e.key === "Escape") {
      setIsFocused(false);
      setActiveIndex(-1);
    }
  };

  const handleManualSubmit = () => {
    if (!manualName.trim()) return;
    const vessel: Vessel = {
      id: Date.now(),
      name: manualName.trim(),
      imo: manualImo.trim() || null,
      mmsi: null,
      flag: manualFlag.trim() || null,
      imageUrl: null,
      grossTonnage: null,
      vesselType: null,
      vesselLength: null,
      aisIngestionStatus: null,
    };
    onSelect(vessel);
    setShowManualEntry(false);
    setManualName("");
    setManualImo("");
    setManualFlag("");
  };

  const queryModeLabel = {
    imo: "Searching by IMO number",
    mmsi: "Searching by MMSI number",
    name: "Searching by vessel name",
  };

  return (
    <div className="space-y-3">
      {/* ── Search input ── */}
      <div ref={containerRef} className="space-y-1.5">
        <div className="relative">
          <Input
            placeholder="Search by vessel name, IMO or MMSI…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setIsFocused(true)}
            onKeyDown={handleKeyDown}
            className="pl-10 pr-4"
            data-testid="input-vessel-search"
            autoComplete="off"
          />
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground pointer-events-none" />
        </div>

        {/* Query mode indicator */}
        {queryMode && query.trim().length >= 2 && (
          <p className="text-[11px] text-muted-foreground pl-1">
            {queryModeLabel[queryMode]}
          </p>
        )}

        {/* Results panel (inline — flows inside the dialog scroll container) */}
        {showDropdown && (
          <div className="bg-popover border rounded-xl shadow-sm overflow-hidden mt-1.5">
            {/* Loading skeletons */}
            {hasQuery && isSearching && (
              <>
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </>
            )}

            {/* Error state */}
            {hasQuery && isError && !isSearching && (
              <div className="p-5 text-center text-sm text-destructive">
                Search failed. Please try again.
              </div>
            )}

            {/* No results */}
            {hasQuery && !isSearching && !isError && !hasResults && (
              <div className="p-5 text-center space-y-2">
                <Anchor className="h-8 w-8 mx-auto text-muted-foreground/40" />
                <p className="text-sm font-medium">No vessels found for "{debouncedQuery}"</p>
                <p className="text-xs text-muted-foreground">
                  Try searching by IMO number for a precise match, or{" "}
                  <button
                    className="text-primary underline underline-offset-2"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setShowManualEntry(true);
                      setIsFocused(false);
                    }}
                  >
                    add it manually
                  </button>
                  .
                </p>
              </div>
            )}

            {/* Search results */}
            {hasQuery && !isSearching && hasResults && (
              <>
                <div className="px-3 py-1.5 bg-muted/40 border-b">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {mergedResults.length} result{mergedResults.length !== 1 ? "s" : ""}
                  </p>
                </div>
                {mergedResults.map((v, i) => (
                  <VesselCard
                    key={`${v._src}-${v.id}-${i}`}
                    vessel={v}
                    isActive={i === activeIndex}
                    onSelect={handleSelect}
                    itemRef={(el) => {
                      if (i === activeIndex) activeItemRef.current = el;
                    }}
                  />
                ))}
              </>
            )}

            {/* Recent vessels */}
            {!hasQuery && showRecent && recentVessels && (
              <RecentChips
                vessels={recentVessels}
                onSelect={handleSelectRecent}
                activeIndex={activeIndex}
                chipRefs={(el, i) => {
                  if (el) chipButtonRefs.current.set(i, el);
                  else chipButtonRefs.current.delete(i);
                }}
              />
            )}
          </div>
        )}
      </div>

      {/* ── Manual entry (inline, collapsible) ── */}
      <div>
        <button
          type="button"
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
          onClick={() => setShowManualEntry((v) => !v)}
          data-testid="button-manual-entry"
        >
          {showManualEntry ? (
            <X className="h-3.5 w-3.5" />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}
          {showManualEntry ? "Cancel" : "Add vessel manually"}
        </button>

        {showManualEntry && (
          <div className="mt-3 border rounded-xl p-4 space-y-3 bg-muted/20">
            <div>
              <Label htmlFor="vessel-name" className="text-xs">Vessel Name *</Label>
              <Input
                id="vessel-name"
                placeholder="e.g. M/Y Eclipse"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                className="mt-1 h-9 text-sm"
                data-testid="input-manual-vessel-name"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="vessel-imo" className="text-xs">IMO Number</Label>
                <Input
                  id="vessel-imo"
                  placeholder="7 digits"
                  value={manualImo}
                  onChange={(e) => setManualImo(e.target.value)}
                  className="mt-1 h-9 text-sm"
                  data-testid="input-manual-vessel-imo"
                />
              </div>
              <div>
                <Label htmlFor="vessel-flag" className="text-xs">Flag State</Label>
                <Input
                  id="vessel-flag"
                  placeholder="e.g. Cayman Islands"
                  value={manualFlag}
                  onChange={(e) => setManualFlag(e.target.value)}
                  className="mt-1 h-9 text-sm"
                  data-testid="input-manual-vessel-flag"
                />
              </div>
            </div>
            <Button
              onClick={handleManualSubmit}
              disabled={!manualName.trim()}
              size="sm"
              className="w-full bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-md shadow-blue-500/20"
              data-testid="button-add-manual-vessel"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Add Vessel
            </Button>
          </div>
        )}
      </div>

      {/* ── Selected vessel card ── */}
      {selectedVessel && (
        <div className="border rounded-xl p-4 bg-muted/20">
          <div className="flex items-start gap-3">
            <VesselThumbnail
              type={selectedVessel.vesselType}
              imageUrl={selectedVessel.imageUrl}
              name={selectedVessel.name}
              className="h-14 w-14"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-primary text-sm leading-tight">{selectedVessel.name}</p>
                  {selectedVessel.vesselType && (
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 mt-0.5">
                      {selectedVessel.vesselType}
                    </Badge>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs shrink-0"
                  onClick={() => onSelect(null)}
                  data-testid="button-change-vessel"
                >
                  Change
                </Button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {selectedVessel.flag && (() => {
                  const { emoji, name } = countryToEmoji(selectedVessel.flag as string);
                  return (
                    <span>{emoji && `${emoji} `}{name}</span>
                  );
                })()}
                {selectedVessel.imo && <span>IMO {selectedVessel.imo}</span>}
                {selectedVessel.vesselLength && selectedVessel.vesselLength > 1 ? <span>{selectedVessel.vesselLength}m LOA</span> : <span>— LOA</span>}
                {selectedVessel.grossTonnage && <span>{selectedVessel.grossTonnage.toLocaleString()} GT</span>}
              </div>
              <div className="mt-2">
                <AISBadge hasImo={!!selectedVessel.imo} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
