# F2: Code Quality & Security Review

**Reviewed by:** opcode  
**Date:** 2026-07-18  
**Plan:** `ui-i18n-mobile-remediation`  
**Scope:** All changed files since `177357e`

---

## 1. Lint & TypeScript Gates

| Gate | Result |
|------|--------|
| `pnpm lint` (max-warnings=0) | ✅ 0 warnings |
| `pnpm exec tsc --noEmit` | ✅ 0 errors |

**Result:** ✅ PASS

## 2. Hardcoded Vietnamese in Production Code

Grep for Vietnamese characters (à,á,ả,ã,ạ,ă,â,đ,ê,ô,ơ,ư) in changed `.tsx` files, excluding `t()` calls, `translate()`, `messages.`, and test files.

**Result:** ✅ None found — all UI strings use `t()` translation calls.

## 3. Hardcoded English Strings Not Wrapped in `t()`

Grep for common English words (loading, error, save, cancel, etc.) outside translation calls.

**Result:** ✅ All occurrences are in test data/harnesses — no production UI code has untranslated English strings.

## 4. `dangerouslySetInnerHTML` Audit

1 occurrence found — `app/layout.tsx` theme script injection:
```tsx
<script dangerouslySetInnerHTML={{ __html: `try{...}` }} />
```
- **Content:** Static string (no user input interpolation)
- **Purpose:** Load theme from localStorage before React hydrates
- **Risk:** None — no XSS vector

**Result:** ✅ SAFE

## 5. Image `alt` Attributes

Grep for `<img>` without `alt` in changed `.tsx` files.

**Result:** ✅ None found — no new image tags added without alt text.

## 6. Auth / Permission Broadening

Grep for authorization-related keywords (allow, permit, role, permission, adminOnly, etc.) in changed code.

**Result:** ✅ No auth/permission changes detected.

## 7. TypeScript `any` Escapes

Grep for `: any` type annotations in changed files.

**Result:** ✅ None found — all new code is properly typed.

## 8. Accessibility Review (LanguageSwitcher)

Checked: `aria-label` (trigger + menu), `aria-controls`, `aria-expanded`, `role="menu"`, `role="menuitemradio"`, `aria-checked`, `aria-hidden="true"` (icon), Escape key, click-outside, focus restoration, min 44px touch targets.

**Result:** ✅ Full ARIA compliance with keyboard + screen reader support.

## 9. Interpolation Safety

Checked for `dangerouslySetInnerHTML` with user input (XSS vector), `eval()`, or template injection in changed files.

**Result:** ✅ None found.

## Overall F2 Verdict

**✅ PASS — All quality and security checks clear.**

No code quality regressions, no security vulnerabilities, no accessibility regressions introduced.
