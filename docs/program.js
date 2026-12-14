import { PARCEL_ORDER } from "./formats.js?v=parcels";
import { STUDIO_SLOT } from "./config.js?v=parcels";
import { showPdf } from "./pdf-slides.js";
import { startRiver } from "./river.js?v=centre-island";
import { startStudioLink } from "./studio-link.js?v=studio-viewport";

export function createProgram({ getProgram, getPresentation, sourceFor, fillViewer, setVisible, errorMessage }) {
  const root = document.getElementById("program");
  const stage = document.getElementById("program-stage");
  const tools = document.getElementById("program-tools");
  const hint = document.getElementById("program-hint");
  const position = document.getElementById("program-position");
  const back = document.getElementById("program-back");
  const next = document.getElementById("program-next");
  const maximize = document.getElementById("program-fullscreen");
  let active = false;
  let mode;
  let stopIndex = 0;
  let scene;
  let entries = new Map();
  let revision = 0;
  let pdf;
  let stopRiver;
  let studio;
  let returnFocus;

  function resetStage() {
    revision++;
    pdf?.close();
    pdf = null;
    stopRiver?.();
    stopRiver = null;
    studio?.close();
    studio = null;
    stage.replaceChildren();
    tools.replaceChildren();
    hint.textContent = "";
    hint.hidden = true;
  }

  function label(message, nextLabel = "Next", { previous = true, forward = true } = {}) {
    position.textContent = message;
    back.disabled = !previous;
    next.disabled = !forward;
    next.textContent = nextLabel;
  }

  function message(text, announce = false) {
    const element = document.createElement("p");
    element.className = "program-message";
    element.textContent = text;
    if (announce) element.setAttribute("role", "status");
    stage.replaceChildren(element);
  }

  function showTitle(parcel, name) {
    const card = document.createElement("article");
    const caption = document.createElement("div");
    const heading = document.createElement("h2");
    const art = new Image();
    card.className = "program-card";
    caption.className = "title-caption";
    heading.textContent = `Parcel ${parcel}`;
    art.className = "title-river";
    art.src = "./assets/title-river.webp";
    art.alt = "";
    caption.append(heading);
    const presenter = document.createElement("p");
    if (name) {
      presenter.textContent = name;
      caption.append(presenter);
    } else {
      presenter.className = "no-submission";
      presenter.textContent = "Awaiting submission";
      card.append(presenter);
    }
    card.append(art, caption);
    stage.replaceChildren(card);
  }

  function showBreak() {
    const map = document.createElement("article");
    const heading = document.createElement("h2");
    const viewport = document.createElement("div");
    const frame = document.createElement("div");
    const art = new Image();
    const water = document.createElement("canvas");
    map.className = "program-map";
    heading.textContent = "Break";
    viewport.className = "program-map-viewport";
    frame.className = "program-map-frame";
    art.src = "./assets/break-masterplan.webp?v=centre-island";
    art.alt = "Masterplan showing the river, canals, and proposed street and rail alignments";
    water.setAttribute("aria-hidden", "true");
    frame.append(art, water);
    viewport.append(frame);
    map.append(heading, viewport);
    stage.replaceChildren(map);
    stopRiver = startRiver(water);
  }

  function showStop(index) {
    resetStage();
    stopIndex = index;
    const parcel = PARCEL_ORDER[index];
    if (!parcel) {
      scene = "complete";
      message("Presentation complete");
      label("End of run", "Next", { forward: false });
    } else if (parcel === "break") {
      scene = "break";
      showBreak();
      label("Break", "Continue to parcel 1");
    } else {
      scene = "title";
      const entry = entries.get(parcel);
      showTitle(parcel, entry?.name);
      const action = parcel === STUDIO_SLOT.parcel && mode === "host" ? "Play Studio here" : "Open presentation";
      label(`Parcel ${parcel}`, entry ? action : "Next parcel", { previous: index > 0 });
    }
  }

  async function showDeck(parcel) {
    resetStage();
    const opening = revision;
    scene = "deck";
    label(`Parcel ${parcel}`, "Next parcel");
    if (parcel === STUDIO_SLOT.parcel) {
      message(STUDIO_SLOT.label);
      hint.hidden = false;
      if (mode === "host") {
        connectStudio(opening);
      } else {
        hint.textContent = "Live presentation on the host’s computer.";
      }
      return;
    }
    message("Opening presentation…");
    try {
      const record = await getPresentation(parcel);
      if (revision !== opening) return;
      if (record.name !== entries.get(parcel)?.name) {
        entries.set(parcel, record);
        showStop(stopIndex);
        return;
      }
      const source = sourceFor(record);
      const showSource = () => fillViewer(stage, tools, hint, source, {
        showFullscreen: false,
        autoplay: true,
        onEnded: () => {
          if (active && revision === opening) showStop(stopIndex + 1);
        },
      });
      if (source.viewer === "pdf") {
        if (source.open) {
          const original = document.createElement("a");
          original.className = "button";
          original.textContent = "Open slides in new tab";
          original.href = source.open;
          original.target = "_blank";
          original.rel = "noopener noreferrer";
          tools.append(original);
        }
        pdf = showPdf(stage, source.src, (page, total) => {
          label(`Parcel ${parcel} · Slide ${page} of ${total}`, page === total ? "Next parcel" : "Next slide");
        }, () => {
          pdf?.close();
          pdf = null;
          tools.replaceChildren();
          label(`Parcel ${parcel}`, "Next parcel");
          message("This slide file could not be opened here.");
          if (source.open) {
            const original = document.createElement("a");
            original.className = "button";
            original.textContent = "Open slide file";
            original.href = source.open;
            original.target = "_blank";
            original.rel = "noopener noreferrer";
            tools.append(original);
          }
        });
      } else {
        showSource();
      }
    } catch (error) {
      if (revision !== opening) return;
      message(errorMessage(error));
    }
  }

  function connectStudio(opening, handoff = false) {
    studio?.close();
    tools.replaceChildren();
    message("Connecting to Poly Nation Studio…", true);
    label("Parcel 4", "Next parcel", { forward: false });
    hint.hidden = true;
    const image = handoff ? null : new Image();
    if (image) {
      image.className = "studio-frame";
      image.alt = "Live Poly Nation Studio presentation";
      image.draggable = false;
      image.tabIndex = 0;
    }
    studio = startStudioLink({
      image,
      stage: image ? stage : null,
      onStarted() {
        if (revision !== opening) return;
        if (handoff) {
          message(STUDIO_SLOT.label);
          label("Parcel 4", "Next parcel");
          hint.textContent = "Studio is presenting in its own window. Finish there to continue to Parcel 3.";
          hint.hidden = false;
        } else {
          message("Waiting for the first Studio frame…", true);
        }
      },
      onFrame() {
        if (revision !== opening) return;
        stage.replaceChildren(image);
        hint.hidden = true;
        label("Parcel 4 · Live Studio", "Next slide");
      },
      onFinished() {
        if (revision === opening) showStop(stopIndex + 1);
      },
      onError(error) {
        if (revision !== opening) return;
        message("Studio could not open the presentation");
        label("Parcel 4", "Next parcel");
        if (!handoff && error.status === 404)
          hint.textContent = "Poly Nation Studio 1.0.74 or later can present here. This version can open its own window.";
        else if (error.message.startsWith("open the saved project"))
          hint.textContent = "Open your project and exit any active tools in Studio, then try again.";
        else if (error.message.startsWith("Studio has not sent"))
          hint.textContent = "Studio is connected, but its picture has stalled. Keep Studio open and try again.";
        else
          hint.textContent = "Enable Link ARCH 606 Crit Desk in Studio and allow this browser to access the local network.";
        hint.hidden = false;
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "button";
        retry.textContent = "Try again";
        retry.addEventListener("click", () => connectStudio(opening, handoff));
        tools.replaceChildren(retry);
        if (!handoff) {
          const local = document.createElement("button");
          local.type = "button";
          local.className = "button";
          local.textContent = "Open in Studio window";
          local.addEventListener("click", () => connectStudio(opening, true));
          tools.append(local);
        }
      },
    });
  }

  function advance() {
    if (next.disabled) return;
    if (studio?.key("right")) return;
    if (scene === "deck" && pdf?.turn(1)) return;
    const parcel = PARCEL_ORDER[stopIndex];
    if (scene === "title" && entries.has(parcel)) showDeck(parcel);
    else showStop(stopIndex + 1);
  }

  function rewind() {
    if (back.disabled) return;
    if (studio?.key("left")) return;
    if (scene === "deck" && pdf?.turn(-1)) return;
    showStop(scene === "deck" ? stopIndex : Math.max(0, stopIndex - 1));
  }

  async function start(requestedMode, firstStop = PARCEL_ORDER[0], trigger = document.activeElement) {
    if (active) return;
    resetStage();
    active = true;
    mode = requestedMode;
    returnFocus = trigger;
    root.hidden = false;
    setVisible(true);
    scene = "loading";
    label("Loading", "Next", { previous: false, forward: false });
    message("Loading presentations…");
    stage.focus();
    const opening = revision;
    try {
      const list = await getProgram();
      if (revision !== opening) return;
      entries = new Map(list.map((entry) => [entry.parcel, entry]));
      entries.set(STUDIO_SLOT.parcel, STUDIO_SLOT);
      showStop(Math.max(0, PARCEL_ORDER.indexOf(firstStop)));
    } catch (error) {
      if (revision !== opening) return;
      message(errorMessage(error));
      label("Unable to load", "Next", { previous: false, forward: false });
    }
  }

  function stop({ restoreFocus = true } = {}) {
    if (!active) return;
    resetStage();
    active = false;
    root.hidden = true;
    if (document.fullscreenElement === root) document.exitFullscreen().catch(() => {});
    setVisible(false);
    if (restoreFocus) returnFocus?.focus({ preventScroll: true });
  }

  maximize.hidden = !document.fullscreenEnabled;
  maximize.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement === root) await document.exitFullscreen();
      else await root.requestFullscreen();
    } catch {
      hint.textContent = "Full screen is unavailable in this window.";
      hint.hidden = false;
    }
  });
  document.addEventListener("fullscreenchange", () => {
    maximize.textContent = document.fullscreenElement === root ? "Exit full screen" : "Full screen";
  });
  document.getElementById("program-exit").addEventListener("click", () => stop());
  back.addEventListener("click", rewind);
  next.addEventListener("click", advance);
  document.addEventListener("keydown", (event) => {
    if (!active || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Escape" && !document.fullscreenElement) {
      if (studio?.key("escape")) event.preventDefault();
      else stop();
      return;
    }
    if (event.target.matches?.("input, select, textarea, audio, video, [contenteditable]")) return;
    if (event.key === " " && event.target.closest?.("button, a")) return;
    if (["ArrowRight", "PageDown", " "].includes(event.key)) {
      event.preventDefault();
      if (event.key === " " && studio?.key("space")) return;
      advance();
    }
    if (["ArrowLeft", "PageUp"].includes(event.key)) {
      event.preventDefault();
      rewind();
    }
  });
  return { start, stop, isActive: () => active };
}
