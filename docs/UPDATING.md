# Change Blockframe later

## Will an update delete my data?

No. The website's code and its data live in different places. Projects, ratings and posters are in Supabase. Updating the site only replaces the code on Vercel.

The one thing that can affect data is a **database change**, meaning SQL that you run in Supabase. See below before you run any.

## Make a change with an AI assistant

Tools such as Claude Code, Cursor or GitHub Copilot can open the whole project and edit it for you.

1. Open the project folder in the tool.
2. Describe one change at a time, and say what should stay the same. For example:

   > Read AGENTS.md first. Add a "Random project" link next to the sort options on the home page. It should open a random project. Don't change the database or anything else.

3. Ask it to run `npm run typecheck`, `npm run lint` and `npm run build`, and to fix any errors.
4. Run `npm run dev` and try the change at `http://localhost:3000`.
5. In GitHub Desktop, write a short summary, choose **Commit**, then **Push**. If you upload files in your browser instead, remember that uploading doesn't remove old files, so delete those on GitHub yourself.
6. Vercel puts the new version online by itself, usually within a couple of minutes.

Never paste your secret key into an AI chat. The assistant doesn't need it.

### Try a bigger change before it goes live

In GitHub Desktop, create a new **branch** before you commit. Vercel gives each branch its own private preview address. When you're happy, merge the branch into `main` to put it live.

Previews use the **same database** as the live site unless you give them different keys, so anything you submit or delete there is real.

## Undo an update

In Vercel, open **Deployments**, find the last version that worked and choose **Instant Rollback** or **Promote**. This changes the code only, not the data.

## Change the database

Some features need new tables or columns. When they do:

1. Ask the assistant to write a **new file** in `supabase/migrations` and not edit the existing one.
2. Ask it: "Does this delete or overwrite any existing data? Does every new table have Row Level Security and explicit grants?"
3. Back up your data.
4. Run the new file in Supabase's **SQL Editor**.
5. Then push the code that uses it.

Be careful with any SQL that contains `drop`, `truncate` or `delete`.

## Back up your data

Supabase's free plan has no automatic backups. Its paid plans do. On the free plan, do this from time to time and before every database change:

1. In Supabase, open **Table Editor** and choose `projects`.
2. Export it as a CSV file.
3. Repeat for `ratings`.
4. For posters, open **Storage > posters** and download the folders.

## Simple changes you can make yourself

| Change | Where |
| --- | --- |
| Colors and font | The top of `src/app/globals.css` |
| Home page wording | `src/app/page.tsx` |
| Footer | `src/app/layout.tsx` |
| Logo | `src/components/logo.tsx` and `src/app/icon.svg` |
| Projects per page | `PAGE_SIZE` in `src/lib/data.ts` |
| Submission limits | `private.check_submission_rate()` in the database (needs a new migration) |

## Deal with spam

Anyone can post, so check the admin dashboard now and then.

- **Remove a project:** tick **Also block whoever submitted it** if it was spam.
- **Remove a rating or review:** choose **Remove** under it on the project's page, or find it under **Reviews** in the dashboard.
- **Remove everything from one person:** open **Visitors** and choose **Block and remove everything**.
- A block covers the visitor's browser for good and their internet connection for 30 days. Someone determined can still come back from another connection.

If spam becomes a real problem, ask your assistant to add **Cloudflare Turnstile**, a free check that visitors are human. Supabase supports it for anonymous sign-ins.

## Keep it secure

Every few months, ask your assistant to "update the dependencies, then run the type check, lint and build". GitHub can also warn you about security problems: turn on **Dependabot alerts** in the repository's security settings.
