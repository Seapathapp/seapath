# SeaPath - Yacht Crew Sea Time Tracker

## Overview
SeaPath is a full-stack web application designed for yacht crew members to track their sea time, manage their maritime careers, and generate MCA sea service testimonials. It features interactive voyage mapping, vessel search, and a tiered subscription model. The platform uses AIS data for sea time validation confidence while also allowing manual entries. Its vision is to streamline maritime career management for yacht crew, offering a robust and intuitive tool for compliance and professional development, ultimately aiming to be the leading digital tool for yacht crew career management and MCA certification.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### UI/UX Decisions
- **Framework**: React 18 with TypeScript.
- **Styling**: Tailwind CSS with shadcn/ui and Radix UI for a modern, responsive design.
- **Themes**: Supports light, dark, and a red night mode.
- **Mobile-First Layout**: Responsive design with bottom tab bar navigation and safe area inset support.
- **Interactive Mapping**: MapLibre GL JS for voyage mapping with vector tiles, destination markers, and TravelBoast-style voyage replay animation, including nautical filters and theme-aware styling.
- **Animations**: Framer Motion for smooth UI transitions.
- **Charts**: Recharts for data visualization.

### Technical Implementations
- **Frontend**: React 18, TypeScript, Wouter for routing, TanStack Query for state management.
- **Backend**: Node.js with Express 5, TypeScript.
- **Authentication**: Passport.js with a local strategy and session-based authentication backed by PostgreSQL.
- **API Design**: RESTful endpoints with Zod validation.
- **Data Storage**: PostgreSQL database managed with Drizzle ORM.
- **MCA Compliance & AIS Intelligence**:
    - Configurable rules for various MCA pathways and certification thresholds.
    - Sea time entries classified using AIS speed data and vessel flags.
    - Compliance engine tracks progress towards MCA certifications.
    - AIS Validator provides confidence scores for sea time entries.
    - Generates MSN 1858 formatted Word documents.
    - AIS Intelligence Engine uses Datalastic (primary) and NavAPI (fallback) for track ingestion, auto-population of entries, and voyage detection.
    - Bulk Import Engine handles Excel/CSV files for historical data, with intelligent parsing and AI-powered classification.
    - Dynamic Progress Tracking on the dashboard with pathway-based next steps and alerts for certifications and AIS mismatches.
- **Gamified Study System**: Features XP/level progression, daily missions, and various game modes for OOW certification study. Includes a Real Oral Mock Mode, a COLREGs Book reference, and a "Make Your Own Test" builder (`/study/custom`) for picking topics, question count, and type filter.
- **Custom SVG Avatar System**: Allows users to create custom SVG bust-portrait avatars with various styles.
- **OOW Syllabus Alignment**: Study system structured around the MCA OOW Yachts <3000 GT oral examination syllabus, with specific worlds and topics.
- **Nav Lights Study Modes**: Visual Recognition and Arc/Degrees modes for COLREGs navigation lights, rendered using SVG diagrams.

### Feature Specifications
- **Tiered Subscription System**: Starter, Professional, and Career Pro tiers.
- **Career Pathways**: Supports MCA-aligned career progression for Deck and Engineering.
- **Position Completion System**: Tracks completed positions and enforces dependencies.
- **Certificate Management**: Tracks uploaded certificates with expiry status and alerts.
- **Sea Time Entry**: Manual entry, AIS imported data, and historic uploads.
- **Anchor Days**: Classification for at-anchor periods.
- **Distance Tracking**: Records nautical miles for entries and aggregate statistics.
- **Calendar Blocking**: Blocks periods for yard, leave, or laid-up status.
- **Push Notifications**: PWA service worker for unverified sea time alerts.
- **Sea Service Document Generator**: Full CRUD and .docx export for MCA, PYA, and Nautilus testimonials.
- **MCA Progress Hero Strip**: Compact MCA progress summary embedded at the bottom of the profile hero card, showing qualifying sea days vs. target, slim progress bar, and eligibility status. Component: `client/src/components/mca/MCAProgressHeroStrip.tsx`.
- **Public Profile View**: Read-only public profile page at `/profile/:userId` showing only the hero card and MCA summary. Backend endpoint: `GET /api/users/:userId/public`. Links wired from Social/Crew leaderboard, search results, pending requests, and vessels-in-common cards.

## External Dependencies

### Database
- **PostgreSQL**
- **Drizzle ORM**

### Third-Party Services
- **Stripe**: (For subscription billing)
- **Datalastic AIS API**: Primary AIS provider for vessel particulars, live position, historical track retrieval, and vessel name search.
- **NavAPI**: Secondary/fallback AIS provider for vessel search and historical tracks.

### Key npm Packages
- **@tanstack/react-query**
- **drizzle-orm / drizzle-zod**
- **express-session / connect-pg-simple**
- **passport / passport-local**
- **maplibre-gl**
- **recharts**
- **framer-motion**
- **date-fns**
- **zod**
- **docx**
- **web-push**
- **multer**
- **xlsx**