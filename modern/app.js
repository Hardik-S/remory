const apiInput = document.getElementById("apiBase");
const callerNameInput = document.getElementById("callerName");
const probeIntervalInput = document.getElementById("probeInterval");
const startButton = document.getElementById("startButton");
const stopButton = document.getElementById("stopButton");
const refreshButton = document.getElementById("refreshButton");
const copyAorButton = document.getElementById("copyAorButton");
const clearLogButton = document.getElementById("clearLog");
const aorValue = document.getElementById("aorValue");
const endpointValue = document.getElementById("endpointValue");
const stateValue = document.getElementById("stateValue");
const lastUpdated = document.getElementById("lastUpdated");
const connectionStatus = document.getElementById("connectionStatus");
const eventLog = document.getElementById("eventLog");
const callForm = document.getElementById("callForm");

const callState = {
  timer: null,
  aor: "",
  endpoint: "",
  status: "idle",
  healthy: false,
};

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function stamp() {
  return new Date().toLocaleTimeString([], { hour12: false });
}

function logEvent(level, text) {
  const item = document.createElement("li");
  item.className = "event";
  const tag = document.createElement("span");
  tag.className = `level ${level}`;
  tag.textContent = `[${level.toUpperCase()}]`;
  const message = document.createElement("span");
  message.textContent = `${stamp()} ${text}`;
  item.append(tag, " ", message);
  eventLog.prepend(item);
}

function setStatus(message, variant) {
  connectionStatus.textContent = message;
  connectionStatus.classList.remove("pill--ok", "pill--warn", "pill--err");
  if (variant === "ok") {
    connectionStatus.classList.add("pill--ok");
  } else if (variant === "warn") {
    connectionStatus.classList.add("pill--warn");
  } else if (variant === "err") {
    connectionStatus.classList.add("pill--err");
  }
}

function setState(value) {
  callState.status = value;
  stateValue.textContent = value;
  stopButton.disabled = value !== "live";
  copyAorButton.disabled = !callState.aor;
  lastUpdated.textContent = new Date().toLocaleTimeString();
}

function setDetails(aor, endpoint) {
  callState.aor = aor || "";
  callState.endpoint = endpoint || "";
  aorValue.textContent = callState.aor || "Not connected";
  endpointValue.textContent = callState.endpoint || "Not connected";
  copyAorButton.disabled = !callState.aor;
}

async function safeJsonResponse(response) {
  let payload;
  try {
    payload = await response.json();
  } catch (_error) {
    payload = { error: "non-json response" };
  }
  return { response, payload };
}

async function fetchSipProfile() {
  const base = apiInput.value.trim().replace(/\/+$/, "");
  const response = await fetch(`${base}/sip`);
  if (!response.ok) {
    throw new Error(`/sip ${response.status}`);
  }
  const { payload } = await safeJsonResponse(response);
  if (!payload?.aor || !payload?.endpoint) {
    throw new Error("Unexpected `/sip` payload (expected aor and endpoint)");
  }
  return payload;
}

async function postCall({ aor, name }) {
  const base = apiInput.value.trim().replace(/\/+$/, "");
  const response = await fetch(`${base}/call`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ aor, name }),
  });
  const { payload } = await safeJsonResponse(response);
  if (!response.ok) {
    const reason = payload?.error || `Status ${response.status}`;
    throw new Error(`/call failed: ${reason}`);
  }
  return payload;
}

async function probeBackend() {
  try {
    await fetchSipProfile();
    callState.healthy = true;
    setStatus("Backend reachable", "ok");
  } catch (error) {
    callState.healthy = false;
    setStatus(`Backend check failed: ${error.message}`, "err");
  }
}

async function startSession() {
  if (startButton.disabled) return;
  try {
    setStatus("Starting...", "warn");
    startButton.disabled = true;
    setState("starting");
    const profile = await fetchSipProfile();
    setDetails(profile.aor, profile.endpoint);
    logEvent("ok", `Fetched session profile ${profile.aor}`);

    await delay(100);
    await postCall({ aor: profile.aor, name: callerNameInput.value || "Peter" });
    setState("live");
    setStatus("Call request sent", "ok");
    logEvent("ok", "Call request sent through /call endpoint");
  } catch (error) {
    setState("failed");
    setStatus(`Start failed: ${error.message}`, "err");
    logEvent("err", `Start failed: ${error.message}`);
  } finally {
    startButton.disabled = false;
  }
}

function stopSession() {
  setState("idle");
  setDetails("", "");
  setStatus("Session ended", "warn");
  logEvent("warn", "Session ended in dashboard state. Use legacy client for media hangup.");
}

function createPoller() {
  const parsedInterval = Number.parseInt(probeIntervalInput.value || "8", 10);
  const intervalSeconds =
    Number.isFinite(parsedInterval) && parsedInterval > 0
      ? Math.max(2, parsedInterval)
      : 8;
  if (callState.timer) {
    clearInterval(callState.timer);
  }
  callState.timer = setInterval(async () => {
    await probeBackend();
    if (callState.healthy && callState.status !== "live") {
      logEvent("warn", "Backend alive but session is idle");
    }
  }, intervalSeconds * 1000);
}

function copyAor() {
  if (!callState.aor) return;
  navigator.clipboard.writeText(callState.aor).then(() => {
    logEvent("ok", "AOR copied to clipboard");
  });
}

callForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await startSession();
});

stopButton.addEventListener("click", () => {
  stopSession();
});

refreshButton.addEventListener("click", async () => {
  await probeBackend();
});

copyAorButton.addEventListener("click", () => {
  copyAor();
});

clearLogButton.addEventListener("click", () => {
  eventLog.innerHTML = "";
  logEvent("ok", "Session log cleared");
});

window.addEventListener("beforeunload", () => {
  if (callState.timer) {
    clearInterval(callState.timer);
  }
});

// Why this path:
// preserve old `/sip` + `/call` behavior from the legacy client flow,
// while exposing a more reliable operator interface for diagnostics, retries,
// and observability without changing existing backend endpoints.
(async () => {
  setState("idle");
  setStatus("Checking backend…", "warn");
  logEvent("warn", "Modern surface loaded; probing `/sip` endpoint");
  await probeBackend();
  createPoller();
  logEvent("ok", "Poller started");
})();
