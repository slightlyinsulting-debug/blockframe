# Put Blockframe online

You'll set up three free accounts and connect them:

- **Supabase** stores projects, ratings, accounts and posters.
- **GitHub** stores the code.
- **Vercel** runs the website and updates it whenever the code on GitHub changes.

Buttons on these sites get renamed from time to time. If one doesn't match, look for the closest wording.

## 1. Create the database

1. Sign up at [supabase.com](https://supabase.com) and choose **New project**.
2. Name it `blockframe`, create a database password and save it somewhere safe. Pick the region closest to most of your visitors.
3. Wait for the project to finish starting.
4. Open **SQL Editor** and start a new query.
5. Open `supabase/migrations/20261229000000_blockframe.sql` from this project, copy everything in it, paste it into the editor and choose **Run**.

You should see a success message. Only run this file once. If it fails, nothing is changed, so you can fix the cause and run it again.

## 2. Set up logins

In Supabase, open **Authentication**.

1. Under **Sign In / Providers**, open **Email** and set the minimum password length to **8**. Leave **Confirm email** on, because it's your main protection against fake accounts.
2. You'll come back to **URL Configuration** in step 5, once you know your website's address.

### Email needs its own service before you launch

Supabase's built-in email is only for testing. It sends about 2 messages an hour, and only to members of your Supabase team. **Nobody else can sign up until you connect an email service.**

1. Create an account with an email service that supports SMTP, such as [Resend](https://resend.com) or [Brevo](https://www.brevo.com). Most ask you to verify a domain you own, so you may want to buy your domain first (step 7).
2. In Supabase, open the **SMTP settings** under **Authentication** and turn on custom SMTP.
3. Enter the host, port, username and password from your email service, and a sender address such as `no-reply@yourdomain.com`.

This raises the limit to 30 emails an hour. You can increase it under **Authentication > Rate Limits**.

### Make email links work on any device

By default, a confirmation link only logs people in if they open it in the browser they signed up with. To make it work anywhere, open **Authentication > Email Templates** and change the link in two templates.

**Confirm sign up**: replace `{{ .ConfirmationURL }}` with:

```
{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email
```

**Reset password**: replace `{{ .ConfirmationURL }}` with:

```
{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=recovery
```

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
4. Go back to Supabase, open **Authentication > URL Configuration** and set:
   - **Site URL**: `https://blockframe.vercel.app` (use your own address)
   - **Redirect URLs**: `https://blockframe.vercel.app/**`

If you change an environment variable later, redeploy from Vercel's **Deployments** page so it takes effect.

## 6. Make yourself an administrator

1. Sign up on your new website and confirm your email.
2. In Supabase, open **SQL Editor** and run this with your own username:

   ```sql
   update public.profiles set role = 'admin' where username = 'your_username';
   ```

3. Reload the website. **Admin dashboard** now appears in your account menu.

After that, you can make other people admins from the dashboard. Only do that for people you trust completely, because admins can remove projects and accounts.

## 7. Connect a custom domain

1. Buy a domain from Vercel or any domain seller.
2. In Vercel, open your project, then **Settings > Domains**, and add it.
3. If you bought it elsewhere, Vercel shows the DNS records to add. Copy them into your domain seller's DNS settings exactly as shown. It usually takes minutes, but can take a day or so.
4. In Supabase, open **Authentication > URL Configuration**. Change **Site URL** to `https://yourdomain.com` and add `https://yourdomain.com/**` to **Redirect URLs**.
5. In Vercel, add an environment variable called `NEXT_PUBLIC_SITE_URL` with the value `https://yourdomain.com`, then redeploy. Link previews and search engines will use it.

## 8. Check that it works

- [ ] Sign up with an email address that isn't on your Supabase team
- [ ] Log out and back in
- [ ] Reset your password
- [ ] Submit a project, then edit it
- [ ] Rate it, change the rating and remove it
- [ ] Open the admin dashboard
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
| No confirmation email | Set up an email service (step 2) and check the spam folder. |
| "This site can't send email to that address yet" | You're still on Supabase's built-in email. See step 2. |
| Email links open the wrong site | Check **URL Configuration** (step 5). |
| "The poster couldn't be uploaded" | Check that `SUPABASE_SECRET_KEY` is set in Vercel, then redeploy. |
