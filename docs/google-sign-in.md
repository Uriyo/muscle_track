# Turn on "Continue with Google"

The app's Google button is built; it stays off until the Google provider is switched on for the Supabase project.
That takes about 10 minutes in two dashboards: Google Cloud makes a sign-in client, and you paste its ID and secret
into Supabase.

How it fits together: the app sends you to Supabase, Supabase sends you to Google, Google sends you back to
Supabase's callback address, and Supabase returns you to the app signed in. So Google only ever needs to know the
Supabase address. The app's own addresses (localhost, your phone, a hosted site) are listed in Supabase.

## The addresses you'll paste

| What | Value |
| --- | --- |
| Supabase callback (goes into Google) | `https://djkrdvtfvwthsxtkketb.supabase.co/auth/v1/callback` |
| App on this computer (`npm run dev`) | `http://localhost:5173` |
| App build preview (`npm run preview`) | `http://localhost:4173` |
| App on your phone over Wi-Fi | the Network address `npm run dev` prints, e.g. `http://192.168.20.96:5173` |

`djkrdvtfvwthsxtkketb` is this project's ID (it's in `VITE_SUPABASE_URL`). If you move to another Supabase project,
swap in its ID.

## 1. Google Cloud: make the sign-in client

Open [console.cloud.google.com](https://console.cloud.google.com) with the Google account that should own the app.

1. **Choose a project.** Use the project picker in the top bar, then **New project**. Name it `Gym Log` and click
   **Create**. Make sure it's selected in the top bar afterwards.
2. **Set up the sign-in screen.** Go to
   [Google Auth Platform](https://console.cloud.google.com/auth/overview) and click **Get started**.
   - App information: App name `Gym Log`; User support email: your Gmail.
   - Audience: **External**. (Internal is only for Google Workspace organisations. Personal locks the app to your
     own account for good.)
   - Contact information: your email.
   - Agree to the Google API Services User Data Policy, then click **Create**.

   Don't upload a logo. Once a logo is added, Google has to verify the app before other people can use it.
3. **Scopes.** Open **Data Access**, then **Add or remove scopes**. Tick `.../auth/userinfo.email`,
   `.../auth/userinfo.profile` and `openid`, click **Update**, then **Save**. These are the basic
   name, email and profile scopes. The app asks for nothing else.
4. **Create the client.** Open **Clients**, then **Create client**.
   - Application type: **Web application**. Name: `Gym Log web`.
   - **Authorized redirect URIs**: click **Add URI** and paste
     `https://djkrdvtfvwthsxtkketb.supabase.co/auth/v1/callback`. It must match exactly: `https`, no trailing
     slash.
   - **Authorized JavaScript origins**: leave empty. The app's sign-in doesn't use them, because Google talks to
     Supabase, not to the page.
   - Click **Create**.
5. **Copy the Client ID and Client secret now.** Google shows the full secret only once. If you lose it, open the
   client and use **Add secret** to make a new one.
6. **Who can sign in.** Open **Audience**.
   - **Just you:** under **Test users**, click **Add users** and add your Gmail.
   - **Anyone with a Google account:** click **Publish app**. Google only asks for a review when an app uses more than
     the basic scopes above, or has a logo.

Google says changes here can take from 5 minutes to a few hours to apply. If sign-in fails right away, give it a few
minutes.

## 2. Supabase: switch Google on

1. Open **Authentication → Sign In / Providers → Google**
   ([direct link](https://supabase.com/dashboard/project/djkrdvtfvwthsxtkketb/auth/providers?provider=Google)).
   - Turn on **Enable Sign in with Google**.
   - **Client IDs**: paste the Client ID.
   - **Client Secret**: paste the secret.
   - Leave **Skip nonce check** off.
   - The callback URL shown on this page should be the same one you gave Google.
   - Click **Save**.
2. Open **Authentication → URL Configuration**
   ([direct link](https://supabase.com/dashboard/project/djkrdvtfvwthsxtkketb/auth/url-configuration)).
   - **Site URL**: `http://localhost:5173` for now. Supabase sends people here when the address the app asked to
     return to isn't on the list below, so a wrong Site URL looks like "signed in, but on a blank page".
   - **Redirect URLs**: click **Add URL** for each address you'll open the app from. The `/**` on the end allows any
     page on that address.
     ```
     http://localhost:5173/**
     http://localhost:4173/**
     http://192.168.20.96:5173/**
     ```
     Your computer's Wi-Fi address can change. If phone sign-in stops working, check the Network address
     `npm run dev` prints and add it here.
   - Click **Save**.

New sign-ups are already allowed in this project, so nothing else needs switching on.

## 3. Check it

1. `npm run dev`, then open `http://localhost:5173`.
2. On the welcome screen (or **Account** if you skipped it), tap **Continue with Google** and pick your account.
   Google's screen will say "to continue to djkrdvtfvwthsxtkketb.supabase.co". That's expected: it names the
   address Google sends you back to. Showing your own domain there needs Supabase's paid custom-domain add-on.
3. You land back in the app signed in. **Account** shows your name and "Backed up". Any workouts already on this
   device upload to your account.
4. Log at least one set, then on the **Summary** tab tap **Review my week** under Coach review. The coach only works
   when you're signed in.

## If it doesn't work

| What you see | What to do |
| --- | --- |
| The app says "Google sign-in isn't switched on yet in the Supabase project …" | Step 2.1 wasn't saved in that project. If you have several Supabase projects, check that the dashboard address contains the ID the message names (`djkrdvtfvwthsxtkketb`, "muscle_track") before turning Google on. Then do step 2.2 in the same project. |
| Google: **Error 400: redirect_uri_mismatch** | The redirect URI in step 1.4 doesn't exactly match the callback address. Check `https`, the project ID, and that there's no trailing slash. |
| Google: **Access blocked** or **access_denied** | Your Gmail isn't a test user and the app isn't published. See step 1.6. |
| Back in the app, but not signed in, or on `localhost:3000` | The address you opened isn't in **Redirect URLs** (step 2.2), so Supabase used the Site URL. |
| An error mentioning **invalid_client** or the client secret | The secret was pasted wrong or replaced. Make a new one with **Add secret** in Google and paste it into Supabase. |
| It worked on the computer but not on the phone | Add the phone's address (the Network address) to **Redirect URLs**. |

## When the app is hosted

Once the app has an HTTPS address (needed for installing on the phone, offline use and the microphone), add it in
Supabase only: set it as the **Site URL** and add `https://your-address/**` to **Redirect URLs**. Nothing changes in
Google, because Google only knows the Supabase callback.
