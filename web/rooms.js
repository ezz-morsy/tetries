(() => {
  const entry = document.getElementById("room-entry");
  const nameInput = document.getElementById("room-name");
  const codeInput = document.getElementById("room-code");
  const active = document.getElementById("room-active");
  const codeLabel = document.getElementById("active-code");
  const invite = document.getElementById("room-invite");
  const linkInput = document.getElementById("room-link");
  const roundStatus = document.getElementById("round-status");
  const players = document.getElementById("room-players");
  const start = document.getElementById("room-start");
  const leave = document.getElementById("room-leave");
  const message = document.getElementById("room-message");
  const entryButtons = entry.querySelectorAll("button");

  const codePattern = /^[A-Z0-9]{6}$/;
  const inviteCode = new URL(location.href).searchParams.get("room")?.trim().toUpperCase();
  if (codePattern.test(inviteCode ?? "")) codeInput.value = inviteCode;

  let game;
  let session;

  function tell(text = "", error = false) {
    message.textContent = text;
    message.classList.toggle("room-error", error);
    message.hidden = !text;
  }

  function setEntryBusy(busy) {
    for (const button of entryButtons) button.disabled = busy;
  }

  async function request(path, data) {
    const response = await fetch(new URL("./api/rooms" + path, location.href), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(4500),
    });
    if (!response.headers.get("Content-Type")?.includes("application/json")) {
      throw new Error("Online rooms are unavailable on this host.");
    }
    const result = await response.json();
    if (!response.ok) {
      const error = new Error(result.error || "The room server is unavailable.");
      error.status = response.status;
      throw error;
    }
    return result;
  }

  function roomUrl(code) {
    const url = new URL(location.href);
    url.hash = "";
    if (code) url.searchParams.set("room", code);
    else url.searchParams.delete("room");
    return url;
  }

  function elapsed(ms) {
    const seconds = Math.floor(Math.max(0, ms) / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }

  function drawRoom(current) {
    const { room, playerId } = current;
    const winner = room.players.find((player) => player.id === room.winnerId);
    const you = room.players.find((player) => player.id === playerId);
    const host = room.hostId === playerId;
    const now = performance.now() + current.clockOffset;
    const remaining = Math.ceil((room.startAt - now) / 1000);
    const underway = room.phase === "playing" || (room.phase === "countdown" && remaining <= 0);

    let headline;
    if (room.phase === "lobby") {
      headline = host ? "Invite a friend to start." : "Waiting for the host to start.";
    } else if (room.phase === "finished") {
      headline = winner ? (winner.id === playerId ? "You win!" : `${winner.name} wins!`) : "Round ended without a winner.";
    } else if (!underway) {
      headline = `Round starts in ${remaining}…`;
    } else {
      headline = you?.state === "out" || current.loss
        ? "You’re out. Watch the room for the result."
        : "Round in progress";
    }
    if (roundStatus.textContent !== headline) roundStatus.textContent = headline;

    const rows = room.players.map((player) => {
      const label = player.id === playerId ? `${player.name} (you)` : player.name;
      let state = player.state === "left" ? "Left" : "Ready";
      if (player.id === room.winnerId) state = `Winner · ${elapsed(player.survivedMs)}`;
      else if (player.state === "out") state = `Out · ${elapsed(player.survivedMs)}`;
      else if (underway && player.state === "alive") state = elapsed(now - room.startAt);
      else if (player.id === room.hostId && state === "Ready") state = "Host";
      return { label, state };
    });
    const signature = JSON.stringify(rows);
    if (current.rows !== signature) {
      current.rows = signature;
      players.replaceChildren(...rows.map(({ label, state }) => {
        const row = document.createElement("li");
        const who = document.createElement("span");
        const status = document.createElement("span");
        who.textContent = label;
        status.className = "player-state";
        status.textContent = state;
        row.append(who, status);
        return row;
      }));
    }

    start.hidden = !host || (room.phase !== "lobby" && room.phase !== "finished");
    start.disabled = current.starting || room.players.filter((player) => player.state !== "left").length < 2;
    start.textContent = room.phase === "finished" ? "Play again" : "Start round";

    if (underway && you?.state === "alive" && current.playedRound !== room.round && !current.loss) {
      current.playedRound = room.round;
      current.running = true;
      game.start(room.seed, Math.max(0, now - room.startAt));
      if (window.matchMedia("(max-width: 760px)").matches) {
        document.querySelector(".playfield").scrollIntoView({ block: "start" });
      }
    }
    if (current.running && (!underway || you?.state !== "alive" || current.loss)) {
      current.running = false;
      game.stop();
    }
  }

  function acceptRoom(current, room, startedAt) {
    if (current.room?.round !== room.round) {
      if (current.running) game.stop();
      current.running = false;
      current.loss = false;
    }
    current.room = room;
    current.clockOffset = room.serverNow - (startedAt + performance.now()) / 2;
    drawRoom(current);
  }

  function closeRoom(current, error) {
    if (session !== current) return;
    session = undefined;
    clearInterval(current.renderTimer);
    clearTimeout(current.pollTimer);
    active.hidden = true;
    entry.hidden = false;
    setEntryBusy(false);
    codeInput.value = current.room.code;
    history.replaceState(null, "", roomUrl());
    game.solo();
    nameInput.focus();
    tell(error, Boolean(error));
  }

  async function poll(current) {
    if (session !== current || current.inFlight) return;
    clearTimeout(current.pollTimer);
    const action = current.loss ? "finish" : (current.command || "sync");
    current.command = undefined;
    current.inFlight = true;
    const startedAt = performance.now();
    try {
      const { room } = await request(`/${current.room.code}/${action}`, {
        token: current.token,
        round: current.room.round,
      });
      if (session !== current) return;
      if (action === "finish") current.loss = false;
      const recovered = current.connectionLost;
      current.connectionLost = false;
      acceptRoom(current, room, startedAt);
      if (recovered) tell();
    } catch (error) {
      if (session !== current) return;
      if ([401, 403, 404, 410].includes(error.status) && action !== "start") {
        closeRoom(current, "This room ended or your connection expired. Join again to play.");
      } else if (error.status) {
        if (action === "finish") current.loss = false;
        tell(error.message, true);
      } else {
        current.connectionLost = true;
        tell("Connection interrupted. Reconnecting…", true);
      }
    } finally {
      current.inFlight = false;
      if (action === "start") current.starting = false;
      if (session === current) {
        current.pollTimer = setTimeout(() => poll(current), current.command || (current.loss && action !== "finish") ? 0 : 750);
      }
    }
  }

  entry.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.isComposing || !codeInput.value.trim()) return;
    if (event.target !== nameInput && event.target !== codeInput) return;
    event.preventDefault();
    entry.requestSubmit(entryButtons[1]);
  });

  entry.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!game || entryButtons[0].disabled) return;
    const name = nameInput.value.trim();
    const code = codeInput.value.trim().toUpperCase();
    const join = event.submitter?.value === "join" || (!event.submitter && code);
    if (!name || (join && !codePattern.test(code))) {
      tell(!name ? "Enter your name." : "Enter a six-character room code.", true);
      (!name ? nameInput : codeInput).focus();
      return;
    }
    tell(join ? "Joining room…" : "Creating room…");
    setEntryBusy(true);
    const startedAt = performance.now();
    try {
      const { token, playerId, room } = await request(join ? `/${code}/join` : "", { name });
      game.stop();
      session = { token, playerId };
      entry.hidden = true;
      active.hidden = false;
      codeLabel.textContent = room.code;
      linkInput.hidden = true;
      history.replaceState(null, "", roomUrl(room.code));
      acceptRoom(session, room, startedAt);
      const current = session;
      session.renderTimer = setInterval(() => drawRoom(current), 100);
      tell();
      invite.focus();
      poll(current);
    } catch (error) {
      setEntryBusy(false);
      tell(error.message === "Failed to fetch" ? "Couldn’t connect to the room server." : error.message, true);
    }
  });

  invite.addEventListener("click", async () => {
    if (!session) return;
    linkInput.value = roomUrl(session.room.code).href;
    try {
      await navigator.clipboard.writeText(linkInput.value);
      tell("Invite link copied.");
    } catch {
      linkInput.hidden = false;
      linkInput.select();
      tell("Copy this link to invite a friend.");
    }
  });

  start.addEventListener("click", () => {
    if (!session) return;
    tell();
    session.command = "start";
    session.starting = true;
    start.disabled = true;
    poll(session);
  });

  leave.addEventListener("click", () => {
    if (!session) return;
    const current = session;
    closeRoom(current);
    request(`/${current.room.code}/leave`, { token: current.token, round: current.room.round }).catch(() => {});
  });

  window.addEventListener("pagehide", (event) => {
    if (!session || event.persisted) return;
    const { room, token } = session;
    const data = new Blob([JSON.stringify({ token, round: room.round })], { type: "application/json" });
    navigator.sendBeacon(new URL(`./api/rooms/${room.code}/leave`, location.href), data);
  });

  window.survival = {
    ready(callbacks) {
      game = callbacks;
      setEntryBusy(false);
      if (codeInput.value) {
        tell(`Enter your name to join room ${codeInput.value}.`);
        if (window.matchMedia("(max-width: 760px)").matches) {
          entry.closest(".survival").scrollIntoView({ block: "start" });
        }
      }
    },
    finish() {
      if (!session?.running) return;
      session.loss = true;
      drawRoom(session);
      poll(session);
    },
  };
})();
