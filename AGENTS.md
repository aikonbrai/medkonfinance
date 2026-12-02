<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Talvo app code lives in `src/talvo/` (ported SPA); screens use `src/talvo/router-compat.tsx` over TanStack Router — keeps imported pages unchanged.
- All data access goes through `/api/public/talvo/$fn` (handlers in `src/server/talvo/`), which verify the bearer session and workspace membership — frontend never queries tables directly.
- tsconfig strict index/optional flags are relaxed because the imported code was written without them.
- MEDKON sync arrives via `/api/public/medkon-sync` (bearer secret, constant-time); dedupe by unique (workspace_id, external_id) — external system retries safely.

## MEDKON integration
- MEDKON events are written only via the `medkon_ingest` SQL function (service_role only) — keeps transaction, balance and audit atomic and idempotent.
- Account balance source of truth is `talvo_accounts.balance`; MEDKON events change it only when `settled` + `posted` + uniquely resolved account (`balance_applied` guards double-apply).
- Contract details live in `docs/medkon-integration.md`; keep v1 payloads working.
