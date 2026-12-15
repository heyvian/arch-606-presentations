const STUDIO_LINK = "http://127.0.0.1:17609/crit-desk/v1/";
const FIRST_FRAME_TIMEOUT = 45000;
const wait = (milliseconds) => new Promise(resolve => setTimeout(resolve, milliseconds));

async function request(action, signal, options = {}, timeout = 8000) {
  const deadline = AbortSignal.timeout(timeout);
  const response = await fetch(STUDIO_LINK + action, {
    cache: "no-store",
    credentials: "omit",
    signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
    ...options,
  });
  if (!response.ok) {
    const error = new Error(await response.text());
    error.status = response.status;
    throw error;
  }
  return response;
}

export async function checkStudioConnection() {
  try {
    await request("", null);
  } catch (error) {
    // The bridge returns this response for its root path, even while idle.
    if (error.status !== 404 || error.message !== "not found") throw error;
  }
}

export async function studioConnectionHelp() {
  for (const name of ["loopback-network", "local-network-access"]) {
    try {
      const permission = await navigator.permissions.query({ name });
      if (permission.state === "denied") {
        return "Browser access is blocked. Open this site’s settings, allow Local network access or Localhost access, then try again.";
      }
    } catch {
      // Permission names vary across browsers and versions.
    }
  }
  return "Open your saved project in Studio on this computer and turn on Link ARCH 606 Crit Desk. Allow localhost access if your browser prompts you.";
}

// The image fills its element with object-fit: contain. Use the actual image
// rectangle so clicks reach the same control at any browser/window size.
function imagePoint(image, event, captured) {
  const { left, top, width, height } = image.getBoundingClientRect();
  const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
  if (!Number.isFinite(scale) || scale <= 0 || !image.naturalWidth || !image.naturalHeight) return null;
  const imageWidth = image.naturalWidth * scale, imageHeight = image.naturalHeight * scale;
  const x = (event.clientX - left - (width - imageWidth) / 2) / imageWidth;
  const y = (event.clientY - top - (height - imageHeight) / 2) / imageHeight;
  if (!captured && (x < 0 || x > 1 || y < 0 || y > 1)) return null;
  return { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) };
}

function bindPointer(image, send, signal) {
  let pointer;
  function command(action, event, point, button = pointer?.button ?? 0, delta = 0) {
    if (!point) return;
    event.preventDefault();
    send({ kind: "pointer", action, ...point, button, delta });
  }
  image.addEventListener("pointerdown", event => {
    const point = imagePoint(image, event, false);
    if (!point || pointer || event.button < 0 || event.button > 2) return;
    pointer = { id: event.pointerId, button: event.button };
    image.setPointerCapture(pointer.id);
    image.focus({ preventScroll: true });
    command("down", event, point);
  }, { signal });
  image.addEventListener("pointermove", event => {
    if (pointer && event.pointerId !== pointer.id) return;
    command("move", event, imagePoint(image, event, Boolean(pointer)));
  }, { signal });
  function release(event) {
    if (pointer?.id !== event.pointerId) return;
    command("up", event, imagePoint(image, event, true));
    pointer = null;
  }
  image.addEventListener("pointerup", release, { signal });
  image.addEventListener("pointercancel", release, { signal });
  image.addEventListener("lostpointercapture", release, { signal });
  image.addEventListener("wheel", event => {
    const delta = Math.sign(event.deltaY);
    if (delta) command("wheel", event, imagePoint(image, event, false), 0, delta);
  }, { passive: false, signal });
  image.addEventListener("contextmenu", event => event.preventDefault(), { signal });
}

export function startStudioLink({ image, stage, onStarted, onFrame, onFinished, onError }) {
  const session = crypto.randomUUID();
  const controller = new AbortController();
  const { signal } = controller;
  const inputs = [];
  let finished = false;
  let connected = false;
  let visible = false;
  let sending = false;
  let frameUrl;
  let resizeObserver;
  let viewportSupported = Boolean(stage);
  let lastViewport;

  function detach() {
    connected = false;
    fetch(STUDIO_LINK + "detach", { method: "POST", body: session, credentials: "omit", keepalive: true }).catch(() => {});
  }

  function close() {
    controller.abort();
    resizeObserver?.disconnect();
    if (frameUrl) URL.revokeObjectURL(frameUrl);
    if (connected && !finished) detach();
  }

  function fail(error) {
    if (signal.aborted) return;
    close();
    onError(error);
  }

  async function status() {
    const response = await request(session, signal, {}, image && !visible ? FIRST_FRAME_TIMEOUT : 8000);
    const state = await response.text();
    if (signal.aborted) return false;
    if (state === "running") return true;
    if (state !== "finished") throw new Error("Studio ended this session.");
    finished = true;
    close();
    onFinished();
    return false;
  }

  async function watchStatus() {
    while (!signal.aborted) {
      await wait(550);
      if (signal.aborted || !await status()) break;
    }
  }

  function measureViewport() {
    if (!viewportSupported) return;
    const bounds = stage.getBoundingClientRect();
    const scale = Math.min(1, 16384 / Math.max(bounds.width, bounds.height));
    const width = Math.round(bounds.width * scale), height = Math.round(bounds.height * scale);
    if (!Number.isFinite(width) || !Number.isFinite(height) || width < 32 || height < 32 ||
        (lastViewport?.width === width && lastViewport.height === height)) return;
    lastViewport = { kind: "viewport", width, height };
    return lastViewport;
  }

  async function postInput(command, timeout) {
    if (command.kind === "viewport" && !viewportSupported) return;
    try {
      await request(session + "/input", signal, { method: "POST", body: JSON.stringify(command) }, timeout);
    } catch (error) {
      if (command.kind !== "viewport" || error.status !== 400 || error.message !== "invalid presentation input") throw error;
      // Studio 1.0.74 streams a fixed-size image and rejects viewport input.
      viewportSupported = false;
      resizeObserver?.disconnect();
    }
  }

  async function readFrames() {
    const initialViewport = measureViewport();
    if (initialViewport) await postInput(initialViewport, FIRST_FRAME_TIMEOUT);
    if (viewportSupported && !signal.aborted) {
      resizeObserver = new ResizeObserver(() => {
        const viewport = measureViewport();
        if (viewport && !signal.aborted) enqueue(viewport);
      });
      resizeObserver.observe(stage);
    }
    let lastFrame = performance.now();
    while (!signal.aborted) {
      let response;
      try {
        response = await request(session + "/frame", signal, {}, visible ? 8000 : FIRST_FRAME_TIMEOUT);
      } catch (error) {
        if (error.status === 404 && !signal.aborted && !await status()) return;
        throw error;
      }
      if (response.status === 204) {
        if (performance.now() - lastFrame > (visible ? 20000 : FIRST_FRAME_TIMEOUT))
          throw new Error("Studio has not sent a new frame.");
      } else {
        const snapshot = await response.blob();
        if (signal.aborted) return;
        if (snapshot.type !== "image/jpeg") throw new Error("Studio sent an unreadable frame.");
        const previous = frameUrl;
        frameUrl = URL.createObjectURL(snapshot);
        image.src = frameUrl;
        try {
          await image.decode();
        } finally {
          if (previous) URL.revokeObjectURL(previous);
        }
        if (signal.aborted) return;
        lastFrame = performance.now();
        if (!visible) {
          visible = true;
          onFrame();
        }
      }
      await wait(34);
    }
  }

  async function sendInputs() {
    sending = true;
    try {
      while (!signal.aborted && inputs.length) await postInput(inputs.shift());
    } catch (error) {
      try {
        if (!signal.aborted && await status()) fail(error);
      } catch {
        fail(error);
      }
    } finally {
      sending = false;
    }
  }

  function enqueue(command) {
    const previous = inputs.at(-1);
    // Replace adjacent unsent moves and sizes without reordering other input.
    if ((command.action === "move" && previous?.action === "move") ||
        (command.kind === "viewport" && previous?.kind === "viewport")) inputs.pop();
    inputs.push(command);
    if (!sending) sendInputs();
  }

  function send(command) {
    if (!visible || signal.aborted) return false;
    enqueue(command);
    return true;
  }

  async function run() {
    try {
      const response = await request(image ? "stream" : "start", null, { method: "POST", body: session }, 12000);
      connected = true;
      if (signal.aborted) {
        detach();
        return;
      }
      if (await response.text() !== "running") throw new Error("Studio could not start this presentation.");
      onStarted();
      await Promise.all([watchStatus(), ...(image ? [readFrames()] : [])]);
    } catch (error) {
      fail(error);
    }
  }

  if (image) bindPointer(image, send, signal);
  run();
  return { close, key: key => send({ kind: "key", key }) };
}
