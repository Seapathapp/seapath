-- Migration: Add MCA-specific fields to sea_service_documents
-- Task #128: Sea Service Documents — Official Format & Auto-fill
-- These columns support the MCA Appendix 1B template fields and
-- must be applied to any environment where the schema is deployed.

ALTER TABLE sea_service_documents
  ADD COLUMN IF NOT EXISTS area_of_operation text,
  ADD COLUMN IF NOT EXISTS watchkeeping_hours_per_day real,
  ADD COLUMN IF NOT EXISTS voyage_type text,
  ADD COLUMN IF NOT EXISTS doubled_watch_periods text,
  ADD COLUMN IF NOT EXISTS refit_period_from date,
  ADD COLUMN IF NOT EXISTS refit_period_to date,
  ADD COLUMN IF NOT EXISTS conduct_report text,
  ADD COLUMN IF NOT EXISTS experience_report text,
  ADD COLUMN IF NOT EXISTS behaviour_report text;
