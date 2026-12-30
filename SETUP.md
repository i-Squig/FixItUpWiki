# Putting the wiki online

You need this GitHub repository, a free Cloudflare account and an ID-verified Roblox account.
Names of buttons can change a little over time.

## 1. Put it on Cloudflare

1. Sign in at https://dash.cloudflare.com and open **Workers & Pages**.
2. Choose **Create application**, then **GitHub**, and pick this repository.
3. Set the project name to exactly `fix-it-up-wiki`, even if Cloudflare suggests something else. If it doesn't match, the build fails. Leave the other settings as they are and choose **Save and Deploy**.
4. When it finishes, open the address it gives you. It ends in `workers.dev`. The first visit takes a few seconds, because the wiki loads all its cars.

The wiki now works for readers. Cloudflare made the database for you.

**If the build fails and the log mentions D1, a database or permissions:** Cloudflare's build key wasn't allowed to make the database. Make it yourself:

1. In Cloudflare, open **Storage & Databases**, then **D1**, and create a database named `fix-it-up-wiki`.
2. Copy its **Database ID**. It isn't a secret.
3. In `wrangler.jsonc`, add it after the name: `"database_name": "fix-it-up-wiki", "database_id": "PASTE-IT-HERE"`.
4. Save the change to `main`. Cloudflare builds again by itself.

## 2. Register it with Roblox

1. Open https://create.roblox.com/dashboard/credentials?activeTab=OAuthTab and create an app.
2. Copy the **Client ID** and the **Secret** somewhere safe. Roblox shows the secret only once. Never post it in a chat or put it in a file here.
3. Fill in:
   - **Permissions (scopes):** `openid` and `profile`. Nothing else.
   - **Redirect URL:** your wiki's address followed by `/auth/callback`, for example `https://fix-it-up-wiki.yourname.workers.dev/auth/callback`
   - The name, description and picture that people see when they sign in.
4. Save it.

## 3. Give the keys to Cloudflare

1. In Cloudflare, open the wiki under **Workers & Pages**, then **Settings**, then **Variables and Secrets**.
2. Add these three, each with the type **Secret**:

| Name | Value |
| --- | --- |
| `ROBLOX_CLIENT_ID` | The Client ID from Roblox |
| `ROBLOX_CLIENT_SECRET` | The Secret from Roblox |
| `OWNER_ID` | Your Roblox user ID: the number in the address of your Roblox profile |

3. Save and deploy.

## 4. Sign in and add editors

1. At the bottom of the wiki, choose **Editor sign-in**, then **Sign in with Roblox**.
2. You're the owner, so you'll see **Editors** at the bottom of every page.
3. To add someone, ask them to sign in once. Then open **Editors** and choose **Make editor**.

Until Roblox approves the app, only **10 different people in total** can sign in. Save those places for editors. People need a 13+ Roblox account.

## 5. Later: ask Roblox to approve it

On the same Roblox page, choose **Edit and Publish**, then send it for review. You need a public video of at most 1 minute that starts signed out and shows the whole sign-in, ending back on the wiki.

# Looking after it

- **Undo:** every page has a **History** link. Editors can go back to any version, even after a page was deleted.
- **"Before 5.0.0" labels:** they go away when you change that part, or tick **I checked this in the game today** and save.
- **Backup:** in Cloudflare, D1 keeps restore points for the database. The files here only hold the starting content, not later edits.
- **Colors:** the wiki has two looks. In `src/views/layout.js`, change `const THEME = 'game'` to `'blue'` for the petrol blue one, or back again.
- **Your own address:** in the wiki's Cloudflare settings, add a custom domain. Then add its `/auth/callback` address to the Roblox app too.

# For whoever works on the code

`npm install`, then `npm run dev` runs it locally and `npm test` runs the checks. To try sign-in locally, copy the three names above into a file called `.dev.vars` and add `http://localhost:8787/auth/callback` as a redirect URL in the Roblox app. `tools/import.py` and `tools/pictures.py` made the starting content from the Fandom wiki.
