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
2. Complete the automatic MediaPipe AI camera check to unlock the menu.
3. Choose `1v1 Arena`.
4. If another browser client joins, the server creates a real WebRTC match.
5. Matchmaking waits for another real browser client. The app no longer spawns AI practice bots.
6. The 15 second MediaPipe scan samples local face landmarks, lets players cover the camera to refresh their rating, auto-submits a score, compares against the opponent, and calculates ELO.
7. Customs lets players host or join private room-code 1v1s with no ELO changes.
8. The Lab runs solo MediaPipe scans for practice without matchmaking.
9. Logged-in players appear on the real leaderboard, sorted by ELO. Ranks run from `Sub-3` up to `Silent Mogger`, with rank icons in the UI.

MediaPipe assets are vendored in `vendor/mediapipe` so camera checks can load the AI model from the same domain before trying CDN backups.

## Google Login

Set these before starting the server:

```powershell
$env:GOOGLE_CLIENT_ID="your-client-id"
$env:GOOGLE_CLIENT_SECRET="your-client-secret"
$env:GOOGLE_REDIRECT_URI="http://localhost:4173/auth/google/callback"
```

Add the same redirect URI in Google Cloud Console.

For the live `maxxme.org` site, set `GOOGLE_REDIRECT_URI` to:

```text
https://maxxme.org/auth/google/callback
```

When configured, users can click `Login` or `Login With Google`, choose a Google account, and return with a saved Maxx Me profile. The server stores a 30-day login session in `data/db.json`.

## Real Deployment Notes

For public internet play, deploy behind HTTPS and add a TURN server. Browser camera APIs require a secure context outside localhost, and WebRTC often needs TURN for users on strict networks. Set `TURN_URL`, `TURN_USERNAME`, and `TURN_CREDENTIAL` in your host if you have a TURN provider.
