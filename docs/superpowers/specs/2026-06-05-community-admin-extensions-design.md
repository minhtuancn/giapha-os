# Community Hub & Admin Detail Extensions — Design Spec

**Goal:** Implement a Community Hub for inter-family connections and detailed admin management views (Subscriptions, Reminders) with interactive update actions.

**Design:**
- **Community Hub:** Public/Private families browse via responsive Grid Cards. Supports "Kết nối" (Connection request).
- **Admin Details:** Detail views for Subscriptions and Reminder Logs, featuring direct action buttons (Update Plan, Retry Send).
- **Interactions:** Standardized `DetailHeader` actions using the new `DetailComponents` library.

**Architecture:**
- Hub: Server-side fetching from `family_public_profiles` + connection status logic.
- Admin Details: Server Components with actions defined in `actions.ts` files for data mutations.

**Tech Stack:** Next.js 16, React 19, Prisma, Tailwind CSS 4.
---
