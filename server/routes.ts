import type { Express } from "express";
import { createServer, type Server } from "http";
import { setupAuth } from "./auth";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { getStripe } from "./services/stripeService";
import { EXAM_BOOST_PLANS } from "@shared/subscriptions";
import billingRouter from "./routes/billing";
import { insertVesselSchema, insertSeaTimeSchema, users, seaTimeEntries, vessels, mcaCourseCompletions, certificates, careerMilestones, positionCompletions, calendarBlocks, flashcardDecks, flashcardCards, flashcardProgress, aisTracks, voyages, seaTimeDailyBreakdown, friendships, activityEvents, seaServiceDocuments, insertSeaServiceDocumentSchema, crewRoles, pdfTemplates, pdfTemplateFields, socialPosts, socialReactions, syllabusCompletions, VESSEL_POSITIONS } from "@shared/schema";
import { db } from "./db";
import { eq, and, sql, gte, lte, lt, between, inArray, or, desc, ilike, ne } from "drizzle-orm";
import { existsSync, mkdirSync, createReadStream, statSync, readFileSync, unlinkSync, readdirSync } from "fs";
import { execFile } from "child_process";
import { promisify } from "util";
import { join, extname } from "path";
import { calculateComplianceProgress, validateSeaTimeEntry } from "./services/mcaComplianceEngine";
import { mcaCertificationRules, SEA_DAY_TYPE_FLAGS } from "./config/mcaRules";
import { runAISValidationQueue } from "./services/aisWatchkeepingValidator";
import { getVesselDetails as aisGetVesselDetails, getLivePosition, getHistory as aisGetHistory, analyzeSeaPeriod, isAISConfigured, classifyFromNavStatus, classifyTrack, detectYard, calculateTrackDistance, computeMovementHours, computeAverageSOG, checkStandbyCap, applyFourHourPromotion, type AISTrackPoint } from "./services/aisIntelligence";
import { classifySeaTime } from "./services/seaDayClassifier";
import { getVapidPublicKey, isPushEnabled, saveSubscription, removeSubscription, sendPushNotification, checkUnverifiedEntries } from "./services/pushNotifications";
import { requireFeature } from "./middleware/requireFeature";
import { requireAdmin } from "./middleware/requireAdmin";
import { authLimiter, adminLimiter, billingLimiter } from "./middleware/rateLimiter";
import { startAISIngestWorker, triggerVesselIngestion, hasBeenIngested, triggerRecentRefresh } from "./workers/aisIngestWorker";
import { getHistoryProvider, getActiveProvider } from "./services/providers/providerFactory";
import { getTrackCount, getTrackDateRange, getStoredTracks } from "./services/aisIngestion";
import { getVoyages, runVoyageDetection } from "./services/voyageDetection";
import multer from "multer";
import { generateSeaServiceDocx, validateDocumentFields, docTypeLabel } from "./services/seaServiceDocumentGenerator";
import { generateOverlaidPdf, generateAcroformFilledPdf, KNOWN_FIELD_KEYS } from "./services/pdfOverlayEngine";
import { inspectPdf } from "./services/pdfInspectionService";

const CERT_UPLOAD_DIR = join(process.cwd(), "uploads", "certificates");
if (!existsSync(CERT_UPLOAD_DIR)) {
  mkdirSync(CERT_UPLOAD_DIR, { recursive: true });
}

const certUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, CERT_UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      const ext = file.originalname.split(".").pop();
      cb(null, `cert-${uniqueSuffix}.${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "application/pdf"];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPG, PNG, and PDF files are allowed"));
    }
  },
});

const PDF_TEMPLATE_DIR = join(process.cwd(), "uploads", "pdf-templates");
if (!existsSync(PDF_TEMPLATE_DIR)) {
  mkdirSync(PDF_TEMPLATE_DIR, { recursive: true });
}

const PDF_PAGES_CACHE_DIR = join(process.cwd(), "uploads", "pdf-pages-cache");
if (!existsSync(PDF_PAGES_CACHE_DIR)) {
  mkdirSync(PDF_PAGES_CACHE_DIR, { recursive: true });
}

const execFileAsync = promisify(execFile);

const pdfTemplateUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, PDF_TEMPLATE_DIR),
    filename: (_req, file, cb) => {
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      cb(null, `template-${uniqueSuffix}.pdf`);
    },
  }),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === "application/pdf" || extname(file.originalname).toLowerCase() === ".pdf") {
      cb(null, true);
    } else {
      cb(new Error("Only PDF files are allowed for templates"));
    }
  },
});

const SOCIAL_UPLOAD_DIR = join(process.cwd(), "uploads", "social");
if (!existsSync(SOCIAL_UPLOAD_DIR)) {
  mkdirSync(SOCIAL_UPLOAD_DIR, { recursive: true });
}

const SOCIAL_MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
};
const socialImageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, SOCIAL_UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = SOCIAL_MIME_EXT[file.mimetype];
      if (!ext) return cb(new Error("Unsupported image type"), "");
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      cb(null, `post-${uniqueSuffix}.${ext}`);
    },
  }),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPG, PNG, GIF, and WebP images are allowed"));
    }
  },
});

const IMPORT_UPLOAD_DIR = join(process.cwd(), "uploads", "imports");
if (!existsSync(IMPORT_UPLOAD_DIR)) {
  mkdirSync(IMPORT_UPLOAD_DIR, { recursive: true });
}

const importUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, IMPORT_UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      const ext = file.originalname.split(".").pop();
      cb(null, `import-${uniqueSuffix}.${ext}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
      "text/csv",
      "application/csv",
    ];
    const ext = file.originalname.split(".").pop()?.toLowerCase();
    if (allowed.includes(file.mimetype) || ["xlsx", "xls", "csv"].includes(ext || "")) {
      cb(null, true);
    } else {
      cb(new Error("Only Excel (.xlsx, .xls) and CSV files are allowed"));
    }
  },
});

const FAKE_SEED_IMOS = ['1234567', '9876543', '1122334', '1012854'];

async function removeFakeSeedVessels() {
  const fakeVessels = await db.select({ id: vessels.id })
    .from(vessels)
    .where(sql`${vessels.imo} IN (${sql.join(FAKE_SEED_IMOS.map(i => sql`${i}`), sql`, `)})`);

  if (fakeVessels.length === 0) return;

  const fakeIds = fakeVessels.map(v => v.id);
  console.log(`Cleaning ${fakeVessels.length} fake seed vessel(s)...`);

  await db.delete(seaTimeEntries)
    .where(sql`${seaTimeEntries.vesselId} IN (${sql.join(fakeIds.map(id => sql`${id}`), sql`, `)})`);

  await db.delete(aisTracks)
    .where(sql`${aisTracks.vesselImo} IN (${sql.join(FAKE_SEED_IMOS.map(i => sql`${i}`), sql`, `)})`);

  await db.delete(voyages)
    .where(sql`${voyages.vesselImo} IN (${sql.join(FAKE_SEED_IMOS.map(i => sql`${i}`), sql`, `)})`);

  await db.delete(vessels)
    .where(sql`${vessels.imo} IN (${sql.join(FAKE_SEED_IMOS.map(i => sql`${i}`), sql`, `)})`);

  console.log(`Removed ${fakeVessels.length} fake seed vessel(s) and dependent data.`);
}

/**
 * Generates per-day AIS classification records for an entry.
 * Uses stored track data — no extra API calls if tracks are already ingested.
 */
async function generateDailyBreakdown(
  entryId: number,
  userId: number,
  startDate: string,
  endDate: string,
  vesselId: number
): Promise<void> {
  const [vessel] = await db.select().from(vessels).where(eq(vessels.id, vesselId));
  if (!vessel?.imo) return;

  // Enumerate every calendar day in the range
  const start = new Date(startDate);
  const end = new Date(endDate);
  const days: string[] = [];
  for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    days.push(d.toISOString().slice(0, 10));
  }
  if (days.length === 0) return;

  // Delete any existing breakdown for this entry first
  await db.delete(seaTimeDailyBreakdown).where(eq(seaTimeDailyBreakdown.entryId, entryId));

  // Get full track for the period once, then split by day
  const fullTrack = await aisGetHistory(vessel.imo, startDate, endDate);

  const rows: Array<typeof seaTimeDailyBreakdown.$inferInsert> = [];

  for (const day of days) {
    const dayTrack = fullTrack.filter((p) => {
      const ts = typeof p.timestamp === "string" ? p.timestamp : new Date(p.timestamp).toISOString();
      return ts.slice(0, 10) === day;
    });

    let seaDayType: string;
    let confidence: number;
    let avgSog: number | null = null;
    let distanceNm: number | null = null;
    let isYard = false;

    if (dayTrack.length > 0) {
      const yardCheck = detectYard(dayTrack);
      if (yardCheck.isYard) {
        seaDayType = "yard_day";
        confidence = 98;
        isYard = true;
      } else {
        const cls = classifyTrack(dayTrack);
        seaDayType = cls.type;
        confidence = cls.confidence;

        const promotion = applyFourHourPromotion(seaDayType, dayTrack, false, `Day ${day}`);
        if (promotion.promoted) {
          seaDayType = promotion.serviceType;
          confidence = Math.max(confidence, 80);
        }
      }
      avgSog = computeAverageSOG(dayTrack);
      distanceNm = calculateTrackDistance(dayTrack);
    } else {
      // No track data for this day — carry the entry-level type as best guess
      seaDayType = "onboard_service_day";
      confidence = 20;
    }

    rows.push({ entryId, userId, date: day, seaDayType, confidence, avgSog, distanceNm, isYard });
  }

  if (rows.length > 0) {
    await db.insert(seaTimeDailyBreakdown).values(rows);
    console.log(`[AIS] Stored ${rows.length} daily breakdown row(s) for entry ${entryId}`);
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  setupAuth(app);

  await removeFakeSeedVessels();

  const cleanedVessels = await db.update(vessels)
    .set({ vesselLength: null })
    .where(sql`${vessels.vesselLength} <= 1`)
    .returning({ id: vessels.id });
  if (cleanedVessels.length > 0) {
    console.log(`[Startup] Cleared suspect vessel_length (<=1) for ${cleanedVessels.length} vessel(s)`);
  }

  await db.execute(sql`ALTER TABLE vessels ADD COLUMN IF NOT EXISTS last_ais_update TIMESTAMP`);
  console.log("[Startup] Ensured last_ais_update column on vessels table");

  await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS study_xp INTEGER DEFAULT 0`);
  await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS study_streak INTEGER DEFAULT 0`);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS syllabus_completions (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      bullet_id TEXT NOT NULL,
      completed_at TIMESTAMP DEFAULT NOW(),
      UNIQUE(user_id, bullet_id)
    )
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS social_posts (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      text TEXT NOT NULL,
      image_url TEXT,
      created_at TIMESTAMP DEFAULT NOW() NOT NULL
    )
  `);
  await db.execute(sql`ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS post_type TEXT NOT NULL DEFAULT 'post'`);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS social_reactions (
      id SERIAL PRIMARY KEY,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      emoji TEXT NOT NULL DEFAULT '👍',
      created_at TIMESTAMP DEFAULT NOW() NOT NULL
    )
  `);

  await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS pro_access_type TEXT`);
  await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS pro_access_expires_at TIMESTAMP`);

  // Stripe / subscription columns
  await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS subscription_status TEXT`);
  await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS subscription_provider TEXT`);
  await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT`);
  await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT`);
  await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS subscription_interval TEXT`);
  await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS subscription_expires_at TIMESTAMP`);

  // Backwards-compat: mark pre-Stripe Pro users as active so they retain access.
  // These are users who were upgraded manually before Stripe integration was added.
  await db.execute(sql`
    UPDATE users
    SET subscription_status = 'active', subscription_provider = 'stripe'
    WHERE subscription_tier = 'Pro'
      AND subscription_status IS NULL
  `);

  // Mount billing router
  app.use("/api/billing", billingRouter);

  // Ensure watchkeeper_seniority column on sea_service_documents
  await db.execute(sql`ALTER TABLE sea_service_documents ADD COLUMN IF NOT EXISTS watchkeeper_seniority TEXT`);
  // Ensure leave_dates column on sea_service_documents
  await db.execute(sql`ALTER TABLE sea_service_documents ADD COLUMN IF NOT EXISTS leave_dates TEXT`);

  // Ensure position column on sea_time_entries (vessel position/rank per entry)
  await db.execute(sql`ALTER TABLE sea_time_entries ADD COLUMN IF NOT EXISTS position TEXT NOT NULL DEFAULT 'Deckhand'`);

  // Ensure template 8 (MCA 5) has correct field_schema mappings for all known fields
  await db.execute(sql`
    UPDATE pdf_templates
    SET field_schema = '[
      {"name":"Masters Name","type":"text","mappedKey":"signatory_name"},
      {"name":"Carried out Maintenance onboard YES/NO","type":"text","mappedKey":"maintenance_yes_no"},
      {"name":"Unlimited or Costal?","type":"radio","mappedKey":"voyage_type"},
      {"name":"Company Name","type":"text","mappedKey":"company_name"},
      {"name":"Company Address  Contact Details 1","type":"text","mappedKey":"company_address_1"},
      {"name":"Company Address  Contact Details 2","type":"text","mappedKey":"company_address_2"},
      {"name":"Company Address  Contact Details 3","type":"text","mappedKey":"company_address_3"},
      {"name":"Phone Number","type":"text","mappedKey":"company_contact"},
      {"name":"Full Name","type":"text","mappedKey":"crew_full_name"},
      {"name":"Date of Birth","type":"text","mappedKey":"date_of_birth"},
      {"name":"Discharge Book no or other National ID","type":"text","mappedKey":"discharge_book_no"},
      {"name":"Name of Vessel","type":"text","mappedKey":"vessel_name"},
      {"name":"Official Number","type":"text","mappedKey":"official_number"},
      {"name":"Type of Vessel","type":"text","mappedKey":"vessel_type"},
      {"name":"Gross Tonnage","type":"text","mappedKey":"gross_tonnage"},
      {"name":"Area of Operation","type":"text","mappedKey":"area_of_operation"},
      {"name":"from","type":"text","mappedKey":"service_start"},
      {"name":"to","type":"text","mappedKey":"service_end"},
      {"name":"Hours on watch","type":"text","mappedKey":"watchkeeping_hours"},
      {"name":"Watchkeeping Dates","type":"text","mappedKey":"doubled_watch_periods"},
      {"name":"Leave dates","type":"text","mappedKey":"leave_dates"},
      {"name":"Refit Start Date","type":"text","mappedKey":"refit_period_from"},
      {"name":"Refit End Date","type":"text","mappedKey":"refit_period_to"},
      {"name":"Leave of Absence YES/NO","type":"text","mappedKey":"leave_yes_no"},
      {"name":"Watchkeeper Seniority","type":"radio","mappedKey":"seniority_role"}
    ]'::jsonb
    WHERE id = 8
  `);

  // === USERS ===
  app.get(api.auth.me.path, (req, res) => {
    if (req.isAuthenticated()) {
      res.json(req.user);
    } else {
      res.status(401).send();
    }
  });

  app.patch("/api/user", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const { qualifications, fullName, dob, rank, targetPosition, profilePhoto, phone, dischargeBookNumber } = req.body;
    const updateData: any = {};
    if (qualifications !== undefined) updateData.qualifications = qualifications;
    if (fullName !== undefined) updateData.fullName = fullName;
    if (dob !== undefined) updateData.dob = dob;
    if (rank !== undefined) updateData.rank = rank;
    if (targetPosition !== undefined) updateData.targetPosition = targetPosition;
    if (profilePhoto !== undefined) updateData.profilePhoto = profilePhoto;
    if (phone !== undefined) updateData.phone = phone;
    if (dischargeBookNumber !== undefined) updateData.dischargeBookNumber = dischargeBookNumber;

    const [user] = await db.update(users)
      .set(updateData)
      .where(eq(users.id, req.user.id))
      .returning();
    res.json(user);
  });

  app.patch(api.users.updateTier.path, (_req, res) => {
    res.status(410).json({ message: "Direct tier updates are no longer supported. Please upgrade through the billing portal." });
  });

  // === EXAM BOOST (STRIPE ONE-OFF CHECKOUT) ===

  app.post("/api/billing/exam-boost/checkout", billingLimiter, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: "Authentication required" });
    const stripe = getStripe();
    if (!stripe) {
      return res.status(503).json({ error: "Payment processing is not yet configured. Please contact support." });
    }

    const { planId } = req.body;
    const plan = EXAM_BOOST_PLANS.find(p => p.id === planId);
    if (!plan) {
      return res.status(400).json({ error: "Invalid plan ID" });
    }

    // Prevent stacking — reject if user already has an active boost
    if (req.user.proAccessType === "exam_boost" && req.user.proAccessExpiresAt) {
      const expires = new Date(req.user.proAccessExpiresAt);
      if (expires > new Date()) {
        return res.status(409).json({
          error: `You already have an active Exam Boost (expires ${expires.toLocaleDateString()}). Boosts cannot be stacked.`,
        });
      }
    }

    // Use a trusted base URL from environment; fall back to the server's own Replit domain
    const appBaseUrl = process.env.APP_BASE_URL ||
      (process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : null) ||
      (process.env.REPL_SLUG && process.env.REPL_OWNER
        ? `https://${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co`
        : null);

    if (!appBaseUrl) {
      return res.status(503).json({ error: "APP_BASE_URL is not configured. Please set it in your environment." });
    }

    try {
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        line_items: [
          {
            price_data: {
              currency: "eur",
              product_data: {
                name: plan.label,
                description: plan.description,
              },
              unit_amount: plan.priceEur,
            },
            quantity: 1,
          },
        ],
        metadata: {
          userId: String(req.user.id),
          planId: plan.id,
          days: String(plan.days),
        },
        success_url: `${appBaseUrl}/billing?boost=success`,
        cancel_url: `${appBaseUrl}/billing?boost=cancelled`,
      });
      res.json({ url: session.url });
    } catch (err: any) {
      console.error("[Stripe] Checkout error:", err.message);
      res.status(500).json({ error: "Failed to create checkout session" });
    }
  });


  app.get(api.users.leaderboard.path, requireFeature("social"), async (req, res) => {
    
    const filter = (req.query.filter as string) || "all";
    const scope = (req.query.scope as string) || "global";
    
    let candidateUsers = await storage.getAllUsers();
    
    // For friends scope, restrict to accepted friends + self
    if (scope === "friends") {
      const friendList = await storage.getFriends(req.user.id);
      const friendIds = new Set([req.user.id, ...friendList.map(f => f.id)]);
      candidateUsers = candidateUsers.filter(u => friendIds.has(u.id));
    }

    const userScores: Array<typeof candidateUsers[0] & { totalSeaTime: number }> = [];
    
    for (const u of candidateUsers) {
      let entries = await db.select().from(seaTimeEntries).where(eq(seaTimeEntries.userId, u.id));

      // Apply AIS filter
      if (filter === "ais_validated") {
        entries = entries.filter(e => e.aisValidated === true);
      } else if (filter === "manual_only") {
        entries = entries.filter(e => !e.aisValidated);
      }

      let qualifyingDays = 0;
      for (const entry of entries) {
        if (entry.seaDayType) {
          const flags = SEA_DAY_TYPE_FLAGS[entry.seaDayType];
          if (flags && flags.excludedFromOow) continue;
          if (flags && flags.countsQualifyingSea) {
            qualifyingDays += entry.days || 0;
          }
        } else {
          qualifyingDays += (entry.seaDays || 0) + (entry.yachtServiceDays || 0);
        }
      }
      userScores.push({ ...u, totalSeaTime: qualifyingDays });
    }
    
    const sorted = userScores.sort((a, b) => (b.totalSeaTime || 0) - (a.totalSeaTime || 0));
    const myRank = sorted.findIndex(u => u.id === req.user.id) + 1;
    res.json({ leaderboard: sorted, myRank: myRank > 0 ? myRank : null });
  });

  app.get(api.users.nearby.path, requireFeature("social"), async (req, res) => {
    res.json([]); // Location sharing not implemented — return empty rather than fake data
  });

  // === SOCIAL & FRIEND NETWORK ===

  // Crew search
  app.get("/api/users/search", requireFeature("social"), async (req, res) => {
    const q = (req.query.q as string || "").trim();
    if (!q || q.length < 2) return res.json([]);

    const results = await db.select({
      id: users.id,
      username: users.username,
      fullName: users.fullName,
      rank: users.rank,
      profilePhoto: users.profilePhoto,
      totalSeaTime: users.totalSeaTime,
    })
    .from(users)
    .where(
      and(
        ne(users.id, req.user.id),
        // Exclude private profiles; treat NULL privacy_settings as public
        sql`COALESCE(${users.privacySettings}->>'profileVisibility', 'public') != 'private'`,
        or(
          ilike(users.username, `%${q}%`),
          ilike(users.fullName, `%${q}%`)
        )
      )
    )
    .limit(10);

    // Get all friendships for current user
    const myFriendships = await db.select().from(friendships).where(
      or(eq(friendships.userId1, req.user.id), eq(friendships.userId2, req.user.id))
    );

    const enriched = results.map(u => {
      const fs = myFriendships.find(f =>
        (f.userId1 === req.user.id && f.userId2 === u.id) ||
        (f.userId2 === req.user.id && f.userId1 === u.id)
      );
      let friendStatus: "none" | "pending_sent" | "pending_received" | "friends" = "none";
      if (fs) {
        if (fs.status === "accepted") friendStatus = "friends";
        else if (fs.userId1 === req.user.id) friendStatus = "pending_sent";
        else friendStatus = "pending_received";
      }
      return { ...u, friendStatus };
    });

    res.json(enriched);
  });

  // Public profile endpoint — returns only safe, non-personal fields + MCA summary
  app.get("/api/users/:userId/public", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: "Authentication required" });
    const targetId = parseInt(req.params.userId, 10);
    if (isNaN(targetId)) return res.status(400).json({ error: "Invalid user id" });

    const [targetUser] = await db.select({
      id: users.id,
      username: users.username,
      fullName: users.fullName,
      rank: users.rank,
      profilePhoto: users.profilePhoto,
      subscriptionTier: users.subscriptionTier,
      createdAt: users.createdAt,
      privacySettings: users.privacySettings,
    }).from(users).where(eq(users.id, targetId));

    if (!targetUser) return res.status(404).json({ error: "User not found" });

    const privacy = targetUser.privacySettings as { profileVisibility?: string } | null;
    if (privacy?.profileVisibility === "private" && targetUser.id !== req.user.id) {
      return res.status(403).json({ error: "This profile is private" });
    }

    let mcaSummary: {
      targetPosition: string | null;
      qualifyingSeaDays: number;
      requiredSeaDays: number;
      overallProgress: number;
      isEligible: boolean;
    } | null = null;

    try {
      const progressList = await calculateComplianceProgress(targetId, undefined, undefined);
      if (progressList && progressList.length > 0) {
        const cert = targetUser.rank
          ? progressList.find((c) => {
              const nameMap: Record<string, string> = {
                "OOW Yacht (<3000GT)": "OOW_Yacht_3000",
                "Chief Mate (<3000GT)": "Chief_Mate_3000",
                "Master (<3000GT)": "Master_Yacht_3000",
                "Master (<500GT)": "Master_Yacht_500",
                "Deckhand": "NWR",
                "Yacht Rating": "Yacht_Rating",
              };
              return c.certificationType === nameMap[targetUser.rank ?? ""];
            }) ?? progressList[0]
          : progressList[0];

        if (cert) {
          mcaSummary = {
            targetPosition: cert.displayName,
            qualifyingSeaDays: cert.qualifyingSeaDays ?? 0,
            requiredSeaDays: cert.requiredSeaDays ?? 0,
            overallProgress: cert.overallProgress ?? 0,
            isEligible: cert.isEligible ?? false,
          };
        }
      }
    } catch {
      // Non-fatal: just omit MCA summary if calculation fails
    }

    const { privacySettings: _ps, ...safeUser } = targetUser;
    res.json({ ...safeUser, mcaSummary });
  });

  // Send friend request
  app.post("/api/friends/request", requireFeature("social"), async (req, res) => {
    const { targetUserId } = req.body;
    if (!targetUserId || targetUserId === req.user.id) return res.status(400).json({ error: "Invalid target" });

    // Check if any relationship already exists
    const existing = await db.select().from(friendships).where(
      or(
        and(eq(friendships.userId1, req.user.id), eq(friendships.userId2, targetUserId)),
        and(eq(friendships.userId1, targetUserId), eq(friendships.userId2, req.user.id))
      )
    );
    if (existing.length > 0) return res.status(409).json({ error: "Relationship already exists" });

    const [fs] = await db.insert(friendships).values({
      userId1: req.user.id,
      userId2: targetUserId,
      status: "pending",
    }).returning();
    res.json(fs);
  });

  // Accept or reject friend request
  app.patch("/api/friends/:friendshipId", requireFeature("social"), async (req, res) => {
    const friendshipId = parseInt(req.params.friendshipId);
    const { action } = req.body;
    if (!action || !["accept", "reject"].includes(action)) return res.status(400).json({ error: "Invalid action" });

    const [fs] = await db.select().from(friendships).where(eq(friendships.id, friendshipId));
    if (!fs) return res.status(404).json({ error: "Not found" });
    if (fs.userId2 !== req.user.id) return res.status(403).json({ error: "Forbidden" });

    if (action === "accept") {
      const [updated] = await db.update(friendships).set({ status: "accepted" }).where(eq(friendships.id, friendshipId)).returning();
      // Write activity events for both users
      db.insert(activityEvents).values([
        { actorUserId: req.user.id, eventType: "friend_added", entityType: "user", entityId: fs.userId1, metadata: {} },
        { actorUserId: fs.userId1, eventType: "friend_added", entityType: "user", entityId: req.user.id, metadata: {} },
      ]).catch(() => {});
      res.json(updated);
    } else {
      await db.delete(friendships).where(eq(friendships.id, friendshipId));
      res.json({ success: true });
    }
  });

  // Cancel a sent friend request
  app.delete("/api/friends/request/:targetUserId", requireFeature("social"), async (req, res) => {
    const targetUserId = parseInt(req.params.targetUserId);
    await db.delete(friendships).where(
      and(
        eq(friendships.userId1, req.user.id),
        eq(friendships.userId2, targetUserId),
        eq(friendships.status, "pending")
      )
    );
    res.json({ success: true });
  });

  // Get pending friend requests (sent TO me)
  app.get("/api/friends/pending", requireFeature("social"), async (req, res) => {
    const pending = await db.select().from(friendships).where(
      and(eq(friendships.userId2, req.user.id), eq(friendships.status, "pending"))
    );
    if (pending.length === 0) return res.json([]);
    const senderIds = pending.map(f => f.userId1);
    const senders = await db.select({
      id: users.id, username: users.username, fullName: users.fullName,
      rank: users.rank, profilePhoto: users.profilePhoto, totalSeaTime: users.totalSeaTime,
    }).from(users).where(inArray(users.id, senderIds));
    const result = pending.map(f => ({
      friendshipId: f.id,
      user: senders.find(u => u.id === f.userId1),
    })).filter(r => r.user);
    res.json(result);
  });

  // Activity feed — derive from existing data, filtered to accepted friends only (+ own events)
  app.get("/api/friends/activity", requireFeature("social"), async (req, res) => {
    const limit = Math.min(parseInt(req.query.limit as string || "20"), 50);

    // Use storage layer to get accepted friends
    const allFriends = await storage.getFriends(req.user.id);
    if (allFriends.length === 0) return res.json([]);

    // Restrict to public-profile friends only; treat NULL privacy_settings as public
    const publicFriends = allFriends
      .filter(f => {
        const ps = f.privacySettings as { profileVisibility?: string } | null;
        return !ps || ps.profileVisibility !== "private";
      })
      .map(f => ({
        id: f.id,
        username: f.username,
        fullName: f.fullName,
        rank: f.rank,
        profilePhoto: f.profilePhoto,
      }));
    if (publicFriends.length === 0) return res.json([]);
    const publicFriendIds = publicFriends.map(u => u.id);
    const actorMap: Record<number, typeof publicFriends[0]> = {};
    publicFriends.forEach(u => { actorMap[u.id] = u; });

    // Shape: { id, type, user: PublicUser, data, createdAt }
    type FeedItem = {
      id: string;
      type: "sea_time" | "milestone";
      user: typeof publicFriends[0];
      data: Record<string, unknown>;
      createdAt: string;
    };

    // 20 most recent sea-time entries from accepted friends with public profiles
    const seaEntries = await db.select({
      id: seaTimeEntries.id,
      userId: seaTimeEntries.userId,
      days: seaTimeEntries.days,
      startDate: seaTimeEntries.startDate,
      vesselId: seaTimeEntries.vesselId,
    }).from(seaTimeEntries)
      .where(inArray(seaTimeEntries.userId, publicFriendIds))
      .orderBy(desc(seaTimeEntries.startDate))
      .limit(20);

    const vesselIds = Array.from(new Set(seaEntries.map(e => e.vesselId)));
    let vesselNames: Record<number, string> = {};
    if (vesselIds.length > 0) {
      const vs = await db.select({ id: vessels.id, name: vessels.name }).from(vessels).where(inArray(vessels.id, vesselIds));
      vs.forEach(v => { vesselNames[v.id] = v.name; });
    }

    // 5 most recent achieved career milestones from accepted friends with public profiles
    const milestones = await db.select().from(careerMilestones)
      .where(and(
        inArray(careerMilestones.userId, publicFriendIds),
        sql`${careerMilestones.achievedAt} IS NOT NULL`
      ))
      .orderBy(desc(careerMilestones.achievedAt))
      .limit(5);

    const feed: FeedItem[] = [];

    for (const entry of seaEntries) {
      const user = actorMap[entry.userId];
      if (!user) continue;
      feed.push({
        id: `sea-${entry.id}`,
        type: "sea_time",
        user,
        data: { days: entry.days, vesselName: vesselNames[entry.vesselId] || "Unknown Vessel" },
        createdAt: entry.startDate ? new Date(entry.startDate).toISOString() : new Date().toISOString(),
      });
    }

    for (const milestone of milestones) {
      const user = actorMap[milestone.userId];
      if (!user) continue;
      feed.push({
        id: `milestone-${milestone.id}`,
        type: "milestone",
        user,
        data: { milestoneName: milestone.title },
        createdAt: milestone.achievedAt?.toISOString() ?? new Date().toISOString(),
      });
    }

    feed.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    // Return all merged items (20 sea-time + 5 milestones = up to 25); honour explicit
    // client limit only if it exceeds the merged total to avoid dropping spec-required items.
    res.json(feed.slice(0, Math.max(limit, 25)));
  });

  // ── Social Posts ──────────────────────────────────────────────────────────

  app.get("/api/social/posts", requireFeature("social"), async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required." });
    const limit = Math.min(parseInt((req.query.limit as string) || "20", 10), 200);
    const offset = parseInt((req.query.offset as string) || "0", 10);
    const tab = (req.query.tab as string) || "feed";

    const TAB_TYPES: Record<string, string[]> = {
      career: ["career_update", "cert_earned", "achievement"],
      study: ["study_milestone"],
    };
    const typeFilter = TAB_TYPES[tab];

    const whereClause = typeFilter ? inArray(socialPosts.postType, typeFilter) : undefined;

    const posts = await db
      .select({
        id: socialPosts.id,
        text: socialPosts.text,
        imageUrl: socialPosts.imageUrl,
        postType: socialPosts.postType,
        createdAt: socialPosts.createdAt,
        userId: socialPosts.userId,
        authorName: users.fullName,
        authorUsername: users.username,
        authorRank: users.rank,
        authorPhoto: users.profilePhoto,
        authorTargetPosition: users.targetPosition,
      })
      .from(socialPosts)
      .leftJoin(users, eq(socialPosts.userId, users.id))
      .where(whereClause)
      .orderBy(desc(socialPosts.createdAt))
      .limit(limit)
      .offset(offset);

    const postIds = posts.map(p => p.id);
    const reactions = postIds.length > 0
      ? await db.select().from(socialReactions).where(inArray(socialReactions.postId, postIds))
      : [];

    const reactionsByPost: Record<number, { emoji: string; count: number; myReaction: boolean }[]> = {};
    for (const r of reactions) {
      if (!reactionsByPost[r.postId]) reactionsByPost[r.postId] = [];
      const existing = reactionsByPost[r.postId].find(x => x.emoji === r.emoji);
      if (existing) {
        existing.count++;
        if (r.userId === req.user.id) existing.myReaction = true;
      } else {
        reactionsByPost[r.postId].push({ emoji: r.emoji, count: 1, myReaction: r.userId === req.user.id });
      }
    }

    return res.json(posts.map(p => ({
      ...p,
      reactions: reactionsByPost[p.id] || [],
    })));
  });

  app.post("/api/social/posts", requireFeature("social"), async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required." });
    const { text, imageUrl, postType } = req.body;
    if (!text || typeof text !== "string" || text.trim().length === 0) {
      return res.status(400).json({ message: "Post text is required." });
    }
    if (text.trim().length > 1000) {
      return res.status(400).json({ message: "Post text is too long (max 1000 characters)." });
    }
    const VALID_POST_TYPES = ["post", "achievement", "cert_earned", "career_update", "study_milestone"];
    const resolvedType = VALID_POST_TYPES.includes(postType) ? postType : "post";
    const [post] = await db.insert(socialPosts).values({
      userId: req.user.id,
      text: text.trim(),
      imageUrl: imageUrl || null,
      postType: resolvedType,
    }).returning();
    return res.status(201).json(post);
  });

  app.delete("/api/social/posts/:id", requireFeature("social"), async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required." });
    const postId = parseInt(req.params.id, 10);
    if (isNaN(postId)) return res.status(400).json({ message: "Invalid post ID." });
    const [post] = await db.select().from(socialPosts).where(eq(socialPosts.id, postId));
    if (!post) return res.status(404).json({ message: "Post not found." });
    if (post.userId !== req.user.id) return res.status(403).json({ message: "Not authorised." });
    await db.delete(socialReactions).where(eq(socialReactions.postId, postId));
    await db.delete(socialPosts).where(eq(socialPosts.id, postId));
    return res.json({ success: true });
  });

  app.post("/api/social/posts/:id/reactions", requireFeature("social"), async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required." });
    const postId = parseInt(req.params.id, 10);
    if (isNaN(postId)) return res.status(400).json({ message: "Invalid post ID." });
    const emoji = req.body.emoji || "👍";
    const allowed = ["👍", "🎉", "💡", "⚓"];
    if (!allowed.includes(emoji)) return res.status(400).json({ message: "Invalid emoji." });
    const existing = await db.select().from(socialReactions)
      .where(and(eq(socialReactions.postId, postId), eq(socialReactions.userId, req.user.id)));
    if (existing.length > 0) {
      if (existing[0].emoji === emoji) {
        await db.delete(socialReactions).where(eq(socialReactions.id, existing[0].id));
        return res.json({ removed: true });
      }
      await db.update(socialReactions).set({ emoji }).where(eq(socialReactions.id, existing[0].id));
      return res.json({ updated: true, emoji });
    }
    await db.insert(socialReactions).values({ postId, userId: req.user.id, emoji });
    return res.json({ added: true, emoji });
  });

  app.delete("/api/social/posts/:id/reactions", requireFeature("social"), async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required." });
    const postId = parseInt(req.params.id, 10);
    if (isNaN(postId)) return res.status(400).json({ message: "Invalid post ID." });
    await db.delete(socialReactions).where(
      and(eq(socialReactions.postId, postId), eq(socialReactions.userId, req.user.id))
    );
    return res.json({ removed: true });
  });

  app.post(
    "/api/social/posts/upload-image",
    requireFeature("social"),
    (req, res, next) => {
      if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required." });
      next();
    },
    socialImageUpload.single("image"),
    async (req, res) => {
      if (!req.file) return res.status(400).json({ message: "No image file provided." });
      const imageUrl = `/uploads/social/${req.file.filename}`;
      return res.json({ imageUrl });
    }
  );

  // ── End Social Posts ───────────────────────────────────────────────────────

  // Vessels in common — crew discovery (sources: sea_time_entries + crew_roles)
  app.get("/api/social/vessels-in-common", requireFeature("social"), async (req, res) => {

    // Get my vessel IDs from both sea_time_entries and crew_roles
    const [mySeaEntries, myCrewRoles] = await Promise.all([
      db.select({ vesselId: seaTimeEntries.vesselId })
        .from(seaTimeEntries).where(eq(seaTimeEntries.userId, req.user.id)),
      db.select({ vesselId: crewRoles.vesselId })
        .from(crewRoles).where(eq(crewRoles.userId, req.user.id)),
    ]);
    const myVesselIds = Array.from(new Set([
      ...mySeaEntries.map(e => e.vesselId),
      ...myCrewRoles.map(r => r.vesselId),
    ]));
    if (myVesselIds.length === 0) return res.json([]);

    // Get my existing connections (already accepted or pending)
    const myFriendships = await db.select().from(friendships).where(
      or(eq(friendships.userId1, req.user.id), eq(friendships.userId2, req.user.id))
    );
    const connectedIds = new Set([
      req.user.id,
      ...myFriendships.map(f => f.userId1 === req.user.id ? f.userId2 : f.userId1),
    ]);

    // Find other users on those vessels from both sources
    const [othersFromSea, othersFromRoles] = await Promise.all([
      db.select({ userId: seaTimeEntries.userId, vesselId: seaTimeEntries.vesselId })
        .from(seaTimeEntries)
        .where(and(inArray(seaTimeEntries.vesselId, myVesselIds), ne(seaTimeEntries.userId, req.user.id))),
      db.select({ userId: crewRoles.userId, vesselId: crewRoles.vesselId })
        .from(crewRoles)
        .where(and(inArray(crewRoles.vesselId, myVesselIds), ne(crewRoles.userId, req.user.id))),
    ]);
    const allOthers = [...othersFromSea, ...othersFromRoles];

    // Group by user, excluding already-connected users
    const byUser: Record<number, Set<number>> = {};
    for (const o of allOthers) {
      if (connectedIds.has(o.userId)) continue;
      if (!byUser[o.userId]) byUser[o.userId] = new Set();
      byUser[o.userId].add(o.vesselId);
    }

    const allCandidateIds = Object.keys(byUser).map(Number);
    if (allCandidateIds.length === 0) return res.json([]);

    // Filter to public profiles only and limit to 5
    const candidateUsers = await db.select({
      id: users.id, username: users.username, fullName: users.fullName,
      rank: users.rank, profilePhoto: users.profilePhoto, totalSeaTime: users.totalSeaTime,
    }).from(users).where(
      and(
        inArray(users.id, allCandidateIds),
        // Treat NULL privacy_settings as public
        sql`COALESCE(${users.privacySettings}->>'profileVisibility', 'public') != 'private'`
      )
    ).limit(5);

    if (candidateUsers.length === 0) return res.json([]);

    // Get vessel names for shared vessel IDs
    const allSharedVesselIds = Array.from(new Set(Object.values(byUser).flatMap(s => Array.from(s))));
    const sharedVessels = await db.select({ id: vessels.id, name: vessels.name })
      .from(vessels).where(inArray(vessels.id, allSharedVesselIds));
    const vesselNameMap: Record<number, string> = {};
    sharedVessels.forEach(v => { vesselNameMap[v.id] = v.name; });

    const result = candidateUsers.map(u => {
      const fs = myFriendships.find(f =>
        (f.userId1 === req.user.id && f.userId2 === u.id) ||
        (f.userId2 === req.user.id && f.userId1 === u.id)
      );
      let friendStatus: "none" | "pending_sent" | "pending_received" | "friends" = "none";
      if (fs) {
        if (fs.status === "accepted") friendStatus = "friends";
        else if (fs.userId1 === req.user.id) friendStatus = "pending_sent";
        else friendStatus = "pending_received";
      }
      const sharedVesselNames = Array.from(byUser[u.id] || new Set())
        .map((id: number) => vesselNameMap[id]).filter(Boolean);
      return { user: u, sharedVessels: sharedVesselNames, friendStatus };
    });

    res.json(result);
  });

  // === STUDY XP SYNC & LEADERBOARD ===

  const STUDY_LEVELS = [
    { xp: 0,    title: "Cadet" },
    { xp: 150,  title: "Watchkeeper" },
    { xp: 350,  title: "Able Seaman" },
    { xp: 600,  title: "OOW Trainee" },
    { xp: 900,  title: "Officer of the Watch" },
    { xp: 1300, title: "Senior OOW" },
    { xp: 1800, title: "Chief Officer" },
    { xp: 2500, title: "Master" },
    { xp: 3500, title: "Commodore" },
  ];

  function computeRankTitle(xp: number): string {
    let title = STUDY_LEVELS[0].title;
    for (const level of STUDY_LEVELS) {
      if (xp >= level.xp) title = level.title;
      else break;
    }
    return title;
  }

  app.post("/api/study/sync-xp", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const { totalXp, currentStreak } = req.body;
    if (typeof totalXp !== "number" || totalXp < 0) {
      return res.status(400).json({ error: "Invalid XP value" });
    }
    const update: Record<string, number> = { studyXp: Math.floor(totalXp) };
    if (typeof currentStreak === "number" && currentStreak >= 0) {
      update.studyStreak = Math.floor(currentStreak);
    }
    await db.update(users).set(update).where(eq(users.id, req.user.id));
    res.json({ ok: true, studyXp: update.studyXp });
  });

  app.get("/api/syllabus/completions", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const rows = await db
      .select({ bulletId: syllabusCompletions.bulletId })
      .from(syllabusCompletions)
      .where(eq(syllabusCompletions.userId, req.user.id));
    res.json(rows.map((r) => r.bulletId));
  });

  app.post("/api/syllabus/completions/:bulletId", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const { bulletId } = req.params;
    if (!bulletId || bulletId.length > 100) return res.status(400).json({ error: "Invalid bulletId" });
    const existing = await db
      .select({ id: syllabusCompletions.id })
      .from(syllabusCompletions)
      .where(and(eq(syllabusCompletions.userId, req.user.id), eq(syllabusCompletions.bulletId, bulletId)))
      .limit(1);
    if (existing.length === 0) {
      await db.insert(syllabusCompletions).values({ userId: req.user.id, bulletId });
    }
    return res.json({ completed: true });
  });

  app.delete("/api/syllabus/completions/:bulletId", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const { bulletId } = req.params;
    if (!bulletId || bulletId.length > 100) return res.status(400).json({ error: "Invalid bulletId" });
    await db.delete(syllabusCompletions)
      .where(and(eq(syllabusCompletions.userId, req.user.id), eq(syllabusCompletions.bulletId, bulletId)));
    return res.json({ completed: false });
  });

  app.get("/api/study/progress", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const [row] = await db
      .select({ studyXp: users.studyXp, studyStreak: users.studyStreak })
      .from(users)
      .where(eq(users.id, req.user.id))
      .limit(1);
    const xp = row?.studyXp ?? 0;
    const streak = row?.studyStreak ?? 0;
    const levelInfo = STUDY_LEVELS.reduce(
      (acc, l, i) => xp >= l.xp ? { level: i + 1, title: l.title, xpRequired: l.xp, nextXp: STUDY_LEVELS[i + 1]?.xp ?? null } : acc,
      { level: 1, title: STUDY_LEVELS[0].title, xpRequired: 0, nextXp: STUDY_LEVELS[1]?.xp ?? null }
    );
    res.json({
      totalXP: xp,
      currentStreak: streak,
      currentLevel: levelInfo.level,
      levelTitle: levelInfo.title,
      xpInLevel: xp - levelInfo.xpRequired,
      xpNeeded: levelInfo.nextXp != null ? levelInfo.nextXp - levelInfo.xpRequired : null,
    });
  });

  app.get("/api/study/leaderboard/global", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const userId = req.user.id;
    const cols = { id: users.id, username: users.username, fullName: users.fullName, studyXp: users.studyXp, studyStreak: users.studyStreak };
    const top50 = await db.select(cols).from(users).orderBy(desc(users.studyXp)).limit(50);
    const meInList = top50.some(r => r.id === userId);
    if (!meInList) {
      const [me] = await db.select(cols).from(users).where(eq(users.id, userId));
      if (me) top50.push(me);
    }
    res.json(top50.map(r => ({ ...r, rankTitle: computeRankTitle(r.studyXp ?? 0) })));
  });

  app.get("/api/study/leaderboard/friends", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const userId = req.user.id;
    const accepted = await db.select().from(friendships).where(
      and(
        or(eq(friendships.userId1, userId), eq(friendships.userId2, userId)),
        eq(friendships.status, "accepted")
      )
    );
    const friendIds = [userId, ...accepted.map(f => f.userId1 === userId ? f.userId2 : f.userId1)];
    const cols = { id: users.id, username: users.username, fullName: users.fullName, studyXp: users.studyXp, studyStreak: users.studyStreak };
    const rows = await db.select(cols).from(users)
      .where(sql`${users.id} IN (${sql.join(friendIds.map(id => sql`${id}`), sql`, `)})`)
      .orderBy(desc(users.studyXp));
    res.json(rows.map(r => ({ ...r, rankTitle: computeRankTitle(r.studyXp ?? 0) })));
  });

  // === VESSELS ===
  app.get("/api/vessels/lookup/:imo", async (req, res) => {
    const imo = req.params.imo;
    if (!imo || imo.length < 7) {
      return res.status(400).json({ error: "Valid IMO number required (7 digits)" });
    }
    try {
      const vessel = await aisGetVesselDetails(imo);
      if (!vessel) {
        return res.status(404).json({ error: "Vessel not found" });
      }
      res.json(vessel);
    } catch (error) {
      console.error('Vessel lookup error:', error);
      res.status(500).json({ error: "Failed to lookup vessel" });
    }
  });

  app.get("/api/vessels/recent", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    try {
      const rawLimit = parseInt(String(req.query.limit ?? "20"), 10);
      const limit = Math.min(Math.max(1, isNaN(rawLimit) ? 20 : rawLimit), 50);
      const recentVessels = await storage.getRecentVessels(req.user.id, limit);
      res.json(recentVessels);
    } catch (err) {
      console.error("Error fetching recent vessels:", err);
      res.json([]);
    }
  });

  app.get(api.vessels.search.path, requireFeature("ais_search"), async (req, res) => {
    const query = req.query.query as string;
    if (!query || query.length < 2) {
      return res.json({ local: [], datalastic: [] });
    }

    type VesselResult = { id: number; name: string; imo: string | null; mmsi: string | null; flag: string | null; type: string | null; length: string | null; imageUrl: string | null; grossTonnage: number | null };

    function scoreVessel(v: VesselResult, q: string, isLocal: boolean): number {
      let score = 0;

      // 1. Vessel type (0–40): yacht types rank highest, commercial lowest
      const t = (v.type ?? "").toLowerCase();
      const isYacht = /motor\s?yacht|sailing\s?yacht|\bmy\b|\bsy\b|superyacht|yacht|pleasure/.test(t);
      const isCommercial = /cargo|tanker|ferry|trawler|fishing|bulk|container|supply|offshore|tug|dredg/.test(t);
      if (isYacht) score += 40;
      else if (isCommercial) score += 0;
      else score += 20; // unknown type → mid-range

      // 2. Size tier tuned to MCA superyacht definitions (0–30)
      const len = v.length ? parseFloat(v.length) : null;
      if (len !== null && len > 1) {
        if (len >= 24) score += 30;       // superyacht (MCA large yacht threshold)
        else if (len >= 15) score += 15;  // mid-size yacht
        else score += 5;                  // small vessel
      } else {
        score += 15;                      // no size data or suspect ≤1 → mid-range
      }

      // 3. IMO presence (0–10): registered vessels with AIS capability
      if (v.imo) score += 10;

      // 4. Identifier or name match quality (0–25)
      const qTrimmed = q.trim();
      const name = v.name.toLowerCase();
      const qLower = qTrimmed.toLowerCase();
      if ((v.imo && v.imo === qTrimmed) || (v.mmsi && v.mmsi === qTrimmed)) {
        score += 25; // exact IMO/MMSI match — highest priority signal
      } else if (name === qLower) score += 20;
      else if (name.startsWith(qLower)) score += 15;
      else if (name.includes(qLower)) score += 10;

      // 5. Local source bonus (0–15): already in user's fleet
      if (isLocal) score += 15;

      return score;
    }

    function sortByScore(arr: VesselResult[], isLocal: boolean): (VesselResult & { score: number })[] {
      return arr
        .map(v => ({ ...v, score: scoreVessel(v, query, isLocal) }))
        .sort((a, b) => b.score - a.score);
    }

    const local: VesselResult[] = [];
    const datalastic: VesselResult[] = [];
    const usedKeys = new Set<string>();

    if (/^\d{7,9}$/.test(query.trim()) && isAISConfigured()) {
      const numericQuery = query.trim();
      try {
        const isMMSI = numericQuery.length === 9;
        const provider = getActiveProvider();
        const vesselDetails = isMMSI
          ? await provider.findVesselByMMSI(numericQuery)
          : await aisGetVesselDetails(numericQuery);
        if (vesselDetails && vesselDetails.name) {
          const key = vesselDetails.imo || vesselDetails.mmsi || vesselDetails.name.toLowerCase();
          usedKeys.add(key);
          datalastic.push({
            id: 8000,
            name: vesselDetails.name,
            imo: vesselDetails.imo || null,
            mmsi: vesselDetails.mmsi || null,
            flag: vesselDetails.flag || null,
            type: vesselDetails.type || null,
            length: vesselDetails.length ? String(vesselDetails.length) : null,
            imageUrl: vesselDetails.imageUrl || null,
            grossTonnage: vesselDetails.grossTonnage ?? null,
          });
        }
      } catch (err) {
        console.error('AIS vessel lookup error:', err);
      }
    }

    const localResults = await storage.searchVessels(query);
    localResults.forEach(v => {
      const key = v.imo || v.mmsi || v.name.toLowerCase();
      if (!usedKeys.has(key)) {
        usedKeys.add(key);
        local.push({
          id: v.id,
          name: v.name,
          imo: v.imo || null,
          mmsi: v.mmsi || null,
          flag: v.flag || null,
          type: v.vesselType || null,
          length: v.vesselLength ? String(v.vesselLength) : null,
          imageUrl: v.imageUrl || null,
          grossTonnage: v.grossTonnage ?? null,
        });
      }
    });

    if (query.length >= 3) {
      try {
        const provider = getHistoryProvider();
        let searchResults = await provider.searchVesselsByName(query.trim());

        if (searchResults.length === 0) {
          const singleResult = await provider.findVesselByName(query.trim());
          if (singleResult) searchResults = [singleResult];
        }

        let nextId = 8500;
        for (const vessel of searchResults) {
          const key = vessel.imo || vessel.mmsi || vessel.name?.toLowerCase() || "";
          if (vessel.name && !usedKeys.has(key)) {
            usedKeys.add(key);
            datalastic.push({
              id: nextId++,
              name: vessel.name,
              imo: vessel.imo || null,
              mmsi: vessel.mmsi || null,
              flag: vessel.flag || null,
              type: vessel.type || null,
              length: vessel.length ? String(vessel.length) : null,
              imageUrl: vessel.imageUrl || null,
              grossTonnage: vessel.grossTonnage ?? null,
            });
          }
        }
      } catch {
        try {
          const fallbackProvider = getHistoryProvider();
          const singleResult = await fallbackProvider.findVesselByName(query.trim());
          const fbKey = singleResult?.imo || singleResult?.mmsi || singleResult?.name?.toLowerCase() || "";
          if (singleResult && singleResult.name && !usedKeys.has(fbKey)) {
            usedKeys.add(fbKey);
            datalastic.push({
              id: 8500,
              name: singleResult.name,
              imo: singleResult.imo || null,
              mmsi: singleResult.mmsi || null,
              flag: singleResult.flag || null,
              type: singleResult.type || null,
              length: singleResult.length ? String(singleResult.length) : null,
              imageUrl: singleResult.imageUrl || null,
              grossTonnage: singleResult.grossTonnage ?? null,
            });
          }
        } catch {}
      }
    }

    res.json({ local: sortByScore(local, true).slice(0, 15), datalastic: sortByScore(datalastic, false).slice(0, 10) });
  });

  app.post(api.vessels.create.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const vesselData = { ...req.body };
    if (vesselData.length && !vesselData.vesselLength) {
      vesselData.vesselLength = parseInt(vesselData.length, 10) || null;
    }
    const vessel = await storage.createVessel(vesselData);
    res.status(201).json(vessel);
  });

  // === SEA TIME ===
  app.get(api.seaTime.list.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const entries = await storage.getSeaTimeEntries(req.user.id);
    res.json(entries);
  });

  app.post(api.seaTime.create.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    
    const source = req.body.source || "manual";
    const entryBody = { ...req.body, source };
    
    let vesselId = req.body.vesselId;
    if (vesselId >= 5000) {
      const vesselName = req.body.vesselName;
      const vesselImo = req.body.vesselImo;
      const vesselFlag = req.body.vesselFlag;
      const vesselType = req.body.vesselType;
      const vesselLengthVal = req.body.vesselLength;
      
      let existingVessel: any = null;
      if (vesselImo) {
        const [found] = await db.select().from(vessels).where(eq(vessels.imo, vesselImo));
        existingVessel = found;
      }
      if (!existingVessel && vesselName) {
        const [found] = await db.select().from(vessels).where(eq(vessels.name, vesselName));
        existingVessel = found;
      }
      
      if (existingVessel) {
        vesselId = existingVessel.id;
      } else if (vesselName) {
        const newVessel = await storage.createVessel({
          name: vesselName,
          imo: vesselImo || null,
          mmsi: null,
          flag: vesselFlag || null,
          vesselType: vesselType || null,
          vesselLength: vesselLengthVal ? parseInt(String(vesselLengthVal), 10) || null : null,
          imageUrl: null,
          grossTonnage: null,
        } as any);
        vesselId = newVessel.id;
      }
      entryBody.vesselId = vesselId;
    }
    
    const entryDate = entryBody.date || entryBody.startDate;
    if (entryDate) {
      const blocks = await db.select().from(calendarBlocks).where(eq(calendarBlocks.userId, req.user.id));
      const blocked = blocks.find(b => {
        const start = new Date(b.startDate);
        const end = new Date(b.endDate);
        const d = new Date(entryDate);
        return d >= start && d <= end;
      });
      if (blocked) {
        return res.status(400).json({ errors: [`This date falls within a blocked ${blocked.blockType} period (${blocked.startDate} to ${blocked.endDate}). Remove the block first to log sea time.`] });
      }
    }

    const existingEntries = await db.select().from(seaTimeEntries).where(eq(seaTimeEntries.userId, req.user.id));
    const sameVesselEntries = existingEntries.filter(e => e.vesselId === vesselId);
    const otherVesselEntries = existingEntries.filter(e => e.vesselId !== vesselId);
    const validationErrors = validateSeaTimeEntry(entryBody, otherVesselEntries);
    if (validationErrors.length > 0) {
      return res.status(400).json({ errors: validationErrors });
    }
    
    const seaDayType = req.body.seaDayType;
    const flags = seaDayType ? SEA_DAY_TYPE_FLAGS[seaDayType] : null;

    const newStart = entryBody.startDate || entryBody.date;
    const newEnd = entryBody.endDate || newStart;
    const newStartDate = new Date(newStart + "T00:00:00Z");
    const newEndDate = new Date(newEnd + "T00:00:00Z");

    const fmtDate = (d: Date) => d.toISOString().split("T")[0];
    const dayCount = (s: Date, e: Date) => Math.floor((e.getTime() - s.getTime()) / 86400000) + 1;

    for (const existing of sameVesselEntries) {
      const existStart = new Date(existing.startDate + "T00:00:00Z");
      const existEnd = existing.endDate ? new Date(existing.endDate + "T00:00:00Z") : existStart;

      const overlaps = newStartDate <= existEnd && newEndDate >= existStart;
      if (!overlaps) continue;

      const hasBefore = existStart < newStartDate;
      const hasAfter = existEnd > newEndDate;

      if (hasBefore && hasAfter) {
        const beforeEnd = new Date(newStartDate);
        beforeEnd.setUTCDate(beforeEnd.getUTCDate() - 1);
        await db.update(seaTimeEntries)
          .set({ endDate: fmtDate(beforeEnd), days: dayCount(existStart, beforeEnd) })
          .where(eq(seaTimeEntries.id, existing.id));

        const afterStart = new Date(newEndDate);
        afterStart.setUTCDate(afterStart.getUTCDate() + 1);
        const { id, ...rest } = existing;
        await db.insert(seaTimeEntries).values({
          ...rest,
          startDate: fmtDate(afterStart),
          endDate: fmtDate(existEnd),
          days: dayCount(afterStart, existEnd),
        } as any);
      } else if (hasBefore) {
        const beforeEnd = new Date(newStartDate);
        beforeEnd.setUTCDate(beforeEnd.getUTCDate() - 1);
        await db.update(seaTimeEntries)
          .set({ endDate: fmtDate(beforeEnd), days: dayCount(existStart, beforeEnd) })
          .where(eq(seaTimeEntries.id, existing.id));
      } else if (hasAfter) {
        const afterStart = new Date(newEndDate);
        afterStart.setUTCDate(afterStart.getUTCDate() + 1);
        await db.update(seaTimeEntries)
          .set({ startDate: fmtDate(afterStart), days: dayCount(afterStart, existEnd) })
          .where(eq(seaTimeEntries.id, existing.id));
      } else {
        await db.delete(seaTimeEntries).where(eq(seaTimeEntries.id, existing.id));
      }
    }
    
    let aisData: { aisValidated?: boolean; aisAverageSog?: number; aisDistanceNm?: number; aisValidationScore?: number; validationStatus?: string; movementHours?: number; distanceNm?: number; seaDayType?: string | null } = {};
    let aisWarning: string | null = null;

    if (source === "ais_live" && isAISConfigured()) {
      try {
        const [vessel] = await db.select().from(vessels).where(eq(vessels.id, vesselId));
        if (vessel?.imo) {
          const entryStart = entryBody.startDate as string;
          const entryEnd = (entryBody.endDate as string) || entryStart;
          console.log(`[SEA-TIME][AIS] source=ais_live imo=${vessel.imo} start=${entryStart} end=${entryEnd}`);

          const vesselDetails = await aisGetVesselDetails(vessel.imo).catch(() => null);
          if (vesselDetails) {
            const updateFields: Record<string, any> = {};
            if (vesselDetails.mmsi && !vessel.mmsi) updateFields.mmsi = vesselDetails.mmsi;
            if (vesselDetails.flag && !vessel.flag) updateFields.flag = vesselDetails.flag;
            if (vesselDetails.grossTonnage && !vessel.grossTonnage) updateFields.grossTonnage = Number(vesselDetails.grossTonnage);
            if (vesselDetails.type && !vessel.vesselType) updateFields.vesselType = vesselDetails.type;
            if (vesselDetails.length && (!vessel.vesselLength || vessel.vesselLength <= 1)) updateFields.vesselLength = Number(vesselDetails.length);
            if (Object.keys(updateFields).length > 0) {
              await db.update(vessels).set(updateFields).where(eq(vessels.id, vesselId));
            }
          }

          const analysis = await analyzeSeaPeriod(vessel.imo, entryStart, entryEnd);

          if (analysis) {
            const isHighConfidence = analysis.confidence >= 80;
            const validationStatus = isHighConfidence ? "validated" : "pending";
            console.log(`[SEA-TIME][AIS] analysis result: type=${analysis.serviceType} conf=${analysis.confidence} dist=${analysis.distanceNM} status=${validationStatus}`);
            aisData = {
              aisValidated: isHighConfidence,
              aisAverageSog: analysis.avgSOG,
              aisDistanceNm: analysis.distanceNM,
              distanceNm: analysis.distanceNM,
              aisValidationScore: analysis.confidence,
              validationStatus,
              movementHours: analysis.movementHours,
              seaDayType: analysis.serviceType,
            };
          } else {
            console.warn(`[SEA-TIME][AIS] No track data for IMO ${vessel.imo} ${entryStart}–${entryEnd} — marking as ais_unavailable`);
            aisWarning = "No AIS track data found for this period. Entry saved as unclassified.";
            aisData = {
              aisValidated: false,
              aisValidationScore: 0,
              validationStatus: "ais_unavailable",
              seaDayType: null,
            };
          }

          if (aisData.seaDayType) {
            const aisFlags = SEA_DAY_TYPE_FLAGS[aisData.seaDayType as keyof typeof SEA_DAY_TYPE_FLAGS];
            if (aisFlags) {
              Object.assign(aisData, {
                countsOnboardService: aisFlags.countsOnboardService,
                countsActualSea: aisFlags.countsActualSea,
                countsQualifyingSea: aisFlags.countsQualifyingSea,
                excludedFromOow: aisFlags.excludedFromOow,
              });
            }
          }
        }
      } catch (err) {
        console.error("[SEA-TIME][AIS] Auto-population failed:", err);
        aisWarning = "AIS analysis failed. Entry saved as unclassified.";
        aisData = {
          aisValidated: false,
          validationStatus: "ais_unavailable",
          seaDayType: null,
        };
      }
    }

    if (source === "ais_live" && !aisData.seaDayType && !aisData.validationStatus) {
      console.warn("[SEA-TIME][AIS] No AIS data available — marking as ais_unavailable");
      aisWarning = aisWarning || "No AIS data available for this vessel.";
      aisData = {
        seaDayType: null,
        aisValidated: false,
        validationStatus: "ais_unavailable",
      };
    }

    const entryData = {
      ...entryBody,
      userId: req.user.id,
      vesselId,
      position: VESSEL_POSITIONS.includes(req.body.position) ? req.body.position : "Deckhand",
      entrySource: source,
      verificationStatus: "manual_unverified",
      isBridgeWatch: false,
      countsBridgeWatch: false,
      countsTotalSeatime: flags?.countsQualifyingSea ?? true,
      countsActualSeaService: flags?.countsActualSea ?? false,
      countsOnboardService: flags?.countsOnboardService ?? true,
      countsActualSea: flags?.countsActualSea ?? false,
      countsQualifyingSea: flags?.countsQualifyingSea ?? false,
      excludedFromOow: flags?.excludedFromOow ?? false,
      met4hrThreshold: req.body.met4hrThreshold ?? true,
      dualRoleEngineDeck: req.body.dualRoleEngineDeck ?? false,
      operationalStatus: req.body.operationalStatus || 'operational',
      movementHours: req.body.movementHours != null ? parseFloat(req.body.movementHours) : null,
      atAnchor: req.body.atAnchor ?? false,
      deckRole: req.body.deckRole ?? true,
      engineeringRole: req.body.engineeringRole ?? false,
      watchkeepingDeck: req.body.watchkeepingDeck ?? false,
      watchkeepingEngineering: req.body.watchkeepingEngineering ?? false,
      notes: req.body.notes || null,
      ...aisData,
    };
    delete (entryData as any).vesselName;
    delete (entryData as any).vesselImo;
    delete (entryData as any).vesselFlag;
    delete (entryData as any).vesselType;
    delete (entryData as any).vesselLength;
    const entry = await storage.createSeaTimeEntry(entryData);

    // Generate per-day AIS breakdown for AIS-sourced entries
    if (source === "ais_live") {
      generateDailyBreakdown(entry.id, req.user.id, entry.startDate, entry.endDate || entry.startDate, vesselId).catch((err) => {
        console.error("[AIS] Daily breakdown generation failed:", err);
      });
    }

    const responseBody = aisWarning ? { ...entry, _warning: aisWarning } : entry;
    res.status(201).json(responseBody);
  });

  app.post("/api/sea-time/with-leave", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();

    const { leavePeriods, ...mainBody } = req.body;

    if (!Array.isArray(leavePeriods) || leavePeriods.length === 0) {
      return res.status(400).json({ message: "leavePeriods array is required and must not be empty" });
    }

    const contractStart = mainBody.startDate;
    const contractEnd = mainBody.endDate || contractStart;

    if (!contractStart) {
      return res.status(400).json({ message: "startDate is required" });
    }

    const contractStartDate = new Date(contractStart + "T00:00:00Z");
    const contractEndDate = new Date(contractEnd + "T00:00:00Z");

    for (let i = 0; i < leavePeriods.length; i++) {
      const lp = leavePeriods[i];
      if (!lp.startDate || !lp.endDate) {
        return res.status(400).json({ message: `Leave period ${i + 1}: both startDate and endDate are required` });
      }
      const lpStart = new Date(lp.startDate + "T00:00:00Z");
      const lpEnd = new Date(lp.endDate + "T00:00:00Z");
      if (lpStart < contractStartDate || lpEnd > contractEndDate) {
        return res.status(400).json({ message: `Leave period ${i + 1} (${lp.startDate} to ${lp.endDate}) falls outside the contract range (${contractStart} to ${contractEnd})` });
      }
      if (lpEnd < lpStart) {
        return res.status(400).json({ message: `Leave period ${i + 1}: end date must be on or after start date` });
      }
    }

    for (let i = 0; i < leavePeriods.length; i++) {
      for (let j = i + 1; j < leavePeriods.length; j++) {
        const a = leavePeriods[i];
        const b = leavePeriods[j];
        const aStart = new Date(a.startDate + "T00:00:00Z");
        const aEnd = new Date(a.endDate + "T00:00:00Z");
        const bStart = new Date(b.startDate + "T00:00:00Z");
        const bEnd = new Date(b.endDate + "T00:00:00Z");
        if (aStart <= bEnd && bStart <= aEnd) {
          return res.status(400).json({ message: `Leave periods ${i + 1} and ${j + 1} overlap` });
        }
      }
    }

    const source = mainBody.source || "manual";
    const entryBody = { ...mainBody, source };

    let vesselId = mainBody.vesselId;
    if (vesselId >= 5000) {
      const vesselName = mainBody.vesselName;
      const vesselImo = mainBody.vesselImo;
      const vesselFlag = mainBody.vesselFlag;
      const vesselType = mainBody.vesselType;
      const vesselLengthVal = mainBody.vesselLength;

      let existingVessel: any = null;
      if (vesselImo) {
        const [found] = await db.select().from(vessels).where(eq(vessels.imo, vesselImo));
        existingVessel = found;
      }
      if (!existingVessel && vesselName) {
        const [found] = await db.select().from(vessels).where(eq(vessels.name, vesselName));
        existingVessel = found;
      }

      if (existingVessel) {
        vesselId = existingVessel.id;
      } else if (vesselName) {
        const newVessel = await storage.createVessel({
          name: vesselName,
          imo: vesselImo || null,
          mmsi: null,
          flag: vesselFlag || null,
          vesselType: vesselType || null,
          vesselLength: vesselLengthVal ? parseInt(String(vesselLengthVal), 10) || null : null,
          imageUrl: null,
          grossTonnage: null,
        } as any);
        vesselId = newVessel.id;
      }
      entryBody.vesselId = vesselId;
    }

    const entryDate = entryBody.date || entryBody.startDate;
    if (entryDate) {
      const blocks = await db.select().from(calendarBlocks).where(eq(calendarBlocks.userId, req.user.id));
      const blocked = blocks.find((b: any) => {
        const start = new Date(b.startDate);
        const end = new Date(b.endDate);
        const d = new Date(entryDate);
        return d >= start && d <= end;
      });
      if (blocked) {
        return res.status(400).json({ message: `This date falls within a blocked ${(blocked as any).blockType} period (${(blocked as any).startDate} to ${(blocked as any).endDate}). Remove the block first.` });
      }
    }

    const existingEntries = await db.select().from(seaTimeEntries).where(eq(seaTimeEntries.userId, req.user.id));
    const sameVesselEntries = existingEntries.filter(e => e.vesselId === vesselId);
    const otherVesselEntries = existingEntries.filter(e => e.vesselId !== vesselId);
    const validationErrors = validateSeaTimeEntry(entryBody, otherVesselEntries);
    if (validationErrors.length > 0) {
      return res.status(400).json({ errors: validationErrors });
    }

    const seaDayType = mainBody.seaDayType;
    const flags = seaDayType ? SEA_DAY_TYPE_FLAGS[seaDayType] : null;
    const leaveFlags = SEA_DAY_TYPE_FLAGS["on_leave"];

    const newStart = entryBody.startDate || entryBody.date;
    const newEnd = entryBody.endDate || newStart;
    const newStartDate = new Date(newStart + "T00:00:00Z");
    const newEndDate = new Date(newEnd + "T00:00:00Z");

    const fmtDate = (d: Date) => d.toISOString().split("T")[0];
    const dayCount = (s: Date, e: Date) => Math.floor((e.getTime() - s.getTime()) / 86400000) + 1;

    for (const existing of sameVesselEntries) {
      const existStart = new Date(existing.startDate + "T00:00:00Z");
      const existEnd = existing.endDate ? new Date(existing.endDate + "T00:00:00Z") : existStart;

      const overlaps = newStartDate <= existEnd && newEndDate >= existStart;
      if (!overlaps) continue;

      const hasBefore = existStart < newStartDate;
      const hasAfter = existEnd > newEndDate;

      if (hasBefore && hasAfter) {
        const beforeEnd = new Date(newStartDate);
        beforeEnd.setUTCDate(beforeEnd.getUTCDate() - 1);
        await db.update(seaTimeEntries)
          .set({ endDate: fmtDate(beforeEnd), days: dayCount(existStart, beforeEnd) })
          .where(eq(seaTimeEntries.id, existing.id));

        const afterStart = new Date(newEndDate);
        afterStart.setUTCDate(afterStart.getUTCDate() + 1);
        const { id, ...rest } = existing;
        await db.insert(seaTimeEntries).values({
          ...rest,
          startDate: fmtDate(afterStart),
          endDate: fmtDate(existEnd),
          days: dayCount(afterStart, existEnd),
        } as any);
      } else if (hasBefore) {
        const beforeEnd = new Date(newStartDate);
        beforeEnd.setUTCDate(beforeEnd.getUTCDate() - 1);
        await db.update(seaTimeEntries)
          .set({ endDate: fmtDate(beforeEnd), days: dayCount(existStart, beforeEnd) })
          .where(eq(seaTimeEntries.id, existing.id));
      } else if (hasAfter) {
        const afterStart = new Date(newEndDate);
        afterStart.setUTCDate(afterStart.getUTCDate() + 1);
        await db.update(seaTimeEntries)
          .set({ startDate: fmtDate(afterStart), days: dayCount(afterStart, existEnd) })
          .where(eq(seaTimeEntries.id, existing.id));
      } else {
        await db.delete(seaTimeEntries).where(eq(seaTimeEntries.id, existing.id));
      }
    }

    let aisData: { aisValidated?: boolean; aisAverageSog?: number; aisDistanceNm?: number; aisValidationScore?: number; validationStatus?: string; movementHours?: number; distanceNm?: number; seaDayType?: string | null } = {};
    let aisWarning: string | null = null;

    if (source === "ais_live" && isAISConfigured()) {
      try {
        const [vessel] = await db.select().from(vessels).where(eq(vessels.id, vesselId));
        if (vessel?.imo) {
          const entryStart = entryBody.startDate as string;
          const entryEnd = (entryBody.endDate as string) || entryStart;
          console.log(`[SEA-TIME][AIS][with-leave] source=ais_live imo=${vessel.imo} start=${entryStart} end=${entryEnd}`);

          const vesselDetails = await aisGetVesselDetails(vessel.imo).catch(() => null);
          if (vesselDetails) {
            const updateFields: Record<string, any> = {};
            if (vesselDetails.mmsi && !vessel.mmsi) updateFields.mmsi = vesselDetails.mmsi;
            if (vesselDetails.flag && !vessel.flag) updateFields.flag = vesselDetails.flag;
            if (vesselDetails.grossTonnage && !vessel.grossTonnage) updateFields.grossTonnage = Number(vesselDetails.grossTonnage);
            if (vesselDetails.type && !vessel.vesselType) updateFields.vesselType = vesselDetails.type;
            if (vesselDetails.length && (!vessel.vesselLength || vessel.vesselLength <= 1)) updateFields.vesselLength = Number(vesselDetails.length);
            if (Object.keys(updateFields).length > 0) {
              await db.update(vessels).set(updateFields).where(eq(vessels.id, vesselId));
            }
          }

          const analysis = await analyzeSeaPeriod(vessel.imo, entryStart, entryEnd);
          if (analysis) {
            const isHighConfidence = analysis.confidence >= 80;
            const validationStatus = isHighConfidence ? "validated" : "pending";
            aisData = {
              aisValidated: isHighConfidence,
              aisAverageSog: analysis.avgSOG,
              aisDistanceNm: analysis.distanceNM,
              distanceNm: analysis.distanceNM,
              aisValidationScore: analysis.confidence,
              validationStatus,
              movementHours: analysis.movementHours,
              seaDayType: analysis.serviceType,
            };
          } else {
            aisWarning = "No AIS track data found for this period. Entry saved as unclassified.";
            aisData = { aisValidated: false, aisValidationScore: 0, validationStatus: "ais_unavailable", seaDayType: null };
          }

          if (aisData.seaDayType) {
            const aisFlags = SEA_DAY_TYPE_FLAGS[aisData.seaDayType as keyof typeof SEA_DAY_TYPE_FLAGS];
            if (aisFlags) {
              Object.assign(aisData, {
                countsOnboardService: aisFlags.countsOnboardService,
                countsActualSea: aisFlags.countsActualSea,
                countsQualifyingSea: aisFlags.countsQualifyingSea,
                excludedFromOow: aisFlags.excludedFromOow,
              });
            }
          }
        }
      } catch (err) {
        console.error("[SEA-TIME][AIS][with-leave] Auto-population failed:", err);
        aisWarning = "AIS analysis failed. Entry saved as unclassified.";
        aisData = { aisValidated: false, validationStatus: "ais_unavailable", seaDayType: null };
      }
    }

    if (source === "ais_live" && !aisData.seaDayType && !aisData.validationStatus) {
      aisWarning = aisWarning || "No AIS data available for this vessel.";
      aisData = { seaDayType: null, aisValidated: false, validationStatus: "ais_unavailable" };
    }

    const totalDays = Math.floor((contractEndDate.getTime() - contractStartDate.getTime()) / 86400000) + 1;
    let totalLeaveDays = 0;
    for (const lp of leavePeriods) {
      const lpStart = new Date(lp.startDate + "T00:00:00Z");
      const lpEnd = new Date(lp.endDate + "T00:00:00Z");
      totalLeaveDays += Math.floor((lpEnd.getTime() - lpStart.getTime()) / 86400000) + 1;
    }
    const qualifyingDays = totalDays - totalLeaveDays;

    const result = await db.transaction(async (tx) => {
      const mainEntryData = {
        ...entryBody,
        userId: req.user.id,
        vesselId,
        position: VESSEL_POSITIONS.includes(mainBody.position) ? mainBody.position : "Deckhand",
        days: qualifyingDays,
        entrySource: source,
        verificationStatus: "manual_unverified",
        isBridgeWatch: false,
        countsBridgeWatch: false,
        countsTotalSeatime: flags?.countsQualifyingSea ?? true,
        countsActualSeaService: flags?.countsActualSea ?? false,
        countsOnboardService: flags?.countsOnboardService ?? true,
        countsActualSea: flags?.countsActualSea ?? false,
        countsQualifyingSea: flags?.countsQualifyingSea ?? false,
        excludedFromOow: flags?.excludedFromOow ?? false,
        met4hrThreshold: mainBody.met4hrThreshold ?? true,
        dualRoleEngineDeck: mainBody.dualRoleEngineDeck ?? false,
        operationalStatus: mainBody.operationalStatus || "operational",
        movementHours: mainBody.movementHours != null ? parseFloat(mainBody.movementHours) : null,
        atAnchor: mainBody.atAnchor ?? false,
        deckRole: mainBody.deckRole ?? true,
        engineeringRole: mainBody.engineeringRole ?? false,
        watchkeepingDeck: mainBody.watchkeepingDeck ?? false,
        watchkeepingEngineering: mainBody.watchkeepingEngineering ?? false,
        notes: mainBody.notes || null,
        ...aisData,
      };
      delete (mainEntryData as any).vesselName;
      delete (mainEntryData as any).vesselImo;
      delete (mainEntryData as any).vesselFlag;
      delete (mainEntryData as any).vesselType;
      delete (mainEntryData as any).vesselLength;
      delete (mainEntryData as any).leavePeriods;

      const [mainEntry] = await tx.insert(seaTimeEntries).values(mainEntryData as any).returning();

      const leaveEntries = [];
      for (const lp of leavePeriods) {
        const lpStart = new Date(lp.startDate + "T00:00:00Z");
        const lpEnd = new Date(lp.endDate + "T00:00:00Z");
        const lpDays = Math.floor((lpEnd.getTime() - lpStart.getTime()) / 86400000) + 1;

        const leaveEntryData = {
          userId: req.user.id,
          vesselId,
          startDate: lp.startDate,
          endDate: lp.endDate,
          days: lpDays,
          seaDayType: "on_leave",
          source: "manual",
          entrySource: "manual",
          operationalStatus: "on_leave",
          verificationStatus: "manual_unverified",
          isBridgeWatch: false,
          countsBridgeWatch: false,
          countsTotalSeatime: leaveFlags?.countsQualifyingSea ?? false,
          countsActualSeaService: leaveFlags?.countsActualSea ?? false,
          countsOnboardService: leaveFlags?.countsOnboardService ?? false,
          countsActualSea: leaveFlags?.countsActualSea ?? false,
          countsQualifyingSea: leaveFlags?.countsQualifyingSea ?? false,
          excludedFromOow: leaveFlags?.excludedFromOow ?? true,
          met4hrThreshold: false,
          dualRoleEngineDeck: false,
          atAnchor: false,
          deckRole: mainBody.deckRole ?? true,
          engineeringRole: mainBody.engineeringRole ?? false,
          watchkeepingDeck: false,
          watchkeepingEngineering: false,
          movementHours: null,
          distanceNm: null,
        };

        const [leaveEntry] = await tx.insert(seaTimeEntries).values(leaveEntryData as any).returning();
        leaveEntries.push(leaveEntry);
      }

      return { mainEntry, leaveEntries };
    });

    await storage.updateUserTotalSeaTime(req.user.id);

    if (source === "ais_live") {
      generateDailyBreakdown(result.mainEntry.id, req.user.id, result.mainEntry.startDate, result.mainEntry.endDate || result.mainEntry.startDate, vesselId).catch((err) => {
        console.error("[AIS] Daily breakdown generation failed:", err);
      });
    }

    res.status(201).json(result);
  });

  app.post("/api/seatime/auto-entry", requireFeature("ais_import"), async (req, res) => {

    const { vesselId, imo, startDate, endDate, position, confirm, typeOverrides, replaceExisting } = req.body;
    const resolvedPosition = VESSEL_POSITIONS.includes(position) ? position : "Deckhand";
    if (!imo || !startDate || !endDate) {
      return res.status(400).json({ error: "imo, startDate, and endDate are required" });
    }

    try {
      const track = await aisGetHistory(imo, startDate, endDate);
      if (!track || track.length === 0) {
        return res.status(404).json({ error: "No AIS track data available for this vessel and date range" });
      }

      const startMs = new Date(startDate + "T00:00:00Z").getTime();
      const endMs = new Date(endDate + "T23:59:59Z").getTime();
      const daySegments: Map<string, AISTrackPoint[]> = new Map();

      for (let ts = startMs; ts <= endMs; ts += 86400000) {
        const dayStr = new Date(ts).toISOString().split("T")[0];
        daySegments.set(dayStr, []);
      }

      for (const point of track) {
        const pointDate = new Date(point.timestamp).toISOString().split("T")[0];
        if (daySegments.has(pointDate)) {
          daySegments.get(pointDate)!.push(point);
        }
      }

      let existingDates = new Set<string>();
      if (!replaceExisting && vesselId) {
        const existingEntries = await db.select().from(seaTimeEntries).where(
          and(
            eq(seaTimeEntries.userId, req.user.id),
            eq(seaTimeEntries.vesselId, vesselId),
            gte(seaTimeEntries.startDate, startDate),
            lte(seaTimeEntries.startDate, endDate)
          )
        );
        existingDates = new Set(existingEntries.map(e => e.startDate));
      }

      const dailyEntries: Array<{
        date: string;
        serviceType: string;
        distanceNm: number;
        movementHours: number;
        avgSog: number;
        validationScore: number;
        trackPointCount: number;
        yard: string | null;
        flagged: boolean;
        skipped: boolean;
        skipReason?: string;
      }> = [];

      daySegments.forEach((dayTrack, dayStr) => {
        if (existingDates.has(dayStr)) {
          dailyEntries.push({
            date: dayStr,
            serviceType: "skipped",
            distanceNm: 0,
            movementHours: 0,
            avgSog: 0,
            validationScore: 0,
            trackPointCount: 0,
            yard: null,
            flagged: false,
            skipped: true,
            skipReason: "Entry already exists for this date",
          });
          return;
        }

        if (dayTrack.length === 0) {
          dailyEntries.push({
            date: dayStr,
            serviceType: "onboard_service_day",
            distanceNm: 0,
            movementHours: 0,
            avgSog: 0,
            validationScore: 40,
            trackPointCount: 0,
            yard: null,
            flagged: false,
            skipped: false,
          });
          return;
        }

        const classification = classifyTrack(dayTrack);
        const yardCheck = detectYard(dayTrack);
        const distanceNm = calculateTrackDistance(dayTrack);
        const movementHours = computeMovementHours(dayTrack);
        const avgSog = computeAverageSOG(dayTrack);

        let serviceType = classification.type;
        let validationScore = classification.confidence;

        if (yardCheck.isYard) {
          serviceType = "yard_day";
          validationScore = 98;
        }

        const promotion = applyFourHourPromotion(serviceType, dayTrack, yardCheck.isYard, `Day ${dayStr}`);
        if (promotion.promoted) {
          serviceType = promotion.serviceType;
          validationScore = Math.max(validationScore, 80);
        }

        dailyEntries.push({
          date: dayStr,
          serviceType,
          distanceNm,
          movementHours,
          avgSog,
          validationScore,
          trackPointCount: dayTrack.length,
          yard: yardCheck.yard,
          flagged: false,
          skipped: false,
        });
      });

      const activeEntries = dailyEntries.filter(e => !e.skipped);
      const standbyChecked = checkStandbyCap(
        activeEntries.map(e => ({ serviceType: e.serviceType, flagged: false }))
      );
      standbyChecked.forEach((checked, i) => {
        if (checked.flagged) {
          activeEntries[i].flagged = true;
        }
      });

      let yardCount = 0;
      for (const entry of activeEntries) {
        if (entry.serviceType === "yard_day") {
          yardCount++;
          if (yardCount > 90) {
            entry.flagged = true;
          }
        }
      }

      if (confirm !== true) {
        return res.json({
          preview: true,
          totalDays: dailyEntries.length,
          skippedDays: dailyEntries.filter(e => e.skipped).length,
          newEntries: dailyEntries.filter(e => !e.skipped).length,
          flaggedEntries: dailyEntries.filter(e => e.flagged).length,
          entries: dailyEntries,
        });
      }

      const resolvedVesselId = vesselId || null;
      if (!resolvedVesselId) {
        return res.status(400).json({ error: "vesselId is required when confirm=true" });
      }

      const entriesToCreate = dailyEntries.filter(e => !e.skipped).map(entry => {
        if (typeOverrides && typeOverrides[entry.date]) {
          entry.serviceType = typeOverrides[entry.date];
        }
        const flags = SEA_DAY_TYPE_FLAGS[entry.serviceType];
        return {
          userId: req.user.id,
          vesselId: resolvedVesselId,
          position: resolvedPosition,
          startDate: entry.date,
          endDate: entry.date,
          days: 1,
          seaDays: 0,
          standbyDays: 0,
          yardDays: 0,
          dockDays: 0,
          yachtServiceDays: 0,
          watchkeepingDays: 0,
          source: "ais_live",
          seaDayType: entry.serviceType,
          entrySource: "ais_live",
          verificationStatus: "ais_auto_unverified",
          aisValidated: true,
          aisAverageSog: entry.avgSog,
          aisDistanceNm: entry.distanceNm,
          aisValidationScore: entry.validationScore,
          validationStatus: "validated",
          distanceNm: entry.distanceNm,
          movementHours: entry.movementHours,
          countsOnboardService: flags?.countsOnboardService ?? true,
          countsActualSea: flags?.countsActualSea ?? false,
          countsQualifyingSea: flags?.countsQualifyingSea ?? false,
          excludedFromOow: flags?.excludedFromOow ?? false,
          countsTotalSeatime: flags?.countsQualifyingSea ?? true,
          countsActualSeaService: flags?.countsActualSea ?? false,
          isBridgeWatch: false,
          countsBridgeWatch: false,
          met4hrThreshold: true,
          dualRoleEngineDeck: false,
          operationalStatus: "operational",
          atAnchor: entry.serviceType === "anchor_day",
          deckRole: true,
          engineeringRole: false,
          watchkeepingDeck: false,
          watchkeepingEngineering: false,
        };
      });

      let created: any[];
      if (replaceExisting) {
        created = await db.transaction(async (tx) => {
          await tx.delete(seaTimeEntries).where(
            and(
              eq(seaTimeEntries.userId, req.user.id),
              eq(seaTimeEntries.vesselId, resolvedVesselId),
              gte(seaTimeEntries.startDate, startDate),
              lte(seaTimeEntries.startDate, endDate)
            )
          );
          if (entriesToCreate.length === 0) return [];
          return await tx.insert(seaTimeEntries).values(entriesToCreate).returning();
        });
      } else {
        if (entriesToCreate.length > 0) {
          created = await db.insert(seaTimeEntries).values(entriesToCreate).returning();
        } else {
          created = [];
        }
      }

      await storage.updateUserTotalSeaTime(req.user.id);

      return res.status(201).json({
        confirmed: true,
        entriesCreated: created.length,
        entries: created,
      });
    } catch (err) {
      console.error("[Auto-Entry] Error:", (err as Error).message);
      return res.status(500).json({ error: "Failed to generate auto entries" });
    }
  });

  app.put("/api/sea-time/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const entryId = parseInt(req.params.id, 10);
    if (isNaN(entryId)) return res.status(400).json({ message: "Invalid entry ID" });

    const [entry] = await db.select().from(seaTimeEntries).where(
      and(eq(seaTimeEntries.id, entryId), eq(seaTimeEntries.userId, req.user.id))
    );
    if (!entry) return res.status(404).json({ message: "Entry not found" });

    const updatedDate = req.body.startDate || req.body.date;
    if (updatedDate) {
      const blocks = await db.select().from(calendarBlocks).where(eq(calendarBlocks.userId, req.user.id));
      const blocked = blocks.find(b => {
        const bStart = new Date(b.startDate);
        const bEnd = new Date(b.endDate);
        const d = new Date(updatedDate);
        return d >= bStart && d <= bEnd;
      });
      if (blocked) {
        return res.status(400).json({ message: `This date falls within a blocked ${blocked.blockType} period (${blocked.startDate} to ${blocked.endDate}).` });
      }
    }

    const { seaDayType, startDate, endDate, days, notes, position } = req.body;
    const updateData: Record<string, any> = {};
    if (position !== undefined) updateData.position = VESSEL_POSITIONS.includes(position) ? position : "Deckhand";
    if (seaDayType !== undefined) {
      updateData.seaDayType = seaDayType;
      const flags = SEA_DAY_TYPE_FLAGS[seaDayType];
      if (flags) {
        updateData.countsTotalSeatime = flags.countsQualifyingSea ?? true;
        updateData.countsActualSeaService = flags.countsActualSea ?? false;
        updateData.countsOnboardService = flags.countsOnboardService ?? true;
        updateData.countsActualSea = flags.countsActualSea ?? false;
        updateData.countsQualifyingSea = flags.countsQualifyingSea ?? false;
        updateData.excludedFromOow = flags.excludedFromOow ?? false;
      }
    }
    if (startDate !== undefined) updateData.startDate = startDate;
    if (endDate !== undefined) updateData.endDate = endDate;
    if (startDate !== undefined || endDate !== undefined) {
      const sd = new Date(startDate || entry.startDate);
      const ed = new Date(endDate || entry.endDate);
      const diff = Math.floor((ed.getTime() - sd.getTime()) / 86400000) + 1;
      updateData.days = diff > 0 ? diff : 1;
    } else if (days !== undefined) {
      updateData.days = days;
    }
    if (notes !== undefined) updateData.source = notes || entry.source;
    if (req.body.distanceNm !== undefined) updateData.distanceNm = req.body.distanceNm;
    if (req.body.operationalStatus !== undefined) updateData.operationalStatus = req.body.operationalStatus;
    if (req.body.movementHours !== undefined) updateData.movementHours = req.body.movementHours != null ? parseFloat(req.body.movementHours) : null;
    if (req.body.atAnchor !== undefined) updateData.atAnchor = req.body.atAnchor;
    if (req.body.deckRole !== undefined) updateData.deckRole = req.body.deckRole;
    if (req.body.engineeringRole !== undefined) updateData.engineeringRole = req.body.engineeringRole;
    if (req.body.watchkeepingDeck !== undefined) updateData.watchkeepingDeck = req.body.watchkeepingDeck;
    if (req.body.watchkeepingEngineering !== undefined) updateData.watchkeepingEngineering = req.body.watchkeepingEngineering;

    const [updated] = await db.update(seaTimeEntries)
      .set(updateData)
      .where(eq(seaTimeEntries.id, entryId))
      .returning();

    if ('seaDayType' in updateData) {
      await db.update(seaTimeDailyBreakdown)
        .set({ seaDayType: updateData.seaDayType })
        .where(eq(seaTimeDailyBreakdown.entryId, entryId));
    }

    await storage.updateUserTotalSeaTime(req.user.id);

    const datesChanged = startDate !== undefined || endDate !== undefined;
    if (datesChanged && (entry.entrySource === 'ais_live' || entry.source === 'ais_live')) {
      const [entryVessel] = await db.select().from(vessels).where(eq(vessels.id, updated.vesselId));
      if (entryVessel?.imo) {
        const newStart = updated.startDate;
        const newEnd = updated.endDate || updated.startDate;
        await db.delete(seaTimeDailyBreakdown).where(eq(seaTimeDailyBreakdown.entryId, entryId));
        generateDailyBreakdown(entryId, req.user.id, newStart, newEnd, updated.vesselId).catch((err) => {
          console.error(`[AIS] Breakdown rebuild failed for entry ${entryId}:`, err);
        });
      }
    }

    const withVessel = await db.select().from(seaTimeEntries).where(eq(seaTimeEntries.id, entryId));
    const [vessel] = await db.select().from(vessels).where(eq(vessels.id, updated.vesselId));
    res.json({ ...updated, vessel });
  });

  app.post("/api/sea-time/:id/reclassify-ais", requireFeature("ais_import"), async (req, res) => {
    const entryId = parseInt(req.params.id, 10);
    const applyChanges = req.query.apply === "true";

    const [entry] = await db.select().from(seaTimeEntries).where(
      and(eq(seaTimeEntries.id, entryId), eq(seaTimeEntries.userId, req.user.id))
    );
    if (!entry) return res.status(404).json({ message: "Entry not found" });

    const [vessel] = await db.select().from(vessels).where(eq(vessels.id, entry.vesselId));
    if (!vessel?.imo) return res.status(400).json({ message: "Vessel has no IMO number — AIS classification requires an IMO", hasData: false });

    const startDate = entry.startDate;
    const endDate = entry.endDate || entry.startDate;

    const fullTrack = await getStoredTracks(vessel.imo, startDate, endDate);
    if (!fullTrack || fullTrack.length === 0) {
      return res.json({
        hasData: false,
        message: "No AIS track data found for this vessel and date range. Ingest tracks first using the satellite button on the vessel card.",
      });
    }

    const days: string[] = [];
    const start = new Date(startDate);
    const end = new Date(endDate);
    for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      days.push(d.toISOString().slice(0, 10));
    }

    let totalMovementHours = 0;
    let totalDistanceNm = 0;
    const sogValues: number[] = [];
    const dayClassifications: string[] = [];

    for (const day of days) {
      const dayTrack = fullTrack.filter((p) => {
        const ts = typeof p.timestamp === "string" ? p.timestamp : new Date(p.timestamp).toISOString();
        return ts.slice(0, 10) === day;
      });

      if (dayTrack.length > 0) {
        const yardCheck = detectYard(dayTrack);
        let dayType: string;
        if (yardCheck.isYard) {
          dayType = "yard_day";
        } else {
          const cls = classifyTrack(dayTrack);
          dayType = cls.type;
          const promotion = applyFourHourPromotion(dayType, dayTrack, false, `Day ${day}`);
          if (promotion.promoted) dayType = promotion.serviceType;
        }
        dayClassifications.push(dayType);
        const daySog = computeAverageSOG(dayTrack);
        if (daySog !== null) sogValues.push(daySog);
        totalDistanceNm += calculateTrackDistance(dayTrack);
        totalMovementHours += computeMovementHours(dayTrack);
      } else {
        dayClassifications.push("onboard_service_day");
      }
    }

    const actualSeaDays = dayClassifications.filter(t => t === "actual_sea_day").length;
    const anchorDays = dayClassifications.filter(t => t === "anchor_day").length;
    const yardDays = dayClassifications.filter(t => t === "yard_day").length;
    const onboardDays = dayClassifications.filter(t => t === "onboard_service_day").length;

    const typeCounts: [string, number][] = [
      ["actual_sea_day", actualSeaDays],
      ["anchor_day", anchorDays],
      ["yard_day", yardDays],
      ["onboard_service_day", onboardDays],
    ];
    typeCounts.sort((a, b) => b[1] - a[1]);
    const dominantType = typeCounts[0][1] > 0 ? typeCounts[0][0] : "onboard_service_day";

    const avgSog = sogValues.length > 0 ? sogValues.reduce((a, b) => a + b, 0) / sogValues.length : null;
    const trackPoints = fullTrack.length;
    const confidence = Math.min(100, Math.round(
      (trackPoints >= 50 ? 40 : trackPoints * 0.8) +
      (sogValues.length >= days.length ? 30 : (sogValues.length / days.length) * 30) +
      (totalDistanceNm > 5 ? 30 : (totalDistanceNm / 5) * 30)
    ));

    const result = {
      hasData: true,
      seaDayType: dominantType,
      movementHours: Math.round(totalMovementHours * 10) / 10,
      distanceNm: Math.round(totalDistanceNm * 10) / 10,
      aisAverageSog: avgSog !== null ? Math.round(avgSog * 10) / 10 : null,
      confidence,
      trackPoints,
      dayBreakdown: { actualSeaDays, anchorDays, yardDays, onboardDays },
    };

    if (applyChanges) {
      const flags = SEA_DAY_TYPE_FLAGS[dominantType] || {};
      await db.update(seaTimeEntries)
        .set({
          seaDayType: dominantType,
          movementHours: result.movementHours,
          distanceNm: result.distanceNm,
          aisAverageSog: result.aisAverageSog,
          aisValidated: true,
          aisValidationScore: confidence,
          aisDistanceNm: result.distanceNm,
          operationalStatus: dominantType === "yard_day" ? "yard" : "operational",
          entrySource: "ais_live",
          source: "ais_live",
          countsTotalSeatime: flags.countsQualifyingSea ?? true,
          countsActualSeaService: flags.countsActualSea ?? false,
          countsOnboardService: flags.countsOnboardService ?? true,
          countsActualSea: flags.countsActualSea ?? false,
          countsQualifyingSea: flags.countsQualifyingSea ?? false,
          excludedFromOow: flags.excludedFromOow ?? false,
        })
        .where(eq(seaTimeEntries.id, entryId));

      await db.delete(seaTimeDailyBreakdown).where(eq(seaTimeDailyBreakdown.entryId, entryId));
      await generateDailyBreakdown(entryId, req.user.id, startDate, endDate, entry.vesselId);

      await storage.updateUserTotalSeaTime(req.user.id);

      const [updated] = await db.select().from(seaTimeEntries).where(eq(seaTimeEntries.id, entryId));
      const updatedVessel = await db.select().from(vessels).where(eq(vessels.id, updated.vesselId));
      return res.json({ ...result, applied: true, entry: { ...updated, vessel: updatedVessel[0] } });
    }

    res.json(result);
  });

  app.post("/api/sea-time/bulk-reclassify", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const userId = req.user!.id;
    const { vesselId, startDate, endDate, newSeaDayType, fromSeaDayType } = req.body;

    if (!vesselId || !startDate || !endDate || !newSeaDayType) {
      return res.status(400).json({ message: "vesselId, startDate, endDate, and newSeaDayType are required" });
    }

    const flags = SEA_DAY_TYPE_FLAGS[newSeaDayType];
    if (!flags) {
      return res.status(400).json({ message: "Invalid sea day type" });
    }

    const conditions = [
      eq(seaTimeEntries.userId, userId),
      eq(seaTimeEntries.vesselId, vesselId),
      gte(seaTimeEntries.startDate, startDate),
      lte(seaTimeEntries.startDate, endDate),
    ];

    if (fromSeaDayType) {
      conditions.push(eq(seaTimeEntries.seaDayType, fromSeaDayType));
    }

    const updateData: Record<string, any> = {
      seaDayType: newSeaDayType,
      countsTotalSeatime: flags.countsQualifyingSea ?? true,
      countsActualSeaService: flags.countsActualSea ?? false,
      countsOnboardService: flags.countsOnboardService ?? true,
      countsActualSea: flags.countsActualSea ?? false,
      countsQualifyingSea: flags.countsQualifyingSea ?? false,
      excludedFromOow: flags.excludedFromOow ?? false,
    };

    const updated = await db.update(seaTimeEntries)
      .set(updateData)
      .where(and(...conditions))
      .returning();

    if (updated.length > 0) {
      const updatedIds = updated.map(e => e.id);
      await db.update(seaTimeDailyBreakdown)
        .set({ seaDayType: newSeaDayType })
        .where(inArray(seaTimeDailyBreakdown.entryId, updatedIds));
    }

    await storage.updateUserTotalSeaTime(userId);

    res.json({ updatedCount: updated.length });
  });

  app.delete("/api/sea-time/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const entryId = parseInt(req.params.id, 10);
    if (isNaN(entryId)) return res.status(400).json({ message: "Invalid entry ID" });

    const [entry] = await db.select().from(seaTimeEntries).where(
      and(eq(seaTimeEntries.id, entryId), eq(seaTimeEntries.userId, req.user.id))
    );
    if (!entry) return res.status(404).json({ message: "Entry not found" });

    await db.delete(seaTimeDailyBreakdown).where(eq(seaTimeDailyBreakdown.entryId, entryId));
    await db.delete(seaTimeEntries).where(eq(seaTimeEntries.id, entryId));
    await storage.updateUserTotalSeaTime(req.user.id);
    res.json({ message: "Entry deleted" });
  });

  app.delete("/api/sea-time/:id/day/:date", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const entryId = parseInt(req.params.id, 10);
    if (isNaN(entryId)) return res.status(400).json({ message: "Invalid entry ID" });
    const dayToRemove = req.params.date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dayToRemove)) return res.status(400).json({ message: "Invalid date format" });

    const [entry] = await db.select().from(seaTimeEntries).where(
      and(eq(seaTimeEntries.id, entryId), eq(seaTimeEntries.userId, req.user.id))
    );
    if (!entry) return res.status(404).json({ message: "Entry not found" });

    const startDate = entry.startDate;
    const endDate = entry.endDate || entry.startDate;

    if (dayToRemove < startDate || dayToRemove > endDate) {
      return res.status(400).json({ message: "Date is not within this entry's range" });
    }

    if (entry.days <= 1 || startDate === endDate) {
      await db.delete(seaTimeEntries).where(eq(seaTimeEntries.id, entryId));
      await storage.updateUserTotalSeaTime(req.user.id);
      return res.json({ message: "Entry deleted (single day)" });
    }

    const addDaysUTC = (dateStr: string, offset: number): string => {
      const [y, m, d] = dateStr.split("-").map(Number);
      const utc = new Date(Date.UTC(y, m - 1, d + offset));
      return utc.toISOString().split("T")[0];
    };
    const diffDaysUTC = (a: string, b: string): number => {
      const [ay, am, ad] = a.split("-").map(Number);
      const [by, bm, bd] = b.split("-").map(Number);
      const msA = Date.UTC(ay, am - 1, ad);
      const msB = Date.UTC(by, bm - 1, bd);
      return Math.floor((msB - msA) / (1000 * 60 * 60 * 24));
    };

    if (dayToRemove === startDate) {
      const newStartStr = addDaysUTC(startDate, 1);
      await db.update(seaTimeEntries).set({
        startDate: newStartStr,
        days: entry.days - 1,
      }).where(eq(seaTimeEntries.id, entryId));
    } else if (dayToRemove === endDate) {
      const newEndStr = addDaysUTC(endDate, -1);
      await db.update(seaTimeEntries).set({
        endDate: newEndStr,
        days: entry.days - 1,
      }).where(eq(seaTimeEntries.id, entryId));
    } else {
      const dayBeforeStr = addDaysUTC(dayToRemove, -1);
      const dayAfterStr = addDaysUTC(dayToRemove, 1);

      const daysInFirstHalf = diffDaysUTC(startDate, dayBeforeStr) + 1;
      const daysInSecondHalf = diffDaysUTC(dayAfterStr, endDate) + 1;

      await db.update(seaTimeEntries).set({
        endDate: dayBeforeStr,
        days: daysInFirstHalf,
      }).where(eq(seaTimeEntries.id, entryId));

      const { id, ...entryWithoutId } = entry;
      await db.insert(seaTimeEntries).values({
        ...entryWithoutId,
        startDate: dayAfterStr,
        endDate: endDate,
        days: daysInSecondHalf,
      });
    }

    await storage.updateUserTotalSeaTime(req.user.id);
    res.json({ message: "Day removed" });
  });

  // ── Breakdown stats: returns per-type day counts for a user's vessel (or all vessels)
  app.get("/api/sea-time/breakdown-stats", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();

    const vesselIdParam = req.query.vesselId ? parseInt(req.query.vesselId as string, 10) : null;

    // Get all entries for this user (optionally filtered by vessel)
    const entries = await db
      .select({ id: seaTimeEntries.id, vesselId: seaTimeEntries.vesselId, seaDayType: seaTimeEntries.seaDayType, days: seaTimeEntries.days })
      .from(seaTimeEntries)
      .where(
        vesselIdParam
          ? and(eq(seaTimeEntries.userId, req.user.id), eq(seaTimeEntries.vesselId, vesselIdParam))
          : eq(seaTimeEntries.userId, req.user.id)
      );

    if (entries.length === 0) {
      return res.json({ onboard: 0, actualSea: 0, anchor: 0, moored: 0, standby: 0, yard: 0, nonQualifying: 0, onLeave: 0, needsReview: 0, hasBreakdown: false });
    }

    const entryIds = entries.map((e) => e.id);

    // Get AIS breakdown rows (per-day detail for AIS-ingested entries)
    const breakdownRows = await db
      .select({ seaDayType: seaTimeDailyBreakdown.seaDayType, entryId: seaTimeDailyBreakdown.entryId })
      .from(seaTimeDailyBreakdown)
      .where(inArray(seaTimeDailyBreakdown.entryId, entryIds));

    // Count low-confidence unconfirmed rows for this vessel
    const needsReviewRows = await db
      .select({ id: seaTimeDailyBreakdown.id })
      .from(seaTimeDailyBreakdown)
      .where(and(
        inArray(seaTimeDailyBreakdown.entryId, entryIds),
        lt(seaTimeDailyBreakdown.confidence, 75),
        eq(seaTimeDailyBreakdown.confirmed, false)
      ));
    const needsReview = needsReviewRows.length;

    // Track which entries have breakdown rows
    const entryIdsWithBreakdown = new Set(breakdownRows.map((r) => r.entryId));

    const counts = { onboard: 0, actualSea: 0, anchor: 0, moored: 0, standby: 0, yard: 0, nonQualifying: 0, onLeave: 0 };

    // Count days from AIS breakdown rows (detailed per-day classification)
    for (const row of breakdownRows) {
      const t = row.seaDayType;
      if (t === "actual_sea_day") counts.actualSea++;
      else if (t === "anchor_day") counts.anchor++;
      else if (t === "onboard_service_day") counts.moored++;
      else if (t === "standby_day") counts.standby++;
      else if (t === "yard_day") counts.yard++;
      else if (t === "non_qualifying_day") counts.nonQualifying++;
      else if (t === "on_leave") counts.onLeave++;
      if (t !== "on_leave") counts.onboard++;
    }

    // Count days from entries that have NO breakdown rows (manual / non-AIS entries)
    for (const entry of entries) {
      if (entryIdsWithBreakdown.has(entry.id)) continue; // already counted above
      const t = entry.seaDayType;
      const d = entry.days ?? 1;
      if (t === "actual_sea_day" || t === "underway_sea_day" || t === "bridge_watchkeeping_day") counts.actualSea += d;
      else if (t === "anchor_day") counts.anchor += d;
      else if (t === "onboard_service_day") counts.moored += d;
      else if (t === "standby_day" || t === "standby_operational_day") counts.standby += d;
      else if (t === "yard_day" || t === "yard_period_day") counts.yard += d;
      else if (t === "non_qualifying_day" || t === "dry_dock_day" || t === "refit_non_operational") counts.nonQualifying += d;
      else if (t === "on_leave") { counts.onLeave += d; continue; }
      if (t !== "on_leave") counts.onboard += d;
    }

    res.json({ ...counts, needsReview, hasBreakdown: true });
  });

  // ── Calendar daily breakdown — all breakdown rows for the user in a date range
  app.get("/api/sea-time/daily-breakdown/calendar", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const { from, to } = req.query as { from?: string; to?: string };
    if (!from || !to) return res.status(400).json({ message: "from and to (YYYY-MM-DD) are required" });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      return res.status(400).json({ message: "from and to must be YYYY-MM-DD" });
    }

    const rows = await db
      .select({
        date: seaTimeDailyBreakdown.date,
        seaDayType: seaTimeDailyBreakdown.seaDayType,
        confidence: seaTimeDailyBreakdown.confidence,
        confirmed: seaTimeDailyBreakdown.confirmed,
      })
      .from(seaTimeDailyBreakdown)
      .where(
        and(
          eq(seaTimeDailyBreakdown.userId, req.user.id),
          gte(seaTimeDailyBreakdown.date, from),
          lte(seaTimeDailyBreakdown.date, to)
        )
      )
      .orderBy(seaTimeDailyBreakdown.date, seaTimeDailyBreakdown.confidence);

    // Deduplicate: per date keep the highest-confidence row; confirmed rows always win
    const best = new Map<string, { seaDayType: string; confidence: number; confirmed: boolean }>();
    for (const row of rows) {
      const raw = typeof row.date === "string" ? row.date : (row.date as Date).toISOString();
      const dateStr = raw.slice(0, 10);
      const existing = best.get(dateStr);
      if (!existing) {
        best.set(dateStr, { seaDayType: row.seaDayType, confidence: row.confidence ?? 0, confirmed: row.confirmed ?? false });
      } else {
        const rowConf = row.confidence ?? 0;
        const rowConfirmed = row.confirmed ?? false;
        const wins =
          (rowConfirmed && !existing.confirmed) ||
          (rowConfirmed === existing.confirmed && rowConf > existing.confidence);
        if (wins) {
          best.set(dateStr, { seaDayType: row.seaDayType, confidence: rowConf, confirmed: rowConfirmed });
        }
      }
    }

    res.json(Array.from(best.entries()).map(([date, v]) => ({ date, ...v })));
  });

  // ── Per-vessel daily breakdown (AIS per-day classification rows)
  app.get("/api/sea-time/vessel/:vesselId/daily-breakdown", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const vesselId = parseInt(req.params.vesselId, 10);
    if (isNaN(vesselId)) return res.status(400).json({ message: "Invalid vesselId" });

    // Get entry IDs for this user + vessel
    const userEntries = await db
      .select({ id: seaTimeEntries.id })
      .from(seaTimeEntries)
      .where(and(eq(seaTimeEntries.userId, req.user.id), eq(seaTimeEntries.vesselId, vesselId)));

    if (userEntries.length === 0) return res.json([]);

    const entryIds = userEntries.map((e) => e.id);

    const rows = await db
      .select({
        date: seaTimeDailyBreakdown.date,
        seaDayType: seaTimeDailyBreakdown.seaDayType,
        confidence: seaTimeDailyBreakdown.confidence,
        avgSog: seaTimeDailyBreakdown.avgSog,
        distanceNm: seaTimeDailyBreakdown.distanceNm,
        isYard: seaTimeDailyBreakdown.isYard,
        confirmed: seaTimeDailyBreakdown.confirmed,
      })
      .from(seaTimeDailyBreakdown)
      .where(inArray(seaTimeDailyBreakdown.entryId, entryIds))
      .orderBy(seaTimeDailyBreakdown.date);

    res.json(rows);
  });

  // ── Confirm a daily breakdown row (user overrides low-confidence AIS classification)
  app.patch("/api/sea-time/daily-breakdown", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const { vesselId: rawVesselId, date, seaDayType } = req.body;
    const vesselId = rawVesselId != null ? parseInt(String(rawVesselId), 10) : NaN;
    if (isNaN(vesselId) || !date || !seaDayType) return res.status(400).json({ message: "vesselId (number), date, seaDayType required" });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ message: "date must be YYYY-MM-DD" });
    const VALID_DAY_TYPES = ["onboard_service_day","actual_sea_day","yard_day","standby_day","anchor_day","bridge_watchkeeping_day","non_qualifying_day","on_leave"];
    if (!VALID_DAY_TYPES.includes(seaDayType)) return res.status(400).json({ message: `seaDayType must be one of: ${VALID_DAY_TYPES.join(", ")}` });

    // Verify ownership: find entries for this user + vessel
    const userEntries = await db
      .select({ id: seaTimeEntries.id })
      .from(seaTimeEntries)
      .where(and(eq(seaTimeEntries.userId, req.user.id), eq(seaTimeEntries.vesselId, vesselId)));

    if (userEntries.length === 0) return res.status(403).json({ message: "Not authorised" });

    const entryIds = userEntries.map((e) => e.id);

    const [updated] = await db
      .update(seaTimeDailyBreakdown)
      .set({ seaDayType, confirmed: true })
      .where(and(
        inArray(seaTimeDailyBreakdown.entryId, entryIds),
        eq(seaTimeDailyBreakdown.date, date)
      ))
      .returning();

    if (!updated) return res.status(404).json({ message: "Row not found" });
    res.json(updated);
  });

  // ── Bulk confirm multiple AIS daily-breakdown rows
  app.patch("/api/sea-time/daily-breakdown/bulk", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const { vesselId: rawVesselId, days } = req.body;
    const vesselId = rawVesselId != null ? parseInt(String(rawVesselId), 10) : NaN;
    if (isNaN(vesselId) || !Array.isArray(days) || days.length === 0) {
      return res.status(400).json({ message: "vesselId (number) and days (non-empty array) required" });
    }

    const VALID_DAY_TYPES = ["onboard_service_day","actual_sea_day","yard_day","standby_day","anchor_day","bridge_watchkeeping_day","non_qualifying_day","on_leave"];

    for (const d of days) {
      if (!d.date || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) {
        return res.status(400).json({ message: "Each day must have a valid date (YYYY-MM-DD)" });
      }
      if (!d.seaDayType || !VALID_DAY_TYPES.includes(d.seaDayType)) {
        return res.status(400).json({ message: `Each day must have a valid seaDayType` });
      }
    }

    // Verify ownership
    const userEntries = await db
      .select({ id: seaTimeEntries.id })
      .from(seaTimeEntries)
      .where(and(eq(seaTimeEntries.userId, req.user.id), eq(seaTimeEntries.vesselId, vesselId)));

    if (userEntries.length === 0) return res.status(403).json({ message: "Not authorised" });

    const entryIds = userEntries.map((e) => e.id);
    const dates = days.map((d: { date: string; seaDayType: string }) => d.date);

    // Build a CASE WHEN expression so all rows are updated in a single statement
    const caseExpr = sql`CASE ${sql.join(
      days.map((d: { date: string; seaDayType: string }) =>
        sql`WHEN ${seaTimeDailyBreakdown.date} = ${d.date} THEN ${d.seaDayType}`
      ),
      sql` `
    )} END`;

    const results = await db
      .update(seaTimeDailyBreakdown)
      .set({ seaDayType: caseExpr as any, confirmed: true })
      .where(and(
        inArray(seaTimeDailyBreakdown.entryId, entryIds),
        inArray(seaTimeDailyBreakdown.date, dates)
      ))
      .returning();

    res.json({ confirmed: results.length, rows: results });
  });

  // ── Global unconfirmed low-confidence count (for Dashboard alert)
  app.get("/api/sea-time/unconfirmed-count", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();

    const userEntries = await db
      .select({ id: seaTimeEntries.id, vesselId: seaTimeEntries.vesselId })
      .from(seaTimeEntries)
      .where(eq(seaTimeEntries.userId, req.user.id));

    if (userEntries.length === 0) return res.json({ total: 0, vesselCount: 0 });

    const entryIds = userEntries.map((e) => e.id);

    const flaggedRows = await db
      .select({ entryId: seaTimeDailyBreakdown.entryId })
      .from(seaTimeDailyBreakdown)
      .where(and(
        inArray(seaTimeDailyBreakdown.entryId, entryIds),
        lt(seaTimeDailyBreakdown.confidence, 75),
        eq(seaTimeDailyBreakdown.confirmed, false)
      ));

    // Count distinct vessels affected
    const entryVesselMap = Object.fromEntries(userEntries.map((e) => [e.id, e.vesselId]));
    const affectedVessels = new Set(flaggedRows.map((r) => entryVesselMap[r.entryId]));

    res.json({ total: flaggedRows.length, vesselCount: affectedVessels.size });
  });

  // ── Countries & Seas: returns top countries and sea areas from voyage history
  app.get("/api/sea-time/countries-seas", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    try {
      const userEntries = await db.select({ vesselId: seaTimeEntries.vesselId })
        .from(seaTimeEntries)
        .where(eq(seaTimeEntries.userId, req.user.id));
      const vesselIds = [...new Set(userEntries.map(e => e.vesselId))];
      if (vesselIds.length === 0) return res.json({ countries: [], seas: [] });

      const userVessels = await db.select({ imo: vessels.imo, name: vessels.name })
        .from(vessels)
        .where(inArray(vessels.id, vesselIds));

      const imoList = userVessels.filter(v => v.imo).map(v => v.imo!);
      if (imoList.length === 0) return res.json({ countries: [], seas: [] });

      // ── Sea area classification from AIS track coordinates ───────────────
      // Priority order: more specific seas first to avoid overlap misclassification
      type SeaBBox = { name: string; minLat: number; maxLat: number; minLon: number; maxLon: number };
      const SEA_AREAS: SeaBBox[] = [
        { name: "Black Sea",       minLat: 40.9, maxLat: 46.5, minLon: 27.5, maxLon: 41.5 },
        { name: "Adriatic Sea",    minLat: 39.5, maxLat: 45.8, minLon: 12.0, maxLon: 20.5 },
        { name: "Aegean Sea",      minLat: 35.5, maxLat: 41.5, minLon: 22.0, maxLon: 29.5 },
        { name: "Red Sea",         minLat: 11.5, maxLat: 30.0, minLon: 31.5, maxLon: 44.0 },
        { name: "Arabian Gulf",    minLat: 22.5, maxLat: 30.5, minLon: 47.0, maxLon: 57.5 },
        { name: "Mediterranean Sea", minLat: 29.5, maxLat: 47.5, minLon: -6.5, maxLon: 37.5 },
        { name: "North Sea",       minLat: 50.5, maxLat: 62.0, minLon: -2.0, maxLon:  9.0 },
        { name: "English Channel", minLat: 48.5, maxLat: 52.5, minLon: -5.5, maxLon:  2.5 },
        { name: "Bay of Biscay",   minLat: 43.0, maxLat: 48.5, minLon: -10.0, maxLon: -1.5 },
        { name: "Caribbean Sea",   minLat:  8.0, maxLat: 25.0, minLon: -90.0, maxLon: -59.0 },
        { name: "Gulf of Mexico",  minLat: 18.0, maxLat: 31.0, minLon: -98.0, maxLon: -80.0 },
        { name: "South China Sea", minLat:  0.0, maxLat: 24.0, minLon: 99.0, maxLon: 122.0 },
        { name: "Indian Ocean",    minLat: -60.0, maxLat: 30.0, minLon: 44.0, maxLon: 100.0 },
        { name: "Pacific Ocean",   minLat: -60.0, maxLat: 65.0, minLon: 120.0, maxLon: 180.0 },
        { name: "Pacific Ocean",   minLat: -60.0, maxLat: 65.0, minLon: -180.0, maxLon: -90.0 },
        { name: "Atlantic Ocean",  minLat: -60.0, maxLat: 70.0, minLon: -90.0, maxLon:  30.0 },
      ];

      function classifySea(lat: number, lon: number): string | null {
        for (const area of SEA_AREAS) {
          if (lat >= area.minLat && lat <= area.maxLat && lon >= area.minLon && lon <= area.maxLon) {
            return area.name;
          }
        }
        return null;
      }

      // AIS track points ordered by vessel+timestamp for transition-based sea counting
      const rawTracks = await db.select({
        lat: aisTracks.latitude,
        lon: aisTracks.longitude,
        imo: aisTracks.vesselImo,
      })
        .from(aisTracks)
        .where(inArray(aisTracks.vesselImo, imoList))
        .orderBy(aisTracks.vesselImo, aisTracks.timestamp)
        .limit(20000);

      // Count sea area zone entries (transitions), not density
      const seaCounts: Record<string, number> = {};
      const lastSeaByVessel: Record<string, string | null> = {};
      for (const pt of rawTracks) {
        if (pt.lat == null || pt.lon == null) continue;
        const sea = classifySea(pt.lat, pt.lon);
        const lastSea = lastSeaByVessel[pt.imo];
        if (sea !== lastSea) {
          if (sea) seaCounts[sea] = (seaCounts[sea] || 0) + 1;
          lastSeaByVessel[pt.imo] = sea;
        }
      }

      // ── Countries: one visit counted per voyage, not per port call ────────
      const COUNTRY_NAMES: Record<string, string> = {
        FR: "France", MC: "Monaco", IT: "Italy", ES: "Spain", GI: "Gibraltar",
        HR: "Croatia", GR: "Greece", MT: "Malta", TR: "Turkey", PT: "Portugal",
        GB: "United Kingdom", NL: "Netherlands", BE: "Belgium", DE: "Germany",
        US: "United States", BS: "Bahamas", TT: "Trinidad & Tobago", JM: "Jamaica",
        BZ: "Belize", MX: "Mexico", PA: "Panama", AG: "Antigua", BB: "Barbados",
        AU: "Australia", NZ: "New Zealand", SG: "Singapore", AE: "UAE",
        MA: "Morocco", TN: "Tunisia", EG: "Egypt", KN: "St Kitts & Nevis",
        VC: "St Vincent & Grenadines", LC: "Saint Lucia", GD: "Grenada",
      };

      const userVoyages = await db.select({ departurePort: voyages.departurePort, arrivalPort: voyages.arrivalPort })
        .from(voyages)
        .where(inArray(voyages.vesselImo, imoList));

      const { PORTS } = await import("./data/ports.js");
      const portNameToCountry: Record<string, string> = {};
      for (const p of PORTS) {
        portNameToCountry[p.name.toLowerCase()] = p.country;
      }

      const countryCounts: Record<string, number> = {};
      for (const v of userVoyages) {
        const portNames = [v.departurePort, v.arrivalPort].filter(Boolean) as string[];
        const voyageCountries = new Set<string>();
        for (const portName of portNames) {
          const key = portName.toLowerCase();
          let countryCode: string | undefined = portNameToCountry[key];
          if (!countryCode) {
            const matched = Object.keys(portNameToCountry).find(k => key.includes(k) || k.includes(key));
            if (matched) countryCode = portNameToCountry[matched];
          }
          if (countryCode) {
            const country = COUNTRY_NAMES[countryCode] || countryCode;
            voyageCountries.add(country);
          }
        }
        for (const country of voyageCountries) {
          countryCounts[country] = (countryCounts[country] || 0) + 1;
        }
      }

      const countries = Object.entries(countryCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, count]) => ({ name, count }));

      const seas = Object.entries(seaCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, count]) => ({ name, count }));

      res.json({ countries, seas });
    } catch (e: any) {
      console.error("[countries-seas] error:", e);
      res.json({ countries: [], seas: [] });
    }
  });

  // ── Rebuild breakdown: re-run daily classification for a specific entry
  app.post("/api/sea-time/:id/rebuild-breakdown", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const entryId = parseInt(req.params.id, 10);
    if (isNaN(entryId)) return res.status(400).json({ message: "Invalid entry ID" });

    const [entry] = await db
      .select()
      .from(seaTimeEntries)
      .where(and(eq(seaTimeEntries.id, entryId), eq(seaTimeEntries.userId, req.user.id)));

    if (!entry) return res.status(404).json({ message: "Entry not found" });

    try {
      await generateDailyBreakdown(
        entry.id,
        req.user.id,
        entry.startDate,
        entry.endDate || entry.startDate,
        entry.vesselId
      );
      res.json({ message: "Breakdown rebuilt" });
    } catch (err) {
      console.error("[AIS] Rebuild breakdown error:", err);
      res.status(500).json({ message: "Failed to rebuild breakdown" });
    }
  });

  app.put("/api/vessels/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const vesselId = parseInt(req.params.id, 10);
    if (isNaN(vesselId)) return res.status(400).json({ message: "Invalid vessel ID" });

    const userEntries = await db.select().from(seaTimeEntries).where(
      and(eq(seaTimeEntries.userId, req.user.id), eq(seaTimeEntries.vesselId, vesselId))
    );
    if (userEntries.length === 0) {
      return res.status(404).json({ message: "Vessel not found or not linked to your account" });
    }

    const { name, flag, vesselType, vesselLength, imo } = req.body;
    const updateData: Record<string, any> = {};
    if (name !== undefined) updateData.name = name;
    if (flag !== undefined) updateData.flag = flag;
    if (vesselType !== undefined) updateData.vesselType = vesselType;
    if (vesselLength !== undefined) updateData.vesselLength = vesselLength;

    if (imo !== undefined) {
      const normalizedImo = imo ? imo.replace(/\D/g, "") : null;
      if (normalizedImo && !/^\d{7}$/.test(normalizedImo)) {
        return res.status(400).json({ message: "IMO must be exactly 7 digits" });
      }
      const [currentVessel] = await db.select().from(vessels).where(eq(vessels.id, vesselId));
      updateData.imo = normalizedImo;
      if (currentVessel && currentVessel.imo !== normalizedImo) {
        updateData.aisIngestionStatus = "pending";
        if (currentVessel.imo) {
          const otherVesselsWithSameImo = await db.select({ id: vessels.id })
            .from(vessels)
            .where(and(eq(vessels.imo, currentVessel.imo), sql`${vessels.id} != ${vesselId}`));
          if (otherVesselsWithSameImo.length === 0) {
            await db.delete(aisTracks).where(eq(aisTracks.vesselImo, currentVessel.imo));
            await db.delete(voyages).where(eq(voyages.vesselImo, currentVessel.imo));
          }
        }
      }
    }

    const [updated] = await db.update(vessels)
      .set(updateData)
      .where(eq(vessels.id, vesselId))
      .returning();

    res.json(updated);
  });

  app.get("/api/vessels/:id/export", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const vesselId = parseInt(req.params.id, 10);
    if (isNaN(vesselId)) return res.status(400).json({ message: "Invalid vessel ID" });

    const userEntries = await db.select().from(seaTimeEntries).where(
      and(eq(seaTimeEntries.userId, req.user.id), eq(seaTimeEntries.vesselId, vesselId))
    );

    const [vessel] = await db.select().from(vessels).where(eq(vessels.id, vesselId));
    const vesselName = vessel?.name || "Unknown";

    const headers = ["Vessel", "IMO", "Flag", "Start Date", "End Date", "Days", "Sea Day Type", "Source", "Verification Status"];
    const rows = userEntries.map(e => [
      vesselName,
      vessel?.imo || "",
      vessel?.flag || "",
      e.startDate || "",
      e.endDate || "",
      String(e.days || 0),
      e.seaDayType || "",
      e.source || "",
      e.verificationStatus || "",
    ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(","));

    const csv = [headers.join(","), ...rows].join("\n");
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="${vesselName.replace(/[^a-zA-Z0-9]/g, "_")}_sea_time.csv"`);
    res.send(csv);
  });

  app.delete("/api/vessels/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const vesselId = parseInt(req.params.id, 10);
    if (isNaN(vesselId)) return res.status(400).json({ message: "Invalid vessel ID" });

    const userEntries = await db.select().from(seaTimeEntries).where(
      and(eq(seaTimeEntries.userId, req.user.id), eq(seaTimeEntries.vesselId, vesselId))
    );
    if (userEntries.length > 0) {
      await db.delete(seaTimeEntries).where(
        and(eq(seaTimeEntries.userId, req.user.id), eq(seaTimeEntries.vesselId, vesselId))
      );
      await storage.updateUserTotalSeaTime(req.user.id);
    }

    const otherEntries = await db.select().from(seaTimeEntries).where(eq(seaTimeEntries.vesselId, vesselId));
    if (otherEntries.length === 0) {
      await db.delete(vessels).where(eq(vessels.id, vesselId));
    }

    res.json({ message: "Vessel removed" });
  });

  app.post("/api/vessels/:id/recalculate", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const vesselId = parseInt(req.params.id, 10);
    if (isNaN(vesselId)) return res.status(400).json({ message: "Invalid vessel ID" });

    const { startDate, endDate } = req.body;
    if (!startDate || !endDate) {
      return res.status(400).json({ message: "startDate and endDate are required" });
    }

    const userEntries = await db.select().from(seaTimeEntries).where(
      and(
        eq(seaTimeEntries.userId, req.user.id),
        eq(seaTimeEntries.vesselId, vesselId),
        gte(seaTimeEntries.startDate, startDate),
        lte(seaTimeEntries.startDate, endDate)
      )
    );

    if (userEntries.length === 0) {
      return res.status(404).json({ message: "No entries found in the selected date range" });
    }

    let updatedCount = 0;
    for (const entry of userEntries) {
      const seaDayType = entry.seaDayType;
      const flags = seaDayType ? SEA_DAY_TYPE_FLAGS[seaDayType] : null;

      const recalcData: Record<string, any> = {
        countsTotalSeatime: flags?.countsQualifyingSea ?? true,
        countsActualSeaService: flags?.countsActualSea ?? false,
        countsOnboardService: flags?.countsOnboardService ?? true,
        countsActualSea: flags?.countsActualSea ?? false,
        countsQualifyingSea: flags?.countsQualifyingSea ?? false,
        excludedFromOow: flags?.excludedFromOow ?? false,
      };

      if (entry.startDate && entry.endDate) {
        const sd = new Date(entry.startDate);
        const ed = new Date(entry.endDate);
        const diff = Math.floor((ed.getTime() - sd.getTime()) / 86400000) + 1;
        if (diff > 0) recalcData.days = diff;
      }

      await db.update(seaTimeEntries)
        .set(recalcData)
        .where(eq(seaTimeEntries.id, entry.id));

      if (seaDayType) {
        await db.update(seaTimeDailyBreakdown)
          .set({ seaDayType })
          .where(eq(seaTimeDailyBreakdown.entryId, entry.id));
      }

      updatedCount++;
    }

    await storage.updateUserTotalSeaTime(req.user.id);

    res.json({ message: `Recalculated ${updatedCount} entries`, updatedCount });
  });

  // === HISTORICAL UPLOAD ===
  app.post("/api/sea-time/upload-historical", requireFeature("excel_import"), async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    
    
    const entries = req.body.entries;
    if (!Array.isArray(entries) || entries.length === 0) {
      return res.status(400).json({ message: "Request must contain a non-empty 'entries' array." });
    }
    
    // Pro tier gets unlimited entries — no cap
    
    const created: any[] = [];
    const skipped: any[] = [];
    
    for (const raw of entries) {
      const vesselId = raw.vesselId;
      const startDate = raw.startDate;
      
      if (!vesselId || !startDate) {
        skipped.push({ reason: "Missing vesselId or startDate", entry: raw });
        continue;
      }
      
      const existing = await db.select().from(seaTimeEntries).where(
        and(
          eq(seaTimeEntries.userId, req.user.id),
          eq(seaTimeEntries.vesselId, vesselId),
          eq(seaTimeEntries.startDate, startDate),
        )
      );
      
      if (existing.length > 0) {
        skipped.push({ reason: "Duplicate entry (vessel_id + date)", entry: raw });
        continue;
      }
      
      const seaDays = raw.seaDays || 0;
      const yachtServiceDays = raw.yachtServiceDays || 0;
      const yardDays = raw.yardDays || 0;
      const standbyDays = raw.standbyDays || 0;
      const dockDays = raw.dockDays || 0;
      const bridgeWatchDays = raw.bridgeWatchDays || raw.watchkeepingDays || 0;
      const totalDays = raw.days || (seaDays + yachtServiceDays + yardDays + standbyDays + dockDays);
      
      const utcStartDate = startDate.includes("T") ? startDate.split("T")[0] : startDate;
      const utcEndDate = raw.endDate ? (raw.endDate.includes("T") ? raw.endDate.split("T")[0] : raw.endDate) : null;
      
      const entryData = {
        userId: req.user.id,
        vesselId,
        startDate: utcStartDate,
        endDate: utcEndDate,
        days: totalDays,
        seaDays,
        standbyDays,
        yardDays,
        dockDays,
        yachtServiceDays,
        watchkeepingDays: bridgeWatchDays,
        source: "historic_upload" as const,
        seaDayType: null,
        isBridgeWatch: bridgeWatchDays > 0,
        entrySource: "historic_upload" as const,
        verificationStatus: "manual_unverified" as const,
      };
      
      const newEntry = await storage.createSeaTimeEntry(entryData);
      created.push(newEntry);
    }
    
    await storage.updateUserTotalSeaTime(req.user.id);
    
    res.json({ created: created.length, skipped: skipped.length, skippedDetails: skipped });
  });

  // === CAREER ===
  app.get(api.career.milestones.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();

    const yachtRatingRule = mcaCertificationRules.find(r => r.certification === "Yacht_Rating");
    const oowRule = mcaCertificationRules.find(r => r.certification === "OOW_Yacht_3000");
    const meolRule = mcaCertificationRules.find(r => r.certification === "MEOL");
    const svEoowRule = mcaCertificationRules.find(r => r.certification === "SV_EOOW");
    const svCE500Rule = mcaCertificationRules.find(r => r.certification === "SV_Chief_Engineer_500");
    const svCE3000Rule = mcaCertificationRules.find(r => r.certification === "SV_Chief_Engineer_3000");

    const dbMilestones = await db.select().from(careerMilestones).where(eq(careerMilestones.userId, req.user.id));
    const achievedMap = new Map(dbMilestones.map(m => [m.title, m.achievedAt]));

    const milestones = [
      { id: 1, department: "deck", userId: req.user.id, title: "Deckhand", achievedAt: achievedMap.get("Deckhand") || new Date("2020-01-01"), requiresSeaDays: 0, requiresOnboardDays: 0 },
      { id: 2, department: "deck", userId: req.user.id, title: "Yacht Rating", achievedAt: achievedMap.get("Yacht Rating") || null, requiresSeaDays: yachtRatingRule?.requiredSeaDays || 0, requiresOnboardDays: yachtRatingRule?.requiredOnboardServiceDays || 60 },
      { id: 3, department: "deck", userId: req.user.id, title: "OOW Yacht (<3000GT)", achievedAt: achievedMap.get("OOW Yacht (<3000GT)") || null, requiresSeaDays: oowRule?.requiredSeaDays || 365, requiresOnboardDays: oowRule?.requiredOnboardServiceDays || 548, requiresActualSeaDays: oowRule?.requiredActualSeaDays || 250 },
      { id: 4, department: "deck", userId: req.user.id, title: "Chief Mate (<3000GT)", achievedAt: achievedMap.get("Chief Mate (<3000GT)") || null, requiresSeaDays: 0, requiresOnboardDays: 0 },
      { id: 5, department: "deck", userId: req.user.id, title: "Master (<3000GT)", achievedAt: achievedMap.get("Master (<3000GT)") || null, requiresSeaDays: 0, requiresOnboardDays: 0 },
      { id: 6, department: "engineering", userId: req.user.id, title: "MEOL (Marine Engine Operator Licence)", achievedAt: achievedMap.get("MEOL (Marine Engine Operator Licence)") || null, requiresSeaDays: meolRule?.requiredSeaDays || 0, requiresOnboardDays: meolRule?.requiredOnboardServiceDays || 0 },
      { id: 7, department: "engineering", userId: req.user.id, title: "SV EOOW (Small Vessel Engineer OOW)", achievedAt: achievedMap.get("SV EOOW (Small Vessel Engineer OOW)") || null, requiresSeaDays: svEoowRule?.requiredEngineeringSeaDays || 365, requiresOnboardDays: 0 },
      { id: 8, department: "engineering", userId: req.user.id, title: "SV Chief Engineer (<500 GT)", achievedAt: achievedMap.get("SV Chief Engineer (<500 GT)") || null, requiresSeaDays: svCE500Rule?.requiredEngineeringSeaDays || 365, requiresOnboardDays: 0 },
      { id: 9, department: "engineering", userId: req.user.id, title: "SV Chief Engineer (<3000 GT)", achievedAt: achievedMap.get("SV Chief Engineer (<3000 GT)") || null, requiresSeaDays: svCE3000Rule?.requiredEngineeringSeaDays || 365, requiresOnboardDays: 0 },
    ];
    res.json(milestones);
  });

  app.patch("/api/career/milestones/:title", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const title = decodeURIComponent(req.params.title);
    const { achieved } = req.body;

    const existing = await db.select().from(careerMilestones).where(
      and(eq(careerMilestones.userId, req.user.id), eq(careerMilestones.title, title))
    );

    if (achieved) {
      if (existing.length === 0) {
        await db.insert(careerMilestones).values({
          userId: req.user.id,
          title,
          achievedAt: new Date(),
        });
      } else {
        await db.update(careerMilestones)
          .set({ achievedAt: new Date() })
          .where(eq(careerMilestones.id, existing[0].id));
      }
    } else {
      if (existing.length > 0) {
        await db.update(careerMilestones)
          .set({ achievedAt: null })
          .where(eq(careerMilestones.id, existing[0].id));
      }
    }

    res.json({ message: "Milestone updated" });
  });

  // === CERTIFICATES ===
  app.get(api.certificates.list.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const certs = await db.select().from(certificates).where(eq(certificates.userId, req.user.id));
    res.json(certs);
  });

  app.post(api.certificates.create.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const { name, certificateType, issueDate, expiryDate, fileUrl } = req.body;
    const [cert] = await db.insert(certificates).values({
      userId: req.user.id,
      name,
      certificateType,
      issueDate: issueDate || null,
      expiryDate: expiryDate || null,
      fileUrl: fileUrl || null,
    }).returning();
    // Non-blocking activity event
    db.insert(activityEvents).values({
      actorUserId: req.user.id,
      eventType: "certificate_uploaded",
      entityType: "certificate",
      entityId: cert.id,
      metadata: { certName: name, certificateType },
    }).catch(() => {});
    res.status(201).json(cert);
  });

  app.delete("/api/certificates/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const id = parseInt(req.params.id, 10);
    await db.delete(certificates).where(and(eq(certificates.id, id), eq(certificates.userId, req.user.id)));
    res.json({ message: "Certificate deleted" });
  });

  app.post("/api/certificates/:id/upload", (req, res, next) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    certUpload.single("file")(req, res, async (err: any) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          if (err.code === "LIMIT_FILE_SIZE") {
            return res.status(400).json({ message: "File size exceeds 5MB limit" });
          }
          return res.status(400).json({ message: err.message });
        }
        return res.status(400).json({ message: err.message || "Upload failed" });
      }
      if (!req.file) {
        return res.status(400).json({ message: "No file provided" });
      }
      const certId = parseInt(req.params.id, 10);
      if (isNaN(certId)) return res.status(400).json({ message: "Invalid certificate ID" });
      const fileUrl = `/uploads/certificates/${req.file.filename}`;
      const [updated] = await db.update(certificates)
        .set({ fileUrl })
        .where(and(eq(certificates.id, certId), eq(certificates.userId, req.user!.id)))
        .returning();
      if (!updated) return res.status(404).json({ message: "Certificate not found" });
      res.json(updated);
    });
  });

  const express = await import("express");
  app.use("/uploads/certificates", express.default.static(CERT_UPLOAD_DIR));
  app.use("/uploads/social", express.default.static(SOCIAL_UPLOAD_DIR));

  // === DOCUMENTS ===
  app.get(api.documents.list.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const docs = await storage.getDocuments(req.user.id);
    res.json(docs);
  });

  app.post(api.documents.upload.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const doc = await storage.createDocument({
      ...req.body,
      userId: req.user.id,
    });
    res.status(201).json(doc);
  });

  // === MCA COMPLIANCE ===
  app.get(api.mca.rules.path, requireFeature("mca_compliance"), async (req, res) => {
    res.json(mcaCertificationRules);
  });

  app.get(api.mca.progress.path, requireFeature("mca_compliance"), async (req, res) => {
    try {
      const vesselId = req.query.vesselId ? parseInt(req.query.vesselId as string, 10) : undefined;
      const certType = req.query.certificationType as string | undefined;
      const progress = await calculateComplianceProgress(req.user.id, certType, vesselId);
      res.json(progress);
    } catch (error) {
      console.error("MCA progress error:", error);
      res.status(500).json({ message: "Failed to calculate MCA progress." });
    }
  });

  app.post(api.mca.recalculate.path, requireFeature("mca_compliance"), async (req, res) => {
    try {
      const vesselId = req.body?.vesselId ? parseInt(req.body.vesselId, 10) : undefined;
      const progress = await calculateComplianceProgress(req.user.id, undefined, vesselId);
      res.json(progress);
    } catch (error) {
      console.error("MCA recalculate error:", error);
      res.status(500).json({ message: "Failed to recalculate MCA progress." });
    }
  });

  app.get(api.mca.courses.path, requireFeature("mca_compliance"), async (req, res) => {
    try {
      const completions = await db.select().from(mcaCourseCompletions).where(eq(mcaCourseCompletions.userId, req.user.id));
      res.json(completions);
    } catch (error) {
      console.error("Course fetch error:", error);
      res.status(500).json({ message: "Failed to fetch course completions." });
    }
  });

  app.post(api.mca.toggleCourse.path, requireFeature("mca_compliance"), async (req, res) => {
    const { courseName, certificationType, completed } = req.body;
    try {
      const existing = await db.select().from(mcaCourseCompletions).where(
        and(
          eq(mcaCourseCompletions.userId, req.user.id),
          eq(mcaCourseCompletions.courseName, courseName),
          eq(mcaCourseCompletions.certificationType, certificationType)
        )
      );
      
      if (existing.length > 0) {
        await db.update(mcaCourseCompletions)
          .set({ completed, completedAt: completed ? new Date() : null })
          .where(eq(mcaCourseCompletions.id, existing[0].id));
      } else {
        await db.insert(mcaCourseCompletions).values({
          userId: req.user.id,
          courseName,
          certificationType,
          completed,
          completedAt: completed ? new Date() : null,
        });
      }
      
      const allCompletions = await db.select().from(mcaCourseCompletions).where(eq(mcaCourseCompletions.userId, req.user.id));
      res.json(allCompletions);
    } catch (error) {
      console.error("Course toggle error:", error);
      res.status(500).json({ message: "Failed to toggle course completion." });
    }
  });

  app.post("/api/admin/run-ais-validation", adminLimiter, requireAdmin, async (req, res) => {
    try {
      const result = await runAISValidationQueue();
      res.json(result);
    } catch (error) {
      console.error("AIS validation queue error:", error);
      res.status(500).json({ message: "Failed to run AIS validation queue." });
    }
  });

  app.get("/api/ais/search", requireFeature("ais_search"), async (req, res) => {
    const q = req.query.q as string;
    if (!q || q.length < 2) return res.json([]);
    if (!isAISConfigured()) return res.status(503).json({ message: "AIS service not configured" });
    try {
      if (/^\d{7,9}$/.test(q.trim())) {
        const details = await aisGetVesselDetails(q.trim());
        if (details) return res.json([details]);
      }
      res.json([]);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/ais/analyze", requireFeature("ais_import"), async (req, res) => {
    if (!isAISConfigured()) return res.status(503).json({ message: "AIS service not configured" });
    const { imo, from, to } = req.body;
    if (!imo || !from || !to) return res.status(400).json({ message: "Missing imo, from, or to" });
    try {
      const result = await analyzeSeaPeriod(imo, from, to);
      if (!result) return res.json({ available: false, message: "No AIS data available for this period" });
      res.json({ available: true, ...result });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/ais/position/:imo", requireFeature("ais_import"), async (req, res) => {
    if (!isAISConfigured()) return res.status(503).json({ message: "AIS service not configured" });
    const imo = req.params.imo;
    if (!imo) return res.status(400).json({ message: "IMO required" });
    try {
      const position = await getLivePosition(imo);
      if (!position) return res.json({ available: false, message: "No live position available" });
      res.json({ available: true, ...position });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/ais/history", requireFeature("ais_import"), async (req, res) => {
    if (!isAISConfigured()) return res.status(503).json({ message: "AIS service not configured" });
    const { imo, from, to } = req.query;
    if (!imo || !from || !to) return res.status(400).json({ message: "Missing imo, from, or to query params" });
    try {
      const track = await aisGetHistory(String(imo), String(from), String(to));
      res.json({ available: track.length > 0, trackPoints: track.length, track });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/ais/voyage-track", requireFeature("ais_import"), async (req, res) => {
    if (!isAISConfigured()) return res.status(503).json({ message: "AIS service not configured" });
    const { vesselId, from, to } = req.query;
    if (!vesselId || !from || !to) return res.status(400).json({ message: "Missing vesselId, from, or to" });
    try {
      const [vessel] = await db.select().from(vessels).where(eq(vessels.id, parseInt(String(vesselId), 10)));
      if (!vessel || !vessel.imo) return res.json({ available: false, message: "Vessel has no IMO number" });
      const track = await aisGetHistory(vessel.imo, String(from), String(to));
      if (!track || track.length === 0) return res.json({ available: false, message: "No AIS track data" });
      const coordinates = track.map(p => [p.longitude, p.latitude]);
      const geojson = {
        type: "Feature" as const,
        geometry: { type: "LineString" as const, coordinates },
        properties: {
          vesselName: vessel.name,
          from: String(from),
          to: String(to),
          pointCount: track.length,
        },
      };
      res.json({ available: true, geojson, track });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/ais/ingest/vessel/:vesselId", requireFeature("ais_import"), async (req, res) => {
    const vesselId = parseInt(req.params.vesselId, 10);
    if (isNaN(vesselId)) return res.status(400).json({ message: "Invalid vessel ID" });
    const force = req.body?.force === true || req.query.force === "true";

    const vessel = await storage.getVessel(vesselId);
    if (!vessel) return res.status(404).json({ message: "Vessel not found" });
    const userEntries = await storage.getSeaTimeEntries(req.user.id);
    if (!userEntries.find(e => e.vesselId === vesselId)) {
      return res.status(403).json({ message: "Vessel not owned by user" });
    }

    let imo = vessel.imo;

    if (!imo) {
      try {
        const provider = getHistoryProvider();
        const found = await provider.findVesselByName(vessel.name);
        if (!found?.imo) {
          return res.status(422).json({
            success: false,
            message: `Vessel "${vessel.name}" could not be found on Datalastic. Add the IMO number manually and try again.`,
          });
        }
        imo = found.imo;
        await db.update(vessels).set({ imo }).where(eq(vessels.id, vesselId));
        console.log(`[AIS Ingest] Discovered and saved IMO ${imo} for vessel "${vessel.name}" (id=${vesselId})`);
      } catch (e: any) {
        return res.status(500).json({ success: false, error: `Name lookup failed: ${e.message}` });
      }
    }

    try {
      const result = await triggerVesselIngestion(imo, force);
      if (result.skipped) {
        return res.json({
          success: true,
          skipped: true,
          reason: result.reason,
          message: "Tracks already ingested. Pass force=true to re-ingest.",
          vesselName: vessel.name,
          imo,
        });
      }
      return res.json({ success: true, skipped: false, message: "Ingestion complete", vesselName: vessel.name, imo });
    } catch (e: any) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  app.get("/api/ais/ingest-status/vessel/:vesselId", requireFeature("ais_import"), async (req, res) => {
    const vesselId = parseInt(req.params.vesselId, 10);
    if (isNaN(vesselId)) return res.status(400).json({ message: "Invalid vessel ID" });

    const vessel = await storage.getVessel(vesselId);
    if (!vessel) return res.status(404).json({ message: "Vessel not found" });
    const userEntries = await storage.getSeaTimeEntries(req.user.id);
    if (!userEntries.find(e => e.vesselId === vesselId)) {
      return res.status(403).json({ message: "Vessel not owned by user" });
    }

    const imo = vessel.imo;
    if (!imo) {
      return res.json({ vesselId, imo: null, alreadyIngested: false, trackCount: 0, dateRange: {} });
    }

    const [count, range] = await Promise.all([getTrackCount(imo), getTrackDateRange(imo)]);
    const alreadyIngested = await hasBeenIngested(imo);
    res.json({ vesselId, imo, alreadyIngested, trackCount: count, dateRange: range });
  });

  app.post("/api/ais/refresh/:vesselId", requireFeature("ais_import"), async (req, res) => {
    const vesselId = parseInt(req.params.vesselId, 10);
    if (isNaN(vesselId)) return res.status(400).json({ message: "Invalid vessel ID" });

    const userEntries = await storage.getSeaTimeEntries(req.user.id);
    if (!userEntries.find(e => e.vesselId === vesselId)) {
      return res.status(403).json({ message: "Vessel not owned by user" });
    }

    try {
      const result = await triggerRecentRefresh(vesselId, req.user.id);
      if (!result.success) {
        return res.status(422).json({ success: false, message: result.message });
      }
      return res.json({
        success: true,
        message: result.message,
        newTracksAdded: result.newTracksAdded ?? 0,
        lastAisUpdate: result.lastAisUpdate,
      });
    } catch (e: any) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  app.get("/api/voyages/active", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    try {
      const userEntries = await db.select({ vesselId: seaTimeEntries.vesselId })
        .from(seaTimeEntries)
        .where(eq(seaTimeEntries.userId, req.user.id));
      const vesselIds = [...new Set(userEntries.map(e => e.vesselId))];
      if (vesselIds.length === 0) return res.json(null);

      const userVessels = await db.select({ imo: vessels.imo, name: vessels.name, id: vessels.id })
        .from(vessels)
        .where(inArray(vessels.id, vesselIds));
      const imoList = userVessels.filter(v => v.imo).map(v => v.imo!);
      if (imoList.length === 0) return res.json(null);

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const activeVoyages = await db.select()
        .from(voyages)
        .where(
          and(
            inArray(voyages.vesselImo, imoList),
            sql`(${voyages.arrivalTime} IS NULL OR ${voyages.arrivalTime} >= ${today})`
          )
        )
        .orderBy(sql`CASE WHEN ${voyages.arrivalTime} IS NULL THEN 0 ELSE 1 END`, sql`${voyages.departureTime} DESC`)
        .limit(1);

      if (activeVoyages.length === 0) return res.json(null);

      const voyage = activeVoyages[0];
      const vessel = userVessels.find(v => v.imo === voyage.vesselImo);
      res.json({
        ...voyage,
        vesselName: vessel?.name || "Unknown vessel",
      });
    } catch (e: any) {
      console.error("[voyages/active] error:", e.message);
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/voyages/by-month", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    const monthParam = req.query.month as string;
    try {
      const userEntries = await db.select({ vesselId: seaTimeEntries.vesselId })
        .from(seaTimeEntries)
        .where(eq(seaTimeEntries.userId, req.user.id));
      const vesselIds = [...new Set(userEntries.map(e => e.vesselId))];
      if (vesselIds.length === 0) return res.json({ voyages: [], dayRegions: {} });

      const userVessels = await db.select({ imo: vessels.imo, name: vessels.name })
        .from(vessels)
        .where(inArray(vessels.id, vesselIds));
      const imoList = userVessels.filter(v => v.imo).map(v => v.imo!);
      if (imoList.length === 0) return res.json({ voyages: [], dayRegions: {} });

      let monthStart: Date;
      let monthEnd: Date;
      if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
        monthStart = new Date(`${monthParam}-01T00:00:00Z`);
        monthEnd = new Date(monthStart);
        monthEnd.setMonth(monthEnd.getMonth() + 1);
      } else {
        monthStart = new Date();
        monthStart.setDate(1);
        monthStart.setHours(0, 0, 0, 0);
        monthEnd = new Date(monthStart);
        monthEnd.setMonth(monthEnd.getMonth() + 1);
      }

      const monthVoyages = await db.select()
        .from(voyages)
        .where(
          and(
            inArray(voyages.vesselImo, imoList),
            sql`${voyages.departureTime} < ${monthEnd}`,
            sql`(${voyages.arrivalTime} IS NULL OR ${voyages.arrivalTime} >= ${monthStart})`
          )
        );

      const { PORTS } = await import("./data/ports.js");
      const COUNTRY_NAMES: Record<string, string> = {
        FR: "France", MC: "Monaco", IT: "Italy", ES: "Spain", GI: "Gibraltar",
        HR: "Croatia", GR: "Greece", MT: "Malta", TR: "Turkey", PT: "Portugal",
        GB: "United Kingdom", NL: "Netherlands", BE: "Belgium", DE: "Germany",
        US: "United States", BS: "Bahamas", TT: "Trinidad & Tobago", JM: "Jamaica",
        BZ: "Belize", MX: "Mexico", PA: "Panama", AG: "Antigua", BB: "Barbados",
        AU: "Australia", NZ: "New Zealand", SG: "Singapore", AE: "UAE",
        MA: "Morocco", TN: "Tunisia", EG: "Egypt",
      };
      const SEA_SHORT: Record<string, string> = {
        "Mediterranean Sea": "Med", "Adriatic Sea": "Adriatic", "Aegean Sea": "Aegean",
        "Black Sea": "Black Sea", "Red Sea": "Red Sea", "Arabian Gulf": "Gulf",
        "North Sea": "North Sea", "English Channel": "Channel", "Bay of Biscay": "Biscay",
        "Caribbean Sea": "Caribbean", "Gulf of Mexico": "Gulf of Mexico",
        "South China Sea": "S. China Sea", "Indian Ocean": "Indian Ocean",
        "Pacific Ocean": "Pacific", "Atlantic Ocean": "Atlantic",
      };
      const COUNTRY_SEA: Record<string, string> = {
        FR: "Mediterranean Sea", MC: "Mediterranean Sea", IT: "Mediterranean Sea",
        ES: "Mediterranean Sea", GI: "Mediterranean Sea", HR: "Adriatic Sea",
        GR: "Aegean Sea", MT: "Mediterranean Sea", TR: "Aegean Sea",
        PT: "Atlantic Ocean", GB: "English Channel", NL: "North Sea",
        BE: "North Sea", DE: "North Sea",
        US: "Atlantic Ocean", BS: "Caribbean Sea", TT: "Caribbean Sea",
        JM: "Caribbean Sea", BZ: "Caribbean Sea", MX: "Caribbean Sea",
        PA: "Caribbean Sea", AG: "Caribbean Sea", BB: "Caribbean Sea",
        AU: "Pacific Ocean", NZ: "Pacific Ocean", SG: "South China Sea",
        AE: "Arabian Gulf", MA: "Atlantic Ocean", TN: "Mediterranean Sea",
        EG: "Red Sea",
      };
      const portNameToCountry: Record<string, string> = {};
      for (const p of PORTS) portNameToCountry[p.name.toLowerCase()] = p.country;

      function portToRegion(portName: string | null): string | null {
        if (!portName) return null;
        const key = portName.toLowerCase();
        let cc = portNameToCountry[key];
        if (!cc) {
          const matched = Object.keys(portNameToCountry).find(k => key.includes(k) || k.includes(key));
          if (matched) cc = portNameToCountry[matched];
        }
        if (!cc) return null;
        const sea = COUNTRY_SEA[cc];
        return sea ? (SEA_SHORT[sea] || sea) : null;
      }

      const result = monthVoyages.map(v => ({
        id: v.id,
        vesselImo: v.vesselImo,
        departureTime: v.departureTime,
        arrivalTime: v.arrivalTime,
        departurePort: v.departurePort,
        arrivalPort: v.arrivalPort,
        region: portToRegion(v.departurePort) || portToRegion(v.arrivalPort) || null,
      }));

      // ── AIS-based day regions (works even without voyage detection) ───────
      const SEA_AREAS_LOCAL = [
        { name: "Black Sea",       minLat: 40.9, maxLat: 46.5, minLon: 27.5, maxLon: 41.5 },
        { name: "Adriatic Sea",    minLat: 39.5, maxLat: 45.8, minLon: 12.0, maxLon: 20.5 },
        { name: "Aegean Sea",      minLat: 35.5, maxLat: 41.5, minLon: 22.0, maxLon: 29.5 },
        { name: "Red Sea",         minLat: 11.5, maxLat: 30.0, minLon: 31.5, maxLon: 44.0 },
        { name: "Arabian Gulf",    minLat: 22.5, maxLat: 30.5, minLon: 47.0, maxLon: 57.5 },
        { name: "Mediterranean Sea", minLat: 29.5, maxLat: 47.5, minLon: -6.5, maxLon: 37.5 },
        { name: "North Sea",       minLat: 50.5, maxLat: 62.0, minLon: -2.0, maxLon:  9.0 },
        { name: "English Channel", minLat: 48.5, maxLat: 52.5, minLon: -5.5, maxLon:  2.5 },
        { name: "Bay of Biscay",   minLat: 43.0, maxLat: 48.5, minLon: -10.0, maxLon: -1.5 },
        { name: "Caribbean Sea",   minLat:  8.0, maxLat: 25.0, minLon: -90.0, maxLon: -59.0 },
        { name: "Gulf of Mexico",  minLat: 18.0, maxLat: 31.0, minLon: -98.0, maxLon: -80.0 },
        { name: "South China Sea", minLat:  0.0, maxLat: 24.0, minLon: 99.0,  maxLon: 122.0 },
        { name: "Indian Ocean",    minLat: -60.0, maxLat: 30.0, minLon: 44.0, maxLon: 100.0 },
        { name: "Pacific Ocean",   minLat: -60.0, maxLat: 65.0, minLon: 120.0, maxLon: 180.0 },
        { name: "Pacific Ocean",   minLat: -60.0, maxLat: 65.0, minLon: -180.0, maxLon: -90.0 },
        { name: "Atlantic Ocean",  minLat: -60.0, maxLat: 70.0, minLon: -90.0, maxLon:  30.0 },
      ];
      function classifySeaLocal(lat: number, lon: number): string | null {
        for (const area of SEA_AREAS_LOCAL) {
          if (lat >= area.minLat && lat <= area.maxLat && lon >= area.minLon && lon <= area.maxLon) {
            return SEA_SHORT[area.name] || area.name;
          }
        }
        return null;
      }

      const monthTracks = imoList.length > 0 ? await db.select({
        lat: aisTracks.latitude,
        lon: aisTracks.longitude,
        ts: aisTracks.timestamp,
      })
        .from(aisTracks)
        .where(
          and(
            inArray(aisTracks.vesselImo, imoList),
            gte(aisTracks.timestamp, monthStart),
            lte(aisTracks.timestamp, monthEnd)
          )
        )
        .limit(5000) : [];

      const daySeaCounts: Record<string, Record<string, number>> = {};
      for (const pt of monthTracks) {
        if (pt.lat == null || pt.lon == null || !pt.ts) continue;
        const dateKey = (pt.ts as Date).toISOString().slice(0, 10);
        const sea = classifySeaLocal(pt.lat, pt.lon);
        if (!sea) continue;
        if (!daySeaCounts[dateKey]) daySeaCounts[dateKey] = {};
        daySeaCounts[dateKey][sea] = (daySeaCounts[dateKey][sea] || 0) + 1;
      }

      const dayRegions: Record<string, string> = {};
      for (const [date, counts] of Object.entries(daySeaCounts)) {
        const dominant = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
        if (dominant) dayRegions[date] = dominant[0];
      }

      res.json({ voyages: result, dayRegions });
    } catch (e: any) {
      console.error("[voyages/by-month] error:", e.message);
      res.json({ voyages: [], dayRegions: {} });
    }
  });

  app.get("/api/voyages/:imo", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    const { imo } = req.params;
    const { startDate, endDate } = req.query;
    try {
      const start = startDate ? new Date(String(startDate)) : undefined;
      const end = endDate ? new Date(String(endDate)) : undefined;
      const result = await getVoyages(imo, start, end);
      res.json(result);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/voyages/detect/:imo", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    const { imo } = req.params;
    const { startDate, endDate } = req.body;
    try {
      const start = startDate ? new Date(startDate) : new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
      const end = endDate ? new Date(endDate) : new Date();
      const detected = await runVoyageDetection(imo, start, end);
      res.json({ detected: detected.length, voyages: detected });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/position-completions", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    const userId = req.user!.id;
    const completions = await db
      .select()
      .from(positionCompletions)
      .where(eq(positionCompletions.userId, userId));
    res.json(completions.map((c) => ({ ...c, positionKey: c.certification })));
  });

  app.post("/api/position-completions", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    const userId = req.user!.id;
    const { positionKey, completedAt, cocNumber, cocAuthority, cocIssueDate } = req.body;
    if (!positionKey) return res.status(400).json({ message: "positionKey is required" });

    const POSITION_DEPENDENCIES: Record<string, string> = {
      "Chief_Mate_3000": "OOW_Yacht_3000",
      "Master_Yacht_500": "OOW_Yacht_3000",
      "Master_Yacht_3000": "Chief_Mate_3000",
      "SV_EOOW": "MEOL",
      "SV_Chief_Engineer_500": "SV_EOOW",
      "SV_Chief_Engineer_3000": "SV_Chief_Engineer_500",
    };

    const requiredPrereq = POSITION_DEPENDENCIES[positionKey];
    if (requiredPrereq) {
      const prereqCompletion = await db
        .select()
        .from(positionCompletions)
        .where(and(eq(positionCompletions.userId, userId), eq(positionCompletions.certification, requiredPrereq)));
      if (prereqCompletion.length === 0) {
        const prereqNames: Record<string, string> = {
          "OOW_Yacht_3000": "OOW Yacht (<3000GT)",
          "Chief_Mate_3000": "Chief Mate (<3000GT)",
          "MEOL": "MEOL",
          "SV_EOOW": "SV EOOW",
          "SV_Chief_Engineer_500": "SV Chief Engineer (<500GT)",
        };
        return res.status(400).json({
          message: `You must complete ${prereqNames[requiredPrereq] || requiredPrereq} before marking this position as complete.`
        });
      }
    }

    const POSITION_TO_RANK: Record<string, string> = {
      "NWR": "Navigational Watch Rating",
      "Yacht_Rating": "Yacht Rating",
      "OOW_Yacht_3000": "OOW Yacht (<3000GT)",
      "Chief_Mate_3000": "Chief Mate",
      "Master_Yacht_500": "Master (<500GT)",
      "Master_Yacht_3000": "Master (<3000GT)",
      "MEOL": "MEOL",
      "SV_EOOW": "SV EOOW",
      "SV_Chief_Engineer_500": "SV Chief Engineer (<500GT)",
      "SV_Chief_Engineer_3000": "SV Chief Engineer (<3000GT)",
    };

    const RANK_HIERARCHY = [
      "NWR", "Yacht_Rating", "OOW_Yacht_3000", "Chief_Mate_3000", "Master_Yacht_500", "Master_Yacht_3000",
    ];
    const ENG_HIERARCHY = [
      "MEOL", "SV_EOOW", "SV_Chief_Engineer_500", "SV_Chief_Engineer_3000",
    ];

    try {
      const existing = await db
        .select()
        .from(positionCompletions)
        .where(and(eq(positionCompletions.userId, userId), eq(positionCompletions.certification, positionKey)));

      const formatResult = (row: any) => ({ ...row, positionKey: row.certification });

      let result;
      if (existing.length > 0) {
        const updated = await db
          .update(positionCompletions)
          .set({
            status: "completed",
            completedAt: completedAt ? new Date(completedAt) : new Date(),
            cocNumber: cocNumber || null,
            cocAuthority: cocAuthority || null,
            cocIssueDate: cocIssueDate || null,
            cocVerifiedAt: cocNumber ? new Date() : null,
          })
          .where(and(eq(positionCompletions.userId, userId), eq(positionCompletions.certification, positionKey)))
          .returning();
        result = updated[0];
      } else {
        const inserted = await db
          .insert(positionCompletions)
          .values({
            userId,
            certification: positionKey,
            status: "completed",
            completedAt: completedAt ? new Date(completedAt) : new Date(),
            cocNumber: cocNumber || null,
            cocAuthority: cocAuthority || null,
            cocIssueDate: cocIssueDate || null,
            cocVerifiedAt: cocNumber ? new Date() : null,
          })
          .returning();
        result = inserted[0];
      }

      const newRank = POSITION_TO_RANK[positionKey];
      if (newRank) {
        const hierarchy = ENG_HIERARCHY.includes(positionKey) ? ENG_HIERARCHY : RANK_HIERARCHY;
        const completedIdx = hierarchy.indexOf(positionKey);
        const currentUser = await db.select().from(users).where(eq(users.id, userId));
        if (currentUser.length > 0) {
          const currentRank = currentUser[0].rank || "";
          const currentRankKey = Object.entries(POSITION_TO_RANK).find(([_, v]) => v.toLowerCase() === currentRank.toLowerCase())?.[0];
          const currentIdx = currentRankKey ? hierarchy.indexOf(currentRankKey) : -1;
          if (completedIdx > currentIdx) {
            await db.update(users).set({ rank: newRank }).where(eq(users.id, userId));
          }
        }
      }

      res.json(formatResult(result));
    } catch (error) {
      console.error("Position completion error:", error);
      res.status(500).json({ message: "Failed to save position completion." });
    }
  });

  app.delete("/api/position-completions/:positionKey", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    const userId = req.user!.id;
    const { positionKey } = req.params;
    await db
      .delete(positionCompletions)
      .where(and(eq(positionCompletions.userId, userId), eq(positionCompletions.certification, positionKey)));
    res.json({ success: true });
  });

  // === CALENDAR BLOCKS ===

  app.get("/api/calendar-blocks", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    const userId = req.user!.id;
    const blocks = await db.select().from(calendarBlocks).where(eq(calendarBlocks.userId, userId));
    res.json(blocks);
  });

  app.post("/api/calendar-blocks", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    const userId = req.user!.id;
    const { startDate, endDate, blockType, notes } = req.body;
    if (!startDate || !endDate || !blockType) return res.status(400).json({ message: "startDate, endDate, and blockType are required" });
    const validTypes = ["shipyard", "leave", "laid_up"];
    if (!validTypes.includes(blockType)) return res.status(400).json({ message: "blockType must be shipyard, leave, or laid_up" });
    try {
      const inserted = await db.insert(calendarBlocks).values({ userId, startDate, endDate, blockType, notes: notes || null }).returning();
      res.json(inserted[0]);
    } catch (error) {
      console.error("Calendar block error:", error);
      res.status(500).json({ message: "Failed to create calendar block." });
    }
  });

  app.put("/api/calendar-blocks/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    const userId = req.user!.id;
    const blockId = parseInt(req.params.id, 10);
    const { startDate, endDate, blockType, notes } = req.body;
    try {
      const updated = await db.update(calendarBlocks)
        .set({ startDate, endDate, blockType, notes: notes || null })
        .where(and(eq(calendarBlocks.id, blockId), eq(calendarBlocks.userId, userId)))
        .returning();
      if (updated.length === 0) return res.status(404).json({ message: "Block not found" });
      res.json(updated[0]);
    } catch (error) {
      console.error("Calendar block update error:", error);
      res.status(500).json({ message: "Failed to update calendar block." });
    }
  });

  app.delete("/api/calendar-blocks/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    const userId = req.user!.id;
    const blockId = parseInt(req.params.id, 10);
    await db.delete(calendarBlocks).where(and(eq(calendarBlocks.id, blockId), eq(calendarBlocks.userId, userId)));
    res.json({ success: true });
  });

  // === DISTANCE STATS ===

  app.get("/api/distance-stats", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    const userId = req.user!.id;
    const entries = await db.select({
      distanceNm: seaTimeEntries.distanceNm,
      vesselId: seaTimeEntries.vesselId,
      startDate: seaTimeEntries.startDate,
    }).from(seaTimeEntries).where(eq(seaTimeEntries.userId, userId));

    let totalNm = 0;
    const byVessel: Record<number, number> = {};
    const byYear: Record<string, number> = {};

    for (const e of entries) {
      const nm = e.distanceNm || 0;
      totalNm += nm;
      byVessel[e.vesselId] = (byVessel[e.vesselId] || 0) + nm;
      if (e.startDate) {
        const year = e.startDate.substring(0, 4);
        byYear[year] = (byYear[year] || 0) + nm;
      }
    }

    res.json({ totalNm: Math.round(totalNm * 10) / 10, byVessel, byYear });
  });

  // === PUSH NOTIFICATIONS ===

  app.get("/api/push/vapid-key", (_req, res) => {
    if (!isPushEnabled()) return res.json({ publicKey: null, enabled: false });
    res.json({ publicKey: getVapidPublicKey(), enabled: true });
  });

  app.post("/api/push/subscribe", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    if (!isPushEnabled()) return res.status(503).json({ message: "Push notifications not configured" });
    const { endpoint, keys } = req.body;
    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      return res.status(400).json({ message: "Invalid subscription: endpoint and keys required" });
    }
    const sub = await saveSubscription(req.user!.id, { endpoint, keys });
    res.json({ success: true, id: sub.id });
  });

  app.post("/api/push/unsubscribe", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    const { endpoint } = req.body;
    if (!endpoint) return res.status(400).json({ message: "Endpoint required" });
    await removeSubscription(req.user!.id, endpoint);
    res.json({ success: true });
  });

  app.get("/api/push/unverified", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    const unverified = await checkUnverifiedEntries(req.user!.id);
    res.json(unverified);
  });

  app.post("/api/push/test", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    if (!isPushEnabled()) return res.status(503).json({ message: "Push notifications not configured" });
    const results = await sendPushNotification(req.user!.id, {
      title: "SeaPath",
      body: "Push notifications are working!",
      url: "/",
    });
    res.json({ success: true, sent: results.length });
  });

  async function seedFlashcardsIfNeeded() {
    try {
      const existing = await db.select().from(flashcardDecks).limit(1);
      if (existing.length > 0) return;
    } catch {
      return;
    }

    const decks = [
      { name: "ColRegs", description: "International Regulations for Preventing Collisions at Sea", category: "Navigation", icon: "traffic-light", cards: [
        { q: "What is Rule 5 of the ColRegs?", a: "Look-out: Every vessel shall at all times maintain a proper look-out by sight and hearing as well as by all available means.", d: "easy" },
        { q: "What does a vessel show when restricted in her ability to manoeuvre?", a: "Three all-round lights in a vertical line: red, white, red. By day: ball, diamond, ball.", d: "medium" },
        { q: "What is the arc of visibility for a sternlight?", a: "135 degrees, shown from right aft to 67.5 degrees on each side.", d: "medium" },
        { q: "When do the ColRegs define 'restricted visibility'?", a: "Any condition in which visibility is restricted by fog, mist, falling snow, heavy rainstorms, sandstorms or any other similar causes.", d: "easy" },
        { q: "What action should a give-way vessel take?", a: "Take early and substantial action to keep well clear (Rule 16). The action should be positive, made in ample time, and result in passing at a safe distance.", d: "medium" },
        { q: "What lights does a vessel engaged in trawling show?", a: "Two all-round lights in a vertical line: green over white. Plus sidelights and sternlight when making way.", d: "medium" },
        { q: "What is the sound signal for a vessel aground in restricted visibility?", a: "Three separate and distinct strokes on the bell before and after rapid ringing, plus if required a gong sounded aft.", d: "hard" },
        { q: "What is Rule 2 (Responsibility)?", a: "Nothing in the Rules shall exonerate any vessel from the consequences of neglect or any special circumstances including limitations of the vessels involved.", d: "medium" },
        { q: "What is a safe speed (Rule 6)?", a: "Every vessel shall proceed at a safe speed so that proper and effective action can be taken to avoid collision and be stopped within a distance appropriate to the prevailing circumstances.", d: "easy" },
        { q: "What does a power-driven vessel do when crossing another?", a: "The vessel which has the other on her starboard side shall keep out of the way (Rule 15). She shall avoid crossing ahead of the other vessel.", d: "medium" },
        { q: "What lights does a vessel not under command show?", a: "Two all-round red lights in a vertical line where they can best be seen. No sidelights or sternlight when not making way.", d: "medium" },
        { q: "What is the danger signal?", a: "At least five short and rapid blasts on the whistle, supplemented by a light signal of at least five short and rapid flashes (Rule 34d).", d: "easy" },
      ]},
      { name: "Navigation & Chartwork", description: "Chart symbols, position fixing, tides and passage planning", category: "Navigation", icon: "compass", cards: [
        { q: "What is a nautical mile?", a: "One minute of latitude, approximately 1,852 metres or 6,076 feet.", d: "easy" },
        { q: "What is variation?", a: "The angular difference between true north and magnetic north at any given location. It changes over time and varies by position.", d: "easy" },
        { q: "What is deviation?", a: "The error in a magnetic compass caused by local magnetic influences on the vessel (e.g., engine, electronics). It varies with the vessel's heading.", d: "medium" },
        { q: "How do you convert True bearing to Compass bearing?", a: "True + Variation = Magnetic. Magnetic + Deviation = Compass. Remember: 'TVMDC — Timmy Virgin Made Deadly Cocktails' or 'Can Dead Men Vote Twice' (reverse).", d: "medium" },
        { q: "What is a cocked hat in navigation?", a: "The triangle formed when three position lines do not intersect at a single point. The vessel's position is assumed to be at the centre, or the corner nearest to danger.", d: "medium" },
        { q: "What does IALA Region A buoyage mean for lateral marks?", a: "Port hand marks are red (can/cylinder), starboard marks are green (cone). Red to port when entering from seaward.", d: "easy" },
        { q: "What is the Rule of Twelfths for tides?", a: "Tidal rise/fall approximation: 1/12, 2/12, 3/12, 3/12, 2/12, 1/12 over 6 hours. Used to estimate height at intermediate times.", d: "medium" },
        { q: "What is an EP (Estimated Position)?", a: "A position derived from the last known fix by applying course steered and distance run through the water (DR), then adjusted for estimated set and drift.", d: "medium" },
        { q: "What information is found in tide tables?", a: "Times and heights of high and low water for standard and secondary ports, plus tidal curves for interpolation.", d: "easy" },
        { q: "What is chart datum?", a: "The reference level to which soundings on a chart are reduced. Usually Lowest Astronomical Tide (LAT) in UK waters.", d: "medium" },
      ]},
      { name: "Meteorology", description: "Weather systems, forecasts and observations for mariners", category: "Meteorology", icon: "cloud-sun", cards: [
        { q: "What is the Beaufort Scale?", a: "A scale from Force 0 (calm) to Force 12 (hurricane) used to describe wind speed based on sea conditions. Force 7 = near gale (28-33 knots).", d: "easy" },
        { q: "What is Buys Ballot's Law?", a: "If you stand with your back to the wind in the Northern Hemisphere, low pressure is to your left. In the Southern Hemisphere, it is to your right.", d: "medium" },
        { q: "What weather is associated with a cold front passage?", a: "Heavy rain/showers, sudden wind veer (clockwise in NH), temperature drop, visibility improves after passage, cumulonimbus clouds.", d: "medium" },
        { q: "What is a veering wind?", a: "A wind that changes direction clockwise (e.g., S to SW to W). In the Northern Hemisphere, this usually indicates a warm or cold front passage.", d: "medium" },
        { q: "What is the dangerous semicircle of a tropical storm?", a: "In the NH, the right-hand semicircle (looking in direction of storm movement). Wind and storm motion combine, and vessels are pushed into the storm's path.", d: "hard" },
        { q: "What does a rapidly falling barometer indicate?", a: "Approaching severe weather, typically a deepening low-pressure system or storm. A fall of more than 5mb in 3 hours is significant.", d: "medium" },
        { q: "What are the typical cloud types before a warm front?", a: "Cirrus → cirrostratus → altostratus → nimbostratus, with steadily lowering cloud base and continuous rain.", d: "medium" },
        { q: "How are sea areas used in shipping forecasts?", a: "The UK Met Office divides waters around the British Isles into named sea areas (e.g., Fastnet, Sole, FitzRoy) for broadcast weather forecasts.", d: "easy" },
        { q: "What is the dew point?", a: "The temperature at which air becomes saturated and water vapour begins to condense. When air temp equals dew point, fog or cloud forms.", d: "medium" },
        { q: "What causes sea fog?", a: "Warm moist air moving over a colder sea surface. The air cools below its dew point and condensation occurs. Common in spring/early summer.", d: "medium" },
      ]},
      { name: "Safety & SOLAS", description: "Life-saving appliances, fire fighting, ISM Code and emergency procedures", category: "Safety", icon: "life-buoy", cards: [
        { q: "What is the ISM Code?", a: "International Safety Management Code — requires companies and ships to have a Safety Management System (SMS) with documented procedures, audits and continuous improvement.", d: "easy" },
        { q: "What are the requirements for liferaft servicing?", a: "Liferafts must be serviced annually at an approved service station. They must also be replaced/serviced if their hydrostatic release is expiring.", d: "medium" },
        { q: "What is a muster list?", a: "A document displayed in conspicuous places listing crew duties in emergency situations including fire, abandon ship, and man overboard.", d: "easy" },
        { q: "What is the SOLAS requirement for fire drills?", a: "Fire drills must be held at least monthly. Each crew member must participate in at least one drill per month.", d: "medium" },
        { q: "What is the minimum number of lifebuoys on a yacht <500GT?", a: "At least 4 lifebuoys, of which at least 2 must have self-igniting lights and at least 2 must have buoyant lifelines.", d: "medium" },
        { q: "What does EPIRB stand for and how does it work?", a: "Emergency Position Indicating Radio Beacon. Transmits on 406 MHz to COSPAS-SARSAT satellites, sending vessel identity and GPS position to RCC.", d: "easy" },
        { q: "What is the Williamson Turn?", a: "A man overboard recovery manoeuvre: put the helm hard over toward the side the person fell, after deviating 60° from original course shift helm hard over the other way, steady on reciprocal course.", d: "medium" },
        { q: "What is a Fire Control Plan?", a: "A permanently displayed plan showing fire zones, fire detection and alarm systems, extinguishing installations, means of access, ventilation systems and dampers.", d: "medium" },
        { q: "What are the classes of fire?", a: "A: solid materials. B: flammable liquids. C: gases. D: metals. E/F: electrical/cooking oils. Different extinguisher types for each class.", d: "easy" },
        { q: "What is the purpose of an SART?", a: "Search and Rescue Transponder — responds to X-band radar (9 GHz) signals producing a series of 12 dots on the rescuer's radar screen leading to the survivor's position.", d: "medium" },
      ]},
      { name: "Seamanship", description: "Anchoring, mooring, stability and ship handling", category: "Seamanship", icon: "anchor", cards: [
        { q: "What is scope in anchoring?", a: "The ratio of anchor cable paid out to the depth of water. Typical scope is 5:1 to 7:1 for chain. Greater scope improves holding power.", d: "easy" },
        { q: "What is GM in stability?", a: "Metacentric height — the distance between G (centre of gravity) and M (metacentre). A positive GM means the vessel is stable. Typical yacht GM: 0.35-1.5m.", d: "medium" },
        { q: "What is free surface effect?", a: "When a tank is partially filled, the liquid moves as the vessel heels, effectively raising the centre of gravity and reducing stability (GM).", d: "hard" },
        { q: "What is the difference between a spring and a breast line?", a: "A spring line runs diagonally (fore or aft) to prevent fore-and-aft movement. A breast line runs perpendicular to the quay to hold the vessel alongside.", d: "easy" },
        { q: "What is interaction effect?", a: "Hydrodynamic forces between vessels passing close to each other or between a vessel and a bank/canal wall, causing suction and repulsion.", d: "hard" },
        { q: "What is squat?", a: "The bodily sinkage and change of trim of a vessel moving through shallow water. Speed through water and under-keel clearance are key factors.", d: "medium" },
        { q: "What checks before anchoring?", a: "Chart the anchorage depth and bottom type, check tidal range, assess wind/current, prepare anchor and cable, brief crew, rig anchor ball/light.", d: "easy" },
        { q: "What is a Mediterranean moor?", a: "Stern-to mooring with the anchor laid off the bow. The vessel reverses toward the quay and makes fast stern lines. Common in Mediterranean ports.", d: "medium" },
        { q: "What is the purpose of a bitter end?", a: "The inboard end of the anchor cable, secured in the chain locker. In emergency it can be released (slipped) to let go the entire cable.", d: "medium" },
        { q: "How do you calculate UKC (Under Keel Clearance)?", a: "UKC = (Chart depth + height of tide) - vessel's draft - squat allowance - safety margin. Minimum UKC depends on port and conditions.", d: "medium" },
      ]},
      { name: "GMDSS & Communications", description: "Global Maritime Distress and Safety System, VHF procedures and DSC", category: "Communications", icon: "radio", cards: [
        { q: "What is GMDSS?", a: "Global Maritime Distress and Safety System — an internationally agreed set of safety procedures, equipment and communication protocols for maritime emergencies.", d: "easy" },
        { q: "What are the GMDSS sea areas?", a: "A1: VHF range (~30nm). A2: MF range (~150nm). A3: Inmarsat coverage (70°N-70°S). A4: Polar regions outside A3.", d: "medium" },
        { q: "What VHF channel is used for distress, urgency and safety?", a: "Channel 16 (156.8 MHz). All vessels must maintain a watch on Ch 16.", d: "easy" },
        { q: "What is DSC?", a: "Digital Selective Calling — a system that allows radio calls to be sent to specific stations or as distress alerts. Uses MMSI number for vessel identification.", d: "easy" },
        { q: "What are the three types of GMDSS emergency signals?", a: "MAYDAY (distress — grave and imminent danger), PAN PAN (urgency — safety of vessel/person), SÉCURITÉ (safety — navigational/meteorological warning).", d: "easy" },
        { q: "What information is included in a DSC distress alert?", a: "MMSI, nature of distress, position (GPS), time of position, type of communication required (telephony).", d: "medium" },
        { q: "What is an MMSI number?", a: "Maritime Mobile Service Identity — a unique 9-digit number assigned to a ship's radio station. Used for DSC calling and AIS identification.", d: "easy" },
        { q: "What is Navtex?", a: "A system for broadcasting maritime safety information (MSI) including weather forecasts, navigational warnings, and SAR information on 518 kHz (English) or 490 kHz (local language).", d: "medium" },
        { q: "What is the proword for 'I require immediate assistance'?", a: "MAYDAY — spoken three times, followed by vessel name (×3), position, nature of distress, assistance required, number of persons, and any other useful information.", d: "easy" },
        { q: "What frequency is used for MF DSC distress?", a: "2187.5 kHz for DSC alerting. Voice distress and safety on 2182 kHz.", d: "hard" },
      ]},
      { name: "Ship Construction & Stability", description: "Hull structure, watertight integrity, loading and stability calculations", category: "Engineering", icon: "building", cards: [
        { q: "What is a bulkhead?", a: "A vertical partition dividing a vessel's hull into compartments. Watertight bulkheads prevent flooding from spreading. Collision bulkheads are forward.", d: "easy" },
        { q: "What is the difference between displacement and deadweight?", a: "Displacement = total weight of vessel and contents. Deadweight = weight the vessel can carry (cargo, fuel, water, stores, crew). Deadweight = Displacement - Lightship.", d: "medium" },
        { q: "What is KG?", a: "The height of the centre of gravity (G) above the keel (K). A lower KG improves initial stability.", d: "medium" },
        { q: "What is the angle of loll?", a: "The angle at which a vessel with negative initial GM finds a new position of equilibrium. The vessel flops to one side. Very dangerous condition.", d: "hard" },
        { q: "What is panting?", a: "The in-and-out movement of hull plating at the bow caused by variations in water pressure as the vessel pitches. Prevented by panting beams and stringers.", d: "hard" },
        { q: "What is the load line (Plimsoll mark)?", a: "Markings on the hull showing the maximum permitted draft in various water conditions (TF, F, T, S, W, WNA). Required by the Load Line Convention.", d: "easy" },
        { q: "What is GZ?", a: "The righting lever — the horizontal distance between G (centre of gravity) and the line of buoyancy force. Represents the vessel's righting moment at that angle of heel.", d: "hard" },
        { q: "What is a double bottom?", a: "A space between the inner and outer bottom of the hull, used for ballast water, fuel oil storage, or as a safety margin against grounding.", d: "medium" },
      ]},
      { name: "MCA Oral Exam Prep", description: "Common OOW oral exam questions and scenarios", category: "Exam Prep", icon: "graduation-cap", cards: [
        { q: "You are OOW and visibility drops suddenly. What are your actions?", a: "1) Call the Master. 2) Reduce to safe speed. 3) Post extra lookout. 4) Switch radar to appropriate range. 5) Sound fog signal. 6) Turn on nav lights. 7) Plot traffic. 8) Consider engine on standby.", d: "medium" },
        { q: "You see a green light and a white light ahead. What vessel and what action?", a: "You are seeing the starboard side of a vessel crossing from your port. You are the stand-on vessel. Maintain course and speed but be prepared to take action.", d: "medium" },
        { q: "How do you prepare for entering port?", a: "Study charts and pilot books, check tide times/heights, prepare berth plan, test steering gear, engines on standby, check anchors ready, brief crew, monitor VHF, display correct signals.", d: "easy" },
        { q: "What is your passage plan process?", a: "Appraisal (gather information), Planning (plot course, identify dangers, calculate tides), Execution (monitor position, cross-check fixes), Monitoring (continuous review of the plan).", d: "easy" },
        { q: "A crew member falls overboard on the port side. Immediate actions?", a: "Shout 'Man overboard port side!', helm hard to port (same side), throw lifebuoy/MOB marker, press MOB button on GPS, post lookout, sound alarm, broadcast PAN PAN.", d: "medium" },
        { q: "What are your duties as OOW regarding the Master's night orders?", a: "Read, understand and sign the night orders. Call the Master in any situation specified and when in any doubt about safety of the vessel.", d: "easy" },
        { q: "What factors affect stopping distance?", a: "Speed, displacement, hull form, trim, water depth, wind, current, state of the sea, engine power, propeller type (CPP vs FPP).", d: "medium" },
        { q: "What is STCW and why is it important?", a: "Standards of Training, Certification and Watchkeeping for Seafarers — the international convention setting minimum standards for crew training and certification.", d: "easy" },
        { q: "Describe the checks you do at the start of your watch.", a: "Check compass error, verify position, review course and speed, check weather, read standing/night orders, check radar, review traffic, check lights and shapes displayed.", d: "medium" },
        { q: "What are the requirements for a safe anchorage?", a: "Good holding ground, adequate depth with tidal allowance, shelter from prevailing weather, clear of traffic lanes, swinging room, marked on chart, emergency exit plan.", d: "medium" },
      ]},
    ];

    for (const deck of decks) {
      const [inserted] = await db.insert(flashcardDecks).values({
        name: deck.name,
        description: deck.description,
        category: deck.category,
        icon: deck.icon,
        cardCount: deck.cards.length,
      }).returning();

      for (const card of deck.cards) {
        await db.insert(flashcardCards).values({
          deckId: inserted.id,
          question: card.q,
          answer: card.a,
          difficulty: card.d,
        });
      }
    }
  }

  seedFlashcardsIfNeeded().catch(err => console.error("Flashcard seed error:", err));

  app.get("/api/flashcards/decks", async (req, res) => {
    const allDecks = await db.select().from(flashcardDecks);
    if (!req.isAuthenticated()) {
      return res.json(allDecks.map(d => ({ ...d, userProgress: null })));
    }
    const userId = req.user!.id;
    const progress = await db.select().from(flashcardProgress).where(eq(flashcardProgress.userId, userId));
    const cards = await db.select().from(flashcardCards);

    const now = new Date();
    const deckData = allDecks.map(deck => {
      const deckCards = cards.filter(c => c.deckId === deck.id);
      const deckProgressEntries = deckCards.map(c => progress.find(p => p.cardId === c.id) || null);
      const dueCount = deckProgressEntries.filter(p => p && p.nextReviewAt && p.nextReviewAt <= now).length;
      const newCount = deckProgressEntries.filter(p => !p).length;
      return {
        ...deck,
        userProgress: {
          known: deckProgressEntries.filter(p => p?.status === "known").length,
          learning: deckProgressEntries.filter(p => p?.status === "learning").length,
          newCards: newCount,
          total: deckCards.length,
          dueCount,
        },
      };
    });
    res.json(deckData);
  });

  app.get("/api/flashcards/decks/:id/cards", async (req, res) => {
    const deckId = parseInt(req.params.id);
    const cards = await db.select().from(flashcardCards).where(eq(flashcardCards.deckId, deckId));
    if (!req.isAuthenticated()) {
      return res.json(cards.map(c => ({ ...c, progress: null })));
    }
    const userId = req.user!.id;
    const progress = await db.select().from(flashcardProgress).where(eq(flashcardProgress.userId, userId));
    const cardsWithProgress = cards.map(c => ({
      ...c,
      progress: progress.find(p => p.cardId === c.id) || null,
    }));
    res.json(cardsWithProgress);
  });

  app.post("/api/flashcards/progress", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    const { cardId, grade } = z.object({ cardId: z.number(), grade: z.number().min(1).max(4) }).parse(req.body);
    const userId = req.user!.id;

    const existing = await db.select().from(flashcardProgress)
      .where(and(eq(flashcardProgress.userId, userId), eq(flashcardProgress.cardId, cardId)));

    const qualityMap: Record<number, number> = { 1: 0, 2: 3, 3: 4, 4: 5 };
    const q = qualityMap[grade];
    const prev = existing[0] || { easeFactor: 2.5, intervalDays: 1, repetitions: 0 };
    let ease = prev.easeFactor;
    let interval = prev.intervalDays;
    let reps = prev.repetitions;

    if (q < 3) {
      reps = 0;
      interval = 1;
    } else {
      reps += 1;
      if (reps === 1) interval = 1;
      else if (reps === 2) interval = 6;
      else interval = Math.max(1, Math.round(prev.intervalDays * ease));
    }
    ease = ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
    if (ease < 1.3) ease = 1.3;

    const status = grade >= 3 ? "known" : "learning";
    const nextReviewAt = new Date(Date.now() + interval * 24 * 60 * 60 * 1000);

    if (existing.length > 0) {
      await db.update(flashcardProgress)
        .set({ status, lastReviewedAt: new Date(), reviewCount: existing[0].reviewCount + 1, easeFactor: ease, intervalDays: interval, repetitions: reps, nextReviewAt })
        .where(eq(flashcardProgress.id, existing[0].id));
    } else {
      await db.insert(flashcardProgress).values({ userId, cardId, status, reviewCount: 1, easeFactor: ease, intervalDays: interval, repetitions: reps, nextReviewAt });
    }
    res.json({ success: true, intervalDays: interval, nextReviewAt });
  });

  app.get("/api/flashcards/stats", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    const userId = req.user!.id;
    const progress = await db.select().from(flashcardProgress).where(eq(flashcardProgress.userId, userId));
    const totalCards = await db.select({ count: sql<number>`count(*)` }).from(flashcardCards);
    const now = new Date();
    const dueCount = progress.filter(p => p.nextReviewAt && p.nextReviewAt <= now).length;

    const allCards = await db.select().from(flashcardCards);
    const allDecks = await db.select().from(flashcardDecks);
    const deckTopicStats: Record<string, { attempts: number; lowScores: number }> = {};
    for (const p of progress) {
      const card = allCards.find(c => c.id === p.cardId);
      if (!card) continue;
      const deck = allDecks.find(d => d.id === card.deckId);
      if (!deck) continue;
      const topic = deck.name;
      if (!deckTopicStats[topic]) deckTopicStats[topic] = { attempts: 0, lowScores: 0 };
      deckTopicStats[topic].attempts += p.reviewCount;
      if (p.status === "learning") deckTopicStats[topic].lowScores += p.reviewCount;
    }
    const weakTopics = Object.entries(deckTopicStats)
      .filter(([, s]) => s.attempts >= 2 && s.lowScores / s.attempts > 0.4)
      .map(([topic]) => topic);

    res.json({
      totalCards: Number(totalCards[0].count),
      studied: progress.length,
      known: progress.filter(p => p.status === "known").length,
      learning: progress.filter(p => p.status === "learning").length,
      reviewCount: progress.reduce((sum, p) => sum + p.reviewCount, 0),
      dueCount,
      weakTopics,
    });
  });

  // === SEA TIME IMPORT ENGINE ===

  function classifyServiceType(text: string): { type: string; confidence: number; reason: string } {
    const t = (text || "").toLowerCase();
    const original = (text || "").trim();

    const rules: Array<{ pattern: RegExp; type: string; label: string; confidence: number }> = [
      { pattern: /passage|voyage|cruise|delivery|sailing|underway|at sea|transit/, type: "actual_sea_day", label: "Actual Sea Day", confidence: 90 },
      { pattern: /yard|refit|dry dock|maintenance|repair/, type: "yard_day", label: "Yard Day", confidence: 90 },
      { pattern: /non.?qual|leave|off|holiday/, type: "non_qualifying_day", label: "Non-Qualifying Day", confidence: 85 },
      { pattern: /standby|security|alongside operational|port watch/, type: "standby_day", label: "Standby Day", confidence: 80 },
      { pattern: /anchor|anchored|moored/, type: "anchor_day", label: "Anchor Day", confidence: 80 },
      { pattern: /onboard|in port|alongside|dock/, type: "onboard_service_day", label: "Onboard Service", confidence: 75 },
      { pattern: /sea/, type: "actual_sea_day", label: "Actual Sea Day", confidence: 70 },
    ];

    for (const rule of rules) {
      const match = t.match(rule.pattern);
      if (match) {
        return {
          type: rule.type,
          confidence: rule.confidence,
          reason: `Matched keyword '${match[0]}' → ${rule.label} (${rule.confidence}%)`,
        };
      }
    }

    return {
      type: "onboard_service_day",
      confidence: 40,
      reason: original
        ? `No recognised keywords in '${original.substring(0, 40)}' → defaulted to Onboard Service (40%)`
        : "No service description provided → defaulted to Onboard Service (40%)",
    };
  }

  const MONTH_NAMES_SET = new Set(["january","february","march","april","may","june","july","august","september","october","november","december","jan","feb","mar","apr","jun","jul","aug","sep","oct","nov","dec","months"]);

  function isMonthNameOnly(text: string): boolean {
    return MONTH_NAMES_SET.has(text.trim().toLowerCase());
  }

  function isDateValue(val: any): boolean {
    if (!val) return false;
    if (val instanceof Date && !isNaN(val.getTime())) return true;
    if (typeof val === "number" && val > 25000 && val < 60000) return true;
    const dateRegex = /^(\d{1,4}[\/\-. ]\d{1,2}[\/\-. ]\d{1,4})$/;
    if (typeof val === "string" && dateRegex.test(val.trim())) return true;
    if (typeof val === "string" && /\b\d{1,2}\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/i.test(val.trim())) return true;
    return false;
  }

  function scoreColumn(colData: any[]): { date: number; text: number; numeric: number } {
    const score = { date: 0, text: 0, numeric: 0 };
    colData.slice(0, 30).forEach(val => {
      if (!val) return;
      if (isDateValue(val)) score.date++;
      else if (typeof val === "number" || (typeof val === "string" && !isNaN(Number(val)) && val.trim() !== "")) score.numeric++;
      else if (typeof val === "string" && val.trim().length > 0) score.text++;
    });
    return score;
  }

  function findHeaderRow(rows: any[][]): number {
    for (let i = 0; i < Math.min(rows.length, 15); i++) {
      const row = rows[i];
      if (!row || row.length < 2) continue;
      const cells = row.map((c: any) => String(c ?? "").toLowerCase().trim()).filter((c: string) => c.length > 0);
      if (cells.length < 2) continue;
      const isInstruction = cells.some((c: string) => /^\d+\.\s+(enter|select|input|type|fill|put)/i.test(c));
      if (isInstruction) continue;
      const headerKeywords = ["date","from","to","start","end","vessel","ship","yacht","service","type","description","activity","status","days","sea","port","remarks","comments","position","rank","name","finish","departure","arrival","distance","hours","watch"];
      const matchCount = cells.filter((c: string) => headerKeywords.some(k => c.includes(k))).length;
      if (matchCount >= 2) return i;
    }
    return 0;
  }

  function inferColumns(dataRows: any[][]): { startCol: number; endCol: number; vesselCol: number; serviceCol: number; method: string } {
    if (dataRows.length === 0) return { startCol: -1, endCol: -1, vesselCol: -1, serviceCol: -1, method: "none" };
    const maxCols = Math.max(...dataRows.slice(0, 10).map(r => r?.length || 0));
    const scores: Record<number, { date: number; text: number; numeric: number }> = {};
    for (let c = 0; c < maxCols; c++) {
      const colData = dataRows.map(r => r?.[c]);
      scores[c] = scoreColumn(colData);
    }

    const dateCols = Object.entries(scores)
      .filter(([, s]) => s.date >= 2)
      .sort((a, b) => b[1].date - a[1].date)
      .map(([i]) => parseInt(i));

    let startCol = -1, endCol = -1;
    if (dateCols.length >= 2) {
      startCol = Math.min(dateCols[0], dateCols[1]);
      endCol = Math.max(dateCols[0], dateCols[1]);
    } else if (dateCols.length === 1) {
      startCol = dateCols[0];
      endCol = -1;
    }

    const textCols = Object.entries(scores)
      .filter(([i, s]) => s.text >= 2 && s.date < 2 && parseInt(i) !== startCol && parseInt(i) !== endCol)
      .sort((a, b) => b[1].text - a[1].text);

    const vesselCol = textCols.length > 0 ? parseInt(textCols[0][0]) : -1;
    const serviceCol = textCols.length > 1 ? parseInt(textCols[1][0]) : -1;

    return { startCol, endCol, vesselCol, serviceCol, method: "inferred" };
  }

  function flattenRow(row: any[]): string {
    return row
      .filter(cell => cell !== null && cell !== undefined)
      .map(cell => String(cell).trim())
      .filter(cell => cell.length > 0)
      .join(" ");
  }

  function isNoiseRow(text: string): boolean {
    if (/\b(total|subtotal|grand total|summary|page \d|printed|generated|report)\b/i.test(text)) return true;
    if (/^\d+\.\s+(enter|select|input|type|fill|put)\b/i.test(text)) return true;
    if (/^(numbers|table|export)\s+(sheet|summary|name)/i.test(text)) return true;
    if (/\b(cell [a-z]\d|column\s+'[a-z]'|row\s+\d)/i.test(text)) return true;
    return false;
  }

  function isJunkRow(row: any[]): boolean {
    if (!row || row.length === 0) return true;
    return row.every((cell: any) => {
      if (cell === null || cell === undefined) return true;
      const s = String(cell).trim();
      return s === "" || s === "0" || s === "0.0" || s === "0.00" || /^\s+$/.test(s) || /^-?\d+(\.\d+)?$/.test(s) && Math.abs(parseFloat(s)) < 1;
    });
  }

  function extractDatesFromText(text: string): Date[] {
    const found: Date[] = [];
    const seen = new Set<string>();

    const ddmmyyyyPattern = /\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/g;
    let match;
    while ((match = ddmmyyyyPattern.exec(text)) !== null) {
      const flex = parseFlexibleDate(match[0]);
      if (flex && !seen.has(flex)) {
        seen.add(flex);
        found.push(new Date(flex + "T00:00:00Z"));
      }
    }

    const isoPattern = /\b(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})\b/g;
    while ((match = isoPattern.exec(text)) !== null) {
      const flex = parseFlexibleDate(match[0]);
      if (flex && !seen.has(flex)) {
        seen.add(flex);
        found.push(new Date(flex + "T00:00:00Z"));
      }
    }

    const namedPattern = /\b(\d{1,2})\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{2,4})\b/gi;
    while ((match = namedPattern.exec(text)) !== null) {
      const flex = parseFlexibleDate(match[0]);
      if (flex && !seen.has(flex)) {
        seen.add(flex);
        found.push(new Date(flex + "T00:00:00Z"));
      }
    }

    found.sort((a, b) => a.getTime() - b.getTime());
    return found;
  }

  function detectVessel(text: string): string | null {
    const vesselPattern = /\b(M\/Y|MY|S\/Y|SY|MV|HMS|SS|RV)\s+[A-Za-z][A-Za-z\s\-']{1,25}/i;
    const match = text.match(vesselPattern);
    if (!match) return null;
    let name = match[0].trim();
    name = name.replace(/\s+\d[\d\s]*$/, "").trim();
    name = name.replace(/\s{2,}/g, " ").trim();
    return name || null;
  }

  function parseFlexibleDate(val: any, formatHint: "dmy" | "mdy" | "ambiguous" = "dmy"): string | null {
    if (!val) return null;
    if (val instanceof Date && !isNaN(val.getTime())) return val.toISOString().split("T")[0];
    if (typeof val === "number") {
      if (val > 25000 && val < 60000) {
        const d = new Date(Math.round((val - 25569) * 86400000));
        if (!isNaN(d.getTime())) return d.toISOString().split("T")[0];
      }
      return null;
    }
    const s = String(val).trim();
    if (!s || s.length < 6) return null;
    const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (isoMatch) {
      const d = new Date(`${isoMatch[1]}-${isoMatch[2].padStart(2,"0")}-${isoMatch[3].padStart(2,"0")}T00:00:00Z`);
      if (!isNaN(d.getTime())) return d.toISOString().split("T")[0];
    }
    const slashMatch = s.match(/^(\d{1,2})[\/\.\-](\d{1,2})[\/\.\-](\d{2,4})$/);
    if (slashMatch) {
      let [, a, b, y] = slashMatch;
      if (y.length === 2) y = (parseInt(y) > 50 ? "19" : "20") + y;
      const first = parseInt(a);
      const second = parseInt(b);
      if (first > 12 && second <= 12) {
        const d = new Date(`${y}-${b.padStart(2,"0")}-${a.padStart(2,"0")}T00:00:00Z`);
        if (!isNaN(d.getTime())) return d.toISOString().split("T")[0];
      }
      if (second > 12 && first <= 12) {
        const d = new Date(`${y}-${a.padStart(2,"0")}-${b.padStart(2,"0")}T00:00:00Z`);
        if (!isNaN(d.getTime())) return d.toISOString().split("T")[0];
      }
      if (formatHint === "mdy") {
        const d = new Date(`${y}-${a.padStart(2,"0")}-${b.padStart(2,"0")}T00:00:00Z`);
        if (!isNaN(d.getTime())) return d.toISOString().split("T")[0];
      } else {
        const d = new Date(`${y}-${b.padStart(2,"0")}-${a.padStart(2,"0")}T00:00:00Z`);
        if (!isNaN(d.getTime())) return d.toISOString().split("T")[0];
      }
      return null;
    }
    const namedMatch = s.match(/^(\d{1,2})\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{2,4})$/i);
    if (namedMatch) {
      const d = new Date(s);
      if (!isNaN(d.getTime())) return d.toISOString().split("T")[0];
    }
    const revNamedMatch = s.match(/^(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2}),?\s+(\d{2,4})$/i);
    if (revNamedMatch) {
      const d = new Date(s);
      if (!isNaN(d.getTime())) return d.toISOString().split("T")[0];
    }
    const isoSlash = s.match(/^(\d{4})[\/\.\-](\d{1,2})[\/\.\-](\d{1,2})$/);
    if (isoSlash) {
      const d = new Date(`${isoSlash[1]}-${isoSlash[2].padStart(2,"0")}-${isoSlash[3].padStart(2,"0")}T00:00:00Z`);
      if (!isNaN(d.getTime())) return d.toISOString().split("T")[0];
    }
    return null;
  }

  app.post("/api/sea-time/import/parse", importUpload.single("file"), async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });

    try {
      const XLSX = await import("xlsx");
      const workbook = XLSX.read(req.file.path, { type: "file", cellDates: true });

      const userId = req.user!.id;
      const existingEntries = await db.select().from(seaTimeEntries).where(eq(seaTimeEntries.userId, userId));
      const userEntries = await db.select({ vesselId: seaTimeEntries.vesselId }).from(seaTimeEntries).where(eq(seaTimeEntries.userId, userId));
      const userVesselIds = Array.from(new Set(userEntries.map(e => e.vesselId)));
      const allVessels = await db.select().from(vessels);
      const userVessels = allVessels.filter(v => userVesselIds.includes(v.id));

      const draftEntries: any[] = [];
      const sheetSummaries: Array<{ name: string; entries: number; skipped: boolean; skipReason?: string }> = [];
      let detectionMethod = "headers";

      for (const sheetName of workbook.SheetNames) {
        if (/^export\s*summary$/i.test(sheetName.trim())) {
          sheetSummaries.push({ name: sheetName, entries: 0, skipped: true, skipReason: "Metadata sheet" });
          continue;
        }

        const sheet = workbook.Sheets[sheetName];
        const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, dateNF: "yyyy-mm-dd" });

        if (rows.length < 2) {
          sheetSummaries.push({ name: sheetName, entries: 0, skipped: true, skipReason: "No data rows" });
          continue;
        }

        const headerRowIdx = findHeaderRow(rows);
        const rawHeader = rows[headerRowIdx] || [];
        const header = Array.from({ length: rawHeader.length }, (_, i) => String(rawHeader[i] ?? "").toLowerCase().trim());
        console.log(`[import] Sheet "${sheetName}" header row ${headerRowIdx}: [${header.map((h, i) => `${i}:"${h}"`).join(", ")}]`);

        let startCol = -1, endCol = -1, vesselCol = -1, serviceCol = -1;
        const dataStartRow = headerRowIdx + 1;

        const colLooksLikeDates = (colIdx: number): boolean => {
          const sampleRows = rows.slice(dataStartRow, dataStartRow + 10).filter(r => r && !isJunkRow(r));
          let dateCount = 0;
          let nonEmpty = 0;
          for (const sr of sampleRows) {
            const v = sr[colIdx];
            if (!v) continue;
            nonEmpty++;
            if (parseFlexibleDate(v)) dateCount++;
          }
          return nonEmpty > 0 && dateCount / nonEmpty >= 0.5;
        };

        startCol = header.findIndex(h => h && (h === "start date" || h === "date from" || h === "date start" || h === "departure date" || /^date\s*from$/i.test(h)));
        if (startCol === -1) startCol = header.findIndex(h => h && (h === "start" || h === "departure" || h === "date" || h === "signed on"));
        if (startCol === -1) startCol = header.findIndex(h => h && /\bstart\b/.test(h) && /\bdate\b/.test(h));
        if (startCol === -1) {
          const fromIdx = header.findIndex(h => h && h === "from" && header.some(h2 => h2 === "to"));
          if (fromIdx !== -1 && colLooksLikeDates(fromIdx)) startCol = fromIdx;
        }

        endCol = header.findIndex(h => h && (h === "end date" || h === "date to" || h === "date end" || h === "arrival date" || /^date\s*to$/i.test(h)));
        if (endCol === -1) endCol = header.findIndex(h => h && (h === "end" || h === "finish" || h === "arrival" || h === "signed off"));
        if (endCol === -1) endCol = header.findIndex(h => h && /\bend\b/.test(h) && /\bdate\b/.test(h));
        if (endCol === -1 && startCol !== -1) {
          const nextDateCol = header.findIndex((h, i) => i > startCol && i !== startCol && h && (/\bto\b/.test(h) || /\bend\b/.test(h) || /\bfinish\b/.test(h)));
          if (nextDateCol !== -1 && colLooksLikeDates(nextDateCol)) endCol = nextDateCol;
        }

        vesselCol = header.findIndex(h => h && (h === "vessel" || h === "vessel name" || h === "ship" || h === "yacht" || h === "yacht name" || h === "ship name"));
        if (vesselCol === -1) vesselCol = header.findIndex(h => h && /\bvessel\b/.test(h));
        if (vesselCol === -1) vesselCol = header.findIndex(h => h && /\byacht\b/.test(h));

        serviceCol = header.findIndex(h => h && (h === "description" || h === "service" || h === "activity" || h === "remarks" || h === "comments" || h === "notes" || h === "service type"));
        if (serviceCol === -1) serviceCol = header.findIndex(h => h && (/\bdescription\b/.test(h) || /\bremarks\b/.test(h) || /\bcomments\b/.test(h) || /\bactivity\b/.test(h) || /\bnotes\b/.test(h)));
        if (serviceCol === vesselCol && serviceCol !== -1) serviceCol = -1;

        let sheetDetection = (startCol !== -1 || endCol !== -1 || vesselCol !== -1) ? "headers" : "none";

        const needsInference = startCol === -1 || endCol === -1;
        let useDocumentMode = false;
        if (needsInference) {
          const dataRows = rows.slice(dataStartRow).filter((r: any[]) => r && r.length > 0 && !r.every((c: any) => !c) && !isJunkRow(r));
          const inferred = inferColumns(dataRows);
          if (startCol === -1) {
            if (inferred.startCol === -1) {
              useDocumentMode = true;
            } else {
              startCol = inferred.startCol;
            }
          }
          if (!useDocumentMode) {
            if (endCol === -1) endCol = inferred.endCol;
            if (vesselCol === -1) vesselCol = inferred.vesselCol;
            if (serviceCol === -1) serviceCol = inferred.serviceCol;
            sheetDetection = "inferred";
            detectionMethod = "inferred";
          }
        }

        let dateFormat: "dmy" | "mdy" | "ambiguous" = "dmy";
        if (startCol !== -1 || endCol !== -1) {
          let mdyEvidence = 0;
          let dmyEvidence = 0;
          const sampleRows = rows.slice(dataStartRow, dataStartRow + 20).filter(r => r && !isJunkRow(r));
          for (const sr of sampleRows) {
            for (const colIdx of [startCol, endCol].filter(c => c >= 0)) {
              const v = sr[colIdx];
              if (!v) continue;
              const s = String(v).trim();
              const m = s.match(/^(\d{1,2})[\/\.\-](\d{1,2})[\/\.\-](\d{2,4})$/);
              if (m) {
                const a = parseInt(m[1]), b = parseInt(m[2]);
                if (a > 12 && b <= 12) dmyEvidence++;
                else if (b > 12 && a <= 12) mdyEvidence++;
              }
            }
          }
          if (mdyEvidence > dmyEvidence) dateFormat = "mdy";
          else if (dmyEvidence > mdyEvidence) dateFormat = "dmy";
          else {
            let mdyValid = 0, dmyValid = 0;
            for (const sr of sampleRows) {
              const sv = startCol >= 0 ? sr[startCol] : null;
              const ev = endCol >= 0 ? sr[endCol] : null;
              const sd_mdy = sv ? parseFlexibleDate(sv, "mdy") : null;
              const ed_mdy = ev ? parseFlexibleDate(ev, "mdy") : sd_mdy;
              const sd_dmy = sv ? parseFlexibleDate(sv, "dmy") : null;
              const ed_dmy = ev ? parseFlexibleDate(ev, "dmy") : sd_dmy;
              if (sd_mdy && ed_mdy && ed_mdy >= sd_mdy) mdyValid++;
              if (sd_dmy && ed_dmy && ed_dmy >= sd_dmy) dmyValid++;
            }
            dateFormat = mdyValid >= dmyValid ? "mdy" : "dmy";
          }
        }

        console.log(`[import] Sheet "${sheetName}": headerRow=${headerRowIdx}, detection=${sheetDetection}, dateFormat=${dateFormat}, cols=[vessel=${vesselCol},start=${startCol},end=${endCol},service=${serviceCol}]`);

        let sheetEntryCount = 0;

        if (useDocumentMode) {
          sheetDetection = "document";
          detectionMethod = "document";
          let currentVessel: string | null = null;
          let consecutiveEmpty = 0;
          let skippedRows = 0;

          for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (!row || row.length === 0 || row.every((c: any) => !c) || isJunkRow(row)) {
              consecutiveEmpty++;
              if (consecutiveEmpty >= 20) break;
              continue;
            }

            const rowText = flattenRow(row);
            if (!rowText || rowText.trim().length < 3 || isNoiseRow(rowText)) {
              consecutiveEmpty++;
              if (consecutiveEmpty >= 20) break;
              continue;
            }
            consecutiveEmpty = 0;

            if (isMonthNameOnly(rowText)) continue;

            const vesselDetected = detectVessel(rowText);
            if (vesselDetected) currentVessel = vesselDetected;

            const dates = extractDatesFromText(rowText);
            if (dates.length === 0) { skippedRows++; continue; }

            const startYear = dates[0].getUTCFullYear();
            if (startYear < 1990 || startYear > 2040) { skippedRows++; continue; }

            const vesselName = currentVessel || "";

            const strippedText = rowText.replace(/\b\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}\b/g, "").replace(/\b(M\/Y|MY|S\/Y|SY|MV)\s+\S+/gi, "").replace(/\b\d+\b/g, "").trim();
            const serviceInput = strippedText.length > 3 && !isMonthNameOnly(strippedText) ? strippedText : rowText;
            const { type, confidence, reason } = classifyServiceType(serviceInput);

            if (!vesselName && isMonthNameOnly(strippedText || rowText.replace(/[\d\/\-\.]/g, "").trim())) {
              skippedRows++;
              continue;
            }

            const matchedVessel = vesselName ? userVessels.find(v =>
              v.name && vesselName && (
                v.name.toLowerCase().includes(vesselName.toLowerCase()) ||
                vesselName.toLowerCase().includes(v.name.toLowerCase())
              )
            ) : null;

            let startDate: string;
            let endDate: string;

            if (dates.length >= 2) {
              startDate = dates[0].toISOString().split("T")[0];
              endDate = dates[1].toISOString().split("T")[0];
            } else {
              startDate = dates[0].toISOString().split("T")[0];
              endDate = startDate;
            }

            const start = new Date(startDate + "T00:00:00Z");
            const end = new Date(endDate + "T00:00:00Z");
            if (end < start) continue;

            const days = Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
            if (days > 365) { skippedRows++; continue; }

            let flagged = confidence < 70;
            let flagReason = flagged ? "Low confidence classification — please verify service type" : "";

            const overlapping = existingEntries.filter(e => {
              const eStart = new Date(e.startDate + "T00:00:00Z");
              const eEnd = e.endDate ? new Date(e.endDate + "T00:00:00Z") : eStart;
              return start <= eEnd && end >= eStart;
            });
            if (overlapping.length > 0) {
              flagged = true;
              flagReason = `Overlaps with ${overlapping.length} existing entry(ies)`;
            }

            const displayService = strippedText.length > 3 && !isMonthNameOnly(strippedText) ? strippedText.substring(0, 120) : rowText.substring(0, 120);

            draftEntries.push({
              rowIndex: i + 1,
              sheetName,
              vesselName,
              matchedVesselId: matchedVessel?.id || null,
              matchedVesselName: matchedVessel?.name || null,
              startDate,
              endDate,
              serviceText: displayService,
              serviceType: type,
              confidence,
              confidenceReason: reason,
              days,
              flagged,
              flagReason,
            });
            sheetEntryCount++;
          }

          console.log(`[import] Sheet "${sheetName}" (document mode): ${sheetEntryCount} entries, ${skippedRows} rows skipped`);
          sheetSummaries.push({ name: sheetName, entries: sheetEntryCount, skipped: false });
          continue;
        }

        let consecutiveEmptyCol = 0;
        for (let i = dataStartRow; i < rows.length; i++) {
          const row = rows[i];
          if (!row || row.length === 0 || row.every((c: any) => !c) || isJunkRow(row)) {
            consecutiveEmptyCol++;
            if (consecutiveEmptyCol >= 20) break;
            continue;
          }
          consecutiveEmptyCol = 0;

          const rowText = flattenRow(row);
          if (isNoiseRow(rowText)) continue;

          let vesselName = vesselCol >= 0 ? String(row[vesselCol] || "").trim() : "";
          const startDate = parseFlexibleDate(row[startCol], dateFormat);
          const endDate = endCol >= 0 ? parseFlexibleDate(row[endCol], dateFormat) : startDate;
          let serviceText = serviceCol >= 0 ? String(row[serviceCol] || "").trim() : "";

          if (!vesselName) {
            const rowText = flattenRow(row);
            const detected = detectVessel(rowText);
            if (detected) vesselName = detected;
          }

          if (!serviceText) {
            const rowText = flattenRow(row);
            serviceText = rowText.substring(0, 120);
          }

          if (!startDate) {
            const rowText = flattenRow(row);
            const extractedDates = extractDatesFromText(rowText);
            if (extractedDates.length > 0) {
              const sd = extractedDates[0].toISOString().split("T")[0];
              const ed = extractedDates.length >= 2 ? extractedDates[1].toISOString().split("T")[0] : sd;
              const s = new Date(sd + "T00:00:00Z");
              const e = new Date(ed + "T00:00:00Z");
              if (e >= s) {
                const days = Math.floor((e.getTime() - s.getTime()) / 86400000) + 1;
                const { type, confidence, reason } = classifyServiceType(serviceText || rowText);
                const matchedVessel = vesselName ? userVessels.find(v =>
                  v.name && vesselName && (
                    v.name.toLowerCase().includes(vesselName.toLowerCase()) ||
                    vesselName.toLowerCase().includes(v.name.toLowerCase())
                  )
                ) : null;

                let flagged = confidence < 70;
                let flagReason = flagged ? "Low confidence classification — please verify service type" : "";

                draftEntries.push({
                  rowIndex: i + 1,
                  sheetName,
                  vesselName,
                  matchedVesselId: matchedVessel?.id || null,
                  matchedVesselName: matchedVessel?.name || null,
                  startDate: sd,
                  endDate: ed,
                  serviceText: serviceText || rowText.substring(0, 120),
                  serviceType: type,
                  confidence,
                  confidenceReason: reason + " (recovered from text)",
                  days,
                  flagged,
                  flagReason,
                });
                sheetEntryCount++;
                continue;
              }
            }

            if (vesselName || (serviceText && serviceText.length > 3)) {
              draftEntries.push({
                rowIndex: i + 1,
                sheetName,
                vesselName,
                startDate: null,
                endDate: null,
                serviceText,
                serviceType: "unknown",
                confidence: 0,
                confidenceReason: "Could not parse start date",
                days: 0,
                flagged: true,
                flagReason: "Could not parse start date",
              });
              sheetEntryCount++;
            }
            continue;
          }

          const actualEnd = endDate || startDate;
          const start = new Date(startDate + "T00:00:00Z");
          const end = new Date(actualEnd + "T00:00:00Z");
          if (end < start) {
            draftEntries.push({
              rowIndex: i + 1,
              sheetName,
              vesselName,
              startDate,
              endDate: actualEnd,
              serviceText,
              serviceType: "unknown",
              confidence: 0,
              confidenceReason: "End date is before start date",
              days: 0,
              flagged: true,
              flagReason: "End date is before start date",
            });
            sheetEntryCount++;
            continue;
          }

          const days = Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
          const { type, confidence, reason } = classifyServiceType(serviceText);

          const matchedVessel = vesselName ? userVessels.find(v =>
            v.name && vesselName && (
              v.name.toLowerCase().includes(vesselName.toLowerCase()) ||
              vesselName.toLowerCase().includes(v.name.toLowerCase())
            )
          ) : null;

          let flagged = confidence < 70;
          let flagReason = flagged ? "Low confidence classification — please verify service type" : "";

          const overlapping = existingEntries.filter(e => {
            const eStart = new Date(e.startDate + "T00:00:00Z");
            const eEnd = e.endDate ? new Date(e.endDate + "T00:00:00Z") : eStart;
            return start <= eEnd && end >= eStart;
          });
          if (overlapping.length > 0) {
            flagged = true;
            flagReason = `Overlaps with ${overlapping.length} existing entry(ies)`;
          }

          draftEntries.push({
            rowIndex: i + 1,
            sheetName,
            vesselName,
            matchedVesselId: matchedVessel?.id || null,
            matchedVesselName: matchedVessel?.name || null,
            startDate,
            endDate: actualEnd,
            serviceText,
            serviceType: type,
            confidence,
            confidenceReason: reason,
            days,
            flagged,
            flagReason,
          });
          sheetEntryCount++;
        }

        console.log(`[import] Sheet "${sheetName}" (${sheetDetection} mode): ${sheetEntryCount} entries`);
        sheetSummaries.push({ name: sheetName, entries: sheetEntryCount, skipped: false });
      }

      if (draftEntries.length === 0) {
        return res.status(400).json({ message: "No valid entries found in any sheet. Please check your file format." });
      }

      let yardTotal = 0;
      for (const d of draftEntries) {
        if (d.serviceType === "yard_day" && !d.flagged) {
          yardTotal += d.days;
          if (yardTotal > 90) {
            d.flagged = true;
            d.flagReason = `Yard days exceed 90-day MCA cap (total: ${yardTotal})`;
          }
        }
      }

      const standbyByVessel: Record<string, any[]> = {};
      for (const d of draftEntries) {
        if (d.serviceType === "standby_day" && !d.flagged) {
          const key = d.vesselName || "unknown";
          if (!standbyByVessel[key]) standbyByVessel[key] = [];
          standbyByVessel[key].push(d);
        }
      }
      for (const entries of Object.values(standbyByVessel)) {
        entries.sort((a: any, b: any) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
        let consecutiveDays = 0;
        let prevEnd: Date | null = null;
        for (const entry of entries) {
          const entryStart = new Date(entry.startDate + "T00:00:00Z");
          if (prevEnd && (entryStart.getTime() - prevEnd.getTime()) <= 86400000) {
            consecutiveDays += entry.days;
          } else {
            consecutiveDays = entry.days;
          }
          if (consecutiveDays > 14) {
            entry.flagged = true;
            entry.flagReason = `Standby exceeds 14-day consecutive MCA cap (block total: ${consecutiveDays})`;
          }
          prevEnd = new Date(entry.endDate + "T00:00:00Z");
        }
      }

      const datesSeen: Set<string> = new Set();
      for (const d of draftEntries) {
        if (d.flagged || !d.startDate) continue;
        const start = new Date(d.startDate + "T00:00:00Z");
        const end = new Date((d.endDate || d.startDate) + "T00:00:00Z");
        for (let dt = new Date(start); dt <= end; dt.setUTCDate(dt.getUTCDate() + 1)) {
          const key = dt.toISOString().split("T")[0];
          if (datesSeen.has(key)) {
            d.flagged = true;
            d.flagReason = "Overlaps with another imported entry on " + key;
            break;
          }
          datesSeen.add(key);
        }
      }

      const summary = {
        totalRows: draftEntries.length,
        flaggedCount: draftEntries.filter(d => d.flagged).length,
        totalDays: draftEntries.filter(d => !d.flagged).reduce((sum, d) => sum + d.days, 0),
        byType: {} as Record<string, number>,
      };
      for (const d of draftEntries) {
        summary.byType[d.serviceType] = (summary.byType[d.serviceType] || 0) + d.days;
      }

      res.json({ entries: draftEntries, summary, detectionMethod, sheets: sheetSummaries });
    } catch (err: any) {
      console.error("Import parse error:", err);
      res.status(500).json({ message: "Failed to parse file: " + (err.message || "Unknown error") });
    }
  });

  app.post("/api/sea-time/import/approve", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });

    const validServiceTypes = Object.keys(SEA_DAY_TYPE_FLAGS);
    const { entries } = z.object({
      entries: z.array(z.object({
        vesselId: z.number(),
        startDate: z.string(),
        endDate: z.string(),
        serviceType: z.string(),
        days: z.number(),
      })),
    }).parse(req.body);

    const userId = req.user!.id;
    const userEntryVessels = await db.select({ vesselId: seaTimeEntries.vesselId }).from(seaTimeEntries).where(eq(seaTimeEntries.userId, userId));
    const ownedVesselIds = new Set(userEntryVessels.map(e => e.vesselId));
    const allVessels = await db.select().from(vessels);
    const allVesselIds = new Set(allVessels.map(v => v.id));
    const created: any[] = [];

    for (const entry of entries) {
      if (!allVesselIds.has(entry.vesselId)) {
        return res.status(400).json({ message: `Vessel ID ${entry.vesselId} does not exist` });
      }
      if (!validServiceTypes.includes(entry.serviceType)) {
        return res.status(400).json({ message: `Invalid service type: ${entry.serviceType}` });
      }
      const start = new Date(entry.startDate + "T00:00:00Z");
      const end = new Date(entry.endDate + "T00:00:00Z");
      entry.days = Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
      if (entry.days < 1) {
        return res.status(400).json({ message: `Invalid date range: ${entry.startDate} to ${entry.endDate}` });
      }
      const flags = SEA_DAY_TYPE_FLAGS[entry.serviceType];
      const entryData = {
        userId,
        vesselId: entry.vesselId,
        startDate: entry.startDate,
        endDate: entry.endDate,
        days: entry.days,
        seaDayType: entry.serviceType,
        source: "historic_upload",
        entrySource: "historic_upload",
        verificationStatus: "manual_unverified",
        isBridgeWatch: false,
        countsBridgeWatch: false,
        countsTotalSeatime: flags?.countsQualifyingSea ?? true,
        countsActualSeaService: flags?.countsActualSea ?? false,
        countsOnboardService: flags?.countsOnboardService ?? true,
        countsActualSea: flags?.countsActualSea ?? false,
        countsQualifyingSea: flags?.countsQualifyingSea ?? false,
        excludedFromOow: flags?.excludedFromOow ?? false,
        met4hrThreshold: entry.serviceType === "actual_sea_day",
        dualRoleEngineDeck: false,
        operationalStatus: entry.serviceType === "yard_day" ? "yard_refit" : "operational",
        movementHours: null,
        atAnchor: entry.serviceType === "anchor_day",
        deckRole: true,
        engineeringRole: false,
        watchkeepingDeck: false,
        watchkeepingEngineering: false,
      };
      const result = await storage.createSeaTimeEntry(entryData);
      created.push(result);
    }

    res.json({ success: true, created: created.length });
  });

  const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
  setInterval(async () => {
    try {
      const result = await runAISValidationQueue();
      if (result.processed > 0) {
        console.log(`AIS validation queue: processed=${result.processed}, validated=${result.validated}, pending=${result.pending}`);
      }
    } catch (err) {
      console.error("AIS validation cron error:", err);
    }
  }, SIX_HOURS_MS);


  // ── SEA SERVICE DOCUMENTS ─────────────────────────────────────────────────

  // List user's sea service documents
  app.get("/api/sea-service-documents", requireFeature("sea_service_docs"), async (req, res) => {
    const docs = await db
      .select()
      .from(seaServiceDocuments)
      .where(eq(seaServiceDocuments.userId, req.user.id))
      .orderBy(desc(seaServiceDocuments.createdAt));
    res.json(docs);
  });

  // Auto-populate a document from sea time entries + vessel/profile data — must be BEFORE /:id
  app.get("/api/sea-service-documents/populate", requireFeature("sea_service_docs"), async (req, res) => {
    const { vesselId, startDate, endDate } = req.query as Record<string, string>;
    if (!vesselId) {
      return res.status(400).json({ error: "vesselId is required" });
    }
    const vid = parseInt(vesselId);
    if (isNaN(vid) || vid <= 0) {
      return res.status(400).json({ error: "vesselId must be a valid positive integer" });
    }

    // Fetch vessel info
    const [vessel] = await db.select().from(vessels).where(eq(vessels.id, vid));

    // Fetch most recent crew role for this vessel (for rank)
    const [crewRole] = await db
      .select()
      .from(crewRoles)
      .where(and(eq(crewRoles.userId, req.user.id), eq(crewRoles.vesselId, vid)))
      .orderBy(desc(crewRoles.startDate))
      .limit(1);

    // Fetch most recent sea service document for discharge book pre-fill
    const [recentDoc] = await db
      .select()
      .from(seaServiceDocuments)
      .where(eq(seaServiceDocuments.userId, req.user.id))
      .orderBy(desc(seaServiceDocuments.createdAt))
      .limit(1);

    const result: Record<string, unknown> = {
      crewFullName: req.user.fullName ?? null,
      dateOfBirth: (req.user as { dob?: string }).dob ?? null,
      dischargeBookNumber: recentDoc?.dischargeBookNumber ?? null,
      rankCapacity: crewRole?.rank ?? req.user.rank ?? null,
      vesselName: vessel?.name ?? null,
      imoNumber: vessel?.imo ?? null,
      flag: vessel?.flag ?? null,
      vesselType: vessel?.vesselType ?? null,
      grossTonnage: vessel?.grossTonnage ?? null,
    };

    // If date range provided, also calculate day counts and service dates from entries
    if (startDate && endDate) {
      const entries = await db
        .select()
        .from(seaTimeEntries)
        .where(
          and(
            eq(seaTimeEntries.userId, req.user.id),
            eq(seaTimeEntries.vesselId, vid),
            gte(seaTimeEntries.startDate, startDate),
            lte(seaTimeEntries.startDate, endDate),
          )
        );
      result.onboardServiceDays = entries.reduce((s, e) => s + (e.days ?? 0), 0);
      result.actualSeaDays = entries.reduce((s, e) => s + (e.seaDays ?? 0), 0);
      result.standbyDays = entries.reduce((s, e) => s + (e.standbyDays ?? 0), 0);
      result.yardDays = entries.reduce((s, e) => s + (e.yardDays ?? 0), 0);
      result.watchkeepingConfirmed = entries.some(e => (e.watchkeepingDays ?? 0) > 0 || e.watchkeepingDeck || e.watchkeepingEngineering);
      result.linkedEntryIds = entries.map(e => e.id);
      if (entries.length > 0) {
        const startDates = entries.map(e => e.startDate).filter(Boolean).sort() as string[];
        const endDates = entries.map(e => e.endDate ?? e.startDate).filter(Boolean).sort() as string[];
        result.serviceStartDate = startDates[0];
        result.serviceEndDate = endDates[endDates.length - 1];
      }
    }

    res.json(result);
  });

  // Get one document
  app.get("/api/sea-service-documents/:id", requireFeature("sea_service_docs"), async (req, res) => {
    const id = parseInt(req.params.id);
    const [doc] = await db
      .select()
      .from(seaServiceDocuments)
      .where(and(eq(seaServiceDocuments.id, id), eq(seaServiceDocuments.userId, req.user.id)));
    if (!doc) return res.status(404).json({ error: "Not found" });
    res.json(doc);
  });

  // Create a new document
  app.post("/api/sea-service-documents", requireFeature("sea_service_docs"), async (req, res) => {
    const parsed = insertSeaServiceDocumentSchema.safeParse({ ...req.body, userId: req.user.id });
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const [doc] = await db.insert(seaServiceDocuments).values(parsed.data).returning();
    res.status(201).json(doc);
  });

  // Update a document
  app.patch("/api/sea-service-documents/:id", requireFeature("sea_service_docs"), async (req, res) => {
    const id = parseInt(req.params.id);
    const [existing] = await db
      .select()
      .from(seaServiceDocuments)
      .where(and(eq(seaServiceDocuments.id, id), eq(seaServiceDocuments.userId, req.user.id)));
    if (!existing) return res.status(404).json({ error: "Not found" });
    const [updated] = await db
      .update(seaServiceDocuments)
      .set({ ...req.body, updatedAt: new Date() })
      .where(eq(seaServiceDocuments.id, id))
      .returning();
    res.json(updated);
  });

  // Delete a document
  app.delete("/api/sea-service-documents/:id", requireFeature("sea_service_docs"), async (req, res) => {
    const id = parseInt(req.params.id);
    const [existing] = await db
      .select()
      .from(seaServiceDocuments)
      .where(and(eq(seaServiceDocuments.id, id), eq(seaServiceDocuments.userId, req.user.id)));
    if (!existing) return res.status(404).json({ error: "Not found" });
    await db.delete(seaServiceDocuments).where(eq(seaServiceDocuments.id, id));
    res.json({ success: true });
  });

  // Generate and download a document as .docx
  app.post("/api/sea-service-documents/:id/generate", requireFeature("sea_service_docs"), async (req, res) => {
    const id = parseInt(req.params.id);
    const [doc] = await db
      .select()
      .from(seaServiceDocuments)
      .where(and(eq(seaServiceDocuments.id, id), eq(seaServiceDocuments.userId, req.user.id)));
    if (!doc) return res.status(404).json({ error: "Not found" });

    // Try PDF overlay first — find an active template for this document type
    const [activeTemplate] = await db
      .select()
      .from(pdfTemplates)
      .where(and(eq(pdfTemplates.orgType, doc.documentType), eq(pdfTemplates.isActive, true)))
      .orderBy(desc(pdfTemplates.createdAt))
      .limit(1);

    if (activeTemplate && existsSync(activeTemplate.filePath)) {
      let buffer: Buffer;
      if (
        activeTemplate.pdfType === "fillable" &&
        Array.isArray(activeTemplate.fieldSchema) &&
        (activeTemplate.fieldSchema as any[]).length > 0
      ) {
        buffer = await generateAcroformFilledPdf(
          activeTemplate.filePath,
          activeTemplate.fieldSchema as Array<{ name: string; type: string; mappedKey: string | null }>,
          doc
        );
      } else {
        const fields = await db
          .select()
          .from(pdfTemplateFields)
          .where(eq(pdfTemplateFields.templateId, activeTemplate.id));
        buffer = await generateOverlaidPdf(activeTemplate.filePath, fields, doc);
      }
      const label = docTypeLabel(doc.documentType);
      const safeName = (doc.crewFullName ?? "crew").replace(/[^a-zA-Z0-9]/g, "_");
      const filename = `${label}_Sea_Service_${safeName}.pdf`;
      res.set({
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": buffer.length,
      });
      return res.send(buffer);
    }

    // Fallback: generate DOCX
    const missingFields = validateDocumentFields(doc);
    if (missingFields.length > 0 && req.body.strict !== false) {
      return res.status(422).json({ error: "Missing required fields", missingFields });
    }
    const buffer = await generateSeaServiceDocx(doc);
    const label = docTypeLabel(doc.documentType);
    const safeName = (doc.crewFullName ?? "crew").replace(/[^a-zA-Z0-9]/g, "_");
    const filename = `${label}_Sea_Service_${safeName}.docx`;
    res.set({
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": buffer.length,
    });
    res.send(buffer);
  });

  // ── PDF TEMPLATE ADMIN ROUTES ──────────────────────────────────────────────

  // List all templates
  app.get("/api/pdf-templates", async (req, res) => {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    const templates = await db.select().from(pdfTemplates).orderBy(desc(pdfTemplates.createdAt));
    res.json(templates);
  });

  // Get available field keys
  app.get("/api/pdf-templates/field-keys", (req, res) => {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    res.json(KNOWN_FIELD_KEYS);
  });

  // Upload a new template
  app.post("/api/pdf-templates", adminLimiter, requireAdmin, pdfTemplateUpload.single("pdf"), async (req, res) => {
    if (!req.file) return res.status(400).json({ error: "No PDF file uploaded" });

    const { name, orgType } = req.body;
    if (!name || !orgType) return res.status(400).json({ error: "name and orgType are required" });

    // Count pages + inspect for AcroForm fields
    let pageCount = 1;
    let pdfType = "flat";
    let fieldSchema: unknown = null;
    try {
      const { PDFDocument } = await import("pdf-lib");
      const bytes = readFileSync(req.file.path);
      const pdfDoc = await PDFDocument.load(bytes);
      pageCount = pdfDoc.getPageCount();
    } catch {}

    try {
      const inspection = await inspectPdf(req.file.path);
      pdfType = inspection.pdfType;
      fieldSchema = inspection.fields.length > 0 ? inspection.fields : null;
    } catch (err) {
      console.error("[pdf-inspect] error:", err);
    }

    const [template] = await db.insert(pdfTemplates).values({
      name,
      orgType,
      filePath: req.file.path,
      pageCount,
      pdfType,
      fieldSchema,
    } as any).returning();

    res.status(201).json(template);
  });

  // Serve the raw PDF file for a template
  app.get("/api/pdf-templates/:id/file", async (req, res) => {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
    const [template] = await db.select().from(pdfTemplates).where(eq(pdfTemplates.id, id));
    if (!template) return res.status(404).json({ error: "Template not found" });
    if (!existsSync(template.filePath)) return res.status(404).json({ error: "File not found" });
    const stat = statSync(template.filePath);
    res.set({
      "Content-Type": "application/pdf",
      "Content-Length": stat.size,
      "Content-Disposition": `inline; filename="template-${id}.pdf"`,
    });
    createReadStream(template.filePath).pipe(res);
  });

  // Return page dimensions (in PDF points) using pdf-lib
  app.get("/api/pdf-templates/:id/page/:page/dims", async (req, res) => {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    const id = parseInt(req.params.id);
    const pageNum = parseInt(req.params.page);
    if (isNaN(id) || isNaN(pageNum) || pageNum < 1) return res.status(400).json({ error: "Invalid params" });
    const [template] = await db.select().from(pdfTemplates).where(eq(pdfTemplates.id, id));
    if (!template) return res.status(404).json({ error: "Template not found" });
    if (!existsSync(template.filePath)) return res.status(404).json({ error: "File not found" });
    if (pageNum > template.pageCount) return res.status(404).json({ error: "Page out of range" });
    try {
      const { PDFDocument } = await import("pdf-lib");
      const bytes = readFileSync(template.filePath);
      const pdfDoc = await PDFDocument.load(bytes);
      const page = pdfDoc.getPage(pageNum - 1);
      const { width, height } = page.getSize();
      res.json({ widthPts: width, heightPts: height });
    } catch (err) {
      console.error("[pdf-dims] error:", err);
      res.status(500).json({ error: "Could not read PDF dimensions" });
    }
  });

  // Render a PDF page to PNG via pdftoppm and stream the image
  app.get("/api/pdf-templates/:id/page/:page/image", async (req, res) => {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    const id = parseInt(req.params.id);
    const pageNum = parseInt(req.params.page);
    if (isNaN(id) || isNaN(pageNum) || pageNum < 1) return res.status(400).json({ error: "Invalid params" });
    const [template] = await db.select().from(pdfTemplates).where(eq(pdfTemplates.id, id));
    if (!template) return res.status(404).json({ error: "Template not found" });
    if (!existsSync(template.filePath)) return res.status(404).json({ error: "File not found" });
    if (pageNum > template.pageCount) return res.status(404).json({ error: "Page out of range" });

    const prefix = join(PDF_PAGES_CACHE_DIR, `t${id}p${pageNum}`);

    // Check cache first
    let cachedFile: string | null = null;
    try {
      const existing = readdirSync(PDF_PAGES_CACHE_DIR).find(
        f => f.startsWith(`t${id}p${pageNum}-`) && f.endsWith(".png")
      );
      if (existing) cachedFile = join(PDF_PAGES_CACHE_DIR, existing);
    } catch {}

    if (!cachedFile) {
      try {
        await execFileAsync("pdftoppm", [
          "-r", "150",
          "-png",
          "-f", String(pageNum),
          "-l", String(pageNum),
          template.filePath,
          prefix,
        ]);
        // Find the generated file
        const generated = readdirSync(PDF_PAGES_CACHE_DIR).find(
          f => f.startsWith(`t${id}p${pageNum}-`) && f.endsWith(".png")
        );
        if (generated) cachedFile = join(PDF_PAGES_CACHE_DIR, generated);
      } catch (err) {
        console.error("[pdftoppm] error:", err);
        return res.status(500).json({ error: "Failed to render PDF page" });
      }
    }

    if (!cachedFile || !existsSync(cachedFile)) {
      return res.status(500).json({ error: "Rendered file not found" });
    }

    const stat = statSync(cachedFile);
    res.set({
      "Content-Type": "image/png",
      "Content-Length": stat.size,
      "Cache-Control": "private, max-age=3600",
    });
    createReadStream(cachedFile).pipe(res);
  });

  // Get field mappings for a template
  app.get("/api/pdf-templates/:id/fields", async (req, res) => {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
    const fields = await db.select().from(pdfTemplateFields).where(eq(pdfTemplateFields.templateId, id));
    res.json(fields);
  });

  // Save field mappings for a template (replace all)
  app.put("/api/pdf-templates/:id/fields", adminLimiter, requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
    const [template] = await db.select().from(pdfTemplates).where(eq(pdfTemplates.id, id));
    if (!template) return res.status(404).json({ error: "Template not found" });

    const fields = req.body.fields;
    if (!Array.isArray(fields)) return res.status(400).json({ error: "fields must be an array" });

    // Replace all fields
    await db.delete(pdfTemplateFields).where(eq(pdfTemplateFields.templateId, id));
    if (fields.length > 0) {
      await db.insert(pdfTemplateFields).values(
        fields.map((f: any) => ({
          templateId: id,
          fieldKey: f.fieldKey,
          page: f.page ?? 1,
          x: f.x,
          y: f.y,
          maxWidth: f.maxWidth ?? null,
          fontSize: f.fontSize ?? 10,
          alignment: f.alignment ?? "left",
          multiline: f.multiline ?? false,
          formatRule: f.formatRule ?? null,
        }))
      );
    }
    const saved = await db.select().from(pdfTemplateFields).where(eq(pdfTemplateFields.templateId, id));
    res.json(saved);
  });

  // Toggle template active/inactive
  app.patch("/api/pdf-templates/:id", adminLimiter, requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
    const { isActive, name, pdfType, fieldSchema } = req.body;
    const update: Record<string, unknown> = { updatedAt: new Date() };
    if (isActive !== undefined) update.isActive = isActive;
    if (name !== undefined) update.name = name;
    if (pdfType !== undefined) update.pdfType = pdfType;
    if (fieldSchema !== undefined) update.fieldSchema = fieldSchema;
    const [updated] = await db.update(pdfTemplates).set(update).where(eq(pdfTemplates.id, id)).returning();
    if (!updated) return res.status(404).json({ error: "Not found" });
    res.json(updated);
  });

  // Delete a template
  app.delete("/api/pdf-templates/:id", adminLimiter, requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
    const [template] = await db.select().from(pdfTemplates).where(eq(pdfTemplates.id, id));
    if (!template) return res.status(404).json({ error: "Not found" });
    // Delete file
    if (existsSync(template.filePath)) {
      try { unlinkSync(template.filePath); } catch {}
    }
    await db.delete(pdfTemplates).where(eq(pdfTemplates.id, id));
    res.json({ ok: true });
  });

  // Get or re-inspect the AcroForm schema for a template
  app.get("/api/pdf-templates/:id/schema", async (req, res) => {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
    const [template] = await db.select().from(pdfTemplates).where(eq(pdfTemplates.id, id));
    if (!template) return res.status(404).json({ error: "Not found" });
    if (!existsSync(template.filePath)) return res.status(404).json({ error: "File not found" });

    // Re-inspect the PDF (ignores cached fieldSchema — always fresh)
    const inspection = await inspectPdf(template.filePath);
    res.json(inspection);
  });

  // Return unified form-field list for a template (used by the New Document wizard)
  app.get("/api/pdf-templates/:id/form-fields", async (req, res) => {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
    const [template] = await db.select().from(pdfTemplates).where(eq(pdfTemplates.id, id));
    if (!template) return res.status(404).json({ error: "Not found" });

    function inferType(key: string): "text" | "checkbox" | "date" | "number" {
      if (/date|_start$|_end$|_from$|_to$/.test(key)) return "date";
      if (/days$|tonnage$|kilowatts$|hours$/.test(key)) return "number";
      if (/confirmed$/.test(key)) return "checkbox";
      return "text";
    }

    // Radio field options lookup — keyed by mappedKey
    const RADIO_OPTIONS: Record<string, string[]> = {
      voyage_type: ["Unlimited", "Coastal"],
      seniority_role: ["Senior", "Junior"],
    };

    const knownKeys = new Map(KNOWN_FIELD_KEYS.map((k) => [k.key, k.label]));
    // Use a map so we can upgrade a checkbox/signature entry to text if a better match appears
    const fieldMap = new Map<string, { key: string; label: string; type: string; options?: string[] }>();

    if (template.pdfType === "fillable" && Array.isArray(template.fieldSchema)) {
      for (const f of template.fieldSchema as Array<{ name: string; type: string; mappedKey: string | null }>) {
        if (!f.mappedKey) continue;
        const resolvedType = f.type === "radio" ? "radio"
          : f.type === "checkbox" ? "checkbox"
          : f.type === "signature" ? "text"  // signature fields still need a name typed in
          : inferType(f.mappedKey);
        const existing = fieldMap.get(f.mappedKey);
        // Prefer text/date/number/radio entries over checkbox for the same key
        if (!existing || (existing.type === "checkbox" && resolvedType !== "checkbox")) {
          const entry: { key: string; label: string; type: string; options?: string[] } = {
            key: f.mappedKey,
            label: knownKeys.get(f.mappedKey) ?? f.mappedKey,
            type: resolvedType,
          };
          if (resolvedType === "radio" && RADIO_OPTIONS[f.mappedKey]) {
            entry.options = RADIO_OPTIONS[f.mappedKey];
          }
          fieldMap.set(f.mappedKey, entry);
        }
      }
    }
    // For non-fillable PDFs with admin-mapped fields, add those too
    if (!(template.pdfType === "fillable" && Array.isArray(template.fieldSchema))) {
      const seen2 = new Set(fieldMap.keys());
      const tfFields = await db.select().from(pdfTemplateFields).where(eq(pdfTemplateFields.templateId, id));
      for (const f of tfFields) {
        if (!seen2.has(f.fieldKey)) {
          seen2.add(f.fieldKey);
          fieldMap.set(f.fieldKey, {
            key: f.fieldKey,
            label: knownKeys.get(f.fieldKey) ?? f.fieldKey,
            type: inferType(f.fieldKey),
          });
        }
      }
    }
    const fields: Array<{ key: string; label: string; type: string; options?: string[] }> = [...fieldMap.values()];

    // If no fields were found (template exists but admin hasn't mapped any fields yet),
    // fall back to the full set of known SeaPath document fields so the template-driven
    // wizard always activates when a template is active.
    if (fields.length === 0) {
      for (const { key, label } of KNOWN_FIELD_KEYS) {
        fields.push({ key, label, type: inferType(key) });
      }
    }

    res.json(fields);
  });

  // Save updated field schema (admin normalization mapping) for a template
  app.patch("/api/pdf-templates/:id/schema", adminLimiter, requireAdmin, async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
    const { fields } = req.body as { fields: Array<{ name: string; type: string; mappedKey: string | null }> };
    if (!Array.isArray(fields)) return res.status(400).json({ error: "fields array required" });

    const [updated] = await db.update(pdfTemplates).set({
      fieldSchema: fields as any,
      updatedAt: new Date(),
    } as any).where(eq(pdfTemplates.id, id)).returning();
    if (!updated) return res.status(404).json({ error: "Not found" });
    res.json(updated);
  });

  // Unified fill: generates a filled PDF for a sea service document (handles both fillable and flat)
  app.post("/api/pdf-templates/:id/fill", async (req, res) => {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    const templateId = parseInt(req.params.id);
    if (isNaN(templateId)) return res.status(400).json({ error: "Invalid id" });
    const { docId } = req.body;
    if (!docId) return res.status(400).json({ error: "docId is required" });

    const [template] = await db.select().from(pdfTemplates).where(eq(pdfTemplates.id, templateId));
    if (!template) return res.status(404).json({ error: "Template not found" });
    if (!existsSync(template.filePath)) return res.status(404).json({ error: "Template file not found" });

    const [doc] = await db.select().from(seaServiceDocuments).where(
      and(eq(seaServiceDocuments.id, docId), eq(seaServiceDocuments.userId, req.user.id))
    );
    if (!doc) return res.status(404).json({ error: "Document not found" });

    let buffer: Buffer;

    if (template.pdfType === "fillable" && Array.isArray(template.fieldSchema) && (template.fieldSchema as any[]).length > 0) {
      buffer = await generateAcroformFilledPdf(
        template.filePath,
        template.fieldSchema as Array<{ name: string; type: string; mappedKey: string | null }>,
        doc
      );
    } else {
      const fields = await db.select().from(pdfTemplateFields).where(eq(pdfTemplateFields.templateId, templateId));
      buffer = await generateOverlaidPdf(template.filePath, fields, doc);
    }

    const safeName = doc.vesselName?.replace(/[^a-z0-9]/gi, "_") ?? "vessel";
    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="sea_service_${safeName}.pdf"`,
      "Content-Length": buffer.length,
    });
    res.send(buffer);
  });

  // Preview: generate a filled PDF for a sea service document using a specific template
  app.post("/api/pdf-templates/:id/preview", async (req, res) => {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    const templateId = parseInt(req.params.id);
    if (isNaN(templateId)) return res.status(400).json({ error: "Invalid id" });
    const { docId } = req.body;
    if (!docId) return res.status(400).json({ error: "docId is required" });

    const [template] = await db.select().from(pdfTemplates).where(eq(pdfTemplates.id, templateId));
    if (!template) return res.status(404).json({ error: "Template not found" });
    if (!existsSync(template.filePath)) return res.status(404).json({ error: "Template file not found" });

    const [doc] = await db.select().from(seaServiceDocuments).where(
      and(eq(seaServiceDocuments.id, docId), eq(seaServiceDocuments.userId, req.user.id))
    );
    if (!doc) return res.status(404).json({ error: "Document not found" });

    const fields = await db.select().from(pdfTemplateFields).where(eq(pdfTemplateFields.templateId, templateId));
    const buffer = await generateOverlaidPdf(template.filePath, fields, doc);

    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": "inline; filename=\"preview.pdf\"",
      "Content-Length": buffer.length,
    });
    res.send(buffer);
  });

  startAISIngestWorker();

  return httpServer;
}
