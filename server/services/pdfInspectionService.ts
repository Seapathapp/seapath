import { PDFDocument, PDFName, PDFDict, PDFString, PDFArray, PDFRef, PDFHexString } from "pdf-lib";
import fs from "fs";

// ── AcroForm field schema ───────────────────────────────────────────────────

export interface AcroFormField {
  name: string;           // raw PDF AcroForm field name (fully-qualified)
  type: string;           // 'text' | 'checkbox' | 'radio' | 'dropdown' | 'signature' | 'unknown'
  mappedKey: string | null; // SeaPath internal key (null = unmapped)
}

export interface PdfFieldSchema {
  pdfType: "fillable" | "flat";
  fields: AcroFormField[];
}

// ── Auto-mapping heuristics ─────────────────────────────────────────────────

const AUTO_MAP_RULES: Array<{ patterns: RegExp[]; key: string }> = [
  { patterns: [/crew.?name|full.?name|seafarer.?name|name.?crew|\bname\[0\]/i], key: "crew_full_name" },
  { patterns: [/date.?of.?birth|dob|birth.?date|\bdob\[/i], key: "date_of_birth" },
  { patterns: [/discharge.?book|seafarer.?no|cdc.?no|mrn|\bcoc.?no\b|nautilusssrb|nautilusrb|srb\[/i], key: "discharge_book_no" },
  { patterns: [/vessel.?name|ship.?name|yacht.?name|name.?of.?vessel/i], key: "vessel_name" },
  { patterns: [/imo.?no|imo.?number/i], key: "imo_number" },
  { patterns: [/official.?no|official.?number|reg.?no|registration|officialnu/i], key: "official_number" },
  { patterns: [/^flag$|flag.?state/i], key: "flag" },
  { patterns: [/vessel.?type|ship.?type|type.?of.?vessel/i], key: "vessel_type" },
  { patterns: [/gross.?tonnage|\bgt\b|grt/i], key: "gross_tonnage" },
  { patterns: [/kilowatt|engine.?power|\bkw\b|propulsion.?power/i], key: "kilowatts" },
  { patterns: [/service.?start|service.?from|date.?joined|sign.?on|embark|\bstart.?date\b|\bfrom\[0\]|^from$/i], key: "service_start" },
  { patterns: [/service.?end|service.?to|date.?left|sign.?off|disembark|\bend.?date\b|^to$/i], key: "service_end" },
  { patterns: [/\brank\b|capacity|\brole\b|position.?in.?company|designation|duties\[/i], key: "rank_capacity" },
  { patterns: [/onboard.?days|total.?service.?days|service.?days|totaldays\[0\]/i], key: "onboard_service_days" },
  { patterns: [/sea.?days|underway.?days|actual.?sea/i], key: "actual_sea_days" },
  { patterns: [/standby.?days|stand.?by.?service/i], key: "standby_days" },
  { patterns: [/yard.?days|refit.?days|shipyard/i], key: "yard_days" },
  { patterns: [/leave.?of.?absence|leave.?days|absence.?days|\bloa\b/i], key: "leave_days" },
  { patterns: [/area.?of.?operation|trading.?area|areas.?cruised/i], key: "area_of_operation" },
  { patterns: [/watch.?keeping.?hours|watch.?hours|hours.?on.?watch/i], key: "watchkeeping_hours" },
  { patterns: [/watch.?keeping.?dates?|doubled.?watch|watch.?periods/i], key: "doubled_watch_periods" },
  { patterns: [/voyage.?type|trading|unlimited.?or.?co.?stal/i], key: "voyage_type" },
  { patterns: [/refit.?(from|start)/i], key: "refit_period_from" },
  { patterns: [/refit.?(to|end)/i], key: "refit_period_to" },
  { patterns: [/masters?.?name|signatory.?name|captain.?name|signature.?of.?master/i], key: "signatory_name" },
  { patterns: [/master.?rank|signatory.?rank/i], key: "signatory_rank" },
  { patterns: [/company.?name|management.?company|shipowner\[/i], key: "company_name" },
  { patterns: [/company.?address.*\b1\b|contact.?details.*\b1\b/i], key: "company_address_1" },
  { patterns: [/company.?address.*\b2\b|contact.?details.*\b2\b/i], key: "company_address_2" },
  { patterns: [/company.?address.*\b3\b|contact.?details.*\b3\b/i], key: "company_address_3" },
  { patterns: [/company.?address(?!.*\d)|\baddress\b(?!.*\d)|adress\[/i], key: "company_address" },
  { patterns: [/^phone.?number$|\bphone\b(?!.*\[)/i], key: "company_contact" },
  { patterns: [/company.?contact|company.?email|\bemail\[0\]|\btel\b|phone\[/i], key: "company_contact" },
  { patterns: [/leave.?of.?absence.*yes.*no|leave.*yes.*no/i], key: "leave_yes_no" },
  { patterns: [/^leave.?dates?$|leave.*date.?range/i], key: "leave_dates" },
  { patterns: [/maintenance.*yes.*no|carried.?out.?maintenance/i], key: "maintenance_yes_no" },
  { patterns: [/issue.?date|date.?of.?issue|signed.?date/i], key: "issue_date" },
  { patterns: [/place.?of.?issue|port.?of.?issue/i], key: "place_of_issue" },
  { patterns: [/^notes$|^remarks$|^comments$/i], key: "notes" },
];

function autoMapFieldName(rawName: string): string | null {
  // Use the last segment of a dotted path for matching (e.g. "Org[0].#sub[0].Name[0]" → "Name[0]")
  const shortName = rawName.split(".").pop() ?? rawName;
  for (const rule of AUTO_MAP_RULES) {
    for (const pattern of rule.patterns) {
      if (pattern.test(rawName) || pattern.test(shortName)) return rule.key;
    }
  }
  return null;
}

// ── Decode PDF string value (handles both literal and hex strings) ──────────

function decodePdfString(obj: unknown): string | null {
  if (obj instanceof PDFString) return obj.decodeText();
  if (obj instanceof PDFHexString) return obj.decodeText();
  if (obj && typeof (obj as any).toString === "function") {
    const s = (obj as any).toString();
    // Strip surrounding parens from literal strings
    if (s.startsWith("(") && s.endsWith(")")) return s.slice(1, -1);
    return s;
  }
  return null;
}

// ── Build fully-qualified field name from widget + parent chain ─────────────

function buildFullName(
  widgetDict: PDFDict,
  context: PDFDocument["context"]
): string {
  const parts: string[] = [];
  let current: PDFDict | undefined = widgetDict;

  while (current) {
    const t = current.get(PDFName.of("T"));
    if (t) {
      const seg = decodePdfString(t);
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

// ── Walk ALL indirect objects to find Widget annotations ────────────────────

function collectAllWidgets(
  pdfDoc: PDFDocument
): Array<{ name: string; type: string }> {
  const context = pdfDoc.context;
  const seen = new Set<string>();
  const results: Array<{ name: string; type: string }> = [];

  for (const [, obj] of context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFDict)) continue;

    const subtype = obj.get(PDFName.of("Subtype"));
    const hasT = obj.has(PDFName.of("T"));
    const hasFt = obj.has(PDFName.of("FT"));

    // Must be a Widget annotation or a field node (has /T)
    if (!hasT && !hasFt) continue;

    // Skip non-terminal nodes (those that ONLY have /Kids — they are group containers)
    const hasKids = obj.has(PDFName.of("Kids"));
    const hasFtOnThis = obj.has(PDFName.of("FT"));
    const subtypeVal = subtype ? (decodePdfString(subtype) ?? subtype.toString()) : "";

    // If it has kids but no FT and no Widget subtype it is just a container — skip
    if (hasKids && !hasFtOnThis && subtypeVal !== "/Widget") continue;

    // Determine field type
    const ft = obj.get(PDFName.of("FT"));
    let type = "text";
    if (ft) {
      const ftStr = ft.toString();
      if (ftStr === "/Tx") type = "text";
      else if (ftStr === "/Btn") {
        const ff = obj.get(PDFName.of("Ff"));
        const ffNum = ff ? parseInt(ff.toString(), 10) : 0;
        type = (ffNum & (1 << 15)) ? "radio" : "checkbox";
      } else if (ftStr === "/Ch") type = "dropdown";
      else if (ftStr === "/Sig") type = "signature";
    }

    // Build fully-qualified name
    let fullName: string;
    try {
      fullName = buildFullName(obj, context);
    } catch {
      const t = obj.get(PDFName.of("T"));
      fullName = t ? (decodePdfString(t) ?? "") : "";
    }

    if (!fullName || seen.has(fullName)) continue;
    seen.add(fullName);

    results.push({ name: fullName, type });
  }

  return results;
}

// ── Main inspection function ────────────────────────────────────────────────

export async function inspectPdf(filePath: string): Promise<PdfFieldSchema> {
  const bytes = fs.readFileSync(filePath);

  let pdfDoc: PDFDocument;
  try {
    pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  } catch {
    return { pdfType: "flat", fields: [] };
  }

  // Collect all widgets by walking every indirect object
  let widgets: Array<{ name: string; type: string }> = [];
  try {
    widgets = collectAllWidgets(pdfDoc);
  } catch {
    // Fall back to the simple form.getFields() approach
    try {
      const form = pdfDoc.getForm();
      const raw = form.getFields();
      widgets = raw.map((f) => {
        const ctor = f.constructor.name;
        let type = "text";
        if (ctor.includes("CheckBox")) type = "checkbox";
        else if (ctor.includes("RadioGroup")) type = "radio";
        else if (ctor.includes("Dropdown") || ctor.includes("OptionList")) type = "dropdown";
        else if (ctor.includes("Signature")) type = "signature";
        return { name: f.getName(), type };
      });
    } catch {
      return { pdfType: "flat", fields: [] };
    }
  }

  if (widgets.length === 0) {
    return { pdfType: "flat", fields: [] };
  }

  const fields: AcroFormField[] = widgets.map(({ name, type }) => ({
    name,
    type,
    mappedKey: autoMapFieldName(name),
  }));

  return { pdfType: "fillable", fields };
}
