const STUDIO_LINK = "http://127.0.0.1:17609/crit-desk/v1/";

async function request(action, signal, options = {}, timeout = 4000) {
  const response = await fetch(STUDIO_LINK + action, {
    cache: "no-store",
    credentials: "omit",
    signal: AbortSignal.any([signal, AbortSignal.timeout(timeout)]),
    ...options,
  });
  if (!response.ok) throw new Error(await response.text());
  return response.text();
}

export function startStudioLink({ onStarted, onFinished, onError }) {
  const session = crypto.randomUUID();
  const controller = new AbortController();
  const { signal } = controller;
  let finished = false;
  let connected = false;

  async function run() {
    try {
      const initial = await request("start", signal, { method: "POST", body: session }, 12000);
      if (signal.aborted) return;
      connected = true;
      onStarted();
      let state = initial;
      while (state === "running" && !signal.aborted) {
        await new Promise((resolve) => setTimeout(resolve, 700));
        if (!signal.aborted) state = await request(session, signal);
      }
      if (signal.aborted) return;
      if (state !== "finished") throw new Error("The Studio presentation session closed.");
      finished = true;
      onFinished();
    } catch (error) {
      if (!signal.aborted) onError(error);
    }
  }

  run();
  return () => {
    controller.abort();
    if (connected && !finished) {
      fetch(STUDIO_LINK + "detach", { method: "POST", body: session, credentials: "omit", keepalive: true }).catch(() => {});
    }
  };
}
