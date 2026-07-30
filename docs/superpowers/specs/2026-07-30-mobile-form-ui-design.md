# Sub-project A: Mobile Form/UI Polish

Date: 2026-07-30
Status: Approved

## Goal
Mobile-first polish for member form, dashboard, member detail, and member list. Works well on phones (<768px) with thumb-friendly controls.

## Scope
- `components/MemberForm.tsx` (~700 lines)
- `app/dashboard/page.tsx` (dashboard home)
- `app/dashboard/members/page.tsx` (list)
- `app/dashboard/members/[id]/page.tsx` (detail)
- New: `hooks/useMediaQuery.ts` (shared breakpoint hook)

## Design Decisions

### Touch targets
- All interactive elements ≥44px height (Apple HIG, WCAG 2.5.5)
- Apply via Tailwind: `min-h-11` (or `min-h-12` for primary actions)
- Audit existing buttons; bump icon-only ones from `size-4` to `size-5` or wrap in 44px button

### Form layout
- Sticky bottom action bar (Save/Cancel) on mobile — always reachable by thumb
- Field groups collapsible on mobile via accordion (Biography, Privacy, Contact, Events) — desktop always expanded
- Stack fields vertically on mobile, horizontal grid ≥md

### Validation
- on-blur + on-submit (avoid error spam while typing)
- Inline error below field (not toast)
- Required-field indicator: red asterisk `*` not label color change

### Date picker
- Replace inline calendar with bottom-sheet modal on mobile
- Reuse `@radix-ui/react-dialog` if already present, else HTML5 `<input type="date">`

### Member list
- Card view on mobile (1 col), table view ≥md
- Search bar sticky top
- Avatar + name + relationship + dob inline; tap → detail

### Member detail
- Tabs (Overview/Relationships/Timeline/Photos) become horizontal scroll on mobile
- RelationshipManager stays as-is (already responsive)

## Trade-offs Considered
- Bottom vs top action bar: bottom chosen (thumb zone, form is long)
- Inline vs on-blur validation: on-blur chosen (less noisy)
- Accordion vs always-expanded: accordion chosen (sections >5 fields)

## Files to Touch
- components/MemberForm.tsx
- components/MemberListCard.tsx (new)
- app/dashboard/members/page.tsx
- app/dashboard/members/[id]/page.tsx
- app/dashboard/page.tsx
- hooks/useMediaQuery.ts (new)

## Verification
- Manual test on iPhone SE viewport (375×667) and Pixel (412×915)
- Playwright responsive tests (already exist)
- Lighthouse mobile score unchanged or improved
