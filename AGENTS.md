# Architecture rules

- Run the typecheck script against both application and tooling tsconfigs in CI; the root config has no files and a plain noEmit check would not cover the application.
- Keep integrations absent from the connected generated schema non-operational, preserving their source as pending documentation; missing backend objects must not break unrelated supported workflows or be hidden with invented types.
- Keep the public sitemap limited to implemented public informational routes and omit lastmod without authoritative page-specific change dates; authentication and operational routes are not discoverability targets.

- Works Field access is independent of general workspace membership and must use dedicated controlled RPCs; start online-first and do not attach Field capture to the existing update-capable offline queue, to preserve isolation and submitted-record immutability.

- Keep the neutral analysis Core in `src/components/processos/` immutable; new cross-cutting presentation features live in `src/modules/experience/` to isolate changes from domain logic.
- AppLayout owns authenticated page width and outer spacing; route pages own only their internal content spacing to avoid doubled gutters.
- Use PageHeader for operational page titles, breadcrumbs and actions; print reports retain their dedicated print layout.
- Render notifications through one Sonner host; the legacy useToast API delegates to the experience adapter so immutable Core callers remain compatible.
- Keep Works measurement UI and calculations in `src/modules/obras/measurements/`, use generated types and public workflow RPCs, and aggregate only accepted records within their contractual version; this preserves server authorisation and prevents mixing physical measurements with reported execution.
- Module selection only changes preferences for already-active modules; Works activation uses the audited Global Admin RPC, preventing preference writes from granting access.
- Run module-activation SQL regressions with PGlite in memory and isolated fixtures; this exercises PostgreSQL roles and RLS without creating production users, data or Supabase branches.
- Track only the connected project's three public Vite Supabase values in the root `.env` so isolated builds retain their configuration; never add private credentials, and preserve build-time validation.