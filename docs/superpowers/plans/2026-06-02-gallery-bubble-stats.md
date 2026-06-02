# Gallery, Bubble Tree & Stats — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add Photo Gallery (MinIO storage + masonry grid), Bubble Map Tree (D3 force view), and zodiac stats to FamilyStats.

**Architecture:** 3 independent modules. Gallery needs DB migration + storage + UI. Bubble Tree needs D3 component + toggle integration. Stats needs modification to FamilyStats.tsx.

**Tech Stack:** TypeScript, Next.js 16, D3.js v7, MinIO S3, PostgreSQL, Tailwind CSS.

---

### Task 1: Gallery — DB migration + Prisma model

**Files:**
- Create: `docs/migrations/v2.4.0-gallery.sql`
- Modify: `apps/api/prisma/schema.prisma`

Create the gallery_items table:

```sql
CREATE TABLE IF NOT EXISTS gallery_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE,
  uploaded_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(255) DEFAULT '',
  description TEXT DEFAULT '',
  filename VARCHAR(255) NOT NULL,
  storage_path TEXT NOT NULL,
  mime_type VARCHAR(50) DEFAULT 'image/jpeg',
  file_size INTEGER DEFAULT 0,
  width INTEGER DEFAULT 0,
  height INTEGER DEFAULT 0,
  event_date DATE,
  tags TEXT[] DEFAULT '{}',
  is_public BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_gallery_family ON gallery_items(family_id);
CREATE INDEX IF NOT EXISTS idx_gallery_tags ON gallery_items USING GIN(tags);
```

Add to Prisma schema:

```prisma
model GalleryItem {
  id          String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  familyId    String    @map("family_id") @db.Uuid
  uploadedBy  String    @map("uploaded_by") @db.Uuid
  title       String    @default("")
  description String    @default("")
  filename    String
  storagePath String    @map("storage_path")
  mimeType    String    @default("image/jpeg") @map("mime_type")
  fileSize    Int       @default(0) @map("file_size")
  width       Int       @default(0)
  height      Int       @default(0)
  eventDate   DateTime? @map("event_date") @db.Date
  tags        String[]  @default([])
  isPublic    Boolean   @default(false) @map("is_public")
  createdAt   DateTime  @default(now()) @map("created_at") @db.Timestamptz
  updatedAt   DateTime  @updatedAt @map("updated_at") @db.Timestamptz

  @@index([familyId])
  @@map("gallery_items")
}
```

Commit: "feat(gallery): add gallery_items table and migration"

---

### Task 2: Gallery — Types + API route

**Files:**
- Modify: `types/index.ts` (add GalleryItem interface)
- Create: `app/api/v1/gallery/route.ts`
- Create: `app/api/v1/gallery/[id]/route.ts`

Types:
```typescript
export interface GalleryItem {
  id: string
  family_id: string
  uploaded_by: string
  title: string
  description: string
  filename: string
  storage_path: string
  mime_type: string
  file_size: number
  width: number
  height: number
  event_date: string | null
  tags: string[]
  is_public: boolean
  created_at: string
  updated_at: string
}
```

API routes: CRUD using `getDb()` adapter. List by family_id, upload creates MinIO path + DB row. Delete removes from both.

Commit: "feat(gallery): add API routes"

---

### Task 3: Gallery — UI Components

**Files:**
- Create: `components/gallery/GalleryGrid.tsx`
- Create: `components/gallery/GalleryUpload.tsx`
- Create: `components/gallery/GalleryLightbox.tsx`
- Create: `app/dashboard/gallery/page.tsx`
- Modify: `components/HeaderMenu.tsx` (add nav link)

Key components:
- GalleryGrid: masonry layout with CSS columns, lazy load images
- GalleryUpload: modal with drag-drop area, file preview, metadata form (title, tags, event date)
- GalleryLightbox: full-screen overlay, prev/next navigation, download, delete button

Dashboard page: authenticated, fetches by family_id, shows grid + upload button.

Commit: "feat(gallery): add UI components and page"

---

### Task 4: Gallery — MinIO storage integration

**Files:**
- Create: `app/api/v1/gallery/upload/route.ts` (or extend existing route)
- Ensure MinIO bucket "gallery" is auto-created (check `lib/storage/minio.ts`)

The upload route should: receive FormData (file + metadata), generate path `{familyId}/{uuid}-{filename}`, upload to MinIO, insert DB record, return the gallery item.

Commit: "feat(gallery): add MinIO storage upload"

---

### Task 5: Bubble Map Tree — Component

**Files:**
- Create: `components/BubbleMapTree.tsx`
- Create: `components/BubbleMapNode.tsx`
- Modify: `components/ViewToggle.tsx`
- Modify: `components/DashboardViews.tsx`

Port from reference repo's `BubbleMapTree.tsx` (D3 force simulation). The component renders an SVG with force-directed graph. Each node is a pill-shaped rect with name, lifespan, spouse. Zoom and pan via d3.zoom().

Update ViewToggle to show 4 tabs (list, tree, mindmap, bubble).
Update DashboardViews to render BubbleMapTree when mode is "bubble".

Commit: "feat: add Bubble Map Tree view"

---

### Task 6: Stats — Zodiac & Chinese Zodiac

**Files:**
- Modify: `components/FamilyStats.tsx`

Add 2 new stat sections between existing charts:
1. Zodiac Signs: Count members per western zodiac sign (horizontal bar chart)
2. Chinese Zodiac: Count members per animal sign (horizontal bar chart)

Reuse existing `getZodiacSign(birthDate)` and `getZodiacAnimal(year)` from `utils/dateHelpers.ts`.

Commit: "feat(stats): add zodiac and Chinese zodiac charts"

---

### Task 7: Verify build + lint

Run `pnpm lint && pnpm jest` → 0 errors, all tests pass. Rebuild Docker.
