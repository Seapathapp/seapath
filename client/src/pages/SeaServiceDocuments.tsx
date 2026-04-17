import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { FeatureGate } from "@/components/FeatureGate";
import { hasFeatureAccessForUser } from "@shared/subscriptions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  FileText,
  Plus,
  Download,
  Trash2,
  AlertCircle,
  ChevronRight,
  ChevronLeft,
  Pencil,
  Shield,
  CheckCircle,
  FileCheck,
  Sparkles,
  FileDown,
} from "lucide-react";

type DocType = "mca";

const PDF_KEY_TO_FORM_KEY: Record<string, keyof SeaServiceDoc> = {
  crew_full_name: "crewFullName",
  date_of_birth: "dateOfBirth",
  discharge_book_no: "dischargeBookNumber",
  vessel_name: "vesselName",
  imo_number: "imoNumber",
  official_number: "officialNumber",
  flag: "flag",
  vessel_type: "vesselType",
  gross_tonnage: "grossTonnage",
  kilowatts: "kilowatts",
  service_start: "serviceStartDate",
  service_end: "serviceEndDate",
  rank_capacity: "rankCapacity",
  onboard_service_days: "onboardServiceDays",
  actual_sea_days: "actualSeaDays",
  standby_days: "standbyDays",
  yard_days: "yardDays",
  leave_days: "leaveOfAbsenceDays",
  area_of_operation: "areaOfOperation",
  watchkeeping_hours: "watchkeepingHoursPerDay",
  doubled_watch_periods: "doubledWatchPeriods",
  voyage_type: "voyageType",
  seniority_role: "watchkeeperSeniority",
  refit_period_from: "refitPeriodFrom",
  refit_period_to: "refitPeriodTo",
  signatory_name: "signatoryName",
  signatory_rank: "signatoryRank",
  company_name: "companyName",
  company_address: "companyAddress",
  company_address_1: "companyAddress",
  company_contact: "companyContact",
  issue_date: "issueDate",
  place_of_issue: "placeOfIssue",
  notes: "notes",
};

const FIELD_GROUPS: Record<string, string[]> = {
  "Personal Info": ["crew_full_name", "date_of_birth", "discharge_book_no"],
  "Vessel": ["vessel_name", "imo_number", "official_number", "flag", "vessel_type", "gross_tonnage", "kilowatts"],
  "Service Period": ["rank_capacity", "service_start", "service_end"],
  "Service Days": ["onboard_service_days", "actual_sea_days", "standby_days", "yard_days", "leave_days"],
  "Operational": ["area_of_operation", "watchkeeping_hours", "doubled_watch_periods", "voyage_type", "seniority_role", "refit_period_from", "refit_period_to"],
  "Signatory": ["signatory_name", "signatory_rank", "company_name", "company_address", "company_address_1", "company_contact", "issue_date", "place_of_issue"],
  "Notes": ["notes"],
};

type DocStatus =
  | "draft"
  | "ready_for_signature"
  | "signed"
  | "ready_for_verification"
  | "verified"
  | "ready_to_submit";

interface SeaServiceDoc {
  id: number;
  documentType: DocType;
  status: DocStatus;
  crewFullName?: string;
  dateOfBirth?: string;
  dischargeBookNumber?: string;
  vesselId?: number;
  vesselName?: string;
  imoNumber?: string;
  officialNumber?: string;
  flag?: string;
  vesselType?: string;
  grossTonnage?: number | null;
  kilowatts?: number | null;
  serviceStartDate?: string;
  serviceEndDate?: string;
  rankCapacity?: string;
  onboardServiceDays?: number | null;
  actualSeaDays?: number | null;
  standbyDays?: number | null;
  yardDays?: number | null;
  watchkeepingConfirmed?: boolean;
  leaveOfAbsenceDays?: number | null;
  areaOfOperation?: string;
  watchkeepingHoursPerDay?: number | null;
  voyageType?: string;
  watchkeeperSeniority?: string;
  doubledWatchPeriods?: string;
  refitPeriodFrom?: string;
  refitPeriodTo?: string;
  conductReport?: string;
  experienceReport?: string;
  behaviourReport?: string;
  signatoryName?: string;
  signatoryRank?: string;
  companyName?: string;
  companyAddress?: string;
  companyContact?: string;
  issueDate?: string;
  placeOfIssue?: string;
  notes?: string;
  createdAt?: string;
}

interface Vessel {
  id: number;
  name: string;
  imo?: string;
  flag?: string;
  vesselType?: string;
  grossTonnage?: number;
}

const DOC_TYPE_INFO: Record<DocType, { label: string; color: string; description: string; icon: React.ElementType }> = {
  mca: {
    label: "MCA",
    color: "bg-blue-500/15 text-blue-400 border-blue-500/30",
    description: "MCA Sea Service Testimonial — Appendix 1B format for UK yacht crew certification",
    icon: Shield,
  },
};

const STATUS_INFO: Record<DocStatus, { label: string; color: string }> = {
  draft: { label: "Draft", color: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30" },
  ready_for_signature: { label: "Ready for Signature", color: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
  signed: { label: "Signed", color: "bg-blue-500/15 text-blue-400 border-blue-500/30" },
  ready_for_verification: { label: "Ready for Verification", color: "bg-cyan-500/15 text-cyan-400 border-cyan-500/30" },
  verified: { label: "Verified", color: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
  ready_to_submit: { label: "Ready to Submit", color: "bg-green-500/15 text-green-400 border-green-500/30" },
};

const MCA_STEPS = ["Vessel & You", "Service Details", "Signatory", "Review & Export"];

const MCA_STEP_DESCRIPTIONS = [
  "Select your vessel and confirm your crew details",
  "Enter your time onboard and watchkeeping information",
  "Who will sign and stamp this document?",
  "Review your document and download",
];

function getSteps(_docType?: string): string[] {
  return MCA_STEPS;
}

function emptyDoc(): Partial<SeaServiceDoc> {
  return {
    documentType: "mca",
    status: "draft",
    watchkeepingConfirmed: false,
  };
}

function AutoFilledBadge() {
  return (
    <span className="inline-flex items-center gap-1 text-xs text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 rounded px-1.5 py-0.5 ml-2">
      <Sparkles className="w-3 h-3" />
      auto-filled
    </span>
  );
}

export default function SeaServiceDocuments() {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [, setLocation] = useLocation();

  const [wizardOpen, setWizardOpen] = useState(false);
  const [editDoc, setEditDoc] = useState<SeaServiceDoc | null>(null);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Partial<SeaServiceDoc>>({});
  const [autoFilledFields, setAutoFilledFields] = useState<Set<string>>(new Set());
  const [populateLoading, setPopulateLoading] = useState(false);
  const [vesselPopulateLoading, setVesselPopulateLoading] = useState(false);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [showVesselOptional, setShowVesselOptional] = useState(false);
  const [showServiceOptional, setShowServiceOptional] = useState(false);

  const { data: docs = [], isLoading } = useQuery<SeaServiceDoc[]>({
    queryKey: ["/api/sea-service-documents"],
    queryFn: async () => {
      const res = await fetch("/api/sea-service-documents");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user,
  });

  const { data: vessels = [] } = useQuery<Vessel[]>({
    queryKey: ["/api/vessels"],
    queryFn: async () => {
      const res = await fetch("/api/vessels");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user,
  });

  const { data: pdfTemplates = [] } = useQuery<Array<{ id: number; orgType: string; isActive: boolean; pdfType: string }>>({
    queryKey: ["/api/pdf-templates"],
    queryFn: async () => {
      const res = await fetch("/api/pdf-templates");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user,
  });

  function getActivePdfTemplate(docType: DocType) {
    return pdfTemplates.find(t => t.orgType === docType && t.isActive) ?? null;
  }

  const activeTemplate = getActivePdfTemplate(form.documentType as DocType);

  const { data: templateFormFields = [] } = useQuery<Array<{ key: string; label: string; type: string; options?: string[] }>>({
    queryKey: ["/api/pdf-templates", activeTemplate?.id, "form-fields"],
    queryFn: async () => {
      if (!activeTemplate) return [];
      const res = await fetch(`/api/pdf-templates/${activeTemplate.id}/form-fields`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!activeTemplate,
  });

  const isTemplateMode = templateFormFields.length > 0;
  const STEPS = isTemplateMode
    ? ["Document Type", "Template Fields", "Review & Export"]
    : getSteps(form.documentType);

  const createMutation = useMutation({
    mutationFn: async (data: Partial<SeaServiceDoc>) => {
      const res = await fetch("/api/sea-service-documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/sea-service-documents"] });
      toast({ title: "Document saved", description: "Your sea service document has been saved." });
      closeWizard();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<SeaServiceDoc> }) => {
      const res = await fetch(`/api/sea-service-documents/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/sea-service-documents"] });
      toast({ title: "Document updated" });
      closeWizard();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/sea-service-documents/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/sea-service-documents"] });
      toast({ title: "Document deleted" });
      setDeleteConfirm(null);
    },
  });

  function openNew() {
    setEditDoc(null);
    const mostRecentDoc = docs[0];
    setForm({
      ...emptyDoc(),
      crewFullName: user?.fullName ?? "",
      dateOfBirth: (user as { dob?: string })?.dob ?? "",
      dischargeBookNumber: mostRecentDoc?.dischargeBookNumber ?? "",
    });
    const initialAutoFilled = new Set<string>();
    if (user?.fullName) initialAutoFilled.add("crewFullName");
    if ((user as { dob?: string })?.dob) initialAutoFilled.add("dateOfBirth");
    if (mostRecentDoc?.dischargeBookNumber) initialAutoFilled.add("dischargeBookNumber");
    setAutoFilledFields(initialAutoFilled);
    setStep(0);
    setMissingFields([]);
    setShowVesselOptional(false);
    setShowServiceOptional(false);
    setWizardOpen(true);
  }

  function openEdit(doc: SeaServiceDoc) {
    setEditDoc(doc);
    setForm({ ...doc });
    setAutoFilledFields(new Set());
    setStep(0);
    setMissingFields([]);
    const hasVesselOptional = !!(doc.officialNumber || doc.kilowatts);
    const hasServiceOptional = !!(doc.standbyDays || doc.yardDays || doc.leaveOfAbsenceDays || doc.refitPeriodFrom || doc.refitPeriodTo || doc.doubledWatchPeriods || doc.notes);
    setShowVesselOptional(hasVesselOptional);
    setShowServiceOptional(hasServiceOptional);
    setWizardOpen(true);
  }

  function closeWizard() {
    setWizardOpen(false);
    setEditDoc(null);
    setForm({});
    setAutoFilledFields(new Set());
    setStep(0);
    setMissingFields([]);
    setShowVesselOptional(false);
    setShowServiceOptional(false);
  }

  function set(field: string, value: unknown) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setAutoFilledFields((prev) => {
      const next = new Set(prev);
      next.delete(field);
      return next;
    });
  }

  async function populateFromVessel(vesselId: number) {
    setVesselPopulateLoading(true);
    try {
      const res = await fetch(`/api/sea-service-documents/populate?vesselId=${vesselId}`);
      if (res.ok) {
        const data = await res.json();
        setForm((prev) => {
          const updated = { ...prev };
          const newAutoFilled = new Set<string>();
          for (const [key, val] of Object.entries(data)) {
            if (val !== null && val !== undefined && val !== "") {
              (updated as Record<string, unknown>)[key] = val;
              newAutoFilled.add(key);
            }
          }
          setAutoFilledFields((prevAF) => new Set(Array.from(prevAF).concat(Array.from(newAutoFilled))));
          return updated;
        });
      }
    } finally {
      setVesselPopulateLoading(false);
    }
  }

  async function autoPopulate() {
    if (!form.vesselId || !form.serviceStartDate || !form.serviceEndDate) return;
    setPopulateLoading(true);
    try {
      const params = new URLSearchParams({
        vesselId: String(form.vesselId),
        startDate: form.serviceStartDate!,
        endDate: form.serviceEndDate!,
      });
      const res = await fetch(`/api/sea-service-documents/populate?${params}`);
      if (res.ok) {
        const data = await res.json();
        setForm((prev) => {
          const updated = { ...prev };
          const newAutoFilled = new Set<string>();
          for (const [key, val] of Object.entries(data)) {
            if (val !== null && val !== undefined) {
              (updated as Record<string, unknown>)[key] = val;
              newAutoFilled.add(key);
            }
          }
          setAutoFilledFields((prevAF) => new Set(Array.from(prevAF).concat(Array.from(newAutoFilled))));
          return updated;
        });
        toast({ title: "Service data populated", description: "Days and dates auto-calculated from your sea time log." });
      }
    } finally {
      setPopulateLoading(false);
    }
  }

  async function handleDownload(doc: SeaServiceDoc) {
    const res = await fetch(`/api/sea-service-documents/${doc.id}/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ strict: false }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      if (err.missingFields) setMissingFields(err.missingFields);
      toast({ variant: "destructive", title: "Cannot generate", description: err.error ?? "Error" });
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = res.headers.get("Content-Disposition")?.split("filename=")[1]?.replace(/"/g, "") ?? "document.docx";
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Downloaded", description: "Your document is ready for signature." });
  }

  async function handleDownloadPdf(doc: SeaServiceDoc) {
    const template = getActivePdfTemplate(doc.documentType);
    if (!template) {
      toast({ variant: "destructive", title: "No PDF template", description: "No active PDF template found for this document type. Download as .docx instead." });
      return;
    }
    const res = await fetch(`/api/pdf-templates/${template.id}/fill`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ docId: doc.id }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      toast({ variant: "destructive", title: "PDF generation failed", description: err.error ?? "Unknown error" });
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const filename = `sea_service_${doc.vesselName?.replace(/[^a-z0-9]/gi, "_") ?? "document"}.pdf`;
    a.download = res.headers.get("Content-Disposition")?.split("filename=")[1]?.replace(/"/g, "") ?? filename;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "PDF downloaded", description: `Filled ${template.pdfType === "fillable" ? "AcroForm" : "overlay"} PDF ready.` });
  }

  async function saveAndDownload() {
    const saved = editDoc
      ? await updateMutation.mutateAsync({ id: editDoc.id, data: form })
      : await createMutation.mutateAsync(form);
    await handleDownload(saved);
  }

  async function saveAndDownloadPdf() {
    const saved = editDoc
      ? await updateMutation.mutateAsync({ id: editDoc.id, data: form })
      : await createMutation.mutateAsync(form);
    await handleDownloadPdf(saved);
  }

  function handleSave() {
    if (editDoc) {
      updateMutation.mutate({ id: editDoc.id, data: form });
    } else {
      createMutation.mutate(form);
    }
  }

  function isAutoFilled(field: string) {
    return autoFilledFields.has(field);
  }

  function FieldLabel({ children, field }: { children: React.ReactNode; field: string }) {
    return (
      <div className="flex items-center gap-0">
        <span className="text-sm font-medium">{children}</span>
        {isAutoFilled(field) && <AutoFilledBadge />}
      </div>
    );
  }

  if (!hasFeatureAccessForUser(user, "sea_service_docs")) {
    return <FeatureGate feature="sea_service_docs" />;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <FileText className="w-6 h-6 text-blue-400" />
            Sea Service Documents
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Generate MCA Appendix 1B sea service testimonials for signature and verification
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => isTemplateMode ? openNew() : setLocation("/sea-service-documents/new")} className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white">
            <Plus className="w-4 h-4 mr-2" />
            New Document
          </Button>
        </div>
      </div>

      {/* Compliance notice */}
      <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/30 text-sm">
        <AlertCircle className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0 mt-0.5" />
        <p className="text-amber-800 dark:text-amber-300">
          SeaPath generates documents ready for submission. All documents must be reviewed, signed, and authorised by
          the Master or Company Representative before submission. SeaPath does not act as a verification authority.
        </p>
      </div>

      {/* Document list */}
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Loading documents…</div>
      ) : docs.length === 0 ? (
        <Card className="border-dashed border-2 border-border/50">
          <CardContent className="flex flex-col items-center justify-center py-16 gap-4">
            <FileText className="w-12 h-12 text-muted-foreground/40" />
            <p className="text-muted-foreground">No sea service documents yet</p>
            <Button variant="outline" onClick={() => isTemplateMode ? openNew() : setLocation("/sea-service-documents/new")}>
              <Plus className="w-4 h-4 mr-2" />
              Create your first document
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {docs.map((doc) => {
            const typeInfo = DOC_TYPE_INFO[doc.documentType as DocType] ?? DOC_TYPE_INFO.mca;
            const statusInfo = STATUS_INFO[doc.status];
            const TypeIcon = typeInfo.icon;
            return (
              <Card key={doc.id} className="border-border/50 hover:border-border transition-colors">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className={`p-2 rounded-lg border ${typeInfo.color} shrink-0`}>
                        <TypeIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="font-semibold text-foreground">
                            {doc.crewFullName || "Unnamed crew"}
                            {doc.vesselName ? ` · ${doc.vesselName}` : ""}
                            {" · "}{new Date(doc.createdAt).toLocaleDateString("en-GB")}
                          </span>
                          <Badge variant="outline" className={`text-xs ${typeInfo.color}`}>{typeInfo.label}</Badge>
                          <Badge variant="outline" className={`text-xs ${statusInfo.color}`}>{statusInfo.label}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground truncate">
                          {doc.vesselName || "No vessel"} ·{" "}
                          {doc.serviceStartDate
                            ? `${new Date(doc.serviceStartDate).toLocaleDateString("en-GB")} – ${doc.serviceEndDate ? new Date(doc.serviceEndDate).toLocaleDateString("en-GB") : "present"}`
                            : "No dates set"}
                        </p>
                        <p className="text-xs text-muted-foreground/60 mt-0.5">
                          {doc.rankCapacity || "Rank not set"} · {doc.onboardServiceDays ?? 0} onboard · {doc.actualSeaDays ?? 0} sea days
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => openEdit(doc)} title="Edit">
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-emerald-400 hover:text-emerald-300" onClick={() => handleDownload(doc)} title="Download .docx">
                        <Download className="w-3.5 h-3.5" />
                      </Button>
                      {getActivePdfTemplate(doc.documentType) && (
                        <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-blue-400 hover:text-blue-300" onClick={() => handleDownloadPdf(doc)} title="Download filled PDF">
                          <FileDown className="w-3.5 h-3.5" />
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-red-400 hover:text-red-300" onClick={() => setDeleteConfirm(doc.id)} title="Delete">
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Delete confirmation */}
      <Dialog open={deleteConfirm !== null} onOpenChange={() => setDeleteConfirm(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete document?</DialogTitle>
            <DialogDescription>This cannot be undone.</DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 mt-4">
            <Button variant="outline" className="flex-1" onClick={() => setDeleteConfirm(null)}>Cancel</Button>
            <Button variant="destructive" className="flex-1" onClick={() => deleteConfirm !== null && deleteMutation.mutate(deleteConfirm)}>Delete</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Wizard dialog */}
      <Dialog open={wizardOpen} onOpenChange={closeWizard}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editDoc ? "Edit Document" : "New Sea Service Document"}</DialogTitle>
            <DialogDescription>
              {editDoc ? "Update the details for this sea service document." : "Fill in the details to generate your official sea service testimonial."}
            </DialogDescription>
          </DialogHeader>

          {/* Step indicator */}
          <div className="flex items-center gap-1 my-2">
            {STEPS.map((s, i) => (
              <div key={s} className="flex items-center gap-1 flex-1">
                <div className={`h-1.5 flex-1 rounded-full transition-colors ${i <= step ? "bg-blue-500" : "bg-border"}`} />
                {i < STEPS.length - 1 && <div className={`w-1.5 h-1.5 rounded-full ${i < step ? "bg-blue-500" : "bg-border"}`} />}
              </div>
            ))}
          </div>
          <div className="mb-4">
            <p className="text-sm font-semibold text-foreground">{STEPS[step]}</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {!isTemplateMode
                ? MCA_STEP_DESCRIPTIONS[step] ?? ""
                : step === 0
                  ? "Fill in the fields required by your uploaded PDF template"
                  : "Review your document and download"}
            </p>
          </div>

          {/* ── Step 0: Document type (template mode only) ── */}
          {isTemplateMode && step === 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-4 rounded-xl border-2 border-blue-500 bg-blue-500/8">
                <div className="p-2 rounded-lg border bg-blue-500/15 text-blue-400 border-blue-500/30">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-semibold text-foreground">MCA</p>
                  <p className="text-xs text-muted-foreground mt-0.5">MCA Sea Service Testimonial — Appendix 1B format for UK yacht crew certification</p>
                </div>
                <CheckCircle className="w-5 h-5 text-blue-400 ml-auto shrink-0" />
              </div>
            </div>
          )}

          {/* ── Template Fields Step (template mode only, step 1) ── */}
          {isTemplateMode && step === 1 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Fill in the fields required by your uploaded <span className="text-foreground font-medium">{DOC_TYPE_INFO[form.documentType as DocType]?.label}</span> PDF template.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={autoPopulate}
                  disabled={populateLoading || !form.vesselId || !form.serviceStartDate || !form.serviceEndDate}
                >
                  <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                  {populateLoading ? "Calculating…" : "Auto-fill from log"}
                </Button>
              </div>

              {/* Vessel selector (for auto-populate) */}
              {vessels.length > 0 && (
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Select vessel to auto-populate vessel fields</Label>
                  <Select
                    value={form.vesselId ? String(form.vesselId) : ""}
                    onValueChange={(v) => {
                      const vessel = vessels.find((x) => x.id === parseInt(v));
                      if (vessel) {
                        setForm((prev) => ({
                          ...prev,
                          vesselId: vessel.id,
                          vesselName: vessel.name,
                          imoNumber: vessel.imo ?? prev.imoNumber,
                          flag: vessel.flag ?? prev.flag,
                          vesselType: vessel.vesselType ?? prev.vesselType,
                          grossTonnage: vessel.grossTonnage ?? prev.grossTonnage,
                        }));
                        const vaf = new Set<string>();
                        if (vessel.name) vaf.add("vesselName");
                        if (vessel.imo) vaf.add("imoNumber");
                        if (vessel.flag) vaf.add("flag");
                        if (vessel.vesselType) vaf.add("vesselType");
                        if (vessel.grossTonnage) vaf.add("grossTonnage");
                        setAutoFilledFields((prev) => new Set(Array.from(prev).concat(Array.from(vaf))));
                        populateFromVessel(vessel.id);
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={vesselPopulateLoading ? "Loading vessel data…" : "Choose vessel…"} />
                    </SelectTrigger>
                    <SelectContent>
                      {vessels.map((v) => (
                        <SelectItem key={v.id} value={String(v.id)}>{v.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Grouped template fields */}
              {Object.entries(FIELD_GROUPS).map(([groupName, groupKeys]) => {
                const groupFields = templateFormFields.filter((f) => groupKeys.includes(f.key));
                if (groupFields.length === 0) return null;
                return (
                  <div key={groupName} className="space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70 border-b border-border pb-1">{groupName}</p>
                    <div className="grid grid-cols-2 gap-3">
                      {groupFields.map((field) => {
                        const formKey = PDF_KEY_TO_FORM_KEY[field.key];
                        if (!formKey) return null;
                        const rawVal = (form as Record<string, unknown>)[formKey];
                        const isWide = ["crew_full_name", "company_address", "company_address_1", "notes", "area_of_operation", "doubled_watch_periods", "signatory_name", "company_name", "voyage_type", "seniority_role", "vessel_type"].includes(field.key);
                        // company_address_2 and company_address_3 are split from company_address_1 by the PDF engine — skip them
                        if (field.key === "company_address_2" || field.key === "company_address_3") return null;
                        // leave_yes_no is auto-computed from leaveOfAbsenceDays — skip it
                        if (field.key === "leave_yes_no") return null;
                        return (
                          <div key={field.key} className={`space-y-1 ${isWide ? "col-span-2" : ""}`}>
                            <Label className="text-xs">
                              <FieldLabel field={formKey}>{field.label}</FieldLabel>
                            </Label>
                            {field.key === "vessel_type" ? (
                              <div className="flex gap-2 pt-0.5">
                                {["Motor", "Sailing"].map((opt) => (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() => set(formKey, opt)}
                                    className={`flex-1 py-2 px-3 rounded-lg border text-sm font-medium transition-all ${(rawVal as string) === opt ? "border-blue-500 bg-blue-500/15 text-blue-400" : "border-border bg-card text-muted-foreground hover:border-border/80"}`}
                                  >
                                    {opt}
                                  </button>
                                ))}
                              </div>
                            ) : field.type === "radio" && field.options ? (
                              <div className="flex gap-2 pt-0.5">
                                {field.options.map((opt) => (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() => set(formKey, opt)}
                                    className={`flex-1 py-2 px-3 rounded-lg border text-sm font-medium transition-all ${(rawVal as string) === opt ? "border-blue-500 bg-blue-500/15 text-blue-400" : "border-border bg-card text-muted-foreground hover:border-border/80"}`}
                                  >
                                    {opt}
                                  </button>
                                ))}
                              </div>
                            ) : field.key === "notes" || field.key === "company_address" || field.key === "company_address_1" ? (
                              <Textarea
                                value={(rawVal as string) ?? ""}
                                onChange={(e) => set(formKey, e.target.value)}
                                rows={2}
                                placeholder={field.key === "company_address_1" ? "Enter address — each new line goes to the next address field" : undefined}
                              />
                            ) : field.type === "checkbox" ? (
                              <div className="flex items-center gap-2 py-1">
                                <Checkbox
                                  checked={(rawVal as boolean) ?? false}
                                  onCheckedChange={(v) => set(formKey, v === true)}
                                />
                                <span className="text-sm text-muted-foreground">Confirmed</span>
                              </div>
                            ) : (
                              <Input
                                type={field.type === "date" ? "date" : field.type === "number" ? "number" : "text"}
                                min={field.type === "number" ? "0" : undefined}
                                value={field.type === "number" ? (rawVal != null && (rawVal as number) !== 0 ? (rawVal as number) : "") : ((rawVal as string) ?? "")}
                                onChange={(e) => {
                                  const v = field.type === "number" ? (e.target.value === "" ? null : parseFloat(e.target.value)) : e.target.value;
                                  set(formKey, v);
                                }}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Fields not in any group */}
              {(() => {
                const allGrouped = Object.values(FIELD_GROUPS).flat();
                const ungrouped = templateFormFields.filter((f) => !allGrouped.includes(f.key));
                if (ungrouped.length === 0) return null;
                return (
                  <div className="space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70 border-b border-border pb-1">Other</p>
                    <div className="grid grid-cols-2 gap-3">
                      {ungrouped.map((field) => {
                        const formKey = PDF_KEY_TO_FORM_KEY[field.key];
                        if (!formKey) return null;
                        const rawVal = (form as Record<string, unknown>)[formKey];
                        return (
                          <div key={field.key} className="space-y-1">
                            <Label className="text-xs">{field.label}</Label>
                            <Input
                              type={field.type === "date" ? "date" : field.type === "number" ? "number" : "text"}
                              value={field.type === "number" ? (rawVal != null && (rawVal as number) !== 0 ? (rawVal as number) : "") : ((rawVal as string) ?? "")}
                              onChange={(e) => {
                                const v = field.type === "number" ? (e.target.value === "" ? null : parseFloat(e.target.value)) : e.target.value;
                                set(formKey, v);
                              }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* ── Step 0: Vessel & You ── */}
          {!isTemplateMode && step === 0 && (
            <div className="space-y-4">
              {/* Crew */}
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2 space-y-1">
                  <Label><FieldLabel field="crewFullName">Your Full Name</FieldLabel></Label>
                  <Input value={form.crewFullName ?? ""} onChange={(e) => set("crewFullName", e.target.value)} placeholder="Full legal name as on passport" />
                </div>
                <div className="space-y-1">
                  <Label><FieldLabel field="dateOfBirth">Date of Birth</FieldLabel></Label>
                  <Input type="date" value={form.dateOfBirth ?? ""} onChange={(e) => set("dateOfBirth", e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label><FieldLabel field="dischargeBookNumber">Discharge Book / Seafarer No.</FieldLabel></Label>
                  <Input value={form.dischargeBookNumber ?? ""} onChange={(e) => set("dischargeBookNumber", e.target.value)} placeholder="e.g. R123456" />
                </div>
              </div>

              {/* Vessel */}
              <div className="border-t border-border pt-4 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">Vessel</p>
                {vessels.length > 0 && (
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Select from your vessels</Label>
                    <Select
                      value={form.vesselId ? String(form.vesselId) : ""}
                      onValueChange={(v) => {
                        const vessel = vessels.find((x) => x.id === parseInt(v));
                        if (vessel) {
                          setForm((prev) => ({
                            ...prev,
                            vesselId: vessel.id,
                            vesselName: vessel.name,
                            imoNumber: vessel.imo ?? prev.imoNumber,
                            flag: vessel.flag ?? prev.flag,
                            vesselType: vessel.vesselType ?? prev.vesselType,
                            grossTonnage: vessel.grossTonnage ?? prev.grossTonnage,
                          }));
                          const vesselAutoFilled = new Set<string>();
                          if (vessel.name) vesselAutoFilled.add("vesselName");
                          if (vessel.imo) vesselAutoFilled.add("imoNumber");
                          if (vessel.flag) vesselAutoFilled.add("flag");
                          if (vessel.vesselType) vesselAutoFilled.add("vesselType");
                          if (vessel.grossTonnage) vesselAutoFilled.add("grossTonnage");
                          setAutoFilledFields((prev) => new Set(Array.from(prev).concat(Array.from(vesselAutoFilled))));
                          populateFromVessel(vessel.id);
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={vesselPopulateLoading ? "Loading vessel data…" : "Choose vessel…"} />
                      </SelectTrigger>
                      <SelectContent>
                        {vessels.map((v) => (
                          <SelectItem key={v.id} value={String(v.id)}>{v.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label><FieldLabel field="vesselName">Vessel Name</FieldLabel></Label>
                    <Input value={form.vesselName ?? ""} onChange={(e) => set("vesselName", e.target.value)} placeholder="M/Y …" />
                  </div>
                  <div className="space-y-1">
                    <Label><FieldLabel field="imoNumber">IMO Number</FieldLabel></Label>
                    <Input value={form.imoNumber ?? ""} onChange={(e) => set("imoNumber", e.target.value)} placeholder="9999999" />
                  </div>
                  <div className="space-y-1">
                    <Label><FieldLabel field="flag">Flag State</FieldLabel></Label>
                    <Input value={form.flag ?? ""} onChange={(e) => set("flag", e.target.value)} placeholder="e.g. Cayman Islands" />
                  </div>
                  <div className="space-y-1">
                    <Label><FieldLabel field="grossTonnage">Gross Tonnage (GT)</FieldLabel></Label>
                    <Input type="number" value={form.grossTonnage || ""} onChange={(e) => set("grossTonnage", e.target.value === "" ? null : parseInt(e.target.value))} placeholder="e.g. 499" />
                  </div>
                  <div className="col-span-2 space-y-1">
                    <Label><FieldLabel field="vesselType">Vessel Type</FieldLabel></Label>
                    <div className="flex gap-2">
                      {["Motor", "Sailing"].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => set("vesselType", opt)}
                          className={`flex-1 py-2 px-3 rounded-lg border text-sm font-medium transition-all ${form.vesselType === opt ? "border-blue-500 bg-blue-500/15 text-blue-400" : "border-border bg-card text-muted-foreground hover:border-border/80"}`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Optional vessel fields toggle */}
                <button
                  type="button"
                  onClick={() => setShowVesselOptional((v) => !v)}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ChevronRight className={`w-3.5 h-3.5 transition-transform ${showVesselOptional ? "rotate-90" : ""}`} />
                  {showVesselOptional ? "Hide optional fields" : "Show optional fields (Official No., engine kW)"}
                </button>
                {showVesselOptional && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Official / Reg. No.</Label>
                      <Input value={form.officialNumber ?? ""} onChange={(e) => set("officialNumber", e.target.value)} placeholder="Optional" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Engine Power (kW)</Label>
                      <Input type="number" value={form.kilowatts || ""} onChange={(e) => set("kilowatts", e.target.value === "" ? null : parseInt(e.target.value))} />
                    </div>
                  </div>
                )}
              </div>

              {/* Service period */}
              <div className="border-t border-border pt-4 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">Service Period</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label><FieldLabel field="rankCapacity">Rank / Capacity</FieldLabel></Label>
                    <Input value={form.rankCapacity ?? ""} onChange={(e) => set("rankCapacity", e.target.value)} placeholder="e.g. Officer of the Watch" />
                  </div>
                  <div className="space-y-1" />
                  <div className="space-y-1">
                    <Label><FieldLabel field="serviceStartDate">Service Start</FieldLabel></Label>
                    <Input type="date" value={form.serviceStartDate ?? ""} onChange={(e) => set("serviceStartDate", e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label><FieldLabel field="serviceEndDate">Service End</FieldLabel></Label>
                    <Input type="date" value={form.serviceEndDate ?? ""} onChange={(e) => set("serviceEndDate", e.target.value)} />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── Step 1: Service Details ── */}
          {!isTemplateMode && step === 1 && (
            <div className="space-y-4">
              {/* Day counters */}
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">Time Onboard</p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={autoPopulate}
                  disabled={populateLoading || !form.vesselId || !form.serviceStartDate || !form.serviceEndDate}
                >
                  <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                  {populateLoading ? "Calculating…" : "Auto-fill from log"}
                </Button>
              </div>
              {!form.vesselId && (
                <p className="text-xs text-amber-400">Select a vessel and date range in the previous step to enable auto-fill.</p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs"><FieldLabel field="onboardServiceDays">Onboard Service Days</FieldLabel></Label>
                  <Input type="number" min="0" value={(() => { const v = form.onboardServiceDays as number; return (v != null && v !== 0) ? v : ""; })()} onChange={(e) => set("onboardServiceDays", e.target.value === "" ? null : parseInt(e.target.value))} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs"><FieldLabel field="actualSeaDays">Actual Sea Days (underway)</FieldLabel></Label>
                  <Input type="number" min="0" value={(() => { const v = form.actualSeaDays as number; return (v != null && v !== 0) ? v : ""; })()} onChange={(e) => set("actualSeaDays", e.target.value === "" ? null : parseInt(e.target.value))} />
                </div>
              </div>

              {/* Watchkeeping */}
              <div className="border-t border-border pt-4 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">Watchkeeping</p>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="watchkeeping"
                    checked={form.watchkeepingConfirmed ?? false}
                    onCheckedChange={(v) => set("watchkeepingConfirmed", v === true)}
                  />
                  <Label htmlFor="watchkeeping" className="text-sm">
                    <FieldLabel field="watchkeepingConfirmed">Bridge / Engine watchkeeping duties confirmed</FieldLabel>
                  </Label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2 space-y-1">
                    <Label>Area of Operation</Label>
                    <Input value={form.areaOfOperation ?? ""} onChange={(e) => set("areaOfOperation", e.target.value)} placeholder="e.g. Mediterranean, Atlantic, Worldwide" />
                  </div>
                  <div className="space-y-1">
                    <Label>Watchkeeping Hours per 24h</Label>
                    <Input type="number" min="0" max="24" step="0.5" value={form.watchkeepingHoursPerDay || ""} onChange={(e) => set("watchkeepingHoursPerDay", e.target.value === "" ? null : parseFloat(e.target.value))} placeholder="e.g. 4" />
                  </div>
                  <div className="space-y-1">
                    <Label>Voyage Type</Label>
                    <Select value={form.voyageType ?? "unlimited"} onValueChange={(v) => set("voyageType", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unlimited">Unlimited</SelectItem>
                        <SelectItem value="near_coastal">Near Coastal</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Watchkeeper Seniority (clause b)</Label>
                  <div className="flex gap-2">
                    {["Senior", "Junior"].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => set("watchkeeperSeniority", opt)}
                        className={`flex-1 py-2 px-3 rounded-lg border text-sm font-medium transition-all ${form.watchkeeperSeniority === opt ? "border-blue-500 bg-blue-500/15 text-blue-400" : "border-border bg-card text-muted-foreground hover:border-border/80"}`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground/60">Were you the senior or junior watchkeeping officer? (clause b)</p>
                </div>
              </div>

              {/* Optional service fields toggle */}
              <button
                type="button"
                onClick={() => setShowServiceOptional((v) => !v)}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                <ChevronRight className={`w-3.5 h-3.5 transition-transform ${showServiceOptional ? "rotate-90" : ""}`} />
                {showServiceOptional ? "Hide optional fields" : "Show optional fields (standby, yard, leave, refit, notes)"}
              </button>
              {showServiceOptional && (
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Standby Days</Label>
                      <Input type="number" min="0" value={(() => { const v = form.standbyDays as number; return (v != null && v !== 0) ? v : ""; })()} onChange={(e) => set("standbyDays", e.target.value === "" ? null : parseInt(e.target.value))} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Yard / Refit Days</Label>
                      <Input type="number" min="0" value={(() => { const v = form.yardDays as number; return (v != null && v !== 0) ? v : ""; })()} onChange={(e) => set("yardDays", e.target.value === "" ? null : parseInt(e.target.value))} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Leave of Absence Days</Label>
                      <Input type="number" min="0" value={(() => { const v = form.leaveOfAbsenceDays as number; return (v != null && v !== 0) ? v : ""; })()} onChange={(e) => set("leaveOfAbsenceDays", e.target.value === "" ? null : parseInt(e.target.value))} />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Doubled Watch Periods</Label>
                    <Input value={form.doubledWatchPeriods ?? ""} onChange={(e) => set("doubledWatchPeriods", e.target.value)} placeholder="e.g. Jan–Mar 2024" />
                    <p className="text-xs text-muted-foreground/60">Periods when bridge watches were doubled (clause b)</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Refit Period From</Label>
                      <Input type="date" value={form.refitPeriodFrom ?? ""} onChange={(e) => set("refitPeriodFrom", e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Refit Period To</Label>
                      <Input type="date" value={form.refitPeriodTo ?? ""} onChange={(e) => set("refitPeriodTo", e.target.value)} />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Additional Notes</Label>
                    <Textarea value={form.notes ?? ""} onChange={(e) => set("notes", e.target.value)} placeholder="e.g. crew member held OOW watch responsibility from 01 Jan 2025" rows={3} />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Step 2: Signatory ── */}
          {!isTemplateMode && step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2 space-y-1">
                  <Label>Signatory Full Name</Label>
                  <Input value={form.signatoryName ?? ""} onChange={(e) => set("signatoryName", e.target.value)} placeholder="Captain / Master name" />
                </div>
                <div className="space-y-1">
                  <Label>Rank / Title</Label>
                  <Input value={form.signatoryRank ?? ""} onChange={(e) => set("signatoryRank", e.target.value)} placeholder="e.g. Master, Captain" />
                </div>
                <div className="space-y-1">
                  <Label>Company Name</Label>
                  <Input value={form.companyName ?? ""} onChange={(e) => set("companyName", e.target.value)} placeholder="Management company" />
                </div>
                <div className="col-span-2 space-y-1">
                  <Label>Company Address</Label>
                  <Input value={form.companyAddress ?? ""} onChange={(e) => set("companyAddress", e.target.value)} placeholder="Registered address" />
                </div>
                <div className="col-span-2 space-y-1">
                  <Label>Company Contact (email / phone)</Label>
                  <Input value={form.companyContact ?? ""} onChange={(e) => set("companyContact", e.target.value)} placeholder="email@example.com" />
                </div>
                <div className="col-span-2 space-y-1">
                  <Label>Date of Issue</Label>
                  <Input type="date" value={form.issueDate ?? ""} onChange={(e) => set("issueDate", e.target.value)} />
                </div>
              </div>
            </div>
          )}

          {/* ── Review Step (last step) ── */}
          {step === STEPS.length - 1 && (
            <div className="space-y-4">
              <div className={`flex items-center gap-2 p-3 rounded-lg border ${DOC_TYPE_INFO[form.documentType as DocType]?.color ?? ""}`}>
                <FileCheck className="w-4 h-4 shrink-0" />
                <p className="text-sm font-medium">{DOC_TYPE_INFO[form.documentType as DocType]?.label} — {STATUS_INFO[form.status as DocStatus]?.label}</p>
              </div>

              {missingFields.length > 0 && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium">Missing required fields:</p>
                    <ul className="mt-1 list-disc list-inside space-y-0.5">
                      {missingFields.map((f) => <li key={f}>{f}</li>)}
                    </ul>
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-border/50 overflow-hidden text-sm">
                {[
                  ["Crew Name", form.crewFullName],
                  ["Date of Birth", form.dateOfBirth ? new Date(form.dateOfBirth).toLocaleDateString("en-GB") : ""],
                  ["Discharge Book No.", form.dischargeBookNumber],
                  ["Vessel", form.vesselName],
                  ["IMO", form.imoNumber],
                  ["Official No.", form.officialNumber],
                  ["Flag", form.flag],
                  ["Type / GT", form.vesselType && form.grossTonnage ? `${form.vesselType} — ${form.grossTonnage} GT` : form.vesselType || ""],
                  ["Rank", form.rankCapacity],
                  ["Service Period", form.serviceStartDate ? `${new Date(form.serviceStartDate).toLocaleDateString("en-GB")} – ${form.serviceEndDate ? new Date(form.serviceEndDate).toLocaleDateString("en-GB") : "ongoing"}` : ""],
                  ["Onboard Days", String(form.onboardServiceDays ?? 0)],
                  ["Sea Days", String(form.actualSeaDays ?? 0)],
                  ["Standby Days", String(form.standbyDays ?? 0)],
                  ["Yard Days", String(form.yardDays ?? 0)],
                  ["Watchkeeping", form.watchkeepingConfirmed ? "Confirmed" : "Not confirmed"],
                  ...(form.documentType === "mca" ? [
                    ["Area of Operation", form.areaOfOperation],
                    ["Watchkeeping Hrs/24h", form.watchkeepingHoursPerDay ? String(form.watchkeepingHoursPerDay) : ""],
                    ["Voyage Type", form.voyageType === "near_coastal" ? "Near Coastal" : form.voyageType ? "Unlimited" : ""],
                  ] : []),
                  ["Signatory", form.signatoryName ? `${form.signatoryName} — ${form.signatoryRank ?? ""}` : ""],
                  ["Company", form.companyName],
                  ["Issue Date", form.issueDate ? new Date(form.issueDate).toLocaleDateString("en-GB") : ""],
                ]
                  .filter(([, v]) => v)
                  .map(([label, value], i) => (
                    <div key={label} className={`flex ${i % 2 === 0 ? "bg-muted/30" : ""} px-3 py-2`}>
                      <span className="w-36 text-muted-foreground shrink-0">{label}</span>
                      <span className="text-foreground">{value}</span>
                    </div>
                  ))}
              </div>

              <p className="text-xs text-muted-foreground">
                {isTemplateMode
                  ? "The filled PDF will be generated from your uploaded template. It must be signed by the Master or Company Representative before submission."
                  : "The exported .docx file includes a signatory block and stamp area. It must be signed by the Master or Company Representative before submission."}
              </p>
            </div>
          )}

          {/* Navigation */}
          <div className="flex items-center justify-between pt-4 border-t border-border mt-2">
            <Button variant="outline" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
              <ChevronLeft className="w-4 h-4 mr-1" />
              Back
            </Button>
            <div className="flex gap-2">
              {step < STEPS.length - 1 ? (
                <Button
                  className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white"
                  onClick={() => {
                    const nextStep = step + 1;
                    setStep(nextStep);
                    if (STEPS[nextStep] === "Service Details" && form.vesselId && form.serviceStartDate && form.serviceEndDate) {
                      autoPopulate();
                    }
                  }}
                >
                  Next
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              ) : (
                <>
                  <Button variant="outline" onClick={handleSave} disabled={createMutation.isPending || updateMutation.isPending}>
                    Save Draft
                  </Button>
                  {isTemplateMode ? (
                    <Button
                      className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white"
                      onClick={saveAndDownloadPdf}
                      disabled={createMutation.isPending || updateMutation.isPending}
                    >
                      <FileDown className="w-4 h-4 mr-2" />
                      Save & Download PDF
                    </Button>
                  ) : (
                    <Button
                      className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white"
                      onClick={saveAndDownload}
                      disabled={createMutation.isPending || updateMutation.isPending}
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Save & Download
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
