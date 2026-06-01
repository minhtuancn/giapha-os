# @giapha-os/web — Deprecated

This package has been consolidated into the root monorepo.
All source code now lives in the root `app/`, `components/`, and `utils/` directories.

**Reason:** The root Next.js app serves as the single source of truth. The `apps/web`
mirror was a duplicate that diverged over time and could not be deployed independently.

**Migration:** Update imports from `@giapha-os/web/*` to `@/*` (root path alias).
