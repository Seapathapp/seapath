import { PDFDocument, StandardFonts, rgb, PDFFont, PDFName, PDFDict, PDFString, PDFHexString, PDFArray, LineCapStyle } from "pdf-lib";
import fs from "fs";
import type { SeaServiceDocument } from "../../shared/schema";
import type { PdfTemplateField } from "../../shared/schema";

// ── Field key → document value mapping ─────────────────────────────────────

function formatDate(d: string | null | undefined): string {
  if (!d) return "";
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}`;
}

export const KNOWN_FIELD_KEYS: { key: string; label: string }[] = [
  { key: "crew_full_name", label: "Crew Full Name" },
  { key: "date_of_birth", label: "Date of Birth" },
  { key: "discharge_book_no", label: "Discharge Book / Seafarer No." },
  { key: "vessel_name", label: "Vessel Name" },
  { key: "imo_number", label: "IMO Number" },
  { key: "official_number", label: "Official / Reg. Number" },
  { key: "flag", label: "Flag State" },
  { key: "vessel_type", label: "Vessel Type" },
  { key: "gross_tonnage", label: "Gross Tonnage (GT)" },
  { key: "kilowatts", label: "Engine Power (kW)" },
  { key: "service_start", label: "Service Start Date" },
  { key: "service_end", label: "Service End Date" },
  { key: "rank_capacity", label: "Rank / Capacity" },
  { key: "onboard_service_days", label: "Onboard Service Days" },
  { key: "actual_sea_days", label: "Actual Sea Days (underway)" },
  { key: "standby_days", label: "Standby Days" },
  { key: "yard_days", label: "Yard / Refit Days" },
  { key: "leave_days", label: "Leave of Absence Days" },
  { key: "leave_yes_no", label: "Leave of Absence (YES/NO)" },
  { key: "area_of_operation", label: "Area of Operation" },
  { key: "watchkeeping_hours", label: "Watchkeeping Hours / 24h" },
  { key: "doubled_watch_periods", label: "Doubled Watch Periods" },
  { key: "voyage_type", label: "Voyage Type" },
  { key: "seniority_role", label: "Watchkeeper Seniority (Senior/Junior)" },
  { key: "refit_period_from", label: "Refit Period From" },
  { key: "refit_period_to", label: "Refit Period To" },
  { key: "signatory_name", label: "Master / Signatory Name" },
  { key: "signatory_rank", label: "Signatory Rank" },
  { key: "company_name", label: "Company Name" },
  { key: "company_address", label: "Company Address" },
  { key: "company_address_1", label: "Company Address Line 1" },
  { key: "company_address_2", label: "Company Address Line 2" },
  { key: "company_address_3", label: "Company Address Line 3" },
  { key: "company_contact", label: "Company Contact" },
  { key: "issue_date", label: "Date of Issue" },
  { key: "place_of_issue", label: "Place of Issue" },
  { key: "notes", label: "Additional Notes" },
  { key: "leave_dates", label: "Leave Dates (date range)" },
  { key: "maintenance_yes_no", label: "Carried out Maintenance (YES/NO)" },
];

export function extractFieldValue(
  doc: SeaServiceDocument,
  fieldKey: string,
  formatRule: string | null | undefined
): string {
  let raw = "";

  switch (fieldKey) {
    case "crew_full_name":      raw = doc.crewFullName ?? ""; break;
    case "date_of_birth":       raw = formatDate(doc.dateOfBirth); break;
    case "discharge_book_no":   raw = doc.dischargeBookNumber ?? ""; break;
    case "vessel_name":         raw = doc.vesselName ?? ""; break;
    case "imo_number":          raw = doc.imoNumber ?? ""; break;
    case "official_number":     raw = doc.officialNumber ?? ""; break;
    case "flag":                raw = doc.flag ?? ""; break;
    case "vessel_type":         raw = doc.vesselType ?? ""; break;
    case "gross_tonnage":       raw = doc.grossTonnage ? String(doc.grossTonnage) : ""; break;
    case "kilowatts":           raw = doc.kilowatts ? String(doc.kilowatts) : ""; break;
    case "service_start":       raw = formatDate(doc.serviceStartDate); break;
    case "service_end":         raw = formatDate(doc.serviceEndDate); break;
    case "rank_capacity":       raw = doc.rankCapacity ?? ""; break;
    case "onboard_service_days": raw = doc.onboardServiceDays ? String(doc.onboardServiceDays) : ""; break;
    case "actual_sea_days":     raw = doc.actualSeaDays ? String(doc.actualSeaDays) : ""; break;
    case "standby_days":        raw = doc.standbyDays ? String(doc.standbyDays) : ""; break;
    case "yard_days":           raw = doc.yardDays ? String(doc.yardDays) : ""; break;
    case "leave_days":          raw = doc.leaveOfAbsenceDays ? String(doc.leaveOfAbsenceDays) : ""; break;
    case "leave_yes_no":        raw = (doc.leaveOfAbsenceDays != null && doc.leaveOfAbsenceDays > 0) ? "YES" : "NO"; break;
    case "area_of_operation":   raw = doc.areaOfOperation ?? ""; break;
    case "watchkeeping_hours":  raw = doc.watchkeepingHoursPerDay ? String(doc.watchkeepingHoursPerDay) : ""; break;
    case "doubled_watch_periods": raw = doc.doubledWatchPeriods ?? ""; break;
    case "voyage_type":         raw = doc.voyageType ?? ""; break;
    case "seniority_role":      raw = doc.watchkeeperSeniority ?? ""; break;
    case "refit_period_from":   raw = formatDate(doc.refitPeriodFrom); break;
    case "refit_period_to":     raw = formatDate(doc.refitPeriodTo); break;
    case "signatory_name":      raw = doc.signatoryName ?? ""; break;
    case "signatory_rank":      raw = doc.signatoryRank ?? ""; break;
    case "company_name":        raw = doc.companyName ?? ""; break;
    case "company_address":     raw = doc.companyAddress ?? ""; break;
    case "company_address_1": {
      const lines = (doc.companyAddress ?? "").split("\n");
      raw = lines[0] ?? "";
      break;
    }
    case "company_address_2": {
      const lines = (doc.companyAddress ?? "").split("\n");
      raw = lines[1] ?? "";
      break;
    }
    case "company_address_3": {
      const lines = (doc.companyAddress ?? "").split("\n");
      raw = lines[2] ?? "";
      break;
    }
    case "company_contact":     raw = doc.companyContact ?? ""; break;
    case "issue_date":          raw = formatDate(doc.issueDate); break;
    case "place_of_issue":      raw = doc.placeOfIssue ?? ""; break;
    case "notes":               raw = doc.notes ?? ""; break;
    case "leave_dates":         raw = doc.leaveDates ?? ""; break;
    case "maintenance_yes_no":  raw = doc.maintenanceYesNo ? doc.maintenanceYesNo.toUpperCase() : "NO"; break;
    default: raw = "";
  }

  // Apply format rules
  if (!raw) return raw;
  switch (formatRule) {
    case "uppercase": return raw.toUpperCase();
    case "integer":   return String(parseInt(raw) || 0);
    case "date_dmy":  {
      // If already in DD/MM/YYYY format, return as-is
      if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) return raw;
      // Try to parse YYYY-MM-DD
      const [y, m, d] = raw.split("-");
      return y && m && d ? `${d}/${m}/${y}` : raw;
    }
    default: return raw.toUpperCase();
  }
}

// ── Text wrapping helper ────────────────────────────────────────────────────

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  if (!text) return [""];
  const lines: string[] = [];
  const paragraphs = text.split("\n");
  for (const paragraph of paragraphs) {
    const words = paragraph.split(" ");
    let currentLine = "";
    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      const width = font.widthOfTextAtSize(testLine, fontSize);
      if (width > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) lines.push(currentLine);
  }
  return lines.length > 0 ? lines : [""];
}

// ── Main overlay engine ─────────────────────────────────────────────────────

export async function generateOverlaidPdf(
  templateFilePath: string,
  fields: PdfTemplateField[],
  doc: SeaServiceDocument
): Promise<Buffer> {
  const pdfBytes = fs.readFileSync(templateFilePath);
  const pdfDoc = await PDFDocument.load(pdfBytes);

  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pages = pdfDoc.getPages();

  for (const field of fields) {
    const pageIndex = (field.page ?? 1) - 1;
    if (pageIndex < 0 || pageIndex >= pages.length) continue;

    const page = pages[pageIndex];
    const { height: pageHeight } = page.getSize();

    const value = extractFieldValue(doc, field.fieldKey, field.formatRule);
    if (!value) continue;

    const fontSize = field.fontSize ?? 10;
    const font = helvetica;
    const maxWidth = field.maxWidth ?? 500;

    if (field.multiline) {
      const lines = wrapText(value, font, fontSize, maxWidth);
      const lineHeight = fontSize * 1.3;
      lines.forEach((line, i) => {
        let drawX = field.x;
        const lineWidth = font.widthOfTextAtSize(line, fontSize);
        if (field.alignment === "center") drawX = field.x + (maxWidth - lineWidth) / 2;
        if (field.alignment === "right") drawX = field.x + maxWidth - lineWidth;
        page.drawText(line, {
          x: drawX,
          y: field.y - i * lineHeight,
          size: fontSize,
          font,
          color: rgb(0, 0, 0),
        });
      });
    } else {
      let drawX = field.x;
      const textWidth = font.widthOfTextAtSize(value, fontSize);
      if (field.alignment === "center") drawX = field.x + (maxWidth - textWidth) / 2;
      if (field.alignment === "right") drawX = field.x + maxWidth - textWidth;
      // Clamp to page width
      const displayValue = textWidth > maxWidth
        ? value.substring(0, Math.floor(value.length * maxWidth / textWidth) - 1)
        : value;
      page.drawText(displayValue, {
        x: drawX,
        y: field.y,
        size: fontSize,
        font,
        color: rgb(0, 0, 0),
      });
    }
  }

  const filledBytes = await pdfDoc.save();
  return Buffer.from(filledBytes);
}

// ── Helpers for raw widget manipulation ─────────────────────────────────────

function decodePdfStr(obj: unknown): string | null {
  if (obj instanceof PDFString) return obj.decodeText();
  if (obj instanceof PDFHexString) return obj.decodeText();
  if (obj && typeof (obj as any).toString === "function") {
    const s = (obj as any).toString();
    if (s.startsWith("(") && s.endsWith(")")) return s.slice(1, -1);
    return s;
  }
  return null;
}

function buildWidgetFullName(
  widgetDict: PDFDict,
  context: PDFDocument["context"]
): string {
  const parts: string[] = [];
  let current: PDFDict | undefined = widgetDict;
  const visited = new Set<PDFDict>();

  while (current && !visited.has(current)) {
    visited.add(current);
    const t = current.get(PDFName.of("T"));
    if (t) {
      const seg = decodePdfStr(t);
      if (seg) parts.unshift(seg);
    }
    const parentRef = current.get(PDFName.of("Parent"));
    if (!parentRef) break;
    try {
      current = context.lookupMaybe(parentRef, PDFDict) ?? undefined;
    } catch {
      break;
    }
  }

  return parts.join(".");
}

// ── Radio group widget rects for MCA PDF ───────────────────────────────────
// Coordinates discovered by PDF inspection (page 0, bottom-left origin):
//   Kid[0] "Unlimited" : [354.349, 377.274, 430.788, 384.118]  AP states: /0 /Off
//   Kid[1] "Coastal"   : [416.585, 376.446, 493.023, 383.821]  AP states: /1 /Off
//   Kid[2] "Junior"    : [188.597, 285.367, 217.753, 291.679]  AP states: /2 /Off
//   Kid[3] "Senior"    : [151.44,  285.867, 180.596, 292.179]  AP states: /3 /Off

const MCA_RADIO_KIDS = [
  { state: "0", rect: [354.349, 377.274, 430.788, 384.118] as const },  // Unlimited
  { state: "1", rect: [416.585, 376.446, 493.023, 383.821] as const },  // Coastal
  { state: "2", rect: [188.597, 285.367, 217.753, 291.679] as const },  // Junior
  { state: "3", rect: [151.44,  285.867, 180.596, 292.179] as const },  // Senior
];

// ── AcroForm fill (for fillable PDFs) ──────────────────────────────────────
// Uses two strategies:
//  1. Standard pdf-lib form.getTextField() — works for flat AcroForms
//  2. Raw widget enumeration — works for hierarchical / tree-structured forms

export async function generateAcroformFilledPdf(
  templateFilePath: string,
  fieldSchema: Array<{ name: string; type: string; mappedKey: string | null }>,
  doc: SeaServiceDocument
): Promise<Buffer> {
  const pdfBytes = fs.readFileSync(templateFilePath);
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const form = pdfDoc.getForm();
  const context = pdfDoc.context;

  // Build a name→value map from the schema + document — skip radio fields (handled separately)
  const fillMap = new Map<string, string>(); // fieldName → stringValue
  for (const schemaField of fieldSchema) {
    if (!schemaField.mappedKey) continue;
    if (schemaField.type === "radio") continue; // handled via radio logic below
    let value = extractFieldValue(doc, schemaField.mappedKey, null);
    // Uppercase all text values for consistency with official document formatting
    if (value) value = value.toUpperCase();
    if (value) fillMap.set(schemaField.name, value);
  }
  // Strategy 1: standard pdf-lib form lookup (works for flat AcroForms)
  const filledViaFormApi = new Set<string>();
  for (const [fieldName, value] of fillMap) {
    const schemaEntry = fieldSchema.find((f) => f.name === fieldName);
    const fType = schemaEntry?.type ?? "text";
    try {
      if (fType === "checkbox") {
        const cb = form.getCheckBox(fieldName);
        const truthy = ["yes", "true", "1", "confirmed"].includes(value.toLowerCase());
        if (truthy) cb.check(); else cb.uncheck();
        filledViaFormApi.add(fieldName);
      } else if (fType !== "signature") {
        const tf = form.getTextField(fieldName);
        tf.setText(value);
        tf.setFontSize(8);
        filledViaFormApi.add(fieldName);
      }
    } catch {
      // Will be handled by Strategy 2
    }
  }

  // Strategy 2: raw widget traversal — for hierarchical / tree-structured forms
  // Walk every indirect object; if it's a Widget with a /T that matches our map,
  // set /V directly on that dict.
  const remaining = new Map(
    [...fillMap.entries()].filter(([k]) => !filledViaFormApi.has(k))
  );

  if (remaining.size > 0) {
    for (const [, obj] of context.enumerateIndirectObjects()) {
      if (!(obj instanceof PDFDict)) continue;
      if (!obj.has(PDFName.of("T")) && !obj.has(PDFName.of("FT"))) continue;

      // Skip container nodes that have Kids but no FT themselves
      if (obj.has(PDFName.of("Kids")) && !obj.has(PDFName.of("FT"))) continue;

      let fullName: string;
      try {
        fullName = buildWidgetFullName(obj, context);
      } catch {
        continue;
      }

      const value = remaining.get(fullName);
      if (value === undefined || value === null) continue;

      // Set /V on this widget dict directly
      try {
        obj.set(PDFName.of("V"), PDFString.of(String(value)));
        // Clear /AP (appearance stream) so readers regenerate it
        obj.delete(PDFName.of("AP"));
      } catch {
        // Skip unwritable objects
      }
    }

    // Mark NeedAppearances so PDF readers regenerate field appearances
    try {
      const rawRoot = context.lookup(context.trailerInfo.Root);
      if (rawRoot instanceof PDFDict) {
        const acroForm = rawRoot.lookupMaybe(PDFName.of("AcroForm"), PDFDict);
        if (acroForm) {
          acroForm.set(PDFName.of("NeedAppearances"), context.obj(true));
        }
      }
    } catch {
      // Best-effort
    }
  }

  // ── Radio group handling ─────────────────────────────────────────────────
  // The MCA PDF "Unlimited or Costal?" group has 4 kids:
  //   Kid[0]/state "0" → Unlimited (voyage_type)
  //   Kid[1]/state "1" → Coastal   (voyage_type)
  //   Kid[2]/state "2" → Junior    (seniority_role)
  //   Kid[3]/state "3" → Senior    (seniority_role)
  // Both voyage_type and seniority_role live in the SAME parent group.
  // We set each kid's /AS directly so both selections are independent.

  const voyageValue = extractFieldValue(doc, "voyage_type", null).toLowerCase();
  const seniorityValue = extractFieldValue(doc, "seniority_role", null);

  // Walk once to find the "Unlimited or Costal?" parent group
  for (const [, obj] of context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFDict)) continue;
    const t = obj.get(PDFName.of("T"));
    if (!t) continue;
    const name = decodePdfStr(t);
    if (name !== "Unlimited or Costal?") continue;

    // Set parent /V to the voyage_type selection (the field's own semantic)
    if (voyageValue) {
      const isUnlimited = voyageValue === "unlimited";
      try {
        obj.set(PDFName.of("V"), PDFName.of(isUnlimited ? "0" : "1"));
      } catch { /* best-effort */ }
    }

    // Walk all 4 kids and set /AS for each independently
    const kids = obj.get(PDFName.of("Kids"));
    if (kids instanceof PDFArray) {
      for (let i = 0; i < Math.min(kids.size(), MCA_RADIO_KIDS.length); i++) {
        const kidRef = kids.get(i);
        try {
          const kidDict = context.lookup(kidRef, PDFDict);
          let selected = false;
          if (i === 0) selected = voyageValue === "unlimited";
          else if (i === 1) selected = voyageValue !== "" && voyageValue !== "unlimited";
          else if (i === 2) selected = seniorityValue.toLowerCase() === "junior";
          else if (i === 3) selected = seniorityValue.toLowerCase() === "senior";
          kidDict.set(PDFName.of("AS"), PDFName.of(selected ? MCA_RADIO_KIDS[i].state : "Off"));
        } catch { /* skip */ }
      }
    }
    break;
  }

  // ── Draw strikethroughs (page 0) ────────────────────────────────────────
  // voyage_type: strike through the unselected Unlimited/Coastal option
  if (voyageValue) {
    try {
      const page = pdfDoc.getPage(0);
      const isUnlimited = voyageValue === "unlimited";
      const loser = isUnlimited ? MCA_RADIO_KIDS[1] : MCA_RADIO_KIDS[0];
      const [x1, y1, x2, y2] = loser.rect;
      page.drawLine({
        start: { x: x1, y: (y1 + y2) / 2 },
        end:   { x: x2, y: (y1 + y2) / 2 },
        thickness: 0.8,
        color: rgb(0, 0, 0),
        lineCap: LineCapStyle.Round,
      });
    } catch { /* best-effort */ }
  }

  // seniority_role: strike through the unselected Senior/Junior option
  if (seniorityValue) {
    try {
      const page = pdfDoc.getPage(0);
      const isSenior = seniorityValue.toLowerCase() === "senior";
      // Senior = Kid[3], Junior = Kid[2]; strike the loser
      const loser = isSenior ? MCA_RADIO_KIDS[2] : MCA_RADIO_KIDS[3];
      const [x1, y1, x2, y2] = loser.rect;
      page.drawLine({
        start: { x: x1, y: (y1 + y2) / 2 },
        end:   { x: x2, y: (y1 + y2) / 2 },
        thickness: 0.8,
        color: rgb(0, 0, 0),
        lineCap: LineCapStyle.Round,
      });
    } catch { /* best-effort */ }
  }

  // ── Hybrid overlay: stamp fields that have no AcroForm widget in this template ─
  // These coordinates are calibrated to the MCA Appendix 1B (MCA 5) form layout.
  // Page 0 is A4 (595 × 841 pts), y=0 is bottom of page.
  try {
    const page0 = pdfDoc.getPage(0);
    const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const overlayColor = rgb(0, 0, 0);
    const overlaySize = 8;

    // Rank / Capacity — sits between "Discharge Book" (y≈549–557) and
    // "Name of Vessel" (y≈502–511). Estimated row at y≈536.
    const rankValue = extractFieldValue(doc, "rank_capacity", null);
    if (rankValue) {
      page0.drawText(rankValue.toUpperCase(), {
        x: 276, y: 536, size: overlaySize, font: helvetica, color: overlayColor,
      });
    }

  } catch { /* best-effort — don't fail the whole PDF for overlay extras */ }

  // Flatten only if the form API was the sole method used
  // (Flattening a hierarchical form can corrupt it, so skip flatten for those)
  if (remaining.size === 0) {
    try { form.flatten(); } catch { /* ignore */ }
  }

  const filledBytes = await pdfDoc.save({ updateFieldAppearances: remaining.size > 0 });
  return Buffer.from(filledBytes);
}

// ── Validate required fields ────────────────────────────────────────────────

export function validateRequiredFields(
  fields: PdfTemplateField[],
  doc: SeaServiceDocument
): string[] {
  const missing: string[] = [];
  for (const field of fields) {
    const value = extractFieldValue(doc, field.fieldKey, field.formatRule);
    if (!value) {
      const label = KNOWN_FIELD_KEYS.find(k => k.key === field.fieldKey)?.label ?? field.fieldKey;
      missing.push(label);
    }
  }
  return missing;
}
