# Deployment Guide

Maxx Me is a Node web app. Do not deploy it as a static site, because the camera matchmaking, Google sign-in callback, ELO, leaderboard, and WebRTC signaling all run through `server.js`.

The easiest beginner setup is:

1. Put the project on GitHub.
2. Deploy it as a Node web service on a host like Render or Railway.
3. Add your custom domain inside the host dashboard.
4. Point your domain DNS records to the host.
5. Add the production Google OAuth redirect URL.

## 1. Put The Project On GitHub

Create a GitHub repository, then upload these project files:

- `index.html`
- `styles.css`
- `script.js`
- `server.js`
- `package.json`
- `README.md`
- `data/db.json`

Do not upload any file that contains real Google client secrets.

## 2. Deploy On Render

Render setup values:

```text
Service type: Web Service
Language: Node
Build command: npm install
Start command: npm start
```

The `package.json` file already has:

```json
"scripts": {
  "start": "node server.js"
}
```

The server already uses the hosting provider's port if it is provided:

```js
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || "0.0.0.0";
```

That means the app can run locally on `4173`, but a host can route public traffic to it.

## 3. Add Environment Variables

In your hosting dashboard, add:

```text
HOST=0.0.0.0
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_REDIRECT_URI=https://yourdomain.com/auth/google/callback
TURN_URL=turn:your-turn-server.com:3478
TURN_USERNAME=your-turn-username
TURN_CREDENTIAL=your-turn-password
```

Usually you do not need to set `PORT` on Render or Railway because the platform provides it. If the host asks for one manually, set `PORT=4173` or the port the host gives you. The TURN variables are optional, but real public video matches are more reliable with them.

For your current domain, the Google redirect variable should be:

```text
GOOGLE_REDIRECT_URI=https://maxxme.org/auth/google/callback
```

## 4. Add Your Custom Domain

In the hosting dashboard:

1. Open your deployed web service.
2. Find Custom Domains.
3. Add your domain, for example `yourdomain.com` or `www.yourdomain.com`.
4. The host will show DNS records to add.

In your domain registrar/DNS provider:

1. Open DNS settings.
2. Add the records your host gives you.
3. Common examples:
   - Root domain `yourdomain.com`: usually an `A`, `ALIAS`, `ANAME`, or special CNAME-style record.
   - Subdomain `www.yourdomain.com`: usually a `CNAME`.
4. Wait for DNS to update. This can take a few minutes, but sometimes a few hours.
5. Go back to the host dashboard and click Verify.

## 5. Turn On HTTPS

Use HTTPS, not plain HTTP. Browsers require HTTPS for camera access on real domains, and Google OAuth production redirect URIs must use HTTPS.

Most beginner hosts issue HTTPS certificates automatically after the custom domain verifies. If you use a VPS instead, use Certbot or another TLS setup.

## 6. Configure Google Sign-In

In Google Cloud Console:

1. Create or open a project.
2. Go to APIs & Services.
3. Configure the OAuth consent screen.
4. Create an OAuth Client ID for a Web application.
5. Add this Authorized redirect URI:

```text
https://yourdomain.com/auth/google/callback
```

For Maxx Me, use:

```text
https://maxxme.org/auth/google/callback
```

6. Copy the Client ID and Client Secret into your host environment variables.
7. Make sure the hosting environment variable matches exactly:

```text
GOOGLE_REDIRECT_URI=https://yourdomain.com/auth/google/callback
```

The scheme, domain, and path must match. `http://` and `https://` count as different URLs.

For local testing, also add:

```text
http://localhost:4173/auth/google/callback
```

## 7. Test It

After deploy:

1. Open `https://yourdomain.com`.
2. Complete the camera check.
3. Click `1v1 Arena`.
4. Open the same site in a second browser or another device.
5. Queue both clients and confirm a match starts.
6. Test Google login.

## 8. Update The Live Website

If Render is connected to GitHub:

1. Upload or push the changed files to your GitHub repository.
2. Wait for Render to start a new deploy automatically.
3. If it does not start, open Render, select the Maxx Me service, then click Manual Deploy.
4. After deploy finishes, open your domain and hard refresh the page.

If you uploaded files through the GitHub website:

1. Open the repository on GitHub.
2. Click Add file, then Upload files.
3. Drag in the changed files from this folder.
4. Click Commit changes.
5. Wait for Render to redeploy.

## Production Notes

The current `data/db.json` file is fine for a prototype. A real public site should move accounts, match history, ELO, and reports into a persistent database like Postgres.

For real internet video calls, add a TURN server. WebRTC can work with STUN alone for some users, but strict networks often need TURN. Maxx Me exposes the configured ICE servers through `/api/ice`.
