import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
  UnderlineType,
} from "docx";
import type { SeaServiceDocument } from "@shared/schema";

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmt(val: string | number | null | undefined, fallback = "—"): string {
  if (val === null || val === undefined || val === "") return fallback;
  return String(val);
}

function fmtDate(val: string | null | undefined): string {
  if (!val) return "—";
  try {
    return new Date(val).toLocaleDateString("en-GB", {
      day: "2-digit", month: "long", year: "numeric",
    });
  } catch {
    return val;
  }
}

function spacer(after = 200): Paragraph {
  return new Paragraph({ spacing: { after }, children: [new TextRun("")] });
}

function p(text: string, opts: { bold?: boolean; size?: number; center?: boolean; after?: number; italic?: boolean } = {}): Paragraph {
  return new Paragraph({
    alignment: opts.center ? AlignmentType.CENTER : undefined,
    spacing: { after: opts.after ?? 120 },
    children: [new TextRun({
      text,
      bold: opts.bold,
      size: opts.size ?? 20,
      italics: opts.italic,
      font: "Arial",
    })],
  });
}

function partHeading(text: string): Paragraph {
  return new Paragraph({
    spacing: { before: 200, after: 120 },
    children: [new TextRun({
      text,
      bold: true,
      size: 22,
      font: "Arial",
      underline: { type: UnderlineType.SINGLE },
    })],
  });
}

function fieldLine(label: string, value: string): Paragraph {
  return new Paragraph({
    spacing: { after: 100 },
    children: [
      new TextRun({ text: `${label}  `, bold: true, size: 20, font: "Arial" }),
      new TextRun({ text: value || "_________________________________________________", size: 20, font: "Arial" }),
    ],
  });
}

function noBoderCell(text: string, width: number, opts: { bold?: boolean } = {}): TableCell {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    borders: {
      top: { style: BorderStyle.NONE },
      bottom: { style: BorderStyle.NONE },
      left: { style: BorderStyle.NONE },
      right: { style: BorderStyle.NONE },
    },
    margins: { top: 60, bottom: 60, left: 0, right: 60 },
    children: [new Paragraph({
      children: [new TextRun({ text, bold: opts.bold, size: 20, font: "Arial" })],
    })],
  });
}

function twoColRow(leftLabel: string, leftVal: string, rightLabel: string, rightVal: string): TableRow {
  return new TableRow({
    children: [
      noBoderCell(`${leftLabel}  ${leftVal || "_______________________________"}`, 5000),
      noBoderCell(`${rightLabel}  ${rightVal || "_______________________________"}`, 5000),
    ],
  });
}

function twoColTable(...rows: Array<[string, string, string, string]>): Table {
  return new Table({
    width: { size: 10000, type: WidthType.DXA },
    borders: {
      top: { style: BorderStyle.NONE },
      bottom: { style: BorderStyle.NONE },
      left: { style: BorderStyle.NONE },
      right: { style: BorderStyle.NONE },
    },
    rows: rows.map(([ll, lv, rl, rv]) => twoColRow(ll, lv, rl, rv)),
  });
}

function footnote(text: string): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 400, after: 0 },
    children: [new TextRun({ text, italics: true, size: 16, font: "Arial", color: "777777" })],
  });
}

// ── MCA Appendix 1B Template ──────────────────────────────────────────────────

function buildMcaDoc(data: SeaServiceDocument): Document {
  const voyageUnlimited = data.voyageType === "unlimited" || !data.voyageType;
  const voyageNearCoastal = data.voyageType === "near_coastal";

  const children: Array<Paragraph | Table> = [
    // Company name at top right
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { after: 60 },
      children: [new TextRun({ text: fmt(data.companyName, ""), bold: true, size: 20, font: "Arial" })],
    }),
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { after: 60 },
      children: [new TextRun({ text: "Appendix 1B", size: 18, font: "Arial", italics: true, color: "888888" })],
    }),
    spacer(60),

    // Title
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 80 },
      children: [new TextRun({ text: "SEA SERVICE TESTIMONIAL - DECK OFFICER", bold: true, size: 28, font: "Arial" })],
    }),
    spacer(80),

    // Company address block
    fieldLine("Company Address / Contact Details:", `${fmt(data.companyAddress, "")}${data.companyContact ? "  |  " + data.companyContact : ""}`),
    spacer(120),

    // Part 1
    partHeading("PART 1 - WATCHKEEPING SERVICE"),
    p("This is to certify that:", { after: 160 }),

    fieldLine("Full Name of Officer:", fmt(data.crewFullName)),
    fieldLine("Date of Birth:", fmtDate(data.dateOfBirth)),
    fieldLine("Discharge Book no. or other National I.D.:", fmt(data.dischargeBookNumber)),
    spacer(120),

    p("has served on:"),
    twoColTable(
      ["Name of Vessel:", fmt(data.vesselName), "Official Number:", fmt(data.officialNumber)],
      ["Type of Vessel:", fmt(data.vesselType), "Gross Tonnage:", fmt(data.grossTonnage)],
    ),
    spacer(40),
    fieldLine("Area of Operation:", fmt(data.areaOfOperation)),
    spacer(80),
    twoColTable(
      ["from:", fmtDate(data.serviceStartDate), "to:", fmtDate(data.serviceEndDate)],
    ),
    spacer(120),

    // Watchkeeping narrative
    new Paragraph({
      spacing: { after: 120 },
      children: [
        new TextRun({ text: "in the capacity of watchkeeping officer under my command. During this period the above-named officer was in full charge of a navigation watch for not less than ", size: 20, font: "Arial" }),
        new TextRun({ text: data.watchkeepingHoursPerDay ? String(data.watchkeepingHoursPerDay) : "____", bold: true, size: 20, font: "Arial" }),
        new TextRun({ text: " hours out of every 24 hours whilst the vessel was engaged on ", size: 20, font: "Arial" }),
        new TextRun({ text: voyageUnlimited ? "unlimited" : "______", bold: true, underline: { type: UnderlineType.SINGLE }, size: 20, font: "Arial" }),
        new TextRun({ text: " / ", size: 20, font: "Arial" }),
        new TextRun({ text: voyageNearCoastal ? "near coastal" : "______", bold: true, underline: { type: UnderlineType.SINGLE }, size: 20, font: "Arial" }),
        new TextRun({ text: " voyages.", size: 20, font: "Arial" }),
      ],
    }),
    spacer(80),

    p("In addition, the above-named officer:"),
    spacer(60),

    p("(a)  regularly carried out other duties in connection with the routine and maintenance of the ship;"),
    spacer(60),

    new Paragraph({
      spacing: { after: 60 },
      children: [
        new TextRun({ text: "(b)  served as the ", size: 20, font: "Arial" }),
        new TextRun({ text: data.doubledWatchPeriods ? "senior/junior" : "senior / junior", size: 20, font: "Arial" }),
        new TextRun({ text: " of two watchkeeping officers during the following periods when bridge watches were doubled and at no other times;", size: 20, font: "Arial" }),
      ],
    }),
    new Paragraph({
      spacing: { after: 120 },
      children: [new TextRun({ text: data.doubledWatchPeriods || "_________________________________________________________________", size: 20, font: "Arial" })],
    }),
    spacer(40),

    new Paragraph({
      spacing: { after: 60 },
      children: [new TextRun({ text: "(c)  was granted no leave of absence", size: 20, font: "Arial" })],
    }),
    new Paragraph({
      spacing: { after: 60 },
      children: [new TextRun({ text: "(d)  was granted leave of absence as follows:", size: 20, font: "Arial" })],
    }),
    new Paragraph({
      spacing: { after: 120 },
      children: [new TextRun({ text: data.leaveOfAbsenceDays ? `${data.leaveOfAbsenceDays} days` : "_________________________________________________________________", size: 20, font: "Arial" })],
    }),
    spacer(40),

    new Paragraph({
      spacing: { after: 60 },
      children: [
        new TextRun({ text: "(e)  served on board the vessel from ", size: 20, font: "Arial" }),
        new TextRun({ text: data.refitPeriodFrom ? fmtDate(data.refitPeriodFrom) : "___________", size: 20, font: "Arial" }),
        new TextRun({ text: " to ", size: 20, font: "Arial" }),
        new TextRun({ text: data.refitPeriodTo ? fmtDate(data.refitPeriodTo) : "___________", size: 20, font: "Arial" }),
        new TextRun({ text: " whilst under refit or in the final stages of construction.", size: 20, font: "Arial" }),
      ],
    }),
    spacer(120),
    p("* Delete as appropriate", { italic: true, size: 18 }),
    spacer(200),

    // Part 2
    partHeading("PART 2 - TESTIMONIAL"),
    p("My report on the service of the above-named officer, during the period stated, is as follows:"),
    spacer(80),

    p("Conduct:", { bold: true, after: 60 }),
    new Paragraph({
      spacing: { after: 120 },
      children: [new TextRun({ text: data.conductReport || "_________________________________________________________________\n_________________________________________________________________", size: 20, font: "Arial" })],
    }),
    spacer(80),

    p("Experience/ability:", { bold: true, after: 60 }),
    new Paragraph({
      spacing: { after: 120 },
      children: [new TextRun({ text: data.experienceReport || "_________________________________________________________________\n_________________________________________________________________", size: 20, font: "Arial" })],
    }),
    spacer(80),

    p("Behaviour/sobriety:", { bold: true, after: 60 }),
    new Paragraph({
      spacing: { after: 200 },
      children: [new TextRun({ text: data.behaviourReport || "_________________________________________________________________\n_________________________________________________________________", size: 20, font: "Arial" })],
    }),
    spacer(200),

    // Part 3
    partHeading("PART 3 – OFFICIAL ENDORSEMENT"),
    spacer(120),

    fieldLine("Name (in block letters) of Master:", fmt(data.signatoryName)),
    spacer(200),
    fieldLine("Signature of Master:", "_______________________________________________"),
    spacer(200),

    p("Ship's/Company stamp and date:", { bold: true, after: 60 }),
    new Paragraph({
      spacing: { after: 80 },
      children: [new TextRun({ text: "_________________________________________________________________", size: 20, font: "Arial" })],
    }),
    spacer(120),

    p("In exceptional circumstances this testimonial may be signed by a responsible Official of the Company.", { italic: true }),
    spacer(200),
  ];

  return new Document({ sections: [{ children }] });
}

// ── PYA Template (Dual Role Deck/Engineering) ─────────────────────────────────

function buildPyaDoc(data: SeaServiceDocument): Document {
  const children: Array<Paragraph | Table> = [
    // Header
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 80 },
      children: [new TextRun({ text: "PROFESSIONAL YACHTING ASSOCIATION", bold: true, size: 28, font: "Arial" })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [new TextRun({ text: "Sea Service Testimonial", bold: true, size: 24, font: "Arial" })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [new TextRun({ text: "Dual Role — Deck / Engineering", size: 20, font: "Arial", italics: true })],
    }),

    // Part I — Crew Details
    partHeading("PART I — CREW MEMBER DETAILS"),
    fieldLine("Full Legal Name:", fmt(data.crewFullName)),
    fieldLine("Date of Birth:", fmtDate(data.dateOfBirth)),
    fieldLine("Seafarer / Discharge Book No.:", fmt(data.dischargeBookNumber)),
    spacer(160),

    // Part II — Vessel Particulars
    partHeading("PART II — VESSEL PARTICULARS"),
    twoColTable(
      ["Name of Vessel:", fmt(data.vesselName), "Official / Registration No.:", fmt(data.officialNumber)],
      ["Type of Vessel:", fmt(data.vesselType), "Gross Tonnage:", fmt(data.grossTonnage)],
      ["Flag State:", fmt(data.flag), "IMO Number:", fmt(data.imoNumber)],
    ),
    data.kilowatts ? fieldLine("Propulsion Power:", `${data.kilowatts} kW`) : spacer(40),
    spacer(160),

    // Part III — Service Period
    partHeading("PART III — EMPLOYMENT & SERVICE PERIOD"),
    fieldLine("Position / Rank Held:", fmt(data.rankCapacity)),
    twoColTable(
      ["Date Joined Vessel:", fmtDate(data.serviceStartDate), "Date Left Vessel:", fmtDate(data.serviceEndDate)],
    ),
    spacer(160),

    // Part IV — Sea Service Breakdown
    partHeading("PART IV — SEA SERVICE RECORD"),
    twoColTable(
      ["Total Onboard Service Days:", fmt(data.onboardServiceDays), "Actual Sea Days (underway):", fmt(data.actualSeaDays)],
      ["Standby Days:", fmt(data.standbyDays), "Yard / Refit Days:", fmt(data.yardDays)],
      ["Leave / Absence Days:", fmt(data.leaveOfAbsenceDays), "Watchkeeping Duties:", data.watchkeepingConfirmed ? "Confirmed by Master" : "Not confirmed"],
    ),
    spacer(160),

    // Additional remarks
    ...(data.notes ? [
      partHeading("ADDITIONAL REMARKS"),
      new Paragraph({ spacing: { after: 160 }, children: [new TextRun({ text: data.notes, size: 20, font: "Arial" })] }),
    ] : []),

    // Declaration
    partHeading("MASTER / COMPANY DECLARATION"),
    new Paragraph({
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: "I declare that the above information is accurate and that the crew member named above served onboard this vessel in the capacity and for the period stated. This testimonial is provided for the purposes of PYA verification.",
          size: 20,
          font: "Arial",
          italics: true,
        }),
      ],
    }),
    spacer(100),

    fieldLine("Name (in block letters):", fmt(data.signatoryName)),
    fieldLine("Rank / Title:", fmt(data.signatoryRank)),
    data.companyName ? fieldLine("Company:", fmt(data.companyName)) : spacer(40),
    data.companyAddress ? fieldLine("Address / Contact:", `${fmt(data.companyAddress)}${data.companyContact ? "  |  " + data.companyContact : ""}`) : spacer(40),
    spacer(200),
    fieldLine("Signature:", "_______________________________________________"),
    spacer(80),
    fieldLine("Ship's Stamp:", "_____________________________________"),
    fieldLine("Date of Issue:", fmtDate(data.issueDate)),
    fieldLine("Place of Issue:", fmt(data.placeOfIssue)),
    spacer(200),

    footnote("Generated by SeaPath for PYA verification submission preparation. Must be signed by the Master or Company Representative. SeaPath is not affiliated with or endorsed by the Professional Yachting Association."),
  ];

  return new Document({ sections: [{ children }] });
}

// ── Nautilus Template ─────────────────────────────────────────────────────────

function buildNautilusDoc(data: SeaServiceDocument): Document {
  const children: Array<Paragraph | Table> = [
    // Header
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [new TextRun({ text: "NAUTILUS INTERNATIONAL", bold: true, size: 28, font: "Arial" })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 60 },
      children: [new TextRun({ text: "Sea Service Testimonial", bold: true, size: 24, font: "Arial" })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [new TextRun({ text: "For submission to Nautilus International for verification purposes", size: 18, font: "Arial", italics: true })],
    }),

    // Section 1 — Member Details
    partHeading("SECTION 1 — MEMBER DETAILS"),
    fieldLine("Full Name:", fmt(data.crewFullName)),
    fieldLine("Date of Birth:", fmtDate(data.dateOfBirth)),
    fieldLine("Discharge Book / Seafarer ID:", fmt(data.dischargeBookNumber)),
    spacer(160),

    // Section 2 — Vessel Details
    partHeading("SECTION 2 — VESSEL DETAILS"),
    twoColTable(
      ["Name of Vessel:", fmt(data.vesselName), "Official Number:", fmt(data.officialNumber)],
      ["Type:", fmt(data.vesselType), "Gross Tonnage:", fmt(data.grossTonnage)],
      ["Flag:", fmt(data.flag), "IMO Number:", fmt(data.imoNumber)],
    ),
    data.kilowatts ? fieldLine("Propulsion:", `${data.kilowatts} kW`) : spacer(40),
    spacer(160),

    // Section 3 — Engagement Details
    partHeading("SECTION 3 — ENGAGEMENT DETAILS"),
    fieldLine("Rank / Capacity:", fmt(data.rankCapacity)),
    twoColTable(
      ["Date of Engagement:", fmtDate(data.serviceStartDate), "Date of Discharge:", fmtDate(data.serviceEndDate)],
    ),
    spacer(160),

    // Section 4 — Sea Service Record
    partHeading("SECTION 4 — SEA SERVICE RECORD"),
    twoColTable(
      ["Onboard Service Days:", fmt(data.onboardServiceDays), "Actual Sea Days:", fmt(data.actualSeaDays)],
      ["Days on Standby:", fmt(data.standbyDays), "Yard / Refit Days:", fmt(data.yardDays)],
      ["Leave of Absence:", fmt(data.leaveOfAbsenceDays), "Watchkeeping Service:", data.watchkeepingConfirmed ? "Yes" : "No"],
    ),
    spacer(160),

    // Section 5 — Remarks
    ...(data.notes ? [
      partHeading("SECTION 5 — REMARKS"),
      new Paragraph({ spacing: { after: 160 }, children: [new TextRun({ text: data.notes, size: 20, font: "Arial" })] }),
    ] : []),

    // Section 6 — Declaration
    partHeading("SECTION 6 — MASTER / OFFICER IN CHARGE DECLARATION"),
    new Paragraph({
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: "I, the undersigned, confirm that the above-named seafarer served onboard the vessel as stated, and that the service record above is accurate to the best of my knowledge. This testimonial is provided for submission to Nautilus International for verification purposes.",
          size: 20,
          font: "Arial",
          italics: true,
        }),
      ],
    }),
    spacer(100),

    fieldLine("Name (in block letters):", fmt(data.signatoryName)),
    fieldLine("Rank / Title:", fmt(data.signatoryRank)),
    data.companyName ? fieldLine("Company:", fmt(data.companyName)) : spacer(40),
    data.companyAddress ? fieldLine("Address / Contact:", `${fmt(data.companyAddress)}${data.companyContact ? "  |  " + data.companyContact : ""}`) : spacer(40),
    spacer(200),
    fieldLine("Signature:", "_______________________________________________"),
    spacer(80),
    fieldLine("Ship's Stamp:", "_____________________________________"),
    fieldLine("Date of Issue:", fmtDate(data.issueDate)),
    fieldLine("Place of Issue:", fmt(data.placeOfIssue)),
    spacer(200),

    footnote("Generated by SeaPath for Nautilus verification submission preparation. Must be signed by the Master or authorised officer before submission. SeaPath is not affiliated with or endorsed by Nautilus International."),
  ];

  return new Document({ sections: [{ children }] });
}

// ── Public Export ─────────────────────────────────────────────────────────────

export async function generateSeaServiceDocx(data: SeaServiceDocument): Promise<Buffer> {
  let doc: Document;
  switch (data.documentType) {
    case "pya":
      doc = buildPyaDoc(data);
      break;
    case "nautilus":
      doc = buildNautilusDoc(data);
      break;
    default:
      doc = buildMcaDoc(data);
  }
  return Buffer.from(await Packer.toBuffer(doc));
}

export function docTypeLabel(type: string): string {
  const labels: Record<string, string> = { mca: "MCA", pya: "PYA", nautilus: "Nautilus" };
  return labels[type] ?? type.toUpperCase();
}

export function validateDocumentFields(data: SeaServiceDocument): string[] {
  const missing: string[] = [];
  const always = [
    ["crewFullName", "Crew full name"],
    ["vesselName", "Vessel name"],
    ["rankCapacity", "Rank / capacity"],
    ["serviceStartDate", "Service start date"],
    ["serviceEndDate", "Service end date"],
    ["signatoryName", "Signatory name"],
    ["signatoryRank", "Signatory rank"],
    ["issueDate", "Issue date"],
    ["placeOfIssue", "Place of issue"],
  ] as const;
  for (const [field, label] of always) {
    if (!data[field]) missing.push(label);
  }
  if (data.documentType === "mca" && !data.imoNumber) missing.push("IMO number");
  if (data.documentType === "nautilus" && !data.dischargeBookNumber) missing.push("Discharge book / seafarer ID");
  return missing;
}
