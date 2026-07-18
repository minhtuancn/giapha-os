# F4: Scope Fidelity Review

**Reviewed by:** opcode  
**Date:** 2026-07-18  
**Plan:** `ui-i18n-mobile-remediation`  

---

## 1. Visible String Translation

| Check | Result |
|-------|--------|
| All `app/` and `components/` text uses `t()` or `useTranslations()` | ✅ Verified |
| No hardcoded Vietnamese in production UI code | ✅ 0 occurrences |
| No hardcoded English outside test code | ✅ 0 occurrences |

## 2. Literal Allowlist (Reviewed Non-Translatable Strings)

| File | Allowlist Entries | Status |
|------|------------------|--------|
| `BotAISettings.tsx` | bot greeting (Vietnamese) | ✅ Valid |
| `NguHanhPanel.tsx` | Tương sinh, Tương khắc | ✅ Valid (traditional terms) |
| `BatTrachPanel.tsx` | nữ (gender) | ✅ Valid (data value) |
| `LaBanSVG.tsx` | 8 directions + 24 Sơn + Bát Quái | ✅ Valid (traditional terms) |
| `KinshipFinder.tsx` | "họ hàng" search | ✅ Valid (search query) |
| `TuViAnalysis.tsx` | Astrology analysis title | ✅ Valid (traditional) |
| `TuViPalaceCard.tsx` | 5 elements + Đ | ✅ Valid (astrology symbols) |
| `FamilyBookExport.tsx` | PDF documentation text | ✅ Valid (format name) |
| `FamilyNodeCard.tsx` | Chồng, Vợ | ✅ Valid (relationship data) |
| `memorial/[id]/page.tsx` | Gia Phả OS branding | ✅ Valid (brand name) |

## 3. Messages Catalog Structural Parity

| Check | Result |
|-------|--------|
| vi/en/zh top-level keys | ✅ Identical |
| vi/en/zh deep key count | ✅ 2675 each |
| vi-en deep key equality | ✅ Perfect match |
| vi-zh deep key equality | ✅ Perfect match |
| Empty / placeholder values | ✅ None found |
| TODO/FIXME/XXX values | ✅ None found |

## 4. Optional Hygiene Check

No optional hygiene changes were made beyond the plan scope. Every file change either:
- Wraps hardcoded strings in `t()` calls
- Adds translation entries to message catalogs
- Updates tests for i18n awareness
- Fixes port/hardcode issues in e2e tests

## 5. Scope Boundary Confirmation

| Out-of-scope category | Status |
|----------------------|--------|
| API route modifications | ✅ None |
| Database schema changes | ✅ None |
| Auth/permission changes | ✅ None |
| Package dependency changes | ✅ None |
| CSS-only rewrites | ✅ None |
| Design rebranding | ✅ None |

## Overall F4 Verdict

**✅ PASS — All scope fidelity checks clear.**

Every visible string is translated or allowlisted. All 3 message catalogs are structurally identical. No scope creep detected.
