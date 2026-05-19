# Maxx Me

Playable local Maxx Me ranked video arena.

## Run

```powershell
& "C:\Users\Gaming pc\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" server.js
```

Open:

```text
http://127.0.0.1:4173
```

For cloud hosting, set `PORT` if your host requires it. The server binds to `0.0.0.0` by default so platforms can route traffic to it.

For a full custom-domain setup, see [DEPLOYMENT.md](DEPLOYMENT.md).

## Gameplay

1. Confirm the 18+ gate.
2. Complete the automatic AI camera check to unlock the menu.
3. Choose `1v1 Arena`.
4. If another browser client joins, the server creates a real WebRTC match.
5. If no one joins after a few seconds, a practice scan bot joins so the site is still playable.
6. The 15 second scan samples local face landmarks, auto-submits a score, compares against the opponent, and calculates ELO.

## Google Claim

Set these before starting the server:

```powershell
$env:GOOGLE_CLIENT_ID="your-client-id"
$env:GOOGLE_CLIENT_SECRET="your-client-secret"
$env:GOOGLE_REDIRECT_URI="http://localhost:4173/auth/google/callback"
```

Add the same redirect URI in Google Cloud Console.

## Real Deployment Notes

For public internet play, deploy behind HTTPS and add a TURN server. Browser camera APIs require a secure context outside localhost, and WebRTC often needs TURN for users on strict networks.
