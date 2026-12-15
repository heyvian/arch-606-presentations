import { STUDIO_SLOT } from "./config.js?v=parcels";
import { showPdf } from "./pdf-slides.js?v=fifth-city-cover";
import { showProgramCover } from "./program-cover.js";
import { startRiver } from "./river.js?v=beach-stations";
import { startStudioLink, studioConnectionHelp } from "./studio-link.js?v=studio-recovery";

export function createProgram({ getOrder, getProgram, getPresentation, sourceFor, fillViewer, setVisible, errorMessage }) {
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
  let stops = [];
  let scene;
  let entries = new Map();
  const thumbnails = new Map();
  let revision = 0;
  let pdf;
  let stopCover;
  let stopRiver;
  let studio;
  let returnFocus;

  function resetStage() {
    revision++;
    pdf?.close();
    pdf = null;
    stopCover?.();
    stopCover = null;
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

  function studioWindowButton(action) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button";
    button.textContent = "Open in Studio window";
    button.addEventListener("click", action);
    return button;
  }

  function showStudioError(help) {
    const panel = document.createElement("div");
    panel.className = "program-fallback";
    panel.setAttribute("role", "status");
    const heading = document.createElement("h2");
    heading.textContent = "Studio could not open the presentation";
    const detail = document.createElement("p");
    detail.textContent = help;
    const fullscreen = document.createElement("p");
    fullscreen.className = "studio-fullscreen-help";
    fullscreen.textContent = "Press Esc to leave full screen and retry.";
    panel.append(heading, detail, fullscreen);
    stage.replaceChildren(panel);
  }

  function showCover() {
    resetStage();
    scene = "cover";
    stopIndex = -1;
    label("Fifth City", "Begin", { previous: false });
    stopCover = showProgramCover(stage, { entries, stops, thumbnails, getPresentation, sourceFor });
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
    art.src = "./assets/title-river.webp?v=sharp-plan";
    art.alt = "";
    caption.append(heading);
    const presenter = document.createElement("p");
    presenter.textContent = name || "Awaiting submission";
    if (!name) presenter.className = "no-submission";
    caption.append(presenter);
    card.append(art, caption);
    stage.replaceChildren(card);
  }

  function showBreak() {
    const map = document.createElement("article");
    const heading = document.createElement("h2");
    const frame = document.createElement("div");
    const art = new Image();
    const water = document.createElement("canvas");
    map.className = "program-map";
    heading.textContent = "Break";
    frame.className = "program-map-frame";
    art.src = "./assets/break-masterplan.webp?v=river-life";
    art.alt = "Masterplan showing the river, canals, and proposed street and rail alignments";
    water.setAttribute("aria-hidden", "true");
    frame.append(art, water);
    map.append(heading, frame);
    stage.replaceChildren(map);
    stopRiver = startRiver(water);
  }

  function showStop(index) {
    resetStage();
    stopIndex = index;
    const parcel = stops[index];
    if (!parcel) {
      scene = "complete";
      message("Presentation complete");
      label("End of run", "Next", { forward: false });
    } else if (parcel === "break") {
      scene = "break";
      showBreak();
      const following = stops[index + 1];
      label("Break", following ? `Continue to parcel ${following}` : "Finish presentation");
    } else {
      scene = "title";
      const entry = entries.get(parcel);
      showTitle(parcel, entry?.name);
      const studioSlot = parcel === STUDIO_SLOT.parcel && mode === "host";
      const action = studioSlot ? "Play Studio here" : "Open presentation";
      if (studioSlot) tools.append(studioWindowButton(() => showDeck(parcel, { studioWindow: true })));
      label(`Parcel ${parcel}`, entry ? action : nextStopLabel());
    }
  }

  function nextStopLabel() {
    const following = stops[stopIndex + 1];
    if (following === "break") return "Go to break";
    return following ? "Next parcel" : "Finish presentation";
  }

  function syncMediaControls() {
    const media = stage.querySelector("audio, video");
    if (media) media.controls = document.fullscreenElement !== root;
  }

  async function showDeck(parcel, { lastPage = false, studioWindow = false } = {}) {
    resetStage();
    const opening = revision;
    scene = "deck";
    if (parcel === STUDIO_SLOT.parcel) {
      label(`Parcel ${parcel}`, nextStopLabel());
      message(STUDIO_SLOT.label);
      hint.hidden = false;
      if (mode === "host") {
        connectStudio(opening, studioWindow);
      } else {
        hint.textContent = "Live presentation on the host’s computer.";
      }
      return;
    }
    label(`Parcel ${parcel}`, nextStopLabel(), { forward: false });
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
          label(`Parcel ${parcel} · Slide ${page} of ${total}`, page === total ? nextStopLabel() : "Next slide");
        }, () => {
          pdf?.close();
          pdf = null;
          tools.replaceChildren();
          label(`Parcel ${parcel}`, nextStopLabel());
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
        }, { lastPage });
      } else {
        fillViewer(stage, tools, hint, source, {
          showFullscreen: false,
          autoplay: true,
          onEnded: () => {
            if (active && revision === opening) showStop(stopIndex + 1);
          },
        });
        syncMediaControls();
        label(`Parcel ${parcel}`, nextStopLabel());
      }
    } catch (error) {
      if (revision !== opening) return;
      message(errorMessage(error));
      label(`Parcel ${parcel}`, nextStopLabel());
    }
  }

  function connectStudio(opening, handoff = false) {
    studio?.close();
    tools.replaceChildren();
    message("Connecting to Poly Nation Studio…", true);
    label("Parcel 4", nextStopLabel(), { forward: false });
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
          label("Parcel 4", nextStopLabel());
          const following = stops[stopIndex + 1];
          const destination = following === "break" ? "the break" : following ? `Parcel ${following}` : null;
          hint.textContent = destination
            ? `Studio is presenting in its own window. Finish there to continue to ${destination}.`
            : "Studio is presenting in its own window. Finish there to complete the run.";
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
      async onError(error) {
        if (revision !== opening) return;
        let help;
        if (!handoff && error.status === 404)
          help = "This version of Studio can present in its own window. Choose Open in Studio window.";
        else if (error.message.startsWith("open the saved project"))
          help = "Open your saved project and close any active tools in Studio, then try again.";
        else if (error.message === "already presenting")
          help = "Studio already has a presentation open. Return from that presentation, then try again.";
        else if (error.message.startsWith("Studio has not sent"))
          help = "Studio is connected, but the picture stalled. Try again or choose Open in Studio window.";
        else
          help = await studioConnectionHelp();
        if (revision !== opening) return;
        showStudioError(help);
        label("Parcel 4", nextStopLabel());
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "button";
        retry.textContent = "Try again";
        retry.addEventListener("click", () => connectStudio(opening, handoff));
        tools.replaceChildren(retry);
        if (!handoff) tools.append(studioWindowButton(() => connectStudio(opening, true)));
      },
    });
  }

  function advance() {
    if (next.disabled) return;
    if (studio?.key("right")) return;
    if (scene === "deck" && pdf?.turn(1)) return;
    const parcel = stops[stopIndex];
    if (scene === "title" && entries.has(parcel)) showDeck(parcel);
    else showStop(stopIndex + 1);
  }

  function rewind() {
    if (back.disabled) return;
    if (studio?.key("left")) return;
    if (scene === "deck" && pdf?.turn(-1)) return;
    if (scene === "deck") {
      showStop(stopIndex);
      return;
    }
    if (stopIndex === 0) {
      showCover();
      return;
    }
    const previous = stopIndex - 1;
    const parcel = stops[previous];
    if (entries.has(parcel) && (parcel !== STUDIO_SLOT.parcel || mode === "class")) {
      stopIndex = previous;
      showDeck(parcel, { lastPage: true });
    } else {
      showStop(previous);
    }
  }

  async function start(requestedMode, firstStop, trigger = document.activeElement) {
    if (active) return;
    resetStage();
    thumbnails.clear();
    stops = getOrder();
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
      if (firstStop === undefined) showCover();
      else showStop(Math.max(0, stops.indexOf(firstStop)));
    } catch (error) {
      if (revision !== opening) return;
      message(errorMessage(error));
      label("Unable to load", "Next", { previous: false, forward: false });
    }
  }

  function stop({ restoreFocus = true } = {}) {
    if (!active) return;
    resetStage();
    thumbnails.clear();
    active = false;
    root.hidden = true;
    if (document.fullscreenElement === root) document.exitFullscreen().catch(() => {});
    setVisible(false);
    if (restoreFocus) returnFocus?.focus({ preventScroll: true });
  }

  maximize.hidden = !document.fullscreenEnabled;
  maximize.addEventListener("click", async () => {
    try {
      await root.requestFullscreen();
    } catch {
      hint.textContent = "Full screen is unavailable in this window.";
      hint.hidden = false;
    }
  });
  document.addEventListener("fullscreenchange", () => {
    if (!active) return;
    syncMediaControls();
    if (document.fullscreenElement === root) stage.focus({ preventScroll: true });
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
    if (event.target.matches?.("input, select, textarea, [contenteditable]")) return;
    if (event.key === " ") {
      if (event.target.closest?.("button, a, audio, video")) return;
      const media = document.fullscreenElement === root && stage.querySelector("audio, video");
      if (media) {
        event.preventDefault();
        if (media.paused) media.play().catch(() => {});
        else media.pause();
        return;
      }
    }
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
