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

## CRM architecture
- Keep brand colors and typography centralized in src/styles.css; existing display-heading classes use the shared geometric font for consistency.
- Private CRM pages live under the managed client-only authentication layout; server functions independently validate bearer tokens so UI never substitutes for authorization.
- REST endpoints live under `/api/public/v1` and verify a hashed, revocable API key before owner-scoped access; no application request quota is enforced.
- Default spreadsheet lists and context are initialized by the signup database trigger, never by page reads, so deleted settings stay deleted.
- Browser-safe validation and spreadsheet calculations are shared by UI and REST handlers so partial updates and follow-up alerts follow the same rules.
- Each development is an independent workspace: leads, configuration, memberships and API keys are scoped by workspace ID, while owner/editor/viewer permissions are enforced by database policies and UI controls.
- Workspace removal uses an authenticated, owner-authorized transactional database function with exact-name confirmation; delete all workspace-scoped rows together to prevent orphaned data and valid API keys. Empty workspace lists render a creation screen and skip child data loads so deleting the last account remains usable.
- Real-estate inventory, brokers, pipelines, activities, proposals, goals and privacy records use separate workspace-scoped tables with RLS; shared validation and a whitelisted invoker RPC keep UI and REST writes consistent without replacing legacy lead fields.
- Database triggers enforce same-workspace relationships, loss reasons, round-robin assignment and append-only audits; signed event notices contain IDs only, with durable workflow delivery, two-minute atomic sending leases and hourly recovery. Keep signing secrets server-only and restrict destinations to approved automation hosts to prevent SSRF and competing deliveries.
- Property media uses authenticated Storage downloads with workspace/property paths, never reusable signed links, so every new download checks current membership; gather scoped file paths before authorized record deletion and remove objects afterward so cascading metadata deletion does not orphan media.
- Invitation activation derives the confirmed email from the authentication account record, never caller-supplied email claims, to prevent claiming someone else's workspace invitation.
- Invoker database triggers reserve proposal values, settled sales, completed visits and winning-stage changes for workspace owners, including direct, shared and nested writes, so reports cannot be inflated by editors; ordinary lead, task and non-winning pipeline edits remain available.
- Privacy review uses calendar-month inactivity thresholds without automatic erasure; confirmed owner-only erasure removes linked records and their personal audit snapshots, while exports paginate authorized workspace rows and never include credentials.
- Reassigning a lead's broker is owner-only (trigger) to protect broker reports.

- Lead option configuration lives in the columns manager: custom selection options belong to crm_lead_columns; legacy fields use embedded LeadListsPanel. Keep /listas redirecting into Leads for old links.

- Single-choice column values and options are validated by database triggers so API and direct writes obey the same rules; do not remove an option still used by a lead.
- Public API keys act only while their creator is still a workspace owner, because API writes use elevated access that skips owner-only database guards.

- Commercial reports and their CSV export cover leads, response time, visits and closings only; keep legacy proposals/goals available through the API and privacy export without loading them in insights, since their standalone screens were removed.
- The /agente Assistant is Comando-only (checked server-side via the owner plan with crm_account_plan) and calls the Lovable AI gateway from server code only. Its context is built in src/lib/assistant.server.ts from non-sensitive columns only: guide, workspace context, pipelines, aggregated lead counts, property catalog and pending-activity counts. Never add lead/broker names, contacts, histories, conversations, files, keys or payment data to it, and keep it read-only.

- Scope Agente Secreto branding to AuthScreen via .agente-secreto-login variables and /auth head metadata; preserve all authenticated CRM styles and the default CRM favicon. The login UI exposes delivered email/password credentials only; do not treat hidden signup UI as a server-side signup restriction.

- Account plans (recruta/agente/comando) live in crm_account_plans keyed by the workspace owner and are readable only by that user; plan changes are made by the platform admin or by verified Mercado Pago subscription confirmation, never directly by clients. Workspace, active-lead and user limits are enforced by an insert trigger raising `PLAN_LIMIT:<resource>:<n>`, translated by `planLimitMessage` in src/lib/plans.ts, so UI and API share the same rules. Feature gates (reports, AI) are UI-level via PlanGate.

- Reports check the owner plan server-side (PlanGate is UI only); non-owners can't pick lead brokers or advance proposals past Rascunho.

- Card billing uses Mercado Pago through its linked server-only connector; prices come from PLAN_PRICES_BRL. Owner-only checkout stores stable attempt keys; only the service-role transactional crm_apply_subscription RPC grants access after provider ID, reference, amount, currency and period validation. One open subscription per account prevents duplicate billing; cancellation keeps paid access and never overwrites unrelated manual grants.
- Billing recovery runs as an hourly App Workflow, not a cron route or browser timer; webhook and return confirmation share the same verification helper, with guarded writes so repeat notifications cannot reauthorize a cancelled subscription.
- Branding (company name, hex colors, small data-URL logo, whitelisted Google font) lives on crm_workspaces with DB checks; owners see onboarding until branding_completed, colors go on the document root via brandCssVars so portals match.
- Plan usage counts all stored leads and members by email; owner-only. Webhook needs valid x-signature and syncs only stored preapprovals.
- Profiles live in own-row-only crm_profiles; /perfil embeds BrandingOnboarding read-only for non-owners.
- Visual language (Dec 2026): keep brand colors untouched. Pages open with the workspace name as a quiet `.crm-kicker` line (sentence case, no uppercase eyebrows) and a sentence-case h1; numbers use `.crm-num` (tabular figures) instead of monospace; summary metrics are one ruled strip, not grids of identical cards; lists use dividers instead of boxed rows; the sidebar is grouped (Vendas, Acompanhamento, Conta, Administração) with `.crm-nav-link` and a bronze bar on the active item. Alert values stay stored in uppercase and are shown via `alertLabel`.
- Privacy/LGPD: the policy text lives in `src/lib/privacy-policy.ts` (public page `/politica-de-privacidade`). Acceptance is stored in Supabase auth user metadata (`privacy_policy_version`, `privacy_policy_accepted_at`), set at signup and via `PrivacyConsentGate` in the authenticated layout. Bump `PRIVACY_POLICY_VERSION` whenever the policy changes so every user accepts again.
