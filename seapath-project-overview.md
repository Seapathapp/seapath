# SeaPath — Full Project Overview for AI Context

> Generated April 2026. Use this document to understand the full codebase before suggesting changes.

---

## 1. What SeaPath Is

SeaPath is a **production full-stack web app** for yacht crew to:
- Track sea time (log entries per vessel, classify each day, import from AIS)
- Verify sea time against MCA (Maritime & Coastguard Agency) compliance rules
- Manage certificates and track expiry
- Generate sea service testimonial documents (MCA/PYA/Nautilus, .docx export)
- Study for the MCA OOW Yachts <3000 GT oral exam (gamified, offline-capable)
- View a social crew network feed

Target users: yacht crew (deckhands → captains, engineers) on superyachts.

---

## 2. Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + TypeScript, Wouter (routing), TanStack Query |
| Styling | Tailwind CSS + shadcn/ui + Radix UI |
| Animations | Framer Motion |
| Charts | Recharts |
| Maps | MapLibre GL JS |
| Backend | Node.js + Express 5 + TypeScript |
| Auth | Passport.js (local strategy) + express-session |
| Database | PostgreSQL + Drizzle ORM + drizzle-zod |
| Validation | Zod |
| Document gen | docx (Word .docx export) |
| PDF overlay | pdf-lib (coordinate-based overlay on PDF templates) |
| AIS providers | Datalastic (primary), NavAPI (fallback) |
| Push notifs | web-push (PWA service worker) |
| File upload | multer |
| Excel import | xlsx |
| Subscriptions | Stripe (billing integration) |

Themes: light / dark / night (red night-vision mode) — toggled via `.dark` / `.night` class on `<html>`.

---

## 3. Repository Structure

```
/
├── client/src/
│   ├── App.tsx                         # Root router (Wouter)
│   ├── main.tsx
│   ├── index.css                       # Global CSS + theme variables
│   ├── pages/                          # Top-level route pages
│   │   ├── Auth.tsx                    # Login + Register
│   │   ├── Dashboard.tsx               # Summary dashboard
│   │   ├── SeaTime.tsx                 # Main logbook (largest page, ~1925 lines)
│   │   ├── Certificates.tsx            # Certificate management
│   │   ├── SeaServiceDocuments.tsx     # Sea service doc list
│   │   ├── SeaServiceCreate.tsx        # Document create/edit wizard
│   │   ├── Billing.tsx                 # Subscription management
│   │   ├── Profile.tsx                 # User profile
│   │   ├── Social.tsx                  # Crew social feed
│   │   ├── ImportSeaTime.tsx           # Bulk Excel/CSV import
│   │   ├── Onboarding.tsx              # Post-registration onboarding
│   │   ├── Flashcards.tsx              # Maritime flashcards (SRS)
│   │   └── Pricing.tsx
│   ├── components/
│   │   ├── Navigation.tsx              # Bottom nav + theme toggle
│   │   ├── SeaTimeEntryForm.tsx        # Create/edit sea time entry form
│   │   ├── VesselSearch.tsx            # AIS vessel lookup (Datalastic/NavAPI)
│   │   ├── AISAutoImport.tsx           # AIS auto-import sheet
│   │   ├── mca/
│   │   │   ├── MCAProgressDashboard.tsx  # Progress bars per certification
│   │   │   └── MCACareerPathwayTree.tsx  # Career pathway tree UI
│   │   └── ui/                         # shadcn/ui primitives
│   ├── features/study/
│   │   ├── pages/
│   │   │   ├── StudyHomePage.tsx       # Study landing (hero + worlds)
│   │   │   ├── StudySessionPage.tsx    # Active quiz session
│   │   │   ├── StudyTopicPage.tsx      # Topic drill-down
│   │   │   ├── StudyProgressPage.tsx   # XP / level / history
│   │   │   ├── StudyReviewPage.tsx     # Spaced-repetition review
│   │   │   ├── StudyMockExamPage.tsx   # Timed mock exam
│   │   │   ├── RealOralMockPage.tsx    # Oral exam simulation
│   │   │   ├── ColregsBookIndexPage.tsx
│   │   │   ├── ColregsRuleDetailPage.tsx
│   │   │   └── SyllabusMapPage.tsx
│   │   ├── components/
│   │   │   ├── QuestionRenderer.tsx    # Routes to per-type renderers
│   │   │   ├── QuestionFeedback.tsx    # Post-answer explanation
│   │   │   ├── StudyHeroPanel.tsx      # Avatar + XP hero on home
│   │   │   ├── AvatarCreator.tsx       # Avatar customisation bottom sheet
│   │   │   ├── CartoonChibi.tsx        # SVG avatar builder + full editor
│   │   │   ├── AvatarPreview.tsx       # Compact avatar render
│   │   │   ├── NavLightsDiagram.tsx    # SVG nav lights (visual recognition)
│   │   │   ├── NavLightsArcDiagram.tsx # SVG nav lights (arc/degrees mode)
│   │   │   ├── BuoyageDiagram.tsx      # IALA buoyage SVG
│   │   │   ├── RadarScope.tsx          # Radar PPI diagram
│   │   │   └── renderers/              # Per-question-type components
│   │   ├── data/
│   │   │   ├── seedQuestions.ts        # COLREGs + nav questions
│   │   │   ├── seedQuestionsOOW.ts     # OOW-specific questions
│   │   │   ├── seedTopics.ts           # Topic metadata
│   │   │   └── syllabusWorldsData.ts   # World/topic/game-mode tree
│   │   ├── hooks/                      # Study-specific hooks
│   │   ├── services/                   # Study logic (offline, XP, progress)
│   │   ├── storage/                    # IndexedDB via idb
│   │   └── types/study.ts             # All study types + AvatarConfig
│   └── hooks/                         # App-wide hooks (auth, sea-time, vessels…)
├── server/
│   ├── index.ts                        # Express app entry point
│   ├── routes.ts                       # All API routes (~5300 lines)
│   ├── auth.ts                         # Passport setup + session
│   ├── db.ts                           # Drizzle db instance
│   ├── storage.ts                      # DB query helpers (IStorage interface)
│   ├── config/
│   │   └── mcaRules.ts                 # MCA certification rules + sea day flags
│   ├── services/
│   │   ├── aisIngestion.ts             # Fetches + stores AIS tracks
│   │   ├── aisIntelligence.ts          # Auto-populates entries from AIS data
│   │   ├── aisWatchkeepingValidator.ts # Validates watchkeeping from AIS
│   │   ├── mcaComplianceEngine.ts      # Calculates compliance per certification
│   │   ├── mcaStandbyValidator.ts      # Enforces 14-day standby cap
│   │   ├── seaDayClassifier.ts         # Classifies each day from AIS/manual
│   │   ├── seaServiceDocumentGenerator.ts  # Generates .docx testimonials
│   │   ├── pdfOverlayEngine.ts         # PDF coordinate overlay for templates
│   │   ├── pdfInspectionService.ts     # Inspects PDF AcroForm fields
│   │   ├── voyageDetection.ts          # Detects voyages from AIS tracks
│   │   ├── pushNotifications.ts        # web-push notification sender
│   │   └── providers/
│   │       ├── AISProvider.ts          # Provider interface
│   │       ├── DatalasticAdapter.ts    # Datalastic API adapter (primary)
│   │       ├── NavAPIAdapter.ts        # NavAPI adapter (fallback)
│   │       ├── FallbackProvider.ts     # Auto-fallback chain
│   │       └── providerFactory.ts      # Factory based on env vars
│   ├── workers/
│   │   └── aisIngestWorker.ts          # Background AIS refresh + voyage detection
│   ├── cache/trackCache.ts             # In-memory AIS track cache
│   ├── data/ports.ts                   # Port coordinates database
│   └── utils/geo.ts                    # Haversine + bearing utilities
└── shared/
    ├── schema.ts                       # Drizzle schema + Zod schemas + types
    └── routes.ts                       # Shared route constants
```

---

## 4. Database Schema (PostgreSQL via Drizzle ORM)

### `users`
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| email | text unique | |
| username | text unique | |
| fullName | text | |
| rank | text | current MCA rank |
| subscriptionTier | text | "Starter" / "Professional" / "Career Pro" |
| totalSeaTime | integer | cached total days |
| studyXp | integer | gamification XP |
| studyStreak | integer | daily streak |
| targetPosition | text | career goal |
| profilePhoto | text | URL |
| dischargeBookNumber | text | |
| privacySettings | jsonb | |

### `vessels`
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| name | text | |
| imo | text | IMO number (used for AIS lookup) |
| mmsi | text | |
| flag | text | country code |
| grossTonnage | integer | |
| vesselType | text | "yacht" / "motor_yacht" / "sailing_yacht" |
| vesselLength | integer | metres |
| aisIngestionStatus | text | "pending" / "complete" / "failed" |
| lastAisUpdate | timestamp | |

### `sea_time_entries` (core table)
Each row represents one crew member's service period on a vessel.

| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| userId | integer FK | |
| vesselId | integer FK | |
| startDate | date | |
| endDate | date | null = currently onboard |
| days | integer | calculated total |
| seaDays | integer | |
| seaDayType | text | classification (see SEA_DAY_TYPES) |
| source | text | "manual" / "ais" / "import" |
| isVerified | boolean | AIS-verified |
| aisValidationScore | integer | 0–100 |
| aisAverageSog | real | knots |
| aisDistanceNm | real | |
| distanceNm | real | total NM for this entry |
| operationalStatus | text | vessel operational status |
| movementHours | real | hours underway |
| atAnchor | boolean | |
| deckRole | boolean | crew acting as deck officer |
| engineeringRole | boolean | crew acting as engineer |
| watchkeepingDeck | boolean | bridge watchkeeping for deck cert |
| watchkeepingEngineering | boolean | engine room watchkeeping |
| dualRoleEngineDeck | boolean | both roles simultaneously |
| isBridgeWatch | boolean | legacy bridge watch flag |
| countsTotalSeatime | boolean | |
| countsBridgeWatch | boolean | |
| excludedFromOow | boolean | |
| countsActualSeaService | boolean | |
| countsOnboardService | boolean | |
| countsActualSea | boolean | |
| countsQualifyingSea | boolean | |
| notes | text | |

**SEA_DAY_TYPES enum:**
`onboard_service_day`, `actual_sea_day`, `yard_day`, `standby_day`, `non_qualifying_day`, `bridge_watchkeeping_day`, `anchor_day`, `on_leave`

### `sea_time_daily_breakdown`
Per-day AIS classification rows (one per date within an entry).
Fields: `entryId`, `userId`, `date`, `seaDayType`, `confidence`, `avgSog`, `distanceNm`, `isYard`, `confirmed`

### `ais_tracks`
Raw AIS position data. Indexed by `vesselImo` + `timestamp` (unique constraint).
Fields: `vesselImo`, `timestamp`, `latitude`, `longitude`, `speed`, `course`, `heading`, `navStatus`, `source`

### `voyages`
Detected voyages from AIS tracks (port-to-port). Fields: `vesselImo`, `departureTime`, `arrivalTime`, `departurePort`, `arrivalPort`, `distanceNm`, `avgSpeed`, `durationHours`

### `certificates`
| Column | Type |
|---|---|
| userId | FK |
| name | text |
| certificateType | text |
| issueDate | date |
| expiryDate | date |
| fileUrl | text |

### `mca_cert_progress`
Cached compliance totals per user per certification type.

### `mca_course_completions`
Tracks which required courses/modules a user has completed.

### `position_completions`
Which MCA positions a user has achieved (with COC number, authority, dates).

### `calendar_blocks`
Periods blocked out as yard / leave / laid-up. Fields: `userId`, `startDate`, `endDate`, `blockType`, `notes`

### `sea_service_documents`
Full MCA/PYA/Nautilus testimonial data. Covers crew details, vessel details, service period, day counts, signatory block, MCA-specific appendix fields. Status workflow: `draft → ready_for_signature → signed → verified → ready_to_submit`

### `flashcard_decks`, `flashcard_cards`, `flashcard_progress`
SRS flashcard system. `flashcard_progress` stores SM-2 algorithm state per user per card: `easeFactor`, `intervalDays`, `repetitions`, `nextReviewAt`

### `pdf_templates`, `pdf_template_fields`
PDF template registry for coordinate-based overlay. Supports "flat" (coordinate) and "fillable" (AcroForm) PDFs.

### `push_subscriptions`
Web push subscription endpoints per user.

### `cert_notification_log`
Tracks when certificate expiry push notifications were sent (prevents duplicates).

### `friendships`, `activity_events`
Social network tables. `activity_events` stores feed events with `actorUserId`, `eventType`, `entityType`, `metadata`.

---

## 5. MCA Compliance System

### Certifications (deck pathway)
| Code | Display Name | Key Requirements |
|---|---|---|
| NWR | Navigational Watch Rating | 60 onboard days |
| Yacht_Rating | Yacht Rating | 60 onboard days |
| OOW_Yacht_3000 | OOW Yacht <3000 GT | 365 total days, 250 actual sea, 36 months yacht service, 548 onboard |
| Chief_Mate_3000 | Chief Mate <3000 GT | 12 months yacht service post-OOW |
| Master_Yacht_500 | Master <500 GT | 12 months + 120 bridge watch days |
| Master_Yacht_3000 | Master <3000 GT | 12 months + 240 bridge watch days |

### Certifications (engineering pathway)
| Code | Display Name | Key Requirements |
|---|---|---|
| MEOL | Marine Engine Operator Licence | STCW + ENG1 |
| SV_EOOW | SV Engineer OOW | 365 engineering sea days |
| SV_Chief_Engineer_500 | SV Chief Engineer <500 GT | 365 eng sea days + 180 watchkeeping |
| SV_Chief_Engineer_3000 | SV Chief Engineer <3000 GT | 548 eng sea days + 365 watchkeeping |

### Sea day classification flags (from `mcaRules.ts`)
Each `seaDayType` maps to boolean flags controlling how it counts:
- `countsOnboardService` — counts toward total onboard service
- `countsActualSea` — counts as actual sea (vessel underway)
- `countsQualifyingSea` — counts toward qualifying sea service
- `excludedFromOow` — excluded from OOW calculation
- `isYardPeriod` — yard/refit time (90-day cap)
- `isStandby` — standby duty (14-day consecutive cap)
- `isBridgeWatch` — tracked for Master certificate requirement

### Compliance engine (`server/services/mcaComplianceEngine.ts`)
Reads all `sea_time_entries` for a user, applies the flags above, enforces caps, and produces a compliance summary per certification. Results cached in `mca_cert_progress`.

---

## 6. AIS Integration

### Providers
- **Datalastic** (primary): vessel search by name/IMO/MMSI, live position, historical tracks
- **NavAPI** (fallback): vessel search + historical tracks
- **FallbackProvider**: tries primary, falls back to secondary automatically
- Controlled by `AIS_API_KEY` (Datalastic) and `NAVAPI_API_KEY` (NavAPI) env vars

### Flow
1. User adds vessel (searches via VesselSearch component → Datalastic/NavAPI)
2. User triggers AIS import → `aisIngestion.ts` fetches historical tracks → stored in `ais_tracks`
3. `aisIntelligence.ts` classifies each track day → populates `sea_time_daily_breakdown`
4. `voyageDetection.ts` identifies voyages → stored in `voyages`
5. Background worker (`aisIngestWorker.ts`) runs every 6h (voyage detection) and 24h (AIS refresh)

### Validation
`aisWatchkeepingValidator.ts` cross-checks manual entries against AIS data and assigns a `validationStatus` and `aisValidationScore` (0–100).

---

## 7. Study / Gamification Module

### Architecture
- **Fully offline-capable**: IndexedDB (via idb) stores questions, progress, XP
- **Client-side only**: No server DB queries for study sessions; XP synced to `users.studyXp` via POST `/api/study/sync-xp`
- Study state keys are in `features/study/storage/studyKeys.ts`

### Worlds & Topics
`syllabusWorldsData.ts` defines the study tree:
- Worlds (e.g., "COLREGs", "Meteorology", "Stability") 
- Topics per world (e.g., "Lights & Shapes", "Sound Signals")
- Game modes per topic: Flashcards, Identify, Multiple Choice, Match Pairs, Categorize, Nav Lights Arc

### Question types (rendered by `QuestionRenderer.tsx`)
- `multiple_choice` — standard MCQ
- `multiple_select` — pick all correct answers
- `categorize` — drag items into categories
- `match_pairs` — match pairs of terms
- `nav_lights_recognition` — identify vessel from SVG diagram
- `nav_lights_arc` — answer arc/degrees question
- `buoyage_recognition` — identify buoy from SVG

### XP & Levels
- Earn XP per correct answer
- XP thresholds define levels
- Daily missions generated by `studyGamificationService.ts`
- Streak tracked in `users.studyStreak`

### Avatar system
Custom SVG bust-portrait avatars (`CartoonChibi.tsx`). Config stored in `AvatarConfig`:
```typescript
type AvatarConfig = {
  skinTone: 'light' | 'medium' | 'tan' | 'dark' | 'deep';
  hairStyle: 'short_cut' | 'rough_waves' | 'wind_swept' | 'executive';
  hairColor: 'black' | 'brown' | 'blonde' | 'red' | 'grey' | 'white';
  eyeStyle: 'round' | 'almond' | 'narrow' | 'wide';
  outfitStyle: 'sailor' | 'captain' | 'engineer' | 'deckhand' | 'formal';
  accessory: 'none' | 'sunglasses' | 'cap' | 'headset' | 'anchor_pin';
  frameStyle: 'default';
}
```

---

## 8. Key API Routes

All routes are in `server/routes.ts`. Auth required unless noted.

### Auth
- `POST /api/register`
- `POST /api/login`
- `POST /api/logout`
- `GET /api/user` — current session user

### Sea Time
- `GET /api/sea-time` — all entries for user (with vessel join)
- `POST /api/sea-time` — create entry
- `PUT /api/sea-time/:id` — update entry
- `DELETE /api/sea-time/:id`
- `GET /api/sea-time/breakdown-stats?vesselId=` — aggregated day type counts
- `GET /api/sea-time/vessel/:id/daily-breakdown` — per-day AIS breakdown
- `PATCH /api/sea-time/daily-breakdown` — confirm a day's classification
- `GET /api/sea-time/unconfirmed-count` — count of low-confidence days

### Vessels
- `GET /api/vessels` — user's vessels
- `POST /api/vessels` — add vessel
- `PUT /api/vessels/:id`
- `DELETE /api/vessels/:id`
- `GET /api/vessels/search?q=` — AIS vessel search
- `POST /api/vessels/:id/ingest-ais` — trigger AIS track fetch
- `GET /api/vessels/countries-seas` — aggregated port calls + seas sailed

### Certificates
- `GET /api/certificates`
- `POST /api/certificates` (with file upload)
- `PUT /api/certificates/:id`
- `DELETE /api/certificates/:id`

### MCA Compliance
- `GET /api/mca/compliance` — full compliance report
- `GET /api/mca/course-completions`
- `POST /api/mca/course-completions`
- `GET /api/mca/position-completions`
- `POST /api/mca/position-completions`
- `PUT /api/mca/position-completions/:id`

### Sea Service Documents
- `GET /api/sea-service-documents`
- `POST /api/sea-service-documents`
- `PUT /api/sea-service-documents/:id`
- `DELETE /api/sea-service-documents/:id`
- `POST /api/sea-service-documents/:id/generate` — generate .docx

### Study / Gamification
- `GET /api/study/progress` — XP, level, streak
- `POST /api/study/sync-xp` — sync client XP to server

### Profile
- `PUT /api/user/profile` — update profile fields
- `POST /api/user/profile-photo` — upload photo

### Social
- `GET /api/social/feed` — activity feed
- `GET /api/social/friends`
- `POST /api/social/friend-request`

### Calendar Blocks
- `GET /api/calendar-blocks`
- `POST /api/calendar-blocks`
- `DELETE /api/calendar-blocks/:id`

### Push Notifications
- `POST /api/push/subscribe`
- `DELETE /api/push/unsubscribe`

### Flashcards
- `GET /api/flashcard/decks`
- `GET /api/flashcard/decks/:id/cards`
- `GET /api/flashcard/progress`
- `POST /api/flashcard/progress`
- `PUT /api/flashcard/progress/:id`

---

## 9. Frontend Pages Summary

| Route | Page | Purpose |
|---|---|---|
| `/` | Dashboard | Sea time summary, MCA progress bars, cert alerts |
| `/sea-time` | SeaTime | Full logbook: vessel groups, expand to view entries, AIS import, daily breakdown |
| `/certificates` | Certificates | Upload + manage certificates, expiry status |
| `/sea-service-documents` | SeaServiceDocuments | List testimonial documents |
| `/sea-service-documents/new` | SeaServiceCreate | Create/edit MCA testimonial wizard |
| `/study` | StudyHomePage | Study hero, world grid, avatar |
| `/study/session/:topicId` | StudySessionPage | Active quiz |
| `/study/topic/:topicId` | StudyTopicPage | Topic detail + game modes |
| `/study/progress` | StudyProgressPage | XP history, badges |
| `/study/review` | StudyReviewPage | Spaced-repetition review queue |
| `/study/mock-exam` | StudyMockExamPage | Timed mock exam |
| `/study/oral-mock` | RealOralMockPage | Oral exam simulation |
| `/study/colregs` | ColregsBookIndexPage | COLREGs rule browser |
| `/study/syllabus` | SyllabusMapPage | Full OOW syllabus tree |
| `/profile` | Profile | User profile + avatar + settings |
| `/social` | Social | Crew activity feed + friend requests |
| `/import` | ImportSeaTime | Bulk Excel/CSV import |
| `/billing` | Billing | Subscription management (Stripe) |
| `/pricing` | Pricing | Plan comparison |
| `/onboarding` | Onboarding | Post-registration setup |
| `/auth` | Auth | Login + register |

---

## 10. Subscription Tiers

| Tier | Features |
|---|---|
| Starter | Basic sea time tracking, manual entries only |
| Professional | AIS import, compliance engine, certificate tracking |
| Career Pro | Document generation, social network, study module |

---

## 11. Environment Variables / Secrets

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `AIS_API_KEY` | Datalastic API key |
| `NAVAPI_API_KEY` | NavAPI key (fallback AIS) |
| `DATALASTIC_API_KEY` | Alias for Datalastic |
| `SESSION_SECRET` | Express session secret |
| `STRIPE_SECRET_KEY` | Stripe backend key |
| `VITE_STRIPE_PUBLIC_KEY` | Stripe frontend key |
| `VAPID_PUBLIC_KEY` | Web push public key |
| `VAPID_PRIVATE_KEY` | Web push private key |

---

## 12. Key Design Decisions

1. **Study module is fully client-side** — IndexedDB for offline support. Only XP is synced to server.
2. **AIS validation is advisory** — manual entries are always accepted; AIS adds a confidence score.
3. **Sea day types are immutable enums** — `SEA_DAY_TYPES` in schema.ts controls what can be stored.
4. **Drizzle ORM** — migrations via `npm run db:push`. Never change PK column types.
5. **shadcn/ui** — all UI primitives live in `client/src/components/ui/`. Don't edit them directly.
6. **Theme** — controlled by class on `<html>`: no class = light, `.dark` = dark, `.night` = red night mode.
7. **MCA rules are config, not DB** — `server/config/mcaRules.ts` is the source of truth for compliance rules.
8. **Auth is session-based** — Passport.js local strategy, sessions stored in PostgreSQL via connect-pg-simple.
9. **Vessel cards** — SeaTime page groups entries by vessel. Each card is expandable, showing stat tiles and per-entry table.
