# Architecture rules

- Works Field access is independent of general workspace membership and must use dedicated controlled RPCs; start online-first and do not attach Field capture to the existing update-capable offline queue, to preserve isolation and submitted-record immutability.

- Keep the neutral analysis Core in `src/components/processos/` immutable; new cross-cutting presentation features live in `src/modules/experience/` to isolate changes from domain logic.
- AppLayout owns authenticated page width and outer spacing; route pages own only their internal content spacing to avoid doubled gutters.
- Use PageHeader for operational page titles, breadcrumbs and actions; print reports retain their dedicated print layout.
- Render notifications through one Sonner host; the legacy useToast API delegates to the experience adapter so immutable Core callers remain compatible.
- Keep Works measurement UI and calculations in `src/modules/obras/measurements/`, use generated types and public workflow RPCs, and aggregate only accepted records within their contractual version; this preserves server authorisation and prevents mixing physical measurements with reported execution.