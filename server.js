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
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
  ".task": "application/octet-stream",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml"
};

const sessions = new Map();
const oauthStates = new Map();
const waiting = [];
const queueResults = new Map();
const customRooms = new Map();
const matches = new Map();
const presence = new Map();
const presenceTtlMs = 45000;
const waitingTtlMs = 1000 * 60 * 30;
const sessionTtlMs = 1000 * 60 * 60 * 24 * 30;
const rankLadder = [
  { key: "sub-3", name: "Sub-3", icon: "🪨", minElo: 0 },
  { key: "sub-4", name: "Sub-4", icon: "🌱", minElo: 900 },
  { key: "sub-5", name: "Sub-5", icon: "🔰", minElo: 1100 },
  { key: "normie", name: "Normie", icon: "🙂", minElo: 1300 },
  { key: "prettyboy", name: "Prettyboy", icon: "✨", minElo: 1500 },
  { key: "chadlite", name: "Chadlite", icon: "⚔️", minElo: 1800 },
  { key: "chad", name: "Chad", icon: "🗿", minElo: 2100 },
  { key: "mogger", name: "Mogger", icon: "💎", minElo: 2500 },
  { key: "elite-mogger", name: "Elite Mogger", icon: "👑", minElo: 3000 },
  { key: "silent-mogger", name: "Silent Mogger", icon: "🥷", minElo: 3600 }
];

function makeId(prefix = "") {
  return `${prefix}${crypto.randomBytes(16).toString("hex")}`;
}

function loadDb() {
  fs.mkdirSync(dbDir, { recursive: true });
  if (!fs.existsSync(dbFile)) {
    const empty = { accounts: {}, sessions: {}, matchHistory: [] };
    fs.writeFileSync(dbFile, JSON.stringify(empty, null, 2));
    return empty;
  }
  const db = JSON.parse(fs.readFileSync(dbFile, "utf8"));
  db.accounts ||= {};
  db.sessions ||= {};
  db.matchHistory ||= [];
  return db;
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

function isSecureRequest(req) {
  return req.headers["x-forwarded-proto"] === "https" || Boolean(req.socket.encrypted);
}

function getBaseUrl(req) {
  const proto = req.headers["x-forwarded-proto"] || (req.socket.encrypted ? "https" : "http");
  return `${proto}://${req.headers.host}`;
}

function setCookie(req, res, name, value, options = {}) {
  const attrs = [`${name}=${encodeURIComponent(value)}`, "Path=/", "SameSite=Lax"];
  if (options.httpOnly !== false) attrs.push("HttpOnly");
  if (options.maxAge !== undefined) attrs.push(`Max-Age=${options.maxAge}`);
  if (options.secure ?? isSecureRequest(req)) attrs.push("Secure");
  const existing = res.getHeader("Set-Cookie");
  const cookies = Array.isArray(existing) ? existing : existing ? [existing] : [];
  res.setHeader("Set-Cookie", [...cookies, attrs.join("; ")]);
}

function clearCookie(req, res, name) {
  setCookie(req, res, name, "", { maxAge: 0 });
}

function getSession(req) {
  const sid = parseCookies(req).maxxme_sid;
  if (!sid) return null;
  const memorySession = sessions.get(sid);
  if (memorySession && memorySession.expiresAt > Date.now()) return { ...memorySession, id: sid };

  const db = loadDb();
  const storedSession = db.sessions[sid];
  if (!storedSession) return null;
  if (storedSession.expiresAt <= Date.now()) {
    delete db.sessions[sid];
    saveDb(db);
    return null;
  }

  sessions.set(sid, storedSession);
  return { ...storedSession, id: sid };
}

function getUser(req) {
  const session = getSession(req);
  if (!session) return null;
  const db = loadDb();
  return db.accounts[session.userId] || null;
}

function createLoginSession(req, res, userId) {
  const sid = makeId("sess_");
  const session = {
    userId,
    createdAt: Date.now(),
    expiresAt: Date.now() + sessionTtlMs
  };
  sessions.set(sid, session);
  const db = loadDb();
  db.sessions[sid] = session;
  saveDb(db);
  setCookie(req, res, "maxxme_sid", sid, { maxAge: Math.floor(sessionTtlMs / 1000) });
  return sid;
}

function destroyLoginSession(req, res) {
  const sid = parseCookies(req).maxxme_sid;
  if (sid) {
    sessions.delete(sid);
    const db = loadDb();
    if (db.sessions[sid]) {
      delete db.sessions[sid];
      saveDb(db);
    }
  }
  clearCookie(req, res, "maxxme_sid");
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
  const rank = getRank(account.elo);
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
    rank: rank.name,
    rankIcon: rank.icon,
    rankKey: rank.key,
    nextRank: rank.next?.name || "Maxed",
    nextRankElo: rank.next?.minElo || null,
    rankProgress: rank.progress,
    tier: rank.key,
    appeal: account.appeal || 5
  };
}

function getRank(elo) {
  const score = Number(elo) || 0;
  let current = rankLadder[0];
  let currentIndex = 0;
  for (let index = 0; index < rankLadder.length; index += 1) {
    if (score >= rankLadder[index].minElo) {
      current = rankLadder[index];
      currentIndex = index;
    }
  }
  const next = rankLadder[currentIndex + 1] || null;
  const progress = next
    ? ((score - current.minElo) / (next.minElo - current.minElo)) * 100
    : 100;
  return {
    ...current,
    next,
    progress: Math.min(100, Math.max(8, Math.round(progress)))
  };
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

  for (const [code, room] of customRooms) {
    if (now - room.createdAt > waitingTtlMs || (room.matchId && now - room.updatedAt > 120000)) {
      customRooms.delete(code);
    }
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

function handleIceConfig(res) {
  const iceServers = [{ urls: "stun:stun.l.google.com:19302" }];
  if (process.env.TURN_URL) {
    iceServers.push({
      urls: process.env.TURN_URL.split(",").map((url) => url.trim()).filter(Boolean),
      username: process.env.TURN_USERNAME || "",
      credential: process.env.TURN_CREDENTIAL || ""
    });
  }
  sendJson(res, 200, { iceServers });
}

function handleGoogleStart(req, res) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${getBaseUrl(req)}/auth/google/callback`;

  if (!clientId || !clientSecret) {
    sendHtml(res, `
      <main style="font-family:system-ui;background:#09070f;color:white;min-height:100vh;display:grid;place-items:center;padding:24px">
        <section style="max-width:620px;border:1px solid #7b4bff;border-radius:24px;padding:28px;background:#180d24">
          <h1>Google OAuth not configured</h1>
          <p>Set these environment variables, then restart the server:</p>
          <pre>GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=${redirectUri}</pre>
          <p>Add the redirect URI above in Google Cloud Console.</p>
          <a style="color:#ffe284" href="/">Back to Maxx Me</a>
        </section>
      </main>
    `);
    return;
  }

  const state = makeId("oauth_");
  oauthStates.set(state, { createdAt: Date.now(), redirectUri });
  setCookie(req, res, "maxxme_oauth_state", state, { maxAge: 600 });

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
  const oauthState = oauthStates.get(state);
  const redirectUri = oauthState?.redirectUri || process.env.GOOGLE_REDIRECT_URI || `${getBaseUrl(req)}/auth/google/callback`;

  if (!code || !state || cookies.maxxme_oauth_state !== state || !oauthState || Date.now() - oauthState.createdAt > 600000) {
    sendJson(res, 400, { error: "Invalid Google OAuth state." });
    return;
  }
  oauthStates.delete(state);
  clearCookie(req, res, "maxxme_oauth_state");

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
  if (!claims?.sub || claims.aud !== process.env.GOOGLE_CLIENT_ID || Number(claims.exp || 0) * 1000 <= Date.now()) {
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
    lastLoginAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  saveDb(db);

  createLoginSession(req, res, id);
  res.writeHead(302, { Location: "/" });
  res.end();
}

function handleLogout(req, res) {
  destroyLoginSession(req, res);
  if (req.method === "POST") {
    sendJson(res, 200, { ok: true });
    return;
  }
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

function makeParticipant(req, body) {
  const user = getUser(req);
  return {
    id: makeId("p_"),
    userId: user?.id || null,
    name: user?.name || String(body.name || "Guest").slice(0, 20),
    region: user?.region || body.region || "Global",
    elo: user?.elo || Number(body.elo || 1200),
    ranked: Boolean(user),
    joinedAt: Date.now()
  };
}

async function handleQueue(req, res) {
  cleanupRealtimeState();
  const body = await readJson(req);
  const participant = makeParticipant(req, body);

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

function makeRoomCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let index = 0; index < 5; index += 1) {
    code += alphabet[crypto.randomInt(alphabet.length)];
  }
  return code;
}

function normalizeRoomCode(value) {
  return String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
}

async function handleCustomCreate(req, res) {
  cleanupRealtimeState();
  const body = await readJson(req);
  const host = makeParticipant(req, body);
  let code = makeRoomCode();
  while (customRooms.has(code)) code = makeRoomCode();
  customRooms.set(code, {
    code,
    host,
    guest: null,
    matchId: null,
    createdAt: Date.now(),
    updatedAt: Date.now()
  });
  sendJson(res, 200, { roomCode: code, participantId: host.id, waiting: true });
}

async function handleCustomJoin(req, res, code) {
  cleanupRealtimeState();
  const roomCode = normalizeRoomCode(code);
  const room = customRooms.get(roomCode);
  if (!room) {
    sendJson(res, 404, { error: "Custom room not found." });
    return;
  }
  if (room.matchId) {
    sendJson(res, 409, { error: "That custom room already started." });
    return;
  }

  const body = await readJson(req);
  const guest = makeParticipant(req, body);
  if (guest.id === room.host.id) {
    sendJson(res, 400, { error: "Open this code in another tab or send it to a friend." });
    return;
  }

  const match = createMatch(room.host, guest, { ranked: false });
  room.guest = guest;
  room.matchId = match.id;
  room.updatedAt = Date.now();
  queueResults.set(room.host.id, makeMatchPayload(match, room.host.id));
  sendJson(res, 200, { participantId: guest.id, roomCode, match: makeMatchPayload(match, guest.id) });
}

function handleCustomPoll(res, url, code) {
  cleanupRealtimeState();
  const roomCode = normalizeRoomCode(code);
  const participantId = url.searchParams.get("participantId");
  const payload = queueResults.get(participantId);
  if (payload) {
    queueResults.delete(participantId);
    sendJson(res, 200, { roomCode, match: payload });
    return;
  }
  const room = customRooms.get(roomCode);
  if (!room) {
    sendJson(res, 404, { error: "Custom room expired." });
    return;
  }
  sendJson(res, 200, { roomCode, waiting: !room.matchId });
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
  const stillWaiting = playerIndex >= 0;
  sendJson(res, 200, { waiting: stillWaiting });
}

function createMatch(a, b, options = {}) {
  const match = {
    id: makeId("m_"),
    participants: { [a.id]: a, [b.id]: b },
    order: [a.id, b.id],
    signals: { [a.id]: [], [b.id]: [] },
    scores: {},
    result: null,
    ranked: options.ranked !== false,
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
    ranked: match.ranked,
    peer: {
      name: peer.name,
      region: peer.region,
      elo: peer.elo,
      ranked: peer.ranked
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
  const aDelta = match.ranked ? Math.round(k * (aResult - expectedA)) : 0;
  const bDelta = match.ranked ? Math.round(k * (bResult - expectedB)) : 0;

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
  if (match.ranked) {
    updateAccountForMatch(db, a, aDelta, match.result.outcomes[aId], aScore);
    updateAccountForMatch(db, b, bDelta, match.result.outcomes[bId], bScore);
  }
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
    .map(({ email, picture, ...player }) => player)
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
    if (req.method === "GET" && url.pathname === "/api/ice") return handleIceConfig(res);
    if (req.method === "POST" && url.pathname === "/api/presence") return handlePresence(req, res);
    if (req.method === "GET" && url.pathname === "/auth/google") return handleGoogleStart(req, res);
    if (req.method === "GET" && url.pathname === "/auth/google/callback") return handleGoogleCallback(req, res, url);
    if ((req.method === "GET" || req.method === "POST") && url.pathname === "/auth/logout") return handleLogout(req, res);
    if (req.method === "POST" && url.pathname === "/api/profile") return handleProfile(req, res);
    if (req.method === "POST" && url.pathname === "/api/queue") return handleQueue(req, res);
    if (req.method === "GET" && url.pathname.startsWith("/api/queue/")) return handleQueuePoll(req, res, url.pathname.split("/").pop());
    if (req.method === "POST" && url.pathname === "/api/customs") return handleCustomCreate(req, res);
    if (req.method === "GET" && /^\/api\/customs\/[^/]+$/.test(url.pathname)) return handleCustomPoll(res, url, url.pathname.split("/")[3]);
    if (req.method === "POST" && /^\/api\/customs\/[^/]+\/join$/.test(url.pathname)) return handleCustomJoin(req, res, url.pathname.split("/")[3]);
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
