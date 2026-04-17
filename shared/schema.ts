import { pgTable, text, serial, integer, boolean, timestamp, date, jsonb, real, index, uniqueIndex } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const SEA_DAY_TYPES = [
  'onboard_service_day',
  'actual_sea_day',
  'yard_day',
  'standby_day',
  'non_qualifying_day',
  'bridge_watchkeeping_day',
  'anchor_day',
  'on_leave',
] as const;

export type SeaDayType = typeof SEA_DAY_TYPES[number];

// === TABLE DEFINITIONS ===

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  username: text("username").notNull().unique(),
  fullName: text("full_name"),
  phone: text("phone"),
  dob: date("dob"),
  qualifications: text("qualifications").array(),
  password: text("password").notNull(),
  rank: text("rank").notNull(),
  subscriptionTier: text("subscription_tier").notNull().default("Starter"),
  proAccessType: text("pro_access_type"),
  proAccessExpiresAt: timestamp("pro_access_expires_at"),
  subscriptionStatus: text("subscription_status"),
  subscriptionProvider: text("subscription_provider"),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  subscriptionInterval: text("subscription_interval"),
  subscriptionExpiresAt: timestamp("subscription_expires_at"),
  totalSeaTime: integer("total_sea_time").default(0),
  studyXp: integer("study_xp").default(0),
  studyStreak: integer("study_streak").default(0),
  targetPosition: text("target_position"),
  profilePhoto: text("profile_photo"),
  privacySettings: jsonb("privacy_settings").default({ profileVisibility: "public", locationSharing: false }),
  dischargeBookNumber: text("discharge_book_number"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const vessels = pgTable("vessels", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  imo: text("imo"),
  mmsi: text("mmsi"),
  flag: text("flag"),
  imageUrl: text("image_url"),
  grossTonnage: integer("gross_tonnage"),
  vesselType: text("vessel_type"),
  vesselLength: integer("vessel_length"),
  aisIngestionStatus: text("ais_ingestion_status").default("pending"),
  lastAisUpdate: timestamp("last_ais_update"),
});

export const aisTracks = pgTable("ais_tracks", {
  id: serial("id").primaryKey(),
  vesselImo: text("vessel_imo").notNull(),
  timestamp: timestamp("timestamp").notNull(),
  latitude: real("latitude").notNull(),
  longitude: real("longitude").notNull(),
  speed: real("speed"),
  course: real("course"),
  heading: real("heading"),
  navStatus: text("nav_status"),
  source: text("source").default("datalastic"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("ais_tracks_vessel_imo_idx").on(table.vesselImo),
  index("ais_tracks_timestamp_idx").on(table.timestamp),
  uniqueIndex("ais_tracks_vessel_timestamp_uniq").on(table.vesselImo, table.timestamp),
]);

export const voyages = pgTable("voyages", {
  id: serial("id").primaryKey(),
  vesselImo: text("vessel_imo").notNull(),
  departureTime: timestamp("departure_time").notNull(),
  arrivalTime: timestamp("arrival_time"),
  departurePort: text("departure_port"),
  arrivalPort: text("arrival_port"),
  distanceNm: real("distance_nm"),
  avgSpeed: real("avg_speed"),
  durationHours: real("duration_hours"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("voyages_vessel_imo_idx").on(table.vesselImo),
  index("voyages_departure_time_idx").on(table.departureTime),
]);

export const VESSEL_POSITIONS = [
  "Deckhand",
  "Lead Deckhand",
  "Chaseboat Captain",
  "Bosun",
  "3rd Officer",
  "2nd Officer",
  "Chief Officer",
  "Master",
] as const;

export type VesselPosition = typeof VESSEL_POSITIONS[number];

export const OFFICER_POSITIONS: VesselPosition[] = [
  "3rd Officer",
  "2nd Officer",
  "Chief Officer",
  "Master",
];

export const seaTimeEntries = pgTable("sea_time_entries", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  vesselId: integer("vessel_id").notNull(),
  position: text("position").notNull().default("Deckhand"),
  startDate: date("start_date").notNull(),
  endDate: date("end_date"),
  days: integer("days").notNull(),
  seaDays: integer("sea_days").default(0),
  standbyDays: integer("standby_days").default(0),
  yardDays: integer("yard_days").default(0),
  dockDays: integer("dock_days").default(0),
  yachtServiceDays: integer("yacht_service_days").default(0),
  watchkeepingDays: integer("watchkeeping_days").default(0),
  source: text("source").notNull().default("manual"),
  isVerified: boolean("is_verified").default(false),
  seaDayType: text("sea_day_type"),
  isBridgeWatch: boolean("is_bridge_watch").default(false),
  entrySource: text("entry_source"),
  verificationStatus: text("verification_status").default("manual_unverified"),
  countsTotalSeatime: boolean("counts_total_seatime").default(true),
  countsBridgeWatch: boolean("counts_bridge_watch").default(false),
  excludedFromOow: boolean("excluded_from_oow").default(false),
  aisValidated: boolean("ais_validated").default(false),
  aisAverageSog: real("ais_average_sog"),
  aisDistanceNm: real("ais_distance_nm"),
  aisValidationScore: integer("ais_validation_score"),
  validationStatus: text("validation_status").default("pending"),
  dutyHours: real("duty_hours"),
  dualRoleEngineDeck: boolean("dual_role_engine_deck").default(false),
  countsActualSeaService: boolean("counts_actual_sea_service").default(false),
  met4hrThreshold: boolean("met_4hr_threshold").default(true),
  countsOnboardService: boolean("counts_onboard_service").default(false),
  countsActualSea: boolean("counts_actual_sea").default(false),
  countsQualifyingSea: boolean("counts_qualifying_sea").default(false),
  distanceNm: real("distance_nm"),
  operationalStatus: text("operational_status"),
  movementHours: real("movement_hours"),
  atAnchor: boolean("at_anchor").default(false),
  deckRole: boolean("deck_role").default(true),
  engineeringRole: boolean("engineering_role").default(false),
  watchkeepingDeck: boolean("watchkeeping_deck").default(false),
  watchkeepingEngineering: boolean("watchkeeping_engineering").default(false),
  notes: text("notes"),
});

export const documents = pgTable("documents", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  type: text("type").notNull(),
  name: text("name").notNull(),
  url: text("url").notNull(),
  uploadedAt: timestamp("uploaded_at").defaultNow(),
});

export const friendships = pgTable("friendships", {
  id: serial("id").primaryKey(),
  userId1: integer("user_id_1").notNull(),
  userId2: integer("user_id_2").notNull(),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const activityEvents = pgTable("activity_events", {
  id: serial("id").primaryKey(),
  actorUserId: integer("actor_user_id").notNull(),
  eventType: text("event_type").notNull(),
  entityType: text("entity_type"),
  entityId: integer("entity_id"),
  metadata: jsonb("metadata"),
  isPublic: boolean("is_public").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const careerMilestones = pgTable("career_milestones", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  title: text("title").notNull(),
  achievedAt: timestamp("achieved_at"),
  requiresSeaDays: integer("requires_sea_days"),
});

export const mcaCertProgress = pgTable("mca_cert_progress", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  certificationType: text("certification_type").notNull(),
  totalSeaDays: integer("total_sea_days").default(0),
  yachtSeaDays: integer("yacht_sea_days").default(0),
  onboardServiceDays: integer("onboard_service_days").default(0),
  actualSeaDays: integer("actual_sea_days").default(0),
  qualifyingSeaDays: integer("qualifying_sea_days").default(0),
  lastCalculatedAt: timestamp("last_calculated_at").defaultNow(),
});

export const crewRoles = pgTable("crew_roles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  vesselId: integer("vessel_id").notNull(),
  rank: text("rank").notNull(),
  startDate: date("start_date").notNull(),
  endDate: date("end_date"),
});

export const certificates = pgTable("certificates", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  name: text("name").notNull(),
  certificateType: text("certificate_type").notNull(),
  issueDate: date("issue_date"),
  expiryDate: date("expiry_date"),
  fileUrl: text("file_url"),
  uploadedAt: timestamp("uploaded_at").defaultNow(),
});

export const pushSubscriptions = pgTable("push_subscriptions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  endpoint: text("endpoint").notNull(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const mcaCourseCompletions = pgTable("mca_course_completions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  courseName: text("course_name").notNull(),
  certificationType: text("certification_type").notNull(),
  completed: boolean("completed").default(false),
  completedAt: timestamp("completed_at"),
  certificateUrl: text("certificate_url"),
});

export const positionCompletions = pgTable("position_completions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  certification: text("certification").notNull(),
  status: text("status").notNull().default("in_progress"),
  completedAt: timestamp("completed_at"),
  cocNumber: text("coc_number"),
  cocAuthority: text("coc_authority"),
  cocIssueDate: date("coc_issue_date"),
  cocVerifiedAt: timestamp("coc_verified_at"),
});

export const calendarBlocks = pgTable("calendar_blocks", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  blockType: text("block_type").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

// === RELATIONS ===

export const mcaCourseCompletionsRelations = relations(mcaCourseCompletions, ({ one }) => ({
  user: one(users, {
    fields: [mcaCourseCompletions.userId],
    references: [users.id],
  }),
}));

export const certificatesRelations = relations(certificates, ({ one }) => ({
  user: one(users, {
    fields: [certificates.userId],
    references: [users.id],
  }),
}));

export const usersRelations = relations(users, ({ many }) => ({
  seaTimeEntries: many(seaTimeEntries),
  documents: many(documents),
  milestones: many(careerMilestones),
  mcaCertProgress: many(mcaCertProgress),
  crewRoles: many(crewRoles),
  courseCompletions: many(mcaCourseCompletions),
  certificates: many(certificates),
  positionCompletions: many(positionCompletions),
  flashcardProgress: many(flashcardProgress),
}));

export const vesselsRelations = relations(vessels, ({ many }) => ({
  seaTimeEntries: many(seaTimeEntries),
  crewRoles: many(crewRoles),
  aisTracks: many(aisTracks),
}));

export const aisTracksRelations = relations(aisTracks, ({ one }) => ({
  vessel: one(vessels, {
    fields: [aisTracks.vesselImo],
    references: [vessels.imo],
  }),
}));

export const seaTimeEntriesRelations = relations(seaTimeEntries, ({ one }) => ({
  user: one(users, {
    fields: [seaTimeEntries.userId],
    references: [users.id],
  }),
  vessel: one(vessels, {
    fields: [seaTimeEntries.vesselId],
    references: [vessels.id],
  }),
}));

export const documentsRelations = relations(documents, ({ one }) => ({
  user: one(users, {
    fields: [documents.userId],
    references: [users.id],
  }),
}));

export const careerMilestonesRelations = relations(careerMilestones, ({ one }) => ({
  user: one(users, {
    fields: [careerMilestones.userId],
    references: [users.id],
  }),
}));

export const mcaCertProgressRelations = relations(mcaCertProgress, ({ one }) => ({
  user: one(users, {
    fields: [mcaCertProgress.userId],
    references: [users.id],
  }),
}));

export const positionCompletionsRelations = relations(positionCompletions, ({ one }) => ({
  user: one(users, {
    fields: [positionCompletions.userId],
    references: [users.id],
  }),
}));

export const crewRolesRelations = relations(crewRoles, ({ one }) => ({
  user: one(users, {
    fields: [crewRoles.userId],
    references: [users.id],
  }),
  vessel: one(vessels, {
    fields: [crewRoles.vesselId],
    references: [vessels.id],
  }),
}));

export const flashcardDecks = pgTable("flashcard_decks", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  icon: text("icon").notNull().default("book"),
  cardCount: integer("card_count").notNull().default(0),
});

export const flashcardCards = pgTable("flashcard_cards", {
  id: serial("id").primaryKey(),
  deckId: integer("deck_id").notNull(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  difficulty: text("difficulty").notNull().default("medium"),
});

export const flashcardProgress = pgTable("flashcard_progress", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  cardId: integer("card_id").notNull(),
  status: text("status").notNull().default("new"),
  lastReviewedAt: timestamp("last_reviewed_at").defaultNow(),
  reviewCount: integer("review_count").notNull().default(0),
  easeFactor: real("ease_factor").notNull().default(2.5),
  intervalDays: integer("interval_days").notNull().default(1),
  repetitions: integer("repetitions").notNull().default(0),
  nextReviewAt: timestamp("next_review_at").defaultNow(),
});

export const flashcardDecksRelations = relations(flashcardDecks, ({ many }) => ({
  cards: many(flashcardCards),
}));

export const flashcardCardsRelations = relations(flashcardCards, ({ one, many }) => ({
  deck: one(flashcardDecks, { fields: [flashcardCards.deckId], references: [flashcardDecks.id] }),
  progress: many(flashcardProgress),
}));

export const flashcardProgressRelations = relations(flashcardProgress, ({ one }) => ({
  user: one(users, { fields: [flashcardProgress.userId], references: [users.id] }),
  card: one(flashcardCards, { fields: [flashcardProgress.cardId], references: [flashcardCards.id] }),
}));

export const syllabusCompletions = pgTable("syllabus_completions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  bulletId: text("bullet_id").notNull(),
  completedAt: timestamp("completed_at").defaultNow(),
}, (table) => [
  uniqueIndex("syllabus_completions_user_bullet_uniq").on(table.userId, table.bulletId),
]);

export const syllabusCompletionsRelations = relations(syllabusCompletions, ({ one }) => ({
  user: one(users, { fields: [syllabusCompletions.userId], references: [users.id] }),
}));

export const seaTimeDailyBreakdown = pgTable("sea_time_daily_breakdown", {
  id: serial("id").primaryKey(),
  entryId: integer("entry_id").notNull(),
  userId: integer("user_id").notNull(),
  date: date("date").notNull(),
  seaDayType: text("sea_day_type").notNull(),
  confidence: integer("confidence").default(0),
  avgSog: real("avg_sog"),
  distanceNm: real("distance_nm"),
  isYard: boolean("is_yard").default(false),
  confirmed: boolean("confirmed").default(false),
}, (table) => [
  index("daily_breakdown_entry_idx").on(table.entryId),
  index("daily_breakdown_user_idx").on(table.userId),
]);

// === SCHEMAS ===

export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true, totalSeaTime: true });
export const insertVesselSchema = createInsertSchema(vessels).omit({ id: true });
export const insertSeaTimeSchema = createInsertSchema(seaTimeEntries)
  .omit({ id: true, isVerified: true })
  .extend({ position: z.enum(VESSEL_POSITIONS).default("Deckhand") });
export const insertDocumentSchema = createInsertSchema(documents).omit({ id: true, uploadedAt: true });
export const insertCertificateSchema = createInsertSchema(certificates).omit({ id: true, uploadedAt: true });
export const insertMcaCertProgressSchema = createInsertSchema(mcaCertProgress).omit({ id: true, lastCalculatedAt: true });
export const insertCrewRoleSchema = createInsertSchema(crewRoles).omit({ id: true });
export const insertPositionCompletionSchema = createInsertSchema(positionCompletions).omit({ id: true });
export const insertCalendarBlockSchema = createInsertSchema(calendarBlocks).omit({ id: true, createdAt: true });
export const insertVoyageSchema = createInsertSchema(voyages).omit({ id: true, createdAt: true });

// === TYPES ===

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Vessel = typeof vessels.$inferSelect;
export type InsertVessel = z.infer<typeof insertVesselSchema>;
export type SeaTimeEntry = typeof seaTimeEntries.$inferSelect;
export type InsertSeaTime = z.infer<typeof insertSeaTimeSchema>;
export type Document = typeof documents.$inferSelect;
export type Friendship = typeof friendships.$inferSelect;
export type ActivityEvent = typeof activityEvents.$inferSelect;
export type CareerMilestone = typeof careerMilestones.$inferSelect;
export type McaCertProgress = typeof mcaCertProgress.$inferSelect;
export type InsertMcaCertProgress = z.infer<typeof insertMcaCertProgressSchema>;
export type CrewRole = typeof crewRoles.$inferSelect;
export type InsertCrewRole = z.infer<typeof insertCrewRoleSchema>;
export type CalendarBlock = typeof calendarBlocks.$inferSelect;
export type InsertCalendarBlock = z.infer<typeof insertCalendarBlockSchema>;

export type McaCourseCompletion = typeof mcaCourseCompletions.$inferSelect;
export type Certificate = typeof certificates.$inferSelect;
export type InsertCertificate = z.infer<typeof insertCertificateSchema>;

export type PositionCompletion = typeof positionCompletions.$inferSelect;
export type InsertPositionCompletion = z.infer<typeof insertPositionCompletionSchema>;

export type Voyage = typeof voyages.$inferSelect;
export type InsertVoyage = z.infer<typeof insertVoyageSchema>;

export type FlashcardDeck = typeof flashcardDecks.$inferSelect;
export type FlashcardCard = typeof flashcardCards.$inferSelect;
export type FlashcardProgress = typeof flashcardProgress.$inferSelect;

export const insertFlashcardProgressSchema = createInsertSchema(flashcardProgress).omit({ id: true, lastReviewedAt: true });
export type InsertFlashcardProgress = z.infer<typeof insertFlashcardProgressSchema>;

export type AISTrack = typeof aisTracks.$inferSelect;
export type InsertAISTrack = typeof aisTracks.$inferInsert;

export type SeaTimeDailyBreakdown = typeof seaTimeDailyBreakdown.$inferSelect;

export type SeaTimeWithVessel = SeaTimeEntry & { vessel: Vessel };

// === SEA SERVICE DOCUMENTS ===

export const SEA_SERVICE_DOC_TYPES = ['mca', 'pya', 'nautilus'] as const;
export type SeaServiceDocType = typeof SEA_SERVICE_DOC_TYPES[number];

export const SEA_SERVICE_DOC_STATUSES = [
  'draft',
  'ready_for_signature',
  'signed',
  'ready_for_verification',
  'verified',
  'ready_to_submit',
] as const;
export type SeaServiceDocStatus = typeof SEA_SERVICE_DOC_STATUSES[number];

export const seaServiceDocuments = pgTable("sea_service_documents", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  documentType: text("document_type").notNull().default("mca"),
  status: text("status").notNull().default("draft"),
  // Crew details
  crewFullName: text("crew_full_name"),
  dateOfBirth: date("date_of_birth"),
  nationality: text("nationality"),
  dischargeBookNumber: text("discharge_book_number"),
  // Vessel details
  vesselId: integer("vessel_id"),
  vesselName: text("vessel_name"),
  imoNumber: text("imo_number"),
  officialNumber: text("official_number"),
  flag: text("flag"),
  vesselType: text("vessel_type"),
  grossTonnage: integer("gross_tonnage"),
  kilowatts: integer("kilowatts"),
  // Service period
  serviceStartDate: date("service_start_date"),
  serviceEndDate: date("service_end_date"),
  rankCapacity: text("rank_capacity"),
  // Day counts
  onboardServiceDays: integer("onboard_service_days").default(0),
  actualSeaDays: integer("actual_sea_days").default(0),
  standbyDays: integer("standby_days").default(0),
  yardDays: integer("yard_days").default(0),
  watchkeepingConfirmed: boolean("watchkeeping_confirmed").default(false),
  leaveOfAbsenceDays: integer("leave_of_absence_days").default(0),
  // Signatory block
  signatoryName: text("signatory_name"),
  signatoryRank: text("signatory_rank"),
  companyName: text("company_name"),
  companyAddress: text("company_address"),
  companyContact: text("company_contact"),
  // Issue details
  issueDate: date("issue_date"),
  placeOfIssue: text("place_of_issue"),
  // Linked sea time entry IDs
  linkedEntryIds: jsonb("linked_entry_ids").$type<number[]>().default([]),
  // MCA-specific fields (Appendix 1B)
  areaOfOperation: text("area_of_operation"),
  watchkeepingHoursPerDay: real("watchkeeping_hours_per_day"),
  voyageType: text("voyage_type"), // "unlimited" | "near_coastal"
  watchkeeperSeniority: text("watchkeeper_seniority"), // "Senior" | "Junior"
  doubledWatchPeriods: text("doubled_watch_periods"),
  maintenanceYesNo: text("maintenance_yes_no"),
  leaveDates: text("leave_dates"),
  refitPeriodFrom: date("refit_period_from"),
  refitPeriodTo: date("refit_period_to"),
  conductReport: text("conduct_report"),
  experienceReport: text("experience_report"),
  behaviourReport: text("behaviour_report"),
  // Notes
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const seaServiceDocumentsRelations = relations(seaServiceDocuments, ({ one }) => ({
  user: one(users, {
    fields: [seaServiceDocuments.userId],
    references: [users.id],
  }),
  vessel: one(vessels, {
    fields: [seaServiceDocuments.vesselId],
    references: [vessels.id],
  }),
}));

export const insertSeaServiceDocumentSchema = createInsertSchema(seaServiceDocuments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type SeaServiceDocument = typeof seaServiceDocuments.$inferSelect;
export type InsertSeaServiceDocument = z.infer<typeof insertSeaServiceDocumentSchema>;

export const certNotificationLog = pgTable("cert_notification_log", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  certificateId: integer("certificate_id").notNull(),
  expiryYearMonth: text("expiry_year_month").notNull(),
  sentAt: timestamp("sent_at").defaultNow().notNull(),
});

// ── PDF TEMPLATE SYSTEM ────────────────────────────────────────────────────

export const pdfTemplates = pgTable("pdf_templates", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  orgType: text("org_type").notNull(), // 'mca' | 'pya' | 'nautilus'
  filePath: text("file_path").notNull(),
  pageCount: integer("page_count").notNull().default(1),
  version: text("version").notNull().default("1"),
  isActive: boolean("is_active").notNull().default(true),
  // PDF type: 'fillable' (has AcroForm fields) or 'flat' (coordinate overlay)
  pdfType: text("pdf_type").notNull().default("flat"),
  // For fillable PDFs: JSON array of { name, type, mappedKey } describing AcroForm fields
  fieldSchema: jsonb("field_schema"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const pdfTemplateFields = pgTable("pdf_template_fields", {
  id: serial("id").primaryKey(),
  templateId: integer("template_id").notNull(),
  fieldKey: text("field_key").notNull(), // e.g. 'crew_full_name', 'vessel_name'
  page: integer("page").notNull().default(1),
  x: real("x").notNull(),
  y: real("y").notNull(),
  maxWidth: real("max_width"),
  fontSize: real("font_size").notNull().default(10),
  alignment: text("alignment").notNull().default("left"), // 'left' | 'center' | 'right'
  multiline: boolean("multiline").notNull().default(false),
  formatRule: text("format_rule"), // 'date_dmy' | 'uppercase' | 'integer' | null
  createdAt: timestamp("created_at").defaultNow(),
});

export const pdfTemplatesRelations = relations(pdfTemplates, ({ many }) => ({
  fields: many(pdfTemplateFields),
}));

export const pdfTemplateFieldsRelations = relations(pdfTemplateFields, ({ one }) => ({
  template: one(pdfTemplates, {
    fields: [pdfTemplateFields.templateId],
    references: [pdfTemplates.id],
  }),
}));

export const insertPdfTemplateSchema = createInsertSchema(pdfTemplates).omit({ id: true, createdAt: true, updatedAt: true });
export const insertPdfTemplateFieldSchema = createInsertSchema(pdfTemplateFields).omit({ id: true, createdAt: true });
export type PdfTemplate = typeof pdfTemplates.$inferSelect;
export type PdfTemplateField = typeof pdfTemplateFields.$inferSelect;
export type InsertPdfTemplate = z.infer<typeof insertPdfTemplateSchema>;
export type InsertPdfTemplateField = z.infer<typeof insertPdfTemplateFieldSchema>;

// === SOCIAL POSTS ===

export const socialPosts = pgTable("social_posts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  text: text("text").notNull(),
  imageUrl: text("image_url"),
  postType: text("post_type").default("post").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const socialReactions = pgTable("social_reactions", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").notNull(),
  userId: integer("user_id").notNull(),
  emoji: text("emoji").notNull().default("👍"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const socialPostsRelations = relations(socialPosts, ({ one, many }) => ({
  user: one(users, { fields: [socialPosts.userId], references: [users.id] }),
  reactions: many(socialReactions),
}));

export const socialReactionsRelations = relations(socialReactions, ({ one }) => ({
  post: one(socialPosts, { fields: [socialReactions.postId], references: [socialPosts.id] }),
  user: one(users, { fields: [socialReactions.userId], references: [users.id] }),
}));

export type SocialPost = typeof socialPosts.$inferSelect;
export type SocialReaction = typeof socialReactions.$inferSelect;
