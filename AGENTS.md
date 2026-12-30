# Working on Blockframe

Blockframe is a film discovery and rating site for Minecraft machinima. The owner is not a programmer: explain changes in plain language and keep them small.

## Rules

- **Never edit a migration that has been run.** Add a new file in `supabase/migrations`, named `YYYYMMDDHHMMSS_description.sql`.
- **Never delete or overwrite data** without saying so plainly and suggesting a backup first.
- **Rules belong in the database.** Validation in the browser is only for convenience. Every new table needs Row Level Security, policies and explicit `grant` statements, because Supabase doesn't expose new tables automatically.
- **Functions in SQL** need `set search_path = ''`, and `revoke execute ... from public, anon, authenticated` before granting to the roles that need them. Admin functions start with `perform private.require_admin();`.
- **Visitors have no accounts.** Submitting or rating gives the browser an anonymous Supabase user through `asVisitor()` in `src/lib/visitor.ts`. Don't add sign-up, public profiles or anything that needs a visitor's email. The administrator is the only person who logs in.
- **`createAdminClient()` skips all permissions.** Only use it for storing posters and deleting visitors, after checking who is asking.
- **Every rating has a name**, typed by the visitor, and may have a review. Names aren't verified, so only the administrator's ratings get the "Admin" label. Show ratings through `project_ratings()`, never by opening up the `ratings` table, because that would reveal which ratings came from the same person.
- **Never expose `SUPABASE_SECRET_KEY`.** Don't give it a `NEXT_PUBLIC_` name, log it or import `src/lib/supabase/admin.ts` in a client component.
- **Never add sample projects or fake ratings.**
- **Out of scope unless the owner asks:** followers, comments or replies to reviews, messaging, groups, activity feeds, subscriptions and payments.

## Conventions

- Pages are server components. Add `"use client"` only for interaction.
- Read data through `src/lib/data.ts`. Change data through `src/actions`.
- Scores are stored as 1 to 10 half stars. Use `toStars()` to show them.
- Database errors with code `P0001` hold a message written for users. Show those. Log anything else and show a general message.
- `searchKey()` in `src/lib/validation.ts` must match `private.title_key()` in SQL.
- Use the color names in `src/app/globals.css`, not new hex values. Square corners, condensed `billing` type for headings, one purple accent. No Minecraft textures or pixel fonts.
- Every control needs a label, a visible focus outline and a touch target of about 44 pixels.

## Before you finish

Run `npm run typecheck`, `npm run lint` and `npm run build`. Check the page at phone and desktop widths.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
