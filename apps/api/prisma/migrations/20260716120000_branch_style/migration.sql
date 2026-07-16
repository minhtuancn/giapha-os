-- Migration: Add color and icon columns to branches table
-- Phase B4: Branch Badges & Icons

-- Add color column (hex color string, nullable)
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "color" TEXT;

-- Add icon column (emoji or icon name string, nullable)
ALTER TABLE "branches" ADD COLUMN IF NOT EXISTS "icon" TEXT;
