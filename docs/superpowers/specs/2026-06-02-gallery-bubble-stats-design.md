# Gallery, Bubble Tree & Stats Upgrade — Design Spec

## Overview

Three independent feature upgrades ported from reference repo `homielab/giapha-os`:
1. **Photo Gallery** (Phòng trưng bày) — central album for family photos stored in MinIO S3
2. **Bubble Map Tree** — D3 force-directed graph as 4th family tree view mode
3. **Stats Upgrade** — zodiac & Chinese zodiac charts in FamilyStats

## Architecture

### 1. Photo Gallery

```
Database: gallery_items table
Storage:  MinIO bucket "gallery" (S3-compatible, already running)
Schema:   docs/migrations/v2.4.0-gallery.sql
API:      app/api/v1/gallery/ route (CRUD)
UI:       app/dashboard/gallery/page.tsx
Components:
  ├── GalleryGrid.tsx       — Masonry grid with lightbox
  ├── GalleryUpload.tsx     — Drag-and-drop upload modal
  └── GalleryLightbox.tsx   — Fullscreen viewer
```

**Tables:**
```sql
CREATE TABLE gallery_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  uploaded_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255),
  description TEXT,
  filename VARCHAR(255) NOT NULL,
  storage_path TEXT NOT NULL,
  mime_type VARCHAR(50),
  file_size INTEGER,
  width INTEGER,
  height INTEGER,
  event_date DATE,
  tags TEXT[],
  is_public BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

**Storage:** MinIO bucket `gallery`, path `{family_id}/{uuid}-{filename}`. Reuse `lib/storage/minio.ts`.

### 2. Bubble Map Tree

```
Components:
  ├── BubbleMapTree.tsx     — D3 force simulation container
  └── BubbleMapNode.tsx     — Individual bubble node (pill shape)

Modify:
  ├── components/ViewToggle.tsx     — Add "bubble" tab
  └── components/DashboardViews.tsx — Add "bubble" case
```

**D3 setup:** `forceSimulation` with `forceCenter`, `forceCollide`, `forceLink`. Zoom via `d3.zoom()`. Each node is a rounded rect (pill) with avatar, name, lifespan, spouse.

### 3. Stats Upgrade

```
Modify: components/FamilyStats.tsx
```

Add 2 new chart sections using existing `getZodiacSign()` and `getZodiacAnimal()` from `utils/dateHelpers.ts`. Horizontal bar charts with emoji/icons per zodiac/animal.

## Implementation Plan

Plan saved to separate file, executed via subagent-driven-development.
