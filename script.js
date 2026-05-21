const storageKey = "maxxme-local-state";
const adultKey = "maxxme-adult-ok";
const cameraVerifiedKey = "maxxme-camera-verified";
const clientIdKey = "maxxme-client-id";
const matchScanSeconds = 15;
const mediaPipeSources = [
  {
    name: "Maxx Me local MediaPipe",
    module: "/vendor/mediapipe/tasks-vision/0.10.35/vision_bundle.mjs",
    wasm: "/vendor/mediapipe/tasks-vision/0.10.35/wasm",
    model: "/vendor/mediapipe/models/face_landmarker.task"
  },
  {
    name: "jsDelivr 0.10.35",
    module: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/vision_bundle.mjs",
    wasm: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm",
    model: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task"
  },
  {
    name: "unpkg 0.10.35",
    module: "https://unpkg.com/@mediapipe/tasks-vision@0.10.35/vision_bundle.mjs",
    wasm: "https://unpkg.com/@mediapipe/tasks-vision@0.10.35/wasm",
    model: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task"
  },
  {
    name: "jsDelivr 0.10.21",
    module: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs",
    wasm: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm",
    model: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task"
  }
];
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

const state = {
  view: "home",
  clientId: null,
  session: { authenticated: false, user: null },
  profile: {
    name: "Guest",
    region: "Global",
    elo: 1200,
    wins: 0,
    losses: 0,
    draws: 0,
    streak: 0
  },
  cameraReady: false,
  cameraVerified: false,
  challengeStep: 0,
  challengeRaf: null,
  challengeEvidence: null,
  queueTimer: null,
  queueProgress: 0,
  queueParticipantId: null,
  customTimer: null,
  customRoomCode: null,
  customParticipantId: null,
  labRaf: null,
  labSamples: [],
  labBest: 0,
  match: null,
  peer: null,
  dataChannel: null,
  signalingTimer: null,
  resultTimer: null,
  matchTimer: null,
  matchSeconds: matchScanSeconds,
  presenceTimer: null,
  localStream: null,
  remoteStream: null,
  ai: null,
  aiLoadError: "",
  aiSource: "",
  scoreSamples: [],
  localScore: null,
  lastLandmarks: null,
  coverFrames: 0,
  lastRatingRefreshAt: 0,
  scanLive: false,
  scoreSubmitted: false,
  regionFilter: "global",
  rankFilter: "all"
};

const byId = (id) => document.getElementById(id);
const els = {
  ageGate: byId("age-gate"),
  ageEnter: byId("age-enter"),
  ageExit: byId("age-exit"),
  onlineCount: byId("online-count"),
  profileInitial: byId("profile-initial"),
  profileName: byId("profile-name"),
  claimButton: byId("claim-button"),
  claimLeaderboard: byId("claim-leaderboard"),
  googleSignin: byId("google-signin"),
  googleLogout: byId("google-logout"),
  enterArena: byId("enter-arena"),
  customsButton: byId("customs-button"),
  labButton: byId("lab-button"),
  leaderboardButton: byId("leaderboard-button"),
  cameraPreview: byId("camera-preview"),
  cameraPlaceholder: byId("camera-placeholder"),
  cameraPlaceholderText: byId("camera-placeholder-text"),
  permissionHelp: byId("permission-help"),
  cameraStatus: byId("camera-status"),
  cameraExit: byId("camera-exit"),
  retryCamera: byId("retry-camera"),
  challengeButton: byId("challenge-button"),
  menuPlayerName: byId("menu-player-name"),
  menuRank: byId("menu-rank"),
  menuElo: byId("menu-elo"),
  menuRecord: byId("menu-record"),
  menuStanding: byId("menu-standing"),
  menuPeak: byId("menu-peak"),
  menuNextRank: byId("menu-next-rank"),
  menuRankProgress: byId("menu-rank-progress"),
  meterFill: byId("meter-fill"),
  queueFill: byId("queue-fill"),
  queueStatus: byId("queue-status"),
  queueGoogle: byId("queue-google"),
  queueElo: byId("queue-elo"),
  queueRegion: byId("queue-region"),
  customStatus: byId("custom-status"),
  customHost: byId("custom-host"),
  customJoin: byId("custom-join"),
  customCodeInput: byId("custom-code-input"),
  customRoom: byId("custom-room"),
  customRoomCode: byId("custom-room-code"),
  customCopyCode: byId("custom-copy-code"),
  customFill: byId("custom-fill"),
  labVideo: byId("lab-video"),
  labOverlay: byId("lab-overlay"),
  labPlaceholder: byId("lab-placeholder"),
  labScore: byId("lab-score"),
  labBest: byId("lab-best"),
  labDom: byId("lab-dom"),
  labStatus: byId("lab-status"),
  labStart: byId("lab-start"),
  labReset: byId("lab-reset"),
  arenaVideo: byId("arena-video"),
  arenaPlaceholder: byId("arena-placeholder"),
  localOverlay: byId("local-overlay"),
  remoteVideo: byId("remote-video"),
  arenaPlayerName: byId("arena-player-name"),
  arenaPlayerElo: byId("arena-player-elo"),
  opponentAvatar: byId("opponent-avatar"),
  opponentName: byId("opponent-name"),
  opponentElo: byId("opponent-elo"),
  matchClock: byId("match-clock"),
  matchStatus: byId("match-status"),
  localScore: byId("local-score"),
  remoteScore: byId("remote-score"),
  localDom: byId("local-dom"),
  localFlaw: byId("local-flaw"),
  submitScore: byId("submit-score"),
  forfeitRound: byId("forfeit-round"),
  nextRound: byId("next-round"),
  resultOverlay: byId("result-overlay"),
  resultKicker: byId("result-kicker"),
  resultTitle: byId("result-title"),
  resultSummary: byId("result-summary"),
  resultLocalScore: byId("result-local-score"),
  resultPeerScore: byId("result-peer-score"),
  resultNext: byId("result-next"),
  reportButton: byId("report-button"),
  chatLog: byId("chat-log"),
  chatForm: byId("chat-form"),
  chatInput: byId("chat-input"),
  podium: byId("podium"),
  rankList: byId("rank-list"),
  leaderboardEmpty: byId("leaderboard-empty"),
  seasonCountdown: byId("season-countdown"),
  profileDialog: byId("profile-dialog"),
  profileDialogTitle: byId("profile-dialog-title"),
  authNote: byId("auth-note"),
  profileForm: byId("profile-form"),
  displayNameInput: byId("display-name-input"),
  regionInput: byId("region-input"),
  profileElo: byId("profile-elo"),
  profileWins: byId("profile-wins"),
  profileLosses: byId("profile-losses"),
  reportDialog: byId("report-dialog"),
  reportForm: byId("report-form")
};

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    credentials: "same-origin",
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    throw new Error(data?.error || `Request failed: ${response.status}`);
  }
  return data;
}

function getClientId() {
  let id = localStorage.getItem(clientIdKey);
  if (!id) {
    id = crypto.randomUUID ? crypto.randomUUID() : `client-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    localStorage.setItem(clientIdKey, id);
  }
  return id;
}

function formatOnlineCount(count) {
  const safeCount = Math.max(0, Number(count || 0));
  return safeCount >= 1000 ? `${(safeCount / 1000).toFixed(1)}K` : String(safeCount);
}

async function updatePresence() {
  if (!state.clientId) return;
  try {
    const stats = await api("/api/presence", {
      method: "POST",
      body: {
        clientId: state.clientId,
        view: state.view,
        matchId: state.match?.id || ""
      }
    });
    els.onlineCount.textContent = formatOnlineCount(stats.online);
  } catch {
    try {
      const stats = await api("/api/stats");
      els.onlineCount.textContent = formatOnlineCount(stats.online);
    } catch {
      els.onlineCount.textContent = "0";
    }
  }
}

function startPresenceHeartbeat() {
  updatePresence();
  if (state.presenceTimer) clearInterval(state.presenceTimer);
  state.presenceTimer = setInterval(updatePresence, 10000);
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved?.profile) state.profile = { ...state.profile, ...saved.profile };
    state.cameraVerified = localStorage.getItem(cameraVerifiedKey) === "true";
  } catch {
    localStorage.removeItem(storageKey);
  }
}

function saveState() {
  if (state.session.authenticated) return;
  localStorage.setItem(storageKey, JSON.stringify({ profile: state.profile }));
}

async function loadSession() {
  try {
    const session = await api("/api/session");
    state.session = session;
    if (session.authenticated && session.user) {
      state.profile = {
        name: session.user.name || "Guest",
        region: session.user.region || "Global",
        elo: session.user.elo || 1200,
        wins: session.user.wins || 0,
        losses: session.user.losses || 0,
        draws: session.user.draws || 0,
        streak: session.user.streak || 0
      };
    }
  } catch {
    state.session = { authenticated: false, user: null };
  }
}

function showView(view) {
  state.view = view;
  document.querySelectorAll(".view").forEach((node) => {
    node.classList.toggle("is-active", node.id === `${view}-view`);
  });

  if (view !== "arena") cleanupPeer();
  if (view !== "queue") stopQueue();
  if (view !== "custom") stopCustomRoom();
  if (view !== "lab") stopLabScan();
  if (!["camera", "arena", "queue", "custom", "lab", "home"].includes(view)) stopCamera();
  updatePresence();
}

function updateProfileUi() {
  const rank = getRank(state.profile.elo);
  const initial = state.profile.name.trim().charAt(0).toUpperCase() || "M";
  const label = state.session.authenticated ? state.profile.name : "Guest";
  els.profileInitial.textContent = initial;
  els.profileName.textContent = state.session.authenticated ? label : "Login";
  els.claimLeaderboard.textContent = state.session.authenticated ? state.profile.name : "Login With Google";
  els.profileDialogTitle.textContent = state.session.authenticated ? "Your Account" : "Login With Google";
  els.authNote.textContent = state.session.authenticated
    ? `Logged in with Google as ${state.session.user?.email || state.profile.name}.`
    : "Login with Google to save ELO, wins, losses, and your display name.";
  els.googleSignin.textContent = state.session.authenticated ? "Logged In With Google" : "Login With Google";
  els.googleSignin.disabled = state.session.authenticated;
  els.googleLogout.hidden = !state.session.authenticated;
  els.profileElo.textContent = state.profile.elo;
  els.profileWins.textContent = state.profile.wins;
  els.profileLosses.textContent = state.profile.losses;
  els.arenaPlayerName.textContent = state.profile.name;
  els.arenaPlayerElo.textContent = state.profile.elo;
  els.queueElo.textContent = state.profile.elo;
  els.queueRegion.textContent = state.profile.region;
  els.menuPlayerName.textContent = state.profile.name;
  els.menuRank.textContent = formatRank(rank);
  els.menuElo.textContent = state.profile.elo;
  els.menuRecord.textContent = `${state.profile.wins}W - ${state.profile.losses}L`;
  els.menuStanding.textContent = state.session.authenticated ? "Ranked" : "Unranked";
  els.menuPeak.textContent = `${Math.max(state.profile.elo, 1200)} ELO`;
  els.menuNextRank.textContent = rank.next ? formatRank(rank.next) : "👑 Maxed";
  els.menuRankProgress.style.width = `${rank.progress}%`;
  els.displayNameInput.value = state.profile.name === "Guest" ? "" : state.profile.name;
  els.regionInput.value = state.profile.region;
}

function setAdultGate() {
  els.ageGate.hidden = localStorage.getItem(adultKey) === "true";
}

function enforceCameraGate() {
  if (localStorage.getItem(adultKey) !== "true") return;
  if (state.cameraVerified) {
    showView("home");
    return;
  }
  showView("camera");
  els.cameraExit.hidden = true;
  els.cameraPlaceholderText.textContent = "Camera check required";
  els.retryCamera.hidden = true;
  els.challengeButton.hidden = true;
  els.cameraStatus.textContent = "AI will unlock the menu after it sees align, blink, and head turn.";
  startCameraCheck();
}

function showCameraBlocked(message) {
  stopCameraChallenge();
  state.cameraReady = false;
  els.cameraPlaceholder.hidden = false;
  els.permissionHelp.hidden = false;
  els.retryCamera.hidden = false;
  els.challengeButton.hidden = true;
  els.cameraPlaceholderText.textContent = "Camera access is blocked";
  els.cameraStatus.textContent = message || "Your browser is refusing to re-ask for camera permission for this site. Enable camera access to unlock the menu.";
}

async function startCameraCheck({ requireVerification = true } = {}) {
  if (requireVerification) showView("camera");
  stopCameraChallenge();
  state.challengeStep = 0;
  state.challengeEvidence = {
    alignedFrames: 0,
    seenOpenEyes: false,
    blinkFrames: 0,
    turnFrames: 0
  };
  updateChallenge();
  els.permissionHelp.hidden = true;
  els.cameraPlaceholder.hidden = false;
  els.retryCamera.hidden = true;
  els.challengeButton.hidden = true;
  els.cameraPlaceholderText.textContent = "Loading camera check";
  els.cameraStatus.textContent = "Requesting camera access...";

  if (!navigator.mediaDevices?.getUserMedia) {
    showCameraBlocked("Camera access is unavailable in this browser context. Use a browser with camera support to unlock the menu.");
    return;
  }

  try {
    if (state.ai === false) {
      state.ai = null;
      state.aiLoadError = "";
    }
    state.localStream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
      audio: true
    });
    state.cameraReady = true;
    els.cameraPreview.srcObject = state.localStream;
    els.cameraPlaceholder.hidden = true;
    els.permissionHelp.hidden = true;
    els.cameraStatus.textContent = requireVerification
      ? "Camera connected. Loading AI face model..."
      : "Camera connected.";
    if (requireVerification && !state.cameraVerified) startAutoCameraChallenge();
  } catch {
    showCameraBlocked();
  }
}

function stopCamera() {
  stopCameraChallenge();
  if (state.localStream) {
    state.localStream.getTracks().forEach((track) => track.stop());
  }
  state.localStream = null;
  els.cameraPreview.srcObject = null;
  els.arenaVideo.srcObject = null;
  els.labVideo.srcObject = null;
  els.arenaPlaceholder.hidden = false;
  els.labPlaceholder.hidden = false;
}

function stopCameraChallenge() {
  if (state.challengeRaf) cancelAnimationFrame(state.challengeRaf);
  state.challengeRaf = null;
}

function updateChallenge() {
  const status = [
    "Center your face in frame.",
    "Blink once to confirm you are live.",
    "Turn your head slightly, then face forward.",
    "Session gate complete."
  ];

  document.querySelectorAll(".challenge-steps li").forEach((step, index) => {
    step.classList.toggle("is-active", index === state.challengeStep);
    step.classList.toggle("is-done", index < state.challengeStep);
  });

  els.meterFill.style.width = `${Math.min(state.challengeStep, 4) * 25}%`;
  els.challengeButton.hidden = true;
  if (state.cameraReady) els.cameraStatus.textContent = status[state.challengeStep] || status[0];
}

function completeCameraCheck() {
  stopCameraChallenge();
  state.challengeStep = 3;
  state.cameraVerified = true;
  localStorage.setItem(cameraVerifiedKey, "true");
  updateChallenge();
  els.meterFill.style.width = "100%";
  els.cameraExit.hidden = false;
  els.retryCamera.hidden = true;
  els.cameraStatus.textContent = "AI verification complete. Unlocking menu.";
  setTimeout(() => {
    if (state.view === "camera") showView("home");
  }, 650);
}

async function getCameraCheckLandmarks() {
  if (!els.cameraPreview.videoWidth || !els.cameraPreview.videoHeight) {
    return { modelReady: true, points: null };
  }

  if (!state.ai && state.ai !== false && state.view === "camera") {
    els.cameraStatus.textContent = "Downloading AI face model. This can take a few seconds.";
  }
  const ai = await initFaceAi();
  if (!ai) return { modelReady: false, points: null };

  try {
    const result = ai.detectForVideo(els.cameraPreview, performance.now());
    return { modelReady: true, points: result.faceLandmarks?.[0] || null };
  } catch {
    return { modelReady: false, points: null };
  }
}

function getCheckMetrics(points) {
  const p = (index) => points[index];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const forehead = p(10);
  const chin = p(152);
  const leftJaw = p(234);
  const rightJaw = p(454);
  const nose = p(1);
  const leftEyeOuter = p(33);
  const leftEyeInner = p(133);
  const leftEyeUpper = p(159);
  const leftEyeLower = p(145);
  const rightEyeOuter = p(263);
  const rightEyeInner = p(362);
  const rightEyeUpper = p(386);
  const rightEyeLower = p(374);

  if (![forehead, chin, leftJaw, rightJaw, nose, leftEyeOuter, leftEyeInner, leftEyeUpper, leftEyeLower, rightEyeOuter, rightEyeInner, rightEyeUpper, rightEyeLower].every(Boolean)) {
    return null;
  }

  const faceWidth = Math.max(0.001, dist(leftJaw, rightJaw));
  const faceHeight = dist(forehead, chin);
  const centerOffset = Math.hypot(nose.x - 0.5, nose.y - 0.5);
  const leftEar = dist(leftEyeUpper, leftEyeLower) / Math.max(0.001, dist(leftEyeOuter, leftEyeInner));
  const rightEar = dist(rightEyeUpper, rightEyeLower) / Math.max(0.001, dist(rightEyeOuter, rightEyeInner));
  const eyeOpenRatio = (leftEar + rightEar) / 2;
  const yaw = (nose.x - ((leftJaw.x + rightJaw.x) / 2)) / faceWidth;

  return {
    aligned: centerOffset < 0.17 && faceWidth > 0.18 && faceHeight > 0.24,
    eyesOpen: eyeOpenRatio > 0.18,
    blink: eyeOpenRatio < 0.13,
    turned: Math.abs(yaw) > 0.12
  };
}

function startAutoCameraChallenge() {
  stopCameraChallenge();
  state.challengeEvidence = state.challengeEvidence || {
    alignedFrames: 0,
    seenOpenEyes: false,
    blinkFrames: 0,
    turnFrames: 0
  };

  const scan = async () => {
    if (state.view !== "camera" || state.cameraVerified) return;
    const { modelReady, points } = await getCameraCheckLandmarks();

    if (!modelReady) {
      els.retryCamera.hidden = false;
      els.cameraStatus.textContent = "AI model could not load from the CDN. Tap retry to use the backup loader.";
      return;
    }

    if (!points) {
      els.cameraStatus.textContent = "AI is looking for a clear face.";
      state.challengeRaf = requestAnimationFrame(scan);
      return;
    }

    const metrics = getCheckMetrics(points);
    if (!metrics) {
      els.cameraStatus.textContent = "AI needs your full face and both eyes visible.";
      state.challengeRaf = requestAnimationFrame(scan);
      return;
    }

    const evidence = state.challengeEvidence;
    if (state.challengeStep === 0) {
      evidence.alignedFrames = metrics.aligned ? evidence.alignedFrames + 1 : Math.max(0, evidence.alignedFrames - 1);
      els.meterFill.style.width = `${Math.min(24, evidence.alignedFrames * 2)}%`;
      els.cameraStatus.textContent = metrics.aligned ? "Hold still while AI confirms alignment." : "Center your face in the frame.";
      if (evidence.alignedFrames >= 12) {
        state.challengeStep = 1;
        updateChallenge();
      }
    } else if (state.challengeStep === 1) {
      if (metrics.eyesOpen) evidence.seenOpenEyes = true;
      if (evidence.seenOpenEyes && metrics.blink) evidence.blinkFrames += 1;
      els.meterFill.style.width = `${35 + Math.min(25, evidence.blinkFrames * 12)}%`;
      els.cameraStatus.textContent = "Blink once. AI is checking that you are live.";
      if (evidence.blinkFrames >= 2) {
        state.challengeStep = 2;
        updateChallenge();
      }
    } else if (state.challengeStep === 2) {
      evidence.turnFrames = metrics.turned ? evidence.turnFrames + 1 : Math.max(0, evidence.turnFrames - 1);
      els.meterFill.style.width = `${65 + Math.min(30, evidence.turnFrames * 4)}%`;
      els.cameraStatus.textContent = metrics.turned ? "Head turn detected. Hold for a moment." : "Turn your head slightly left or right.";
      if (evidence.turnFrames >= 8) {
        completeCameraCheck();
        return;
      }
    }

    state.challengeRaf = requestAnimationFrame(scan);
  };

  state.challengeRaf = requestAnimationFrame(scan);
}

async function ensureMatchCamera() {
  if (!state.cameraVerified) {
    startCameraCheck();
    return false;
  }
  if (!state.localStream) {
    await startCameraCheck({ requireVerification: false });
    if (!state.localStream) return false;
  }
  return true;
}

async function startQueue() {
  if (!(await ensureMatchCamera())) return;
  showView("queue");
  cleanupPeer();
  stopQueue();
  state.queueProgress = 8;
  els.queueFill.style.width = "8%";
  els.queueGoogle.classList.toggle("is-visible", !state.session.authenticated);
  els.queueStatus.textContent = state.session.authenticated
    ? "Entering ranked matchmaking..."
    : "Entering guest matchmaking. Login with Google to save ranked ELO.";

  try {
    const result = await api("/api/queue", {
      method: "POST",
      body: {
        name: state.profile.name,
        region: state.profile.region,
        elo: state.profile.elo,
        ranked: state.session.authenticated
      }
    });
    state.queueParticipantId = result.participantId;
    if (result.match) {
      startMatch(result.match);
      return;
    }
    pollQueue();
  } catch (error) {
    els.queueStatus.textContent = error.message;
  }
}

function pollQueue() {
  stopQueue();
  state.queueTimer = setInterval(async () => {
    state.queueProgress = Math.min(92, state.queueProgress + 4 + Math.random() * 6);
    els.queueFill.style.width = `${state.queueProgress}%`;
    els.queueStatus.textContent = state.queueProgress > 55
      ? "Waiting for another real player. Keep this tab open."
      : "Scanning live arena for real players...";

    try {
      const result = await api(`/api/queue/${state.queueParticipantId}`);
      if (result.match) {
        stopQueue();
        els.queueFill.style.width = "100%";
        startMatch(result.match);
      } else if (result.waiting === false) {
        stopQueue();
        els.queueStatus.textContent = "Queue refreshed. Rejoining live matchmaking...";
        setTimeout(startQueue, 700);
      }
    } catch (error) {
      stopQueue();
      els.queueStatus.textContent = error.message;
    }
  }, 1000);
}

function stopQueue() {
  if (state.queueTimer) clearInterval(state.queueTimer);
  state.queueTimer = null;
}

function openCustoms() {
  showView("custom");
  els.customStatus.textContent = "Host a room code or join a friend. Custom matches do not change ELO.";
  els.customRoom.hidden = true;
  els.customFill.style.width = "0%";
}

async function hostCustomRoom() {
  if (!(await ensureMatchCamera())) return;
  showView("custom");
  stopCustomRoom();
  els.customStatus.textContent = "Creating private room...";
  els.customFill.style.width = "12%";
  try {
    const result = await api("/api/customs", {
      method: "POST",
      body: {
        name: state.profile.name,
        region: state.profile.region,
        elo: state.profile.elo
      }
    });
    state.customRoomCode = result.roomCode;
    state.customParticipantId = result.participantId;
    els.customRoom.hidden = false;
    els.customRoomCode.textContent = result.roomCode;
    els.customStatus.textContent = "Room is live. Share this code and keep the tab open.";
    pollCustomRoom();
  } catch (error) {
    els.customStatus.textContent = error.message;
  }
}

async function joinCustomRoom() {
  if (!(await ensureMatchCamera())) return;
  const code = els.customCodeInput.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!code) {
    els.customStatus.textContent = "Enter a room code first.";
    return;
  }
  stopCustomRoom();
  els.customStatus.textContent = `Joining room ${code}...`;
  els.customFill.style.width = "40%";
  try {
    const result = await api(`/api/customs/${encodeURIComponent(code)}/join`, {
      method: "POST",
      body: {
        name: state.profile.name,
        region: state.profile.region,
        elo: state.profile.elo
      }
    });
    state.customRoomCode = code;
    state.customParticipantId = result.participantId;
    els.customFill.style.width = "100%";
    if (result.match) startMatch(result.match);
  } catch (error) {
    els.customStatus.textContent = error.message;
  }
}

function pollCustomRoom() {
  stopCustomRoom();
  let progress = 18;
  state.customTimer = setInterval(async () => {
    progress = Math.min(94, progress + 5);
    els.customFill.style.width = `${progress}%`;
    try {
      const result = await api(`/api/customs/${encodeURIComponent(state.customRoomCode)}?participantId=${encodeURIComponent(state.customParticipantId)}`);
      if (result.match) {
        stopCustomRoom();
        els.customFill.style.width = "100%";
        startMatch(result.match);
      }
    } catch (error) {
      stopCustomRoom();
      els.customStatus.textContent = error.message;
    }
  }, 1000);
}

function stopCustomRoom() {
  if (state.customTimer) clearInterval(state.customTimer);
  state.customTimer = null;
}

async function openLab() {
  showView("lab");
  if (!(await ensureMatchCamera())) return;
  els.labVideo.srcObject = state.localStream;
  els.labPlaceholder.hidden = true;
  els.labStatus.textContent = "Lab camera ready. Start a scan when you are centered.";
}

function startLabScan() {
  if (!state.localStream) {
    openLab();
    return;
  }
  stopLabScan();
  state.labSamples = [];
  state.labBest = 0;
  els.labScore.textContent = "...";
  els.labBest.textContent = "--";
  els.labDom.textContent = "🎥 Loading";
  els.labStatus.textContent = "Solo scan running. Hold still, adjust lighting, or refresh rating.";

  const scan = async () => {
    if (state.view !== "lab") return;
    const sample = await getLabFaceScore();
    if (sample?.score) {
      state.labSamples.push(sample.score);
      const average = averageScore(state.labSamples);
      state.labBest = Math.max(state.labBest, average);
      els.labScore.textContent = formatRating(average);
      els.labBest.textContent = formatRating(state.labBest);
    } else if (!state.labSamples.length) {
      els.labScore.textContent = "...";
    }
    state.labRaf = requestAnimationFrame(scan);
  };
  state.labRaf = requestAnimationFrame(scan);
}

async function getLabFaceScore() {
  const video = els.labVideo;
  if (!video.videoWidth || !video.videoHeight) return null;
  const quality = getFrameQuality(video);
  const ai = await initFaceAi();
  if (!ai) {
    els.labDom.textContent = "❌ Model";
    els.labStatus.textContent = "AI model is not ready. Make sure the vendor folder deployed, then refresh.";
    return null;
  }
  try {
    const result = ai.detectForVideo(video, performance.now());
    const landmarks = result.faceLandmarks?.[0] || null;
    drawFaceOverlay(landmarks, els.labOverlay, video);
    if (!landmarks) {
      els.labDom.textContent = quality.lowDetail ? "🖐️ Covered" : "📍 No Face";
      return null;
    }
    return estimateFaceScore(landmarks, quality, { dom: els.labDom, flaw: null });
  } catch {
    els.labDom.textContent = "⚠️ Retry";
    return null;
  }
}

function resetLabRating() {
  state.labSamples = [];
  state.labBest = 0;
  els.labScore.textContent = "...";
  els.labBest.textContent = "--";
  els.labStatus.textContent = "Rating refreshed. Hold your best angle.";
}

function stopLabScan() {
  if (state.labRaf) cancelAnimationFrame(state.labRaf);
  state.labRaf = null;
  if (els.labOverlay) {
    const ctx = els.labOverlay.getContext("2d");
    ctx?.clearRect(0, 0, els.labOverlay.width, els.labOverlay.height);
  }
}

async function startMatch(match) {
  showView("arena");
  state.match = match;
  state.scoreSamples = [];
  state.localScore = null;
  state.lastLandmarks = null;
  state.coverFrames = 0;
  state.lastRatingRefreshAt = 0;
  state.scoreSubmitted = false;
  state.scanLive = false;
  els.localScore.textContent = "--";
  els.remoteScore.textContent = "--";
  els.localDom.textContent = "--";
  els.localFlaw.textContent = "Scanning";
  els.submitScore.hidden = true;
  els.forfeitRound.hidden = true;
  els.nextRound.hidden = false;
  els.nextRound.disabled = true;
  els.nextRound.textContent = "Scanning";
  els.resultOverlay.hidden = true;
  els.resultOverlay.classList.remove("is-win", "is-loss", "is-draw");

  els.arenaPlayerName.textContent = state.profile.name;
  els.arenaPlayerElo.textContent = state.profile.elo;
  els.opponentName.textContent = match.peer.name;
  els.opponentElo.textContent = match.peer.elo;
  els.matchStatus.textContent = "Connecting cameras with WebRTC...";
  els.chatLog.innerHTML = "<p><strong>System</strong> Match connected. Keep it clean.</p>";

  if (state.localStream) {
    els.arenaVideo.srcObject = state.localStream;
    els.arenaVideo.muted = true;
    els.arenaVideo.playsInline = true;
    els.arenaVideo.play().catch(() => {});
    els.arenaPlaceholder.hidden = true;
  } else {
    els.arenaPlaceholder.hidden = false;
  }

  await setupPeerConnection(match);
  startScoringLoop();
}

async function setupPeerConnection(match) {
  cleanupPeer(false);
  const iceServers = await getIceServers();
  const peer = new RTCPeerConnection({
    iceServers
  });
  state.peer = peer;

  state.remoteStream = new MediaStream();
  els.remoteVideo.srcObject = state.remoteStream;
  els.remoteVideo.muted = true;
  els.remoteVideo.playsInline = true;
  els.remoteVideo.classList.remove("is-live");
  els.opponentAvatar.classList.remove("has-video");

  if (state.localStream) {
    state.localStream.getTracks().forEach((track) => peer.addTrack(track, state.localStream));
  }

  const markRemoteLive = () => {
    els.remoteVideo.classList.add("is-live");
    els.opponentAvatar.classList.add("has-video");
    els.remoteVideo.play().catch(() => {});
    if (!state.scanLive && !state.scoreSubmitted) {
      els.matchStatus.textContent = "Opponent camera connected. Waiting for AI to catch your face.";
    }
  };

  els.remoteVideo.onloadedmetadata = markRemoteLive;
  els.remoteVideo.onplaying = markRemoteLive;

  peer.ontrack = (event) => {
    const incoming = event.streams?.[0];
    if (incoming?.getTracks?.().length) {
      incoming.getTracks().forEach((track) => {
        if (!state.remoteStream.getTracks().some((existing) => existing.id === track.id)) {
          state.remoteStream.addTrack(track);
        }
      });
    } else if (event.track && !state.remoteStream.getTracks().some((existing) => existing.id === event.track.id)) {
      state.remoteStream.addTrack(event.track);
    }
    els.remoteVideo.srcObject = state.remoteStream;
    markRemoteLive();
  };

  peer.onicecandidate = (event) => {
    if (event.candidate) sendSignal({ type: "candidate", candidate: event.candidate });
  };

  peer.onconnectionstatechange = () => {
    if (peer.connectionState === "connected") {
      els.remoteVideo.play().catch(() => {});
      if (!state.remoteStream?.getVideoTracks().length && !state.scoreSubmitted) {
        els.matchStatus.textContent = "Peer connected. Waiting for their camera track.";
      }
    }
    if (["failed", "disconnected"].includes(peer.connectionState)) {
      els.matchStatus.textContent = "Connection dropped. Try the next match.";
    }
  };

  if (match.initiator) {
    const channel = peer.createDataChannel("chat");
    attachDataChannel(channel);
    const offer = await peer.createOffer();
    await peer.setLocalDescription(offer);
    await sendSignal({ type: "offer", description: peer.localDescription });
  } else {
    peer.ondatachannel = (event) => attachDataChannel(event.channel);
  }

  state.signalingTimer = setInterval(pollSignals, 500);
}

async function getIceServers() {
  try {
    const config = await api("/api/ice");
    if (Array.isArray(config.iceServers) && config.iceServers.length) return config.iceServers;
  } catch {}
  return [{ urls: "stun:stun.l.google.com:19302" }];
}

function attachDataChannel(channel) {
  state.dataChannel = channel;
  channel.onopen = () => addChatMessage("System", "Secure peer chat opened.");
  channel.onmessage = (event) => addChatMessage(state.match?.peer?.name || "Opponent", event.data);
}

async function sendSignal(payload) {
  if (!state.match) return;
  await api("/api/signal", {
    method: "POST",
    body: {
      matchId: state.match.id,
      participantId: state.match.participantId,
      payload
    }
  });
}

async function pollSignals() {
  if (!state.match || !state.peer) return;
  try {
    const { signals } = await api(`/api/signal?matchId=${encodeURIComponent(state.match.id)}&participantId=${encodeURIComponent(state.match.participantId)}`);
    for (const signal of signals) {
      await handleSignal(signal.payload);
    }
  } catch {
    clearInterval(state.signalingTimer);
  }
}

async function handleSignal(payload) {
  if (!state.peer) return;
  if (payload.type === "offer") {
    await state.peer.setRemoteDescription(payload.description);
    const answer = await state.peer.createAnswer();
    await state.peer.setLocalDescription(answer);
    await sendSignal({ type: "answer", description: state.peer.localDescription });
  } else if (payload.type === "answer") {
    await state.peer.setRemoteDescription(payload.description);
  } else if (payload.type === "candidate") {
    await state.peer.addIceCandidate(payload.candidate);
  }
}

function cleanupPeer(stopLocalCamera = false) {
  if (state.signalingTimer) clearInterval(state.signalingTimer);
  if (state.resultTimer) clearInterval(state.resultTimer);
  state.signalingTimer = null;
  state.resultTimer = null;
  if (state.dataChannel) state.dataChannel.close();
  if (state.peer) state.peer.close();
  state.dataChannel = null;
  state.peer = null;
  state.remoteStream = null;
  els.remoteVideo.srcObject = null;
  els.remoteVideo.onloadedmetadata = null;
  els.remoteVideo.onplaying = null;
  els.remoteVideo.classList.remove("is-live");
  els.opponentAvatar.classList.remove("has-video");
  stopMatchTimer();
  if (stopLocalCamera) stopCamera();
}

async function initFaceAi() {
  if (state.ai || state.ai === false) return state.ai;
  let lastError = null;
  for (const source of mediaPipeSources) {
    try {
      const visionModule = await import(source.module);
      const fileset = await visionModule.FilesetResolver.forVisionTasks(source.wasm);
      const createLandmarker = (delegate) => visionModule.FaceLandmarker.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath: source.model,
          delegate
        },
        runningMode: "VIDEO",
        numFaces: 1
      });
      try {
        state.ai = await createLandmarker("GPU");
      } catch {
        state.ai = await createLandmarker("CPU");
      }
      state.aiSource = source.name;
      state.aiLoadError = "";
      return state.ai;
    } catch (error) {
      lastError = error;
    }
  }

  state.ai = false;
  state.aiLoadError = lastError?.message || "MediaPipe failed to load.";
  console.warn("MediaPipe failed to load.", state.aiLoadError);
  return false;
}

function startScoringLoop() {
  state.scoreSamples = [];
  state.coverFrames = 0;
  state.lastRatingRefreshAt = 0;
  state.scanLive = false;
  stopMatchTimer();
  state.matchSeconds = matchScanSeconds;
  updateClock();
  els.localScore.textContent = "...";
  els.localDom.textContent = "MediaPipe";
  els.localFlaw.textContent = "Warming";
  els.matchStatus.textContent = "Waiting for AI to catch your face. The timer starts after the first valid scan.";

  const sample = async () => {
    if (state.view !== "arena" || state.scoreSubmitted) return;
    const sampleScore = await getCurrentFaceScore();
    if (sampleScore?.refreshed) {
      els.localScore.textContent = "...";
    } else if (sampleScore?.score) {
      if (!state.scanLive) {
        state.scanLive = true;
        startMatchTimer();
        els.matchStatus.textContent = `Scan live for ${matchScanSeconds} seconds. Cover the camera briefly to refresh your rating.`;
      }
      state.scoreSamples.push(sampleScore.score);
      const average = averageScore(state.scoreSamples);
      els.localScore.textContent = formatRating(average);
    } else if (!state.scoreSamples.length) {
      els.localScore.textContent = "...";
      if (!state.scanLive && state.ai) {
        els.matchStatus.textContent = "Center your face in the frame. The match timer starts when MediaPipe sees you.";
      }
    }
    requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
}

async function getCurrentFaceScore() {
  const video = els.arenaVideo;
  if (!video.videoWidth || !video.videoHeight) return null;
  const frameQuality = getFrameQuality(video);
  const ai = await initFaceAi();
  if (!ai) {
    els.localDom.textContent = "❌ AI Offline";
    els.localFlaw.textContent = "🧠 Model";
    els.matchStatus.textContent = "AI model is not ready. Make sure the vendor folder deployed, then refresh.";
    return null;
  }

  try {
    const result = ai.detectForVideo(video, performance.now());
    const landmarks = result.faceLandmarks?.[0];
    state.lastLandmarks = landmarks || null;
    drawFaceOverlay(landmarks);
    if (handleRatingRefreshGesture(landmarks, frameQuality)) {
      return { refreshed: true };
    }
    if (!landmarks) {
      els.localDom.textContent = "📍 No Face";
      els.localFlaw.textContent = frameQuality.lowDetail ? "🖐️ Covered" : "📍 Re-center";
      return null;
    }
    return estimateFaceScore(landmarks, frameQuality);
  } catch {
    els.localDom.textContent = "⚠️ AI Error";
    els.localFlaw.textContent = "🔁 Retry";
    return null;
  }
}

function getFrameQuality(video) {
  const canvas = getFrameQuality.canvas || (getFrameQuality.canvas = document.createElement("canvas"));
  const width = 36;
  const height = 24;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(video, 0, 0, width, height);
  const data = ctx.getImageData(0, 0, width, height).data;
  let brightness = 0;
  let contrast = 0;
  const luma = [];
  for (let index = 0; index < data.length; index += 4) {
    const value = (data[index] * 0.299) + (data[index + 1] * 0.587) + (data[index + 2] * 0.114);
    brightness += value;
    luma.push(value);
  }
  brightness /= luma.length;
  for (const value of luma) contrast += Math.abs(value - brightness);
  contrast /= luma.length;

  let edge = 0;
  for (let y = 1; y < height; y += 1) {
    for (let x = 1; x < width; x += 1) {
      const current = luma[y * width + x];
      edge += Math.abs(current - luma[y * width + x - 1]) + Math.abs(current - luma[(y - 1) * width + x]);
    }
  }
  edge /= (width - 1) * (height - 1) * 2;

  return {
    brightness,
    contrast,
    edge,
    dark: brightness < 34,
    washed: brightness > 226 && contrast < 15,
    lowDetail: contrast < 13 || edge < 5.5
  };
}

function handleRatingRefreshGesture(points, quality) {
  const missingAfterRating = !points && state.scoreSamples.length > 0;
  const looksCovered = missingAfterRating && (quality.dark || quality.washed || quality.lowDetail);
  state.coverFrames = missingAfterRating
    ? state.coverFrames + (looksCovered ? 2 : 1)
    : Math.max(0, state.coverFrames - 2);
  const canRefresh = performance.now() - state.lastRatingRefreshAt > 1800;
  if (state.coverFrames >= 6 && canRefresh) {
    state.scoreSamples = [];
    state.localScore = null;
    state.lastRatingRefreshAt = performance.now();
    state.coverFrames = 0;
    els.localDom.textContent = "🔁 Refresh";
    els.localFlaw.textContent = "🖐️ Uncover";
    els.matchStatus.textContent = "Rating refreshed. Uncover the camera and hold your face still.";
    return true;
  }
  return false;
}

function estimateFaceScore(points, quality, sinks = { dom: els.localDom, flaw: els.localFlaw }) {
  const p = (index) => points[index];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const ideal = (value, target, range) => 1 - clamp(Math.abs(value - target) / range, 0, 1);

  const forehead = p(10);
  const chin = p(152);
  const leftJaw = p(234);
  const rightJaw = p(454);
  const nose = p(1);
  const noseBase = p(2);
  const browCenter = p(168);
  const leftEyeOuter = p(33);
  const leftEyeInner = p(133);
  const leftEyeUpper = p(159);
  const leftEyeLower = p(145);
  const rightEyeInner = p(362);
  const rightEyeOuter = p(263);
  const rightEyeUpper = p(386);
  const rightEyeLower = p(374);
  const mouthLeft = p(61);
  const mouthRight = p(291);
  const mouthUpper = p(13);
  const mouthLower = p(14);
  const leftBrow = p(105);
  const rightBrow = p(334);
  const leftCheek = p(50);
  const rightCheek = p(280);
  const leftMidCheek = p(123);
  const rightMidCheek = p(352);

  if (![forehead, chin, leftJaw, rightJaw, nose, noseBase, browCenter, leftEyeOuter, leftEyeInner, leftEyeUpper, leftEyeLower, rightEyeInner, rightEyeOuter, rightEyeUpper, rightEyeLower, mouthLeft, mouthRight, mouthUpper, mouthLower, leftBrow, rightBrow, leftCheek, rightCheek, leftMidCheek, rightMidCheek].every(Boolean)) {
    if (sinks.dom) sinks.dom.textContent = "🧩 Partial";
    if (sinks.flaw) sinks.flaw.textContent = "📍 Re-center";
    return null;
  }

  const faceHeight = Math.max(0.001, dist(forehead, chin));
  const faceWidth = Math.max(0.001, dist(leftJaw, rightJaw));
  const midX = (leftJaw.x + rightJaw.x) / 2;
  const yaw = (nose.x - midX) / faceWidth;
  const roll = Math.abs((leftEyeOuter.y - rightEyeOuter.y) / Math.max(0.001, dist(leftEyeOuter, rightEyeOuter)));
  const center = 1 - clamp(Math.hypot(nose.x - 0.5, nose.y - 0.5) / 0.32, 0, 1);
  const pose = 1 - clamp(Math.abs(yaw) * 3.3 + roll * 2.1, 0, 1);

  const pairBalance = [
    [leftJaw, rightJaw],
    [leftEyeOuter, rightEyeOuter],
    [leftEyeInner, rightEyeInner],
    [leftEyeUpper, rightEyeUpper],
    [leftEyeLower, rightEyeLower],
    [leftBrow, rightBrow],
    [leftCheek, rightCheek],
    [leftMidCheek, rightMidCheek],
    [mouthLeft, mouthRight]
  ].map(([left, right]) => 1 - clamp(Math.abs(dist(nose, left) - dist(nose, right)) / faceWidth, 0, 1));
  const symmetry = pairBalance.reduce((sum, value) => sum + value, 0) / pairBalance.length;

  const jawRatio = faceWidth / faceHeight;
  const jaw = ideal(jawRatio, 0.72, 0.13);
  const cheekRatio = dist(leftCheek, rightCheek) / faceWidth;
  const cheek = ideal(cheekRatio, 0.76, 0.16);
  const eyeWidth = (dist(leftEyeOuter, leftEyeInner) + dist(rightEyeInner, rightEyeOuter)) / 2;
  const eyeBalance = 1 - clamp(Math.abs(dist(nose, leftEyeInner) - dist(nose, rightEyeInner)) / faceWidth, 0, 1);
  const eyeScale = ideal(eyeWidth / faceWidth, 0.145, 0.06);
  const eyeSpacing = ideal(dist(leftEyeInner, rightEyeInner) / faceWidth, 0.25, 0.08);
  const leftTilt = (leftEyeInner.y - leftEyeOuter.y) / Math.max(0.001, dist(leftEyeInner, leftEyeOuter));
  const rightTilt = (rightEyeOuter.y - rightEyeInner.y) / Math.max(0.001, dist(rightEyeOuter, rightEyeInner));
  const canthal = ideal((leftTilt + rightTilt) / 2, 0.08, 0.18);
  const mouthWidth = dist(mouthLeft, mouthRight) / faceWidth;
  const mouthOpenness = dist(mouthUpper, mouthLower) / faceHeight;
  const mouth = ideal(mouthWidth, 0.38, 0.14) * (1 - clamp(Math.max(0, mouthOpenness - 0.055) * 5, 0, 0.22));
  const upperThird = dist(forehead, browCenter);
  const middleThird = dist(browCenter, noseBase);
  const lowerThird = dist(noseBase, chin);
  const thirdsAverage = (upperThird + middleThird + lowerThird) / 3;
  const thirds = 1 - clamp((Math.abs(upperThird - thirdsAverage) + Math.abs(middleThird - thirdsAverage) + Math.abs(lowerThird - thirdsAverage)) / faceHeight, 0, 1);
  const qualityScore = quality
    ? clamp(((quality.contrast - 8) / 28) * 0.55 + ((quality.edge - 4) / 14) * 0.45, 0, 1)
    : 0.8;

  const metrics = [
    { label: "Symmetry", icon: "⚖️", value: symmetry, weight: 0.19 },
    { label: "Jaw", icon: "🗿", value: jaw, weight: 0.14 },
    { label: "Cheek", icon: "💎", value: cheek, weight: 0.1 },
    { label: "Eye Balance", icon: "👁️", value: eyeBalance, weight: 0.12 },
    { label: "Eye Scale", icon: "🔍", value: eyeScale, weight: 0.09 },
    { label: "Canthal", icon: "📐", value: canthal, weight: 0.08 },
    { label: "Eye Spacing", icon: "↔️", value: eyeSpacing, weight: 0.07 },
    { label: "Mouth", icon: "🗣️", value: mouth, weight: 0.07 },
    { label: "Thirds", icon: "📏", value: thirds, weight: 0.08 },
    { label: "Pose", icon: "🎯", value: pose, weight: 0.04 },
    { label: "Frame", icon: "🎥", value: qualityScore, weight: 0.02 }
  ];
  const weighted = metrics.reduce((sum, metric) => sum + metric.value * metric.weight, 0);
  const score = clamp(1.2 + weighted * 8.7 + center * 0.35, 1, 9.9);
  const strongest = [...metrics].sort((a, b) => b.value - a.value)[0];
  const weakest = [...metrics].filter((metric) => metric.label !== "Frame").sort((a, b) => a.value - b.value)[0];
  if (sinks.dom) sinks.dom.textContent = metricLabel(strongest);
  if (sinks.flaw) sinks.flaw.textContent = center < 0.45 ? "📍 Re-center" : qualityScore < 0.32 ? "💡 Lighting" : metricLabel(weakest);
  return { score, confidence: qualityScore, metrics };
}

function drawFaceOverlay(points, canvas = els.localOverlay, video = els.arenaVideo) {
  if (!canvas || !video.videoWidth || !video.videoHeight) return;
  const rect = canvas.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * scale));
  canvas.height = Math.max(1, Math.floor(rect.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);
  if (!points) return;
  ctx.strokeStyle = "rgba(57, 255, 134, 0.78)";
  ctx.fillStyle = "rgba(57, 255, 134, 0.9)";
  ctx.lineWidth = 1;
  const indexes = [10, 1, 152, 234, 454, 33, 133, 362, 263, 61, 291, 199];
  indexes.forEach((index) => {
    const point = points[index];
    if (!point) return;
    const x = rect.width - point.x * rect.width;
    const y = point.y * rect.height;
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  });
  const left = points[234];
  const right = points[454];
  const nose = points[1];
  if (left && right && nose) {
    ctx.beginPath();
    ctx.moveTo(rect.width - left.x * rect.width, left.y * rect.height);
    ctx.lineTo(rect.width - nose.x * rect.width, nose.y * rect.height);
    ctx.lineTo(rect.width - right.x * rect.width, right.y * rect.height);
    ctx.stroke();
  }
}

function averageScore(samples) {
  if (!samples.length) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  const trimmed = sorted.slice(Math.floor(sorted.length * 0.15), Math.ceil(sorted.length * 0.85));
  const list = trimmed.length ? trimmed : sorted;
  return list.reduce((sum, value) => sum + value, 0) / list.length;
}

function metricLabel(metric) {
  if (!metric) return "✨ Balanced";
  return `${metric.icon || "✨"} ${metric.label}`;
}

function getRatingTier(score) {
  const value = Number(score) || 0;
  if (value >= 8.8) return { icon: "👑", label: "Mog King" };
  if (value >= 7.6) return { icon: "💎", label: "Diamond" };
  if (value >= 6.4) return { icon: "🔥", label: "Mogging" };
  if (value >= 5.1) return { icon: "⚔️", label: "Contender" };
  if (value > 0) return { icon: "🧊", label: "Edged" };
  return { icon: "❌", label: "No Scan" };
}

function formatRating(score) {
  const value = Number(score) || 0;
  return `${getRatingTier(value).icon} ${value.toFixed(1)}`;
}

async function submitAiScore(forfeit = false) {
  if (!state.match || state.scoreSubmitted) return;
  state.scoreSubmitted = true;
  els.submitScore.disabled = true;
  const score = forfeit ? 0 : state.scoreSamples.length ? Math.max(1, averageScore(state.scoreSamples)) : 0;
  state.localScore = score;
  els.localScore.textContent = formatRating(score);
  els.matchStatus.textContent = score > 0
    ? "MediaPipe score submitted. Waiting for opponent result..."
    : "No valid MediaPipe face samples captured. Waiting for opponent result...";

  try {
    const result = await api(`/api/matches/${state.match.id}/score`, {
      method: "POST",
      body: { participantId: state.match.participantId, score, forfeit }
    });
    handleMatchResult(result);
    if (!result.result) pollMatchResult();
  } catch (error) {
    els.matchStatus.textContent = error.message;
  }
}

function pollMatchResult() {
  if (state.resultTimer) clearInterval(state.resultTimer);
  state.resultTimer = setInterval(async () => {
    if (!state.match) return;
    try {
      const result = await api(`/api/matches/${state.match.id}/result?participantId=${encodeURIComponent(state.match.participantId)}`);
      handleMatchResult(result);
    } catch {
      clearInterval(state.resultTimer);
    }
  }, 1000);
}

function handleMatchResult(payload) {
  if (!payload?.result) return;
  if (state.resultTimer) clearInterval(state.resultTimer);
  stopMatchTimer();
  const { result, profile } = payload;
  const localScore = Number(result.localScore || 0);
  const peerScore = Number(result.peerScore || 0);
  const opponent = state.match?.peer?.name || "opponent";
  els.localScore.textContent = formatRating(localScore);
  els.remoteScore.textContent = formatRating(peerScore);
  const rankedText = state.match?.ranked === false ? "Custom match. No ELO change." : `${result.eloDelta >= 0 ? "+" : ""}${result.eloDelta} ELO.`;
  els.matchStatus.textContent = result.outcome === "win"
    ? `Victory. ${rankedText}`
    : result.outcome === "loss"
      ? `Defeat. ${rankedText}`
      : `Draw recorded. ${rankedText}`;
  showResultOverlay(result, localScore, peerScore, opponent);
  els.nextRound.disabled = false;
  els.nextRound.textContent = "Rematch";

  if (profile) {
    state.profile = { ...state.profile, ...profile };
    updateProfileUi();
    renderLeaderboard();
  }
}

function showResultOverlay(result, localScore, peerScore, opponent) {
  const won = result.outcome === "win";
  const lost = result.outcome === "loss";
  els.resultOverlay.hidden = false;
  els.resultOverlay.classList.toggle("is-win", won);
  els.resultOverlay.classList.toggle("is-loss", lost);
  els.resultOverlay.classList.toggle("is-draw", !won && !lost);
  els.resultKicker.textContent = won ? "MOGGED" : lost ? "EDGED" : "DRAW";
  els.resultTitle.textContent = won ? `You mogged ${opponent}` : lost ? "You got mogged" : "Even scan";
  const rankedText = state.match?.ranked === false ? "Custom · no ELO" : `${result.eloDelta >= 0 ? "+" : ""}${result.eloDelta} ELO`;
  els.resultSummary.textContent = `${formatRating(localScore)} vs ${formatRating(peerScore)} · ${rankedText}`;
  els.resultLocalScore.textContent = formatRating(localScore);
  els.resultPeerScore.textContent = formatRating(peerScore);
}

function startMatchTimer() {
  stopMatchTimer();
  state.matchSeconds = matchScanSeconds;
  updateClock();
  state.matchTimer = setInterval(() => {
    state.matchSeconds -= 1;
    updateClock();
    if (state.matchSeconds <= 0) submitAiScore();
  }, 1000);
}

function stopMatchTimer() {
  if (state.matchTimer) clearInterval(state.matchTimer);
  state.matchTimer = null;
}

function updateClock() {
  const seconds = Math.max(state.matchSeconds, 0);
  els.matchClock.textContent = `00:${String(seconds).padStart(2, "0")}`;
}

function addChatMessage(name, message) {
  const item = document.createElement("p");
  const strong = document.createElement("strong");
  strong.textContent = name;
  item.append(strong, ` ${message}`);
  els.chatLog.appendChild(item);
  els.chatLog.scrollTop = els.chatLog.scrollHeight;
}

function openProfile() {
  updateProfileUi();
  els.profileDialog.showModal();
}

async function saveProfile(event) {
  event.preventDefault();
  const name = els.displayNameInput.value.trim().replace(/\s+/g, " ").slice(0, 20) || "Guest";
  const region = els.regionInput.value;

  if (state.session.authenticated) {
    const saved = await api("/api/profile", { method: "POST", body: { name, region } });
    state.profile = { ...state.profile, ...saved.user };
  } else {
    state.profile.name = name;
    state.profile.region = region;
    saveState();
  }

  updateProfileUi();
  renderLeaderboard();
  els.profileDialog.close();
}

function signInWithGoogle() {
  window.location.href = "/auth/google";
}

async function signOutOfGoogle() {
  try {
    await api("/auth/logout", { method: "POST" });
  } catch {}
  state.session = { authenticated: false, user: null };
  state.profile = {
    name: "Guest",
    region: "Global",
    elo: 1200,
    wins: 0,
    losses: 0,
    draws: 0,
    streak: 0
  };
  saveState();
  updateProfileUi();
  renderLeaderboard();
  els.profileDialog.close();
}

async function renderLeaderboard() {
  let players = [];
  try {
    const data = await api("/api/leaderboard");
    players = (data.players || []).map(normalizeLeaderboardPlayer);
  } catch {
    players = [];
  }

  const selfId = state.session.user?.id;
  players = players
    .filter((player) => {
      const regionOk = state.regionFilter === "global"
        || player.region.toLowerCase() === state.regionFilter
        || (state.regionFilter === "na" && player.region === "US")
        || (state.regionFilter === "eu" && ["DE", "DK", "CZ", "GR", "PL", "EU"].includes(player.region));
      const rankOk = state.rankFilter === "all" || player.rankKey === state.rankFilter;
      return regionOk && rankOk;
    })
    .sort((a, b) => b.elo - a.elo)
    .map((player) => ({ ...player, isYou: selfId && player.id === selfId }));

  const topThree = players.slice(0, 3);
  els.podium.innerHTML = topThree.map((player, index) => `
    <article class="podium-card">
      <span class="podium-rank">${index + 1}</span>
      <strong>${escapeHtml(player.name)}</strong>
      <span class="rank-meta">${escapeHtml(player.region)} &middot; ${escapeHtml(formatRank(player))}</span>
      <small>${player.elo} ELO</small>
    </article>
  `).join("");

  els.rankList.innerHTML = players.slice(0, 50).map((player, index) => `
    <li class="${player.isYou ? "is-you" : ""}">
      <span class="rank-number">#${index + 1}</span>
      <span>
        <strong>${escapeHtml(player.name)}${player.isYou ? " (You)" : ""}</strong>
        <span class="rank-meta">${escapeHtml(player.region)} &middot; ${escapeHtml(formatRank(player))} &middot; ${player.wins || 0}W - ${player.losses || 0}L</span>
      </span>
      <span class="rank-score">${player.elo} ELO</span>
    </li>
  `).join("");

  if (els.leaderboardEmpty) {
    els.leaderboardEmpty.hidden = players.length > 0;
    els.leaderboardEmpty.textContent = state.session.authenticated
      ? "No ranked players match this filter yet. Play a ranked match to climb onto the board."
      : "No ranked players match this filter yet. Login with Google and win a ranked match to appear here.";
  }
}

function normalizeLeaderboardPlayer(player) {
  const rank = player.rankKey ? player : getRank(player.elo);
  return {
    ...player,
    rank: player.rank || rank.name,
    rankIcon: player.rankIcon || rank.icon,
    rankKey: player.rankKey || rank.key,
    nextRank: player.nextRank || rank.next?.name || "Maxed",
    rankProgress: player.rankProgress || rank.progress
  };
}

function formatRank(rank) {
  if (!rank) return "🔰 Unranked";
  return `${rank.rankIcon || rank.icon || "🔰"} ${rank.rank || rank.name}`;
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

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function updateSeasonCountdown() {
  const now = new Date();
  const reset = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const diff = Math.max(0, reset - now);
  const values = [
    Math.floor(diff / 86400000),
    Math.floor(diff / 3600000) % 24,
    Math.floor(diff / 60000) % 60,
    Math.floor(diff / 1000) % 60
  ].map((value) => String(value).padStart(2, "0"));

  els.seasonCountdown.querySelectorAll("dt").forEach((node, index) => {
    node.textContent = values[index];
  });
}

function wireEvents() {
  els.ageEnter.addEventListener("click", () => {
    localStorage.setItem(adultKey, "true");
    setAdultGate();
    startCameraCheck();
  });

  els.ageExit.addEventListener("click", () => {
    els.ageExit.textContent = "Access Locked";
    els.ageExit.disabled = true;
  });

  els.enterArena.addEventListener("click", startQueue);
  els.customsButton.addEventListener("click", openCustoms);
  els.labButton.addEventListener("click", openLab);
  if (els.leaderboardButton) {
    els.leaderboardButton.addEventListener("click", () => {
      renderLeaderboard();
      showView("leaderboard");
    });
  }

  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => showView(button.dataset.view));
  });

  els.retryCamera.addEventListener("click", startCameraCheck);
  els.claimButton.addEventListener("click", openProfile);
  els.claimLeaderboard.addEventListener("click", openProfile);
  els.googleSignin.addEventListener("click", signInWithGoogle);
  els.googleLogout.addEventListener("click", signOutOfGoogle);
  els.queueGoogle.addEventListener("click", signInWithGoogle);
  els.profileForm.addEventListener("submit", saveProfile);
  els.customHost.addEventListener("click", hostCustomRoom);
  els.customJoin.addEventListener("click", joinCustomRoom);
  els.customCopyCode.addEventListener("click", async () => {
    const code = els.customRoomCode.textContent.trim();
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      els.customStatus.textContent = `Copied room ${code}.`;
    } catch {
      els.customStatus.textContent = `Room code: ${code}`;
    }
  });
  els.labStart.addEventListener("click", startLabScan);
  els.labReset.addEventListener("click", resetLabRating);

  els.nextRound.addEventListener("click", startQueue);
  els.resultNext.addEventListener("click", startQueue);
  els.reportButton.addEventListener("click", () => els.reportDialog.showModal());

  els.reportForm.addEventListener("submit", (event) => {
    event.preventDefault();
    els.reportDialog.close();
    els.matchStatus.textContent = "Report submitted. You can leave or continue to the next match.";
  });

  els.chatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const message = els.chatInput.value.trim();
    if (!message) return;
    addChatMessage(state.profile.name, message);
    if (state.dataChannel?.readyState === "open") state.dataChannel.send(message);
    els.chatInput.value = "";
  });

  document.querySelectorAll("[data-region]").forEach((button) => {
    button.addEventListener("click", () => {
      state.regionFilter = button.dataset.region;
      document.querySelectorAll("[data-region]").forEach((node) => node.classList.toggle("is-active", node === button));
      renderLeaderboard();
    });
  });

  document.querySelectorAll("[data-rank]").forEach((button) => {
    button.addEventListener("click", () => {
      state.rankFilter = button.dataset.rank;
      document.querySelectorAll("[data-rank]").forEach((node) => node.classList.toggle("is-active", node === button));
      renderLeaderboard();
    });
  });
}

async function init() {
  state.clientId = getClientId();
  loadState();
  await loadSession();
  wireEvents();
  setAdultGate();
  updateProfileUi();
  renderLeaderboard();
  updateSeasonCountdown();
  enforceCameraGate();
  startPresenceHeartbeat();

  setInterval(updateSeasonCountdown, 1000);
}

init();
