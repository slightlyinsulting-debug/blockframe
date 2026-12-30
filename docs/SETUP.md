# Put Blockframe online

You'll set up three free accounts and connect them:

- **Supabase** stores projects, ratings and posters.
- **GitHub** stores the code.
- **Vercel** runs the website and updates it whenever the code on GitHub changes.

Buttons on these sites get renamed from time to time. If one doesn't match, look for the closest wording.

## 1. Create the database

1. Sign up at [supabase.com](https://supabase.com) and choose **New project**.
2. Name it `blockframe`, create a database password and save it somewhere safe. Pick the region closest to most of your visitors.
3. Wait for the project to finish starting.
4. Open **SQL Editor** and start a new query.
5. Open `supabase/migrations/20261229000000_blockframe.sql` from this project, copy everything in it, paste it into the editor and choose **Run**.
6. Do the same with the other files in `supabase/migrations`, in the order of the numbers in their names.

You should see a success message each time. Run each file once, in that order. If one fails, it changes nothing, so you can fix the cause and run it again.

## 2. Let visitors take part without an account

Nobody needs to sign up. The first time someone submits or rates, Supabase gives their browser an anonymous visitor ID.

1. In Supabase, open **Authentication > Sign In / Providers**.
2. Turn on **Allow anonymous sign-ins** and save.
3. Leave **Allow new users to sign up** on as well, because anonymous visitors count as new users.

You don't need an email service.

## 3. Copy your keys

| Name to use on Vercel | Where to find it in Supabase |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | **Connect** button at the top of the project |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **Connect**. It starts with `sb_publishable_` |
| `SUPABASE_SECRET_KEY` | **Settings > API Keys**, under secret keys. It starts with `sb_secret_` |

> **Keep the secret key private.** It can read and change everything. Only paste it into Vercel's settings or your own `.env.local` file. Never put it in the code, on GitHub or in an AI chat. If it ever leaks, delete it in Supabase, create a new one and update Vercel.

## 4. Upload the code to GitHub

GitHub doesn't unpack zip files, so **don't upload `blockframe.zip` itself**. Unzip it first. On Windows, right-click it and choose **Extract All**.

### In your browser

1. Sign up at [github.com](https://github.com) and create a new repository called `blockframe`. Keep it private if you don't want others to see the code.
2. Choose **Add file > Upload files**.
3. Open the unzipped folder until you can see `package.json` and the `src` folder. Select everything there and drag it onto the GitHub page.
4. Wait for the uploads to finish, then choose **Commit changes**.

Check that `package.json` is on the repository's first page. If it's inside another folder, Vercel won't find the app.

### With GitHub Desktop

This makes later updates easier.

1. Install [GitHub Desktop](https://desktop.github.com).
2. Choose **File > Add local repository** and pick the folder that contains `package.json`. When it says this isn't a repository, choose **create a repository**, then create it.
3. Choose **Publish repository**.

The included `.gitignore` file stops GitHub Desktop from uploading your private `.env.local` file. The browser upload doesn't have that protection, so never select that file there.

## 5. Deploy on Vercel

1. Log in at [vercel.com](https://vercel.com), choose **Add New > Project** and import the `blockframe` repository. Vercel recognizes Next.js by itself.
2. Before you deploy, open **Environment Variables** and add the three from step 3.
3. Choose **Deploy**. After a minute or two you'll get an address such as `blockframe.vercel.app`.
4. Go back to Supabase, open **Authentication > URL Configuration** and set the following. It makes your password reset link work:
   - **Site URL**: `https://blockframe.vercel.app` (use your own address)
   - **Redirect URLs**: `https://blockframe.vercel.app/**`

If you change an environment variable later, redeploy from Vercel's **Deployments** page so it takes effect.

## 6. Create your administrator account

You're the only person who logs in.

1. In Supabase, open **Authentication > Users** and choose **Add user > Create new user**.
2. Enter your email and a strong password, keep **Auto confirm user** ticked and create it.
3. Open **SQL Editor** and run this with your own email:

   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'you@example.com');
   ```

4. On your website, choose **Admin** at the bottom of any page and log in.

Admins can edit, merge and remove any project, and block visitors. This SQL is the only way to add another one.

## 7. Connect a custom domain

1. Buy a domain from Vercel or any domain seller.
2. In Vercel, open your project, then **Settings > Domains**, and add it.
3. If you bought it elsewhere, Vercel shows the DNS records to add. Copy them into your domain seller's DNS settings exactly as shown. It usually takes minutes, but can take a day or so.
4. In Supabase, open **Authentication > URL Configuration**. Change **Site URL** to `https://yourdomain.com` and add `https://yourdomain.com/**` to **Redirect URLs**.
5. In Vercel, add an environment variable called `NEXT_PUBLIC_SITE_URL` with the value `https://yourdomain.com`, then redeploy. Link previews and search engines will use it.

## 8. Check that it works

- [ ] In a private browser window, submit a test project without logging in, then edit it
- [ ] Rate it, write a review, change it and remove it
- [ ] Log in as the admin and remove the test project
- [ ] Look at the site on your phone

## Limits of the free plans

These were correct in December 2026. Check [Supabase pricing](https://supabase.com/pricing) and [Vercel's Hobby plan](https://vercel.com/docs/plans/hobby) for changes.

- **Supabase pauses free projects after a week without activity.** The site stops working until you unpause it in the dashboard. Your data isn't lost.
- **Supabase's free plan has no automatic backups.** See [UPDATING.md](UPDATING.md#back-up-your-data).
- **Supabase's free plan includes 1 GB of file storage.** Blockframe compresses posters to help with this.
- **Vercel's Hobby plan is meant for personal projects.** Read its terms before you add ads or anything else that makes money.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| Vercel's "This page doesn't exist" (404 NOT_FOUND) on the home page | `package.json` isn't on the first page of your GitHub repository. See step 4. |
| "Finish setting up Blockframe" | It tells you whether the keys or the database step is missing. |
| "This page didn't load" | Check in Supabase that the project isn't paused. |
| "Submitting and rating aren't switched on yet" | Turn on anonymous sign-ins (step 2). |
| The password reset link opens the wrong site | Check **URL Configuration** (step 5). |
| "The poster couldn't be uploaded" | Check that `SUPABASE_SECRET_KEY` is set in Vercel, then redeploy. |
