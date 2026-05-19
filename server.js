const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const root = __dirname;
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || "0.0.0.0";
const dbDir = path.join(root, "data");
const dbFile = path.join(dbDir, "db.json");

const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml"
};

const sessions = new Map();
const oauthStates = new Map();
const waiting = [];
const queueResults = new Map();
const matches = new Map();
const presence = new Map();
const botNames = ["MaxxBot-7", "ScanLord", "JawlineAI", "ArenaNPC", "SymmetryBot", "TiltHunter"];
const presenceTtlMs = 45000;
const waitingTtlMs = 90000;

function makeId(prefix = "") {
  return `${prefix}${crypto.randomBytes(16).toString("hex")}`;
}

function loadDb() {
  fs.mkdirSync(dbDir, { recursive: true });
  if (!fs.existsSync(dbFile)) {
    const empty = { accounts: {}, matchHistory: [] };
    fs.writeFileSync(dbFile, JSON.stringify(empty, null, 2));
    return empty;
  }
  return JSON.parse(fs.readFileSync(dbFile, "utf8"));
}

function saveDb(db) {
  fs.mkdirSync(dbDir, { recursive: true });
  fs.writeFileSync(dbFile, JSON.stringify(db, null, 2));
}

function parseCookies(req) {
  return Object.fromEntries((req.headers.cookie || "").split(";").filter(Boolean).map((part) => {
    const [key, ...value] = part.trim().split("=");
    return [key, decodeURIComponent(value.join("="))];
  }));
}

function setCookie(res, name, value, options = {}) {
  const attrs = [`${name}=${encodeURIComponent(value)}`, "Path=/", "SameSite=Lax"];
  if (options.httpOnly !== false) attrs.push("HttpOnly");
  if (options.maxAge) attrs.push(`Max-Age=${options.maxAge}`);
  res.setHeader("Set-Cookie", [...(res.getHeader("Set-Cookie") || []), attrs.join("; ")]);
}

function getSession(req) {
  const sid = parseCookies(req).maxxme_sid;
  if (!sid) return null;
  return sessions.get(sid) || null;
}

function getUser(req) {
  const session = getSession(req);
  if (!session) return null;
  const db = loadDb();
  return db.accounts[session.userId] || null;
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function sendHtml(res, html) {
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(html);
}

function publicUser(account) {
  if (!account) return null;
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    picture: account.picture,
    region: account.region,
    elo: account.elo,
    wins: account.wins,
    losses: account.losses,
    draws: account.draws,
    streak: account.streak,
    tier: getTier(account.elo),
    appeal: account.appeal || 5
  };
}

function getTier(elo) {
  if (elo >= 3500) return "chad";
  if (elo >= 1800) return "slayer";
  return "adam";
}

function handleSession(req, res) {
  const user = getUser(req);
  sendJson(res, 200, { authenticated: Boolean(user), user: publicUser(user) });
}

function cleanupRealtimeState() {
  const now = Date.now();
  for (const [id, record] of presence) {
    if (now - record.lastSeen > presenceTtlMs) presence.delete(id);
  }

  for (let index = waiting.length - 1; index >= 0; index -= 1) {
    if (now - waiting[index].joinedAt > waitingTtlMs) waiting.splice(index, 1);
  }

  for (const [id, match] of matches) {
    const finishedAt = match.result?.finishedAt;
    if (finishedAt && now - finishedAt > 120000) matches.delete(id);
  }
}

function getRealtimeStats() {
  cleanupRealtimeState();
  return {
    online: presence.size,
    waiting: waiting.length,
    activeMatches: [...matches.values()].filter((match) => !match.result).length
  };
}

async function handlePresence(req, res) {
  const body = await readJson(req);
  const id = String(body.clientId || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 72);
  if (!id) {
    sendJson(res, 400, { error: "Missing client id." });
    return;
  }

  presence.set(id, {
    view: String(body.view || "home").slice(0, 24),
    matchId: String(body.matchId || "").slice(0, 80),
    lastSeen: Date.now()
  });
  sendJson(res, 200, getRealtimeStats());
}

function handleStats(res) {
  sendJson(res, 200, getRealtimeStats());
}

function handleGoogleStart(req, res) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || `http://localhost:${port}/auth/google/callback`;

  if (!clientId || !clientSecret) {
    sendHtml(res, `
      <main style="font-family:system-ui;background:#09070f;color:white;min-height:100vh;display:grid;place-items:center;padding:24px">
        <section style="max-width:620px;border:1px solid #7b4bff;border-radius:24px;padding:28px;background:#180d24">
          <h1>Google OAuth not configured</h1>
          <p>Set these environment variables, then restart the server:</p>
          <pre>GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:${port}/auth/google/callback</pre>
          <p>Add the redirect URI above in Google Cloud Console.</p>
          <a style="color:#ffe284" href="/">Back to Maxx Me</a>
        </section>
      </main>
    `);
    return;
  }

  const state = makeId("oauth_");
  oauthStates.set(state, Date.now());
  setCookie(res, "maxxme_oauth_state", state, { maxAge: 600 });

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("prompt", "select_account");
  res.writeHead(302, { Location: url.toString() });
  res.end();
}

async function handleGoogleCallback(req, res, url) {
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookies = parseCookies(req);
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || `http://localhost:${port}/auth/google/callback`;

  if (!code || !state || cookies.maxxme_oauth_state !== state || !oauthStates.has(state)) {
    sendJson(res, 400, { error: "Invalid Google OAuth state." });
    return;
  }
  oauthStates.delete(state);

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri,
      grant_type: "authorization_code"
    })
  });

  if (!tokenResponse.ok) {
    sendJson(res, 502, { error: "Google token exchange failed." });
    return;
  }

  const token = await tokenResponse.json();
  const claims = decodeJwtPayload(token.id_token);
  if (!claims?.sub || claims.aud !== process.env.GOOGLE_CLIENT_ID) {
    sendJson(res, 400, { error: "Google identity token was invalid." });
    return;
  }

  const db = loadDb();
  const id = `google:${claims.sub}`;
  const existing = db.accounts[id] || {};
  db.accounts[id] = {
    id,
    googleSub: claims.sub,
    email: claims.email,
    picture: claims.picture,
    name: existing.name || claims.name || claims.email?.split("@")[0] || "Google Player",
    region: existing.region || "Global",
    elo: existing.elo || 1200,
    wins: existing.wins || 0,
    losses: existing.losses || 0,
    draws: existing.draws || 0,
    streak: existing.streak || 0,
    appeal: existing.appeal || 5,
    updatedAt: new Date().toISOString()
  };
  saveDb(db);

  const sid = makeId("sess_");
  sessions.set(sid, { userId: id, createdAt: Date.now() });
  setCookie(res, "maxxme_sid", sid, { maxAge: 60 * 60 * 24 * 30 });
  res.writeHead(302, { Location: "/" });
  res.end();
}

function decodeJwtPayload(jwt) {
  const [, payload] = jwt.split(".");
  return JSON.parse(Buffer.from(payload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
}

async function handleProfile(req, res) {
  const session = getSession(req);
  if (!session) {
    sendJson(res, 401, { error: "Sign in with Google to claim a persistent profile." });
    return;
  }
  const body = await readJson(req);
  const db = loadDb();
  const user = db.accounts[session.userId];
  user.name = String(body.name || user.name).trim().slice(0, 20) || user.name;
  user.region = ["Global", "NA", "EU"].includes(body.region) ? body.region : user.region;
  user.updatedAt = new Date().toISOString();
  saveDb(db);
  sendJson(res, 200, { user: publicUser(user) });
}

async function handleQueue(req, res) {
  cleanupRealtimeState();
  const body = await readJson(req);
  const user = getUser(req);
  const participant = {
    id: makeId("p_"),
    userId: user?.id || null,
    name: user?.name || String(body.name || "Guest").slice(0, 20),
    region: user?.region || body.region || "Global",
    elo: user?.elo || Number(body.elo || 1200),
    ranked: Boolean(user),
    joinedAt: Date.now()
  };

  const opponentIndex = waiting.findIndex((candidate) => candidate.id !== participant.id);
  if (opponentIndex >= 0) {
    const opponent = waiting.splice(opponentIndex, 1)[0];
    const match = createMatch(opponent, participant);
    queueResults.set(opponent.id, makeMatchPayload(match, opponent.id));
    sendJson(res, 200, { participantId: participant.id, match: makeMatchPayload(match, participant.id) });
    return;
  }

  waiting.push(participant);
  sendJson(res, 200, { participantId: participant.id, waiting: true });
}

function handleQueuePoll(req, res, id) {
  cleanupRealtimeState();
  const payload = queueResults.get(id);
  if (payload) {
    queueResults.delete(id);
    sendJson(res, 200, { match: payload });
    return;
  }
  const playerIndex = waiting.findIndex((player) => player.id === id);
  if (playerIndex >= 0 && Date.now() - waiting[playerIndex].joinedAt > 8000) {
    const participant = waiting.splice(playerIndex, 1)[0];
    const match = createMatch(participant, createBotParticipant(participant));
    sendJson(res, 200, { match: makeMatchPayload(match, participant.id) });
    return;
  }
  const stillWaiting = playerIndex >= 0;
  sendJson(res, 200, { waiting: stillWaiting });
}

function createBotParticipant(human) {
  const names = botNames.filter((name) => name !== human.name);
  return {
    id: makeId("bot_"),
    userId: null,
    name: names[Math.floor(Math.random() * names.length)] || "MaxxBot",
    region: human.region || "Global",
    elo: Math.max(100, Math.round(human.elo + (Math.random() * 180 - 90))),
    ranked: false,
    bot: true,
    joinedAt: Date.now()
  };
}

function createMatch(a, b) {
  const match = {
    id: makeId("m_"),
    participants: { [a.id]: a, [b.id]: b },
    order: [a.id, b.id],
    signals: { [a.id]: [], [b.id]: [] },
    scores: {},
    result: null,
    createdAt: Date.now()
  };
  matches.set(match.id, match);
  return match;
}

function makeMatchPayload(match, participantId) {
  const peerId = match.order.find((id) => id !== participantId);
  const peer = match.participants[peerId];
  return {
    id: match.id,
    participantId,
    peerId,
    initiator: participantId === match.order[0],
    peer: {
      name: peer.name,
      region: peer.region,
      elo: peer.elo,
      ranked: peer.ranked,
      bot: Boolean(peer.bot)
    }
  };
}

async function handleSignalPost(req, res) {
  const body = await readJson(req);
  const match = matches.get(body.matchId);
  if (!match || !match.participants[body.participantId]) {
    sendJson(res, 404, { error: "Match not found." });
    return;
  }
  const peerId = match.order.find((id) => id !== body.participantId);
  match.signals[peerId].push({ from: body.participantId, payload: body.payload });
  sendJson(res, 200, { ok: true });
}

function handleSignalPoll(res, url) {
  const match = matches.get(url.searchParams.get("matchId"));
  const participantId = url.searchParams.get("participantId");
  if (!match || !match.signals[participantId]) {
    sendJson(res, 404, { error: "Match not found." });
    return;
  }
  const signals = match.signals[participantId].splice(0);
  sendJson(res, 200, { signals });
}

async function handleScore(req, res, matchId) {
  const body = await readJson(req);
  const match = matches.get(matchId);
  if (!match || !match.participants[body.participantId]) {
    sendJson(res, 404, { error: "Match not found." });
    return;
  }

  match.scores[body.participantId] = {
    score: Math.max(0, Math.min(10, Number(body.score || 0))),
    forfeit: Boolean(body.forfeit),
    submittedAt: Date.now()
  };

  const peerId = match.order.find((id) => id !== body.participantId);
  const peer = match.participants[peerId];
  if (peer?.bot && !match.scores[peerId]) {
    match.scores[peerId] = {
      score: Number((5.1 + Math.random() * 3.3).toFixed(1)),
      forfeit: false,
      submittedAt: Date.now()
    };
  }

  if (Object.keys(match.scores).length >= 2 && !match.result) {
    finalizeMatch(match);
  }

  sendJson(res, 200, makeResultPayload(match, body.participantId));
}

function handleResult(res, url, matchId) {
  const match = matches.get(matchId);
  const participantId = url.searchParams.get("participantId");
  if (!match || !match.participants[participantId]) {
    sendJson(res, 404, { error: "Match not found." });
    return;
  }
  sendJson(res, 200, makeResultPayload(match, participantId));
}

function finalizeMatch(match) {
  const [aId, bId] = match.order;
  const a = match.participants[aId];
  const b = match.participants[bId];
  const aScore = match.scores[aId].score;
  const bScore = match.scores[bId].score;
  const aResult = Math.abs(aScore - bScore) < 0.15 ? 0.5 : aScore > bScore ? 1 : 0;
  const bResult = 1 - aResult;
  const k = 48;
  const expectedA = 1 / (1 + Math.pow(10, (b.elo - a.elo) / 400));
  const expectedB = 1 - expectedA;
  const aDelta = Math.round(k * (aResult - expectedA));
  const bDelta = Math.round(k * (bResult - expectedB));

  match.result = {
    scores: { [aId]: aScore, [bId]: bScore },
    deltas: { [aId]: aDelta, [bId]: bDelta },
    outcomes: {
      [aId]: aResult === 1 ? "win" : aResult === 0 ? "loss" : "draw",
      [bId]: bResult === 1 ? "win" : bResult === 0 ? "loss" : "draw"
    },
    finishedAt: Date.now()
  };

  const db = loadDb();
  updateAccountForMatch(db, a, aDelta, match.result.outcomes[aId], aScore);
  updateAccountForMatch(db, b, bDelta, match.result.outcomes[bId], bScore);
  db.matchHistory.push({
    id: match.id,
    createdAt: new Date(match.createdAt).toISOString(),
    finishedAt: new Date(match.result.finishedAt).toISOString(),
    players: match.order.map((id) => ({
      name: match.participants[id].name,
      userId: match.participants[id].userId,
      score: match.result.scores[id],
      eloDelta: match.result.deltas[id],
      outcome: match.result.outcomes[id]
    }))
  });
  db.matchHistory = db.matchHistory.slice(-500);
  saveDb(db);
}

function updateAccountForMatch(db, participant, delta, outcome, score) {
  if (!participant.userId || !db.accounts[participant.userId]) return;
  const account = db.accounts[participant.userId];
  account.elo = Math.max(100, account.elo + delta);
  account.appeal = Number(((account.appeal || 5) * 0.8 + score * 0.2).toFixed(2));
  if (outcome === "win") {
    account.wins += 1;
    account.streak += 1;
  } else if (outcome === "loss") {
    account.losses += 1;
    account.streak = 0;
  } else {
    account.draws += 1;
  }
  account.updatedAt = new Date().toISOString();
}

function makeResultPayload(match, participantId) {
  if (!match.result) return { result: null };
  const peerId = match.order.find((id) => id !== participantId);
  const participant = match.participants[participantId];
  const db = loadDb();
  return {
    result: {
      outcome: match.result.outcomes[participantId],
      eloDelta: match.result.deltas[participantId],
      localScore: match.result.scores[participantId],
      peerScore: match.result.scores[peerId]
    },
    profile: participant.userId ? publicUser(db.accounts[participant.userId]) : null
  };
}

function handleLeaderboard(res) {
  const db = loadDb();
  const players = Object.values(db.accounts)
    .map(publicUser)
    .sort((a, b) => b.elo - a.elo)
    .slice(0, 100);
  sendJson(res, 200, { players });
}

function serveFile(req, res, url) {
  const requested = url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
  const filePath = path.resolve(root, requested.replace(/^[/\\]+/, ""));
  if (!filePath.toLowerCase().startsWith(root.toLowerCase())) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  fs.readFile(filePath, (err, body) => {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    res.writeHead(200, {
      "Content-Type": mime[path.extname(filePath)] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    res.end(body);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  try {
    if (req.method === "GET" && url.pathname === "/api/session") return handleSession(req, res);
    if (req.method === "GET" && url.pathname === "/api/stats") return handleStats(res);
    if (req.method === "POST" && url.pathname === "/api/presence") return handlePresence(req, res);
    if (req.method === "GET" && url.pathname === "/auth/google") return handleGoogleStart(req, res);
    if (req.method === "GET" && url.pathname === "/auth/google/callback") return handleGoogleCallback(req, res, url);
    if (req.method === "POST" && url.pathname === "/api/profile") return handleProfile(req, res);
    if (req.method === "POST" && url.pathname === "/api/queue") return handleQueue(req, res);
    if (req.method === "GET" && url.pathname.startsWith("/api/queue/")) return handleQueuePoll(req, res, url.pathname.split("/").pop());
    if (req.method === "POST" && url.pathname === "/api/signal") return handleSignalPost(req, res);
    if (req.method === "GET" && url.pathname === "/api/signal") return handleSignalPoll(res, url);
    if (req.method === "POST" && /^\/api\/matches\/[^/]+\/score$/.test(url.pathname)) return handleScore(req, res, url.pathname.split("/")[3]);
    if (req.method === "GET" && /^\/api\/matches\/[^/]+\/result$/.test(url.pathname)) return handleResult(res, url, url.pathname.split("/")[3]);
    if (req.method === "GET" && url.pathname === "/api/leaderboard") return handleLeaderboard(res);
    serveFile(req, res, url);
  } catch (error) {
    sendJson(res, 500, { error: error.message || "Server error" });
  }
});

server.listen(port, host, () => {
  if (process.stdout.writable) {
    console.log(`Maxx Me prototype running at http://${host}:${port}`);
  }
});
