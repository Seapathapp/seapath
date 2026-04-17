import { AlertTriangle } from "lucide-react";

export function MCADisclaimer() {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-semibold text-amber-800">MCA Compliance Disclaimer</p>
          <p className="text-xs text-amber-700 mt-1">
            This application provides indicative guidance based on MCA publications and training pathways. 
            AIS data is used as a validation aid only and does not control eligibility. 
            Final qualifying sea service is determined by the Maritime &amp; Coastguard Agency.
          </p>
        </div>
      </div>
    </div>
  );
}
