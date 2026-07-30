# Sub-project D: Vietnam Admin Divisions v2 (Post-2025 Merger)

Date: 2026-07-30
Status: Approved

## Background
After Vietnam's administrative merger (effective 2025-07-01):
- 34 provinces/cities (down from 63)
- ~3,300 communes/wards (down from ~10,000)
- District level abolished (communes/wards report directly to provinces)

## Goal
Update schema, data, API, and UI to reflect new admin divisions.

## Scope
- Schema: drop `Commune`, add `Ward`
- Seed: 34 provinces + ~3,300 wards via 3rd-party npm package
- API: `wards` endpoint replaces `communes`
- Frontend: LocationPicker + map layer updated
- Migration: wipe old `commune_id` data on persons (per user choice)

## Schema changes

### prisma/schema.prisma

```prisma
model Province {
  id     Int       @id @db.SmallInt
  name   String
  code   String    @unique
  region String?   // "north" | "central" | "south"
  wards  Ward[]
  birthPersons     Person[] @relation("PersonBirthProvince")
  residencePersons Person[] @relation("PersonResidenceProvince")
  @@map("provinces")
}

model Ward {
  id         Int       @id
  provinceId Int       @map("province_id") @db.SmallInt
  name       String
  code       String
  type       String    // "xa" | "phuong" | "thi_tran" | "dac_khu"
  province   Province  @relation(fields: [provinceId], references: [id], onDelete: Cascade)
  birthPersons     Person[] @relation("PersonBirthWard")
  residencePersons Person[] @relation("PersonResidenceWard")
  @@index([provinceId])
  @@map("wards")
}

model Person {
  // ... existing fields
  birthProvinceId Int? @map("birth_province_id") @db.SmallInt
  birthProvince   Province? @relation("PersonBirthProvince", fields: [birthProvinceId], references: [id])
  birthWardId     Int? @map("birth_ward_id")
  birthWard       Ward? @relation("PersonBirthWard", fields: [birthWardId], references: [id])

  residenceProvinceId Int? @map("residence_province_id") @db.SmallInt
  residenceProvince   Province? @relation("PersonResidenceProvince", fields: [residenceProvinceId], references: [id])
  residenceWardId     Int? @map("residence_ward_id")
  residenceWard       Ward? @relation("PersonResidenceWard", fields: [residenceWardId], references: [id])

  // DROP: birthCommuneId, birthCommune, residenceCommuneId, residenceCommune
}
```

## 3rd-party package

Search npm for `vn-local-governments`, `vn-wards`, `vn-admin-divisions`. Check:
- Last publish date (must be after 2025-07)
- Total ward count (must include ~3,300 entries)
- Maintained by reputable source (gov.vn, opensource community)

Fallback: scrape from data.gov.vn official source, commit to repo as static JSON.

Decision: research during implementation. Pick the most maintained.

## API changes

### Drop
- `app/api/v1/communes/route.ts`

### Add
- `app/api/v1/wards/route.ts` — GET ?province_id=
- `app/api/v1/wards/[id]/route.ts` — GET single (optional)

### Update
- `components/LocationPicker.tsx` — endpoint `/api/v1/communes` → `/api/v1/wards`, label "Xã/Phường"
- `components/FamilyDistributionMap.tsx` — verify GeoJSON layer covers 34 new provinces

## Frontend changes

### LocationPicker
- Level 1: Tỉnh / Thành phố (unchanged)
- Level 2: Phường / Xã (was "Phường/Xã/Thị trấn" — keep `type` field for sorting)
- i18n key rename: `communes` → `wards`

### Map
- Need GeoJSON for 34 new province boundaries. Check existing GeoJSON source (data.gov.vn has updated).
- Map may break visually until GeoJSON updated.

## Migration

### Local
1. Drop foreign keys on person.commune_id
2. Drop communes table
3. Add wards table + FKs
4. Seed provinces + wards from package
5. (Persons.commune_id data already wiped per user choice)

### Production
- Same steps applied manually via SSH + psql (Coolify Postgres)
- Backup before migration: `pg_dump`

## Trade-offs

- **Schema rename**: breaking change but acceptable (wipe old data)
- **3rd-party package**: risk if stale — fallback to scrape
- **GeoJSON**: may need separate update for map layer
- **i18n**: 3 locales × ~10 keys to update

## Files to Touch

### Schema + migrations
- prisma/schema.prisma
- apps/api/prisma/migrations/20260730_vn_admin_divisions_v2/migration.sql (new)
- prisma/seed.ts (update)
- scripts/seed-wards.ts (new — separate script for 3rd-party data)

### API
- app/api/v1/communes/route.ts (delete)
- app/api/v1/wards/route.ts (new)

### Frontend
- components/LocationPicker.tsx
- components/FamilyDistributionMap.tsx
- components/PersonForm.tsx (if references commune_id)

### i18n
- messages/{vi,en,zh}.json

### Tests
- __tests__/api/v1/communes.test.ts (delete)
- __tests__/api/v1/wards.test.ts (new)

## Verification
- Seed runs: 34 provinces, ~3,300 wards loaded
- API: GET /api/v1/wards?province_id=1 returns wards in correct province
- LocationPicker: cascading dropdown works on mobile + desktop
- Map: shows 34 new provinces (if GeoJSON updated)
- Person form: birth ward + residence ward save correctly
