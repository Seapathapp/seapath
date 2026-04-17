-- Migration: Add Stripe subscription fields to users table
-- Task #185: Full Stripe subscription system — payments, annual billing, invoices + iOS compliance
-- Adds fields needed for Stripe-backed subscriptions and Apple IAP tracking.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS subscription_status text,
  ADD COLUMN IF NOT EXISTS subscription_provider text,
  ADD COLUMN IF NOT EXISTS stripe_customer_id text,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id text,
  ADD COLUMN IF NOT EXISTS subscription_interval text,
  ADD COLUMN IF NOT EXISTS subscription_expires_at timestamp;
