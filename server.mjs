import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";

const rooms = new Map();
const COUNTDOWN_MS = 3000;
const LOST_CONNECTION_MS = 15000;
const MAX_PLAYERS = 8;
const MAX_ROOMS = 500;
const ASSETS = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/index.html", ["index.html", "text/html; charset=utf-8"]],
  ["/style.css", ["style.css", "text/css; charset=utf-8"]],
  ["/main.js", ["main.js", "text/javascript; charset=utf-8"]],
  ["/rooms.js", ["rooms.js", "text/javascript; charset=utf-8"]],
  ["/tetris.js", ["tetris.js", "text/javascript; charset=utf-8"]],
  ["/tetris.wasm", ["tetris.wasm", "application/wasm"]],
]);

function send(response, status, body, type = "application/json; charset=utf-8") {
  response.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
  });
  response.end(type.startsWith("application/json") ? JSON.stringify(body) : body);
}

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

async function readBody(request) {
  let length = 0;
  const chunks = [];
  for await (const chunk of request) {
    length += chunk.length;
    if (length <= 1024) chunks.push(chunk);
  }
  if (length > 1024) fail(413, "Request too large.");
  let data;
  try {
    data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    fail(400, "Invalid request.");
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) fail(400, "Invalid request.");
  return data;
}

function addPlayer(room, name, now) {
  const player = {
    id: randomUUID(),
    token: randomBytes(24).toString("base64url"),
    name,
    state: "waiting",
    lastSeen: now,
    survivedMs: 0,
  };
  room.players.push(player);
  return player;
}

function setOut(room, player, now, state) {
  if (player.state === "alive") player.survivedMs = Math.max(0, now - room.startAt);
  player.state = state;
}

function resolveRound(room, now) {
  if (room.phase !== "playing" && room.phase !== "countdown") return;
  const alive = room.players.filter((player) => player.state === "alive");
  if (alive.length > 1) return;
  const winner = alive[0];
  room.winnerId = winner?.id ?? null;
  if (winner) winner.survivedMs = Math.max(0, now - room.startAt);
  room.phase = "finished";
}

function updateRoom(room, now) {
  if (room.phase === "countdown" && now >= room.startAt) room.phase = "playing";
  const expired = room.players.filter((player) =>
    player.state !== "left" && now >= player.lastSeen + LOST_CONNECTION_MS);
  expired.sort((a, b) => a.lastSeen - b.lastSeen);
  for (const player of expired) {
    const expiresAt = player.lastSeen + LOST_CONNECTION_MS;
    if (room.phase === "finished") player.state = "left";
    else setOut(room, player, expiresAt, "left");
    resolveRound(room, expiresAt);
  }
  if (!room.players.some((player) => player.id === room.hostId && player.state !== "left")) {
    room.hostId = room.players.find((player) => player.state !== "left")?.id ?? null;
  }
  if (room.hostId === null) rooms.delete(room.code);
}

function snapshot(room, now) {
  const { code, hostId, phase, round, startAt, seed, winnerId } = room;
  return {
    code, hostId, phase, round, startAt, seed, winnerId, serverNow: now,
    players: room.players.map(({ id, name, state, survivedMs }) => ({
      id, name, state, survivedMs: phase === "playing" && state === "alive"
        ? Math.max(0, now - startAt)
        : survivedMs,
    })),
  };
}

function createRoom(now) {
  if (rooms.size >= MAX_ROOMS) fail(503, "The server is full. Try again shortly.");
  let code;
  do {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join("");
  } while (rooms.has(code));
  const room = { code, hostId: null, players: [], phase: "lobby", round: 0, seed: null, startAt: null, winnerId: null };
  rooms.set(code, room);
  return room;
}

async function handleAPI(request, pathname) {
  if (request.method !== "POST") fail(405, "Use POST for room actions.");
  // A cross-origin form cannot issue a JSON POST. CORS is disabled.
  if (request.headers["content-type"]?.split(";", 1)[0].trim() !== "application/json") {
    fail(415, "Room actions require JSON.");
  }
  const route = /^\/api\/rooms(?:\/([A-Z2-9]{6})\/(join|sync|start|finish|leave))?$/.exec(pathname);
  if (!route) fail(404, "Unknown room action.");
  const [, code, action] = route;
  const data = await readBody(request);
  const now = Date.now();
  const existing = rooms.get(code);
  if (existing) updateRoom(existing, now);
  if (code && !rooms.has(code)) fail(404, "This room has expired or does not exist.");

  if (!code || action === "join") {
    const name = typeof data.name === "string" ? data.name.trim() : "";
    if (!name || name.length > 24 || /\p{Cc}/u.test(name)) fail(400, "Enter a name with 1 to 24 characters.");
    const room = existing ?? createRoom(now);
    if (room.phase !== "lobby" && room.phase !== "finished") fail(409, "A round is underway. Try again when it ends.");
    if (room.players.filter((player) => player.state !== "left").length >= MAX_PLAYERS) {
      fail(409, "The room is full.");
    }
    if (room.phase === "lobby") room.players = room.players.filter((player) => player.state !== "left");
    // Keep recent results visible while bounding repeated joins after a round.
    if (room.players.length >= MAX_PLAYERS * 2) {
      room.players.splice(room.players.findIndex((player) => player.state === "left"), 1);
    }
    const player = addPlayer(room, name, now);
    room.hostId ??= player.id;
    return { token: player.token, playerId: player.id, room: snapshot(room, now) };
  }

  const room = existing;
  const player = room.players.find((entry) => entry.token === data.token && entry.state !== "left");
  if (!player) {
    if (action === "leave") return {};
    fail(401, "Your connection to this room expired. Join again.");
  }
  player.lastSeen = now;

  if (action === "leave") {
    if (room.phase === "finished") player.state = "left";
    else setOut(room, player, now, "left");
    resolveRound(room, now);
    updateRoom(room, now);
    return {};
  }
  if (data.round !== room.round || action === "sync") return { room: snapshot(room, now) };
  if (action === "start") {
    if (room.hostId !== player.id) fail(403, "Only the host can start a round.");
    if (room.phase !== "lobby" && room.phase !== "finished") return { room: snapshot(room, now) };
    const participants = room.players.filter((entry) => entry.state !== "left");
    if (participants.length < 2) fail(409, "Invite at least one friend before starting.");
    room.players = participants;
    room.round++;
    room.seed = randomInt(2 ** 32);
    room.startAt = now + COUNTDOWN_MS;
    room.winnerId = null;
    room.phase = "countdown";
    for (const participant of participants) {
      participant.state = "alive";
      participant.survivedMs = 0;
    }
  }
  if (action === "finish" && room.phase === "playing" && player.state === "alive") {
    setOut(room, player, now, "out");
    resolveRound(room, now);
  }
  return { room: snapshot(room, now) };
}

const server = createServer(async (request, response) => {
  try {
    const pathname = new URL(request.url, "http://localhost").pathname;
    if (pathname.startsWith("/api/")) {
      send(response, 200, await handleAPI(request, pathname));
      return;
    }
    if (pathname === "/healthz" && request.method === "GET") {
      send(response, 200, { status: "ok" });
      return;
    }
    const asset = ASSETS.get(pathname);
    if (!asset || !["GET", "HEAD"].includes(request.method)) fail(404, "Page not found.");
    const [file, type] = asset;
    const bytes = await readFile(new URL(`./dist/${file}`, import.meta.url));
    send(response, 200, request.method === "HEAD" ? undefined : bytes, type);
  } catch (error) {
    if (error.code === "ENOENT") error = Object.assign(error, { status: 404, message: "Game asset unavailable." });
    if (!error.status) console.error(error);
    send(response, error.status ?? 500, { error: error.status ? error.message : "Room service unavailable." });
  }
});

setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) updateRoom(room, now);
}, 5000).unref();

const port = Number(process.env.PORT || 3000);
server.listen(port, "0.0.0.0", () => console.log(`Tetries listening on port ${server.address().port}`));
