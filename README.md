# Blockframe

**Discover. Watch. Rate.** A place to find, submit and rate Minecraft machinima.

Built with Next.js, TypeScript and Tailwind CSS. Supabase stores the data and posters. Visitors don't need an account, and only the administrator logs in. Vercel hosts the site.

## Guides

- **[docs/SETUP.md](docs/SETUP.md)**: put the site online, step by step. No coding experience needed.
- **[docs/UPDATING.md](docs/UPDATING.md)**: make changes later with an AI coding assistant, and keep your data safe.
- **[AGENTS.md](AGENTS.md)**: rules that AI assistants should follow in this project.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20.9 or newer and a Supabase project (steps 1 and 2 of the setup guide).

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # open http://localhost:3000
```

Before you publish a change:

```bash
npm run typecheck && npm run lint && npm run build
```

## Where things are

| Folder | What's in it |
| --- | --- |
| `src/app` | The pages. Each folder is a web address, so `src/app/submit` is `/submit`. |
| `src/components` | Pieces shared between pages, such as the poster wall and the star rating. |
| `src/actions` | What happens when someone submits, rates or uses an admin button. |
| `src/lib` | Database queries, validation and poster processing. |
| `src/app/globals.css` | The colors, font and button styles. |
| `supabase/migrations` | The database: tables, permissions, limits and duplicate rules. |

## How the rules are enforced

The important rules live in the database, so they hold even if someone skips the website and calls the API directly.

| Rule | Where |
| --- | --- |
| One rating per browser per project, and at most 5 a day per project from one internet connection | The `ratings` primary key and `private.before_rating_write()` |
| Visitors can only change their own ratings and submissions | Row Level Security policies |
| Admin-only actions | Checked in the page, the server action and the database |
| No duplicate links, or the same title in the same year | Unique indexes on `projects` |
| Submission limits: 5 an hour per browser, 10 an hour and 20 a day per internet connection (admins have no limit) | `private.check_submission_rate()` |
| Rating limit: 60 changes in 5 minutes | `private.before_rating_write()` |
| Every rating has a name, and reviews are at most 2,000 characters | Checks on `ratings` and `private.before_rating_write()` |
| Blocked visitors stay out, even with new cookies | `private.can_write()` |
| Posters are real images | The server opens, crops and re-saves each one. Nobody else can upload. |
