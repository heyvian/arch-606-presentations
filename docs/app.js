import { API_ORIGIN, STUDIO_SLOT } from "./config.js?v=parcels";
import { createProgram } from "./program.js?v=crit-break-2";
import { acceptedFiles, cleanName, fileFormat, linkFormat, MAX_FILE_SIZE, PARCEL_ORDER, parcelNumber, sharedLink } from "./formats.js?v=parcels";

const $ = (id) => document.getElementById(id);
const form = $("submission-form");
const nameInput = $("presenter-name");
const parcelInput = $("presenter-parcel");
const fileInput = $("presentation-file");
const urlInput = $("presentation-link");
const testButton = $("test-button");
const hostCodeInput = $("host-code");
const hostStage = $("host-stage");
const rehearsalStage = $("rehearsal-stage");
const rehearsalActions = $("rehearsal-actions");
const hostActions = $("host-viewer-actions");
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const fileSizeFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

let selectedFile = null;
let uploading = false;
let rehearsalBlob = null;
let presenters = [];
let selectedPresenter = null;
let queueRequest = 0;
let selectionRequest = 0;
let queueUnlocked = false;
let queueLoaded = false;
let managementOpen = false;

function read(store, key) {
  try {
    return window[store].getItem(`arch606:${key}`) || "";
  } catch {
    return "";
  }
}

function write(store, key, value) {
  try {
    if (value) window[store].setItem(`arch606:${key}`, value);
    else window[store].removeItem(`arch606:${key}`);
  } catch {
    // The page remains usable when browser storage is disabled.
  }
}

const startURL = new URL(location.href);
const invite = new URLSearchParams(startURL.hash.slice(1));
const invitedClass = classToken(startURL.href);
let classCode = invitedClass || read("localStorage", "class-code");
let hostCode = invite.get("host") || read("sessionStorage", "host-code");
if (invitedClass) write("localStorage", "class-code", invitedClass);
if (invite.has("host")) {
  write("sessionStorage", "host-code", hostCode);
  startURL.hash = invitedClass ? new URLSearchParams({ class: invitedClass }) : "";
  history.replaceState(null, "", startURL);
}

function setFeedback(element, message = "", isError = false) {
  element.textContent = message;
  element.hidden = !message;
  element.classList.toggle("error", isError);
}

function errorMessage(error) {
  return error.message === "Failed to fetch" || error.name === "TypeError" ?
    "The storage service could not be reached. Check your connection and try again." : error.message;
}

async function send(path, token, options = {}) {
  const response = await fetch(new URL(path, API_ORIGIN), {
    ...options,
    credentials: "omit",
    headers: { ...options.headers, ...(token ? { "X-Presentation-Code": token } : {}) },
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const error = new Error(data?.error || "The storage service could not complete the request. Try again.");
    error.status = response.status;
    throw error;
  }
  return data;
}

function showView() {
  if (program.isActive()) {
    program.stop({ restoreFocus: false });
    return;
  }
  const view = new URLSearchParams(location.search).get("view");
  const isQueue = view === "queue" || view === "present";
  $("queue-view").hidden = !isQueue;
  $("submit-view").hidden = isQueue;
  $("return-to-submit").hidden = !isQueue;
  $("upload-brand").hidden = isQueue;
  $("upload-footer").hidden = isQueue;
  document.body.dataset.view = isQueue ? "queue" : "submit";
  document.title = isQueue ? "ARCH 606 · Presentation Queue" : "ARCH 606 · Presentation Desk";
  if (isQueue) {
    resetRehearsal();
    if (hostCode && !queueUnlocked) unlockQueue(hostCode);
    else if (!queueLoaded) refreshQueue();
  } else if (selectedPresenter) {
    selectionRequest++;
    resetHostViewer();
    renderQueue();
  }
}

document.querySelectorAll("[data-view-link]").forEach((anchor) => {
  anchor.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    history.pushState(null, "", anchor.href);
    showView();
  });
});
window.addEventListener("popstate", showView);

function makeButton(text, handler, { primary = false } = {}) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = primary ? "button primary" : "button";
  button.textContent = text;
  button.addEventListener("click", handler);
  return button;
}

function makeLink(text, url, { primary = false, download } = {}) {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.textContent = text;
  anchor.className = primary ? "button primary" : "button";
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  if (download) anchor.download = download;
  return anchor;
}

function stagePlaceholder(stage, text) {
  const frame = document.createElement("div");
  frame.className = "stage-placeholder";
  const icon = document.createElement("span");
  icon.className = "stage-icon";
  icon.setAttribute("aria-hidden", "true");
  const label = document.createElement("p");
  label.textContent = text;
  frame.append(icon, label);
  stage.replaceChildren(frame);
}

function setHint(element, message = "") {
  element.textContent = message;
  element.hidden = !message;
}

function fillViewer(stage, actions, hint, source, { showFullscreen = true, autoplay = false, onEnded } = {}) {
  const { viewer, src, open, original, download, filename } = source;
  const tags = { pdf: "iframe", embed: "iframe", image: "img", audio: "audio", video: "video" };
  const tag = tags[viewer];
  if (tag && src) {
    const media = document.createElement(tag);
    media.src = src;
    if (tag === "iframe") {
      media.title = viewer === "pdf" ? "PDF presentation" : "Embedded presentation";
      media.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      media.allowFullscreen = true;
    }
    if (tag === "img") media.alt = "Submitted presentation image";
    if (tag === "audio" || tag === "video") {
      media.controls = true;
      media.preload = "metadata";
      media.playsInline = true;
      media.autoplay = autoplay;
      if (onEnded) media.addEventListener("ended", onEnded, { once: true });
    }
    media.addEventListener("error", () => {
      stagePlaceholder(stage, "This device could not preview the presentation.");
      setHint(hint, "Use the source or download the original file to try it in another player.");
    });
    stage.replaceChildren(media);
    if (showFullscreen && document.fullscreenEnabled) {
      actions.append(makeButton("Full screen", async () => {
        try {
          if (document.fullscreenElement === stage) await document.exitFullscreen();
          else await stage.requestFullscreen();
        } catch {
          setHint(hint, "This browser could not enter full screen. Open the presentation in a new tab.");
        }
      }));
    }
  } else {
    stagePlaceholder(stage, viewer === "native" ? `Open in ${source.label}` : "Open this presentation at its source");
  }
  if (open) actions.append(makeLink(viewer === "embed" ? "Present in new tab" : "Open in new tab", open, { primary: viewer !== "pdf" }));
  if (original && original !== open) actions.append(makeLink("Original link", original));
  if (download) actions.append(makeLink(viewer === "native" ? "Download original to open" : "Download original", download, { primary: viewer === "native", download: filename }));
  if (viewer === "native") setHint(hint, "Open the downloaded file in its presentation app to check animations, embedded videos, and links.");
  else if (viewer === "embed") setHint(hint, "If the preview asks you to sign in, use the presentation link and check its sharing settings.");
  else if (viewer === "external") setHint(hint, "Check that the host can open this link with their account or as a guest.");
  else if (viewer === "video" || viewer === "audio") setHint(hint, "If playback fails, try the original file in your regular media player.");
  else setHint(hint);
}

function selectedMode() {
  return form.elements.source.value;
}

function resetRehearsal() {
  if (rehearsalBlob) URL.revokeObjectURL(rehearsalBlob);
  rehearsalBlob = null;
  rehearsalActions.replaceChildren(testButton);
  stagePlaceholder(rehearsalStage, "Your preview will appear here");
  setHint($("rehearsal-hint"), "Try your slides, videos, and links here before you submit.");
}

function syncDraft() {
  const linkMode = selectedMode() === "link";
  $("file-field").hidden = linkMode;
  $("link-field").hidden = !linkMode;
  urlInput.disabled = !linkMode;
  urlInput.required = linkMode;
  fileInput.disabled = linkMode;
  const hasSource = linkMode ? !!sharedLink(urlInput.value) : !!selectedFile;
  testButton.disabled = !hasSource;
  $("submit-button").disabled = uploading || !hasSource || !cleanName(nameInput.value) || !parcelNumber(parcelInput.value);
}

function selectFile(file) {
  const format = file && fileFormat(file.name);
  selectedFile = null;
  if (file && (!format || file.name.length > 255)) {
    setFeedback($("submission-message"), "Choose a supported file or use the Paste link tab.", true);
  } else if (file && (!file.size || file.size > MAX_FILE_SIZE)) {
    setFeedback($("submission-message"), "Choose a file up to 50 MB, or share a link to a larger presentation.", true);
  } else if (file) {
    selectedFile = file;
    setFeedback($("submission-message"));
  }
  $("file-title").textContent = selectedFile ? selectedFile.name : "Drag and drop your presentation";
  const size = selectedFile?.size || 0;
  const sizeText = size >= 1024 * 1024 ? `${fileSizeFormat.format(size / 1024 / 1024)} MB` :
    size >= 1024 ? `${fileSizeFormat.format(size / 1024)} KB` : `${size} bytes`;
  $("file-detail").textContent = selectedFile ? `${format.label} · ${sizeText}` : "Up to 50 MB per file";
  resetRehearsal();
  syncDraft();
}

fileInput.accept = acceptedFiles;
fileInput.addEventListener("change", () => {
  selectFile(fileInput.files[0]);
  fileInput.value = "";
});
const dropZone = $("drop-zone");
dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropZone.classList.add("dragging");
});
dropZone.addEventListener("dragleave", (event) => {
  if (!dropZone.contains(event.relatedTarget)) dropZone.classList.remove("dragging");
});
dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("dragging");
  if (uploading) return;
  if (event.dataTransfer.files.length > 1) setFeedback($("submission-message"), "Choose one presentation file per submission.", true);
  else if (event.dataTransfer.files.length) selectFile(event.dataTransfer.files[0]);
});

for (let parcel = 1; parcel <= 14; parcel++) parcelInput.add(new Option(String(parcel), String(parcel)));
parcelInput.value = String(parcelNumber(read("localStorage", "parcel")) ?? "");
parcelInput.addEventListener("change", () => {
  write("localStorage", "parcel", parcelInput.value);
  syncDraft();
});
nameInput.value = read("localStorage", "presenter");
nameInput.addEventListener("input", syncDraft);
nameInput.addEventListener("change", () => write("localStorage", "presenter", cleanName(nameInput.value)));
form.querySelectorAll('input[name="source"]').forEach((radio) => {
  radio.addEventListener("change", () => {
    setFeedback($("submission-message"));
    resetRehearsal();
    syncDraft();
  });
});
urlInput.addEventListener("input", () => {
  resetRehearsal();
  syncDraft();
});

testButton.addEventListener("click", () => {
  resetRehearsal();
  let source;
  if (selectedMode() === "link") {
    const url = sharedLink(urlInput.value);
    if (!url) return;
    source = linkFormat(url);
  } else if (selectedFile) {
    const format = fileFormat(selectedFile.name);
    rehearsalBlob = URL.createObjectURL(selectedFile);
    source = {
      ...format,
      src: rehearsalBlob,
      open: format.viewer === "pdf" ? rehearsalBlob : null,
      download: rehearsalBlob,
      filename: selectedFile.name,
    };
  }
  if (source) fillViewer(rehearsalStage, rehearsalActions, $("rehearsal-hint"), source);
});

function uploadFile(file, headers, progress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", new URL("/api/submissions", API_ORIGIN));
    xhr.responseType = "json";
    xhr.timeout = 8 * 60 * 1000;
    Object.entries({
      ...headers,
      "X-Presentation-Code": classCode,
      "Content-Type": "application/octet-stream",
      "X-File-Name": encodeURIComponent(file.name),
      "X-File-Size": file.size,
    }).forEach(([key, value]) => xhr.setRequestHeader(key, value));
    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) progress.value = Math.min(99, event.loaded * 100 / event.total);
    });
    xhr.addEventListener("load", () => {
      if (xhr.status === 201 && xhr.response?.presentation) resolve(xhr.response);
      else reject(Object.assign(new Error(xhr.response?.error || "The upload did not finish. Try again or share a link."), { status: xhr.status }));
    });
    xhr.addEventListener("error", () => reject(new Error("The upload could not reach storage. Check your connection and try again.")));
    xhr.addEventListener("timeout", () => reject(new Error("The upload timed out. Try again or share a link.")));
    xhr.send(file);
  });
}

function classToken(link) {
  const base = new URL("./", location.href);
  try {
    const url = new URL(link.trim(), base);
    if (url.origin !== base.origin || url.pathname.replace(/\/$/, "") !== base.pathname.replace(/\/$/, "")) return "";
    const token = new URLSearchParams(url.hash.slice(1)).get("class");
    if (/^[\w-]{1,128}$/.test(token || "")) return token;
  } catch {
    // A malformed link cannot grant submission access.
  }
  return "";
}

function saveClassAccess(token) {
  classCode = token;
  write("localStorage", "class-code", token);
  const url = new URL(location.href);
  url.hash = new URLSearchParams({ class: token });
  history.replaceState(null, "", url);
  $("copy-class-link").hidden = false;
  $("class-link").value = "";
  $("class-access").hidden = true;
  setFeedback($("submission-message"));
}

function showClassAccess() {
  $("class-access").hidden = false;
  setFeedback($("submission-message"), "Paste the class upload link to submit your selected presentation.", true);
  $("class-link").focus();
}

$("apply-class-link").addEventListener("click", () => {
  const token = classToken($("class-link").value);
  if (!token) {
    setFeedback($("submission-message"), "Paste the full class upload link from your host.", true);
    $("class-link").focus();
    return;
  }
  saveClassAccess(token);
  form.requestSubmit();
});

$("class-link").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    $("apply-class-link").click();
  }
});

window.addEventListener("hashchange", () => {
  const token = classToken(location.href);
  if (!token) return;
  saveClassAccess(token);
  $("upload").scrollIntoView();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = $("submit-button");
  if (submitButton.disabled) return;
  const name = cleanName(nameInput.value);
  const parcel = parcelNumber(parcelInput.value);
  const message = $("submission-message");
  if (!classCode) {
    showClassAccess();
    return;
  }
  const file = selectedMode() === "file" ? selectedFile : null;
  const url = file ? null : sharedLink(urlInput.value);
  if (!name || !parcel || (!file && !url)) return;
  const progress = $("upload-progress");
  const controls = [...form.elements].filter((control) => !control.disabled && !control.closest("#class-access"));
  const headers = { "X-Presenter": encodeURIComponent(name), "X-Parcel": String(parcel) };
  uploading = true;
  controls.forEach((control) => { control.disabled = true; });
  submitButton.textContent = "Submitting…";
  progress.hidden = !file;
  progress.value = 0;
  setFeedback(message);
  try {
    const result = file ? await uploadFile(file, headers, progress) :
      await send("/api/submissions", classCode, { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ url: url.href }) });
    write("localStorage", "presenter", result.presentation.name);
    write("localStorage", "parcel", String(result.presentation.parcel));
    setFeedback(message, result.replaced ? `Updated parcel ${parcel} for ${result.presentation.name}.` : `Submitted parcel ${parcel} for ${result.presentation.name}.`);
  } catch (error) {
    if (error.status === 401) {
      classCode = "";
      write("localStorage", "class-code", "");
      $("copy-class-link").hidden = true;
      showClassAccess();
    } else {
      setFeedback(message, errorMessage(error), true);
    }
  } finally {
    uploading = false;
    controls.forEach((control) => { control.disabled = false; });
    submitButton.textContent = "Submit presentation";
    progress.hidden = true;
    syncDraft();
  }
});

function queueRow(parcel, presentation) {
  const row = document.createElement("li");
  const id = presentation?.id || `parcel-${parcel}`;
  const button = makeButton("", () => openPresenter(id));
  button.className = "";
  button.dataset.presenterId = id;
  button.setAttribute("aria-pressed", String(id === selectedPresenter));
  const label = document.createElement("span");
  label.className = "parcel-label";
  const name = document.createElement("strong");
  name.textContent = presentation?.name || "Awaiting upload";
  label.append(name);
  if (parcel) {
    const number = document.createElement("span");
    number.className = "parcel-number";
    number.textContent = parcel;
    number.setAttribute("aria-label", `Parcel ${parcel}`);
    button.append(number);
  }
  button.append(label);
  if (presentation) {
    const details = document.createElement("small");
    details.textContent = presentation.label;
    label.append(details);
    const chip = document.createElement("span");
    chip.className = "format";
    chip.textContent = presentation.format;
    button.append(chip);
  }
  row.append(button);
  return row;
}

function renderQueue() {
  const list = $("presenter-list");
  const legacy = $("legacy-list");
  const focused = document.activeElement?.dataset.presenterId;
  const byParcel = new Map(presenters.filter((item) => item.parcel).map((item) => [item.parcel, item]));
  const earlier = presenters.filter((item) => !item.parcel);
  $("queue-status").textContent = `${byParcel.size} uploaded · Parcel 4 has a live presentation`;

  const rows = PARCEL_ORDER.map((parcel) => {
    if (parcel !== "break") {
      return queueRow(parcel, byParcel.get(parcel) || (parcel === STUDIO_SLOT.parcel ? STUDIO_SLOT : null));
    }
    const row = document.createElement("li");
    row.className = "break-row";
    const button = makeButton("Break", () => program.start("host", "break", button));
    row.append(button);
    return row;
  });
  list.replaceChildren(...rows);
  legacy.replaceChildren(...earlier.map((presentation) => queueRow(null, presentation)));
  $("legacy-submissions").hidden = !earlier.length;
  if (focused) document.querySelector(`[data-presenter-id="${CSS.escape(focused)}"]`)?.focus();
}

function resetHostViewer(text = "Select a parcel to begin") {
  selectedPresenter = null;
  $("host-title").textContent = "Presentation";
  $("host-format").hidden = true;
  $("host-details").hidden = true;
  hostActions.replaceChildren();
  setHint($("host-hint"));
  stagePlaceholder(hostStage, text);
}

function sourceFor(record) {
  if (record.kind === "link") return linkFormat(sharedLink(record.url));
  const format = fileFormat(record.label);
  const src = new URL(record.viewUrl, API_ORIGIN).href;
  return {
    ...format,
    src,
    open: format.viewer === "pdf" ? src : null,
    download: new URL(record.downloadUrl, API_ORIGIN).href,
    filename: record.label,
  };
}

async function openPresenter(id, { focusDisplay = true } = {}) {
  const request = ++selectionRequest;
  selectedPresenter = id;
  renderQueue();
  hostActions.replaceChildren();
  setHint($("host-hint"));
  const picked = presenters.find((item) => item.id === id);
  const parcel = parcelNumber(picked?.parcel ?? id.replace(/^parcel-/, ""));
  $("host-title").textContent = parcel ? `Parcel ${parcel}` : picked?.name || "Presentation";
  $("host-format").hidden = true;
  $("host-details").hidden = true;
  stagePlaceholder(hostStage, "Opening presentation…");
  if (!picked && parcel) {
    if (parcel === STUDIO_SLOT.parcel) {
      $("host-details").textContent = `${STUDIO_SLOT.name} · ${STUDIO_SLOT.label}`;
      $("host-details").hidden = false;
      stagePlaceholder(hostStage, "Live presentation on the host’s computer");
    } else {
      stagePlaceholder(hostStage, "Awaiting upload");
    }
    const startHere = makeButton(`Present from parcel ${parcel}`, () => program.start("host", parcel, startHere), { primary: true });
    hostActions.append(startHere);
    return;
  }
  try {
    const path = queueUnlocked ? `/api/submissions/${id}` : `/api/program/${parcel}`;
    const record = await send(path, queueUnlocked ? hostCode : undefined);
    if (request !== selectionRequest) return;
    $("host-title").textContent = record.parcel ? `Parcel ${record.parcel} · ${record.name}` : record.name;
    $("host-format").textContent = record.format;
    $("host-format").hidden = false;
    $("host-details").textContent = `${record.label} · Updated ${dateFormat.format(new Date(record.updatedAt))}`;
    $("host-details").hidden = false;
    fillViewer(hostStage, hostActions, $("host-hint"), sourceFor(record));
    if (record.parcel) {
      const startHere = makeButton(`Present from parcel ${record.parcel}`, () => program.start("host", record.parcel, startHere), { primary: true });
      hostActions.prepend(startHere);
    }
    if (queueUnlocked) {
      const deleteButton = makeButton("Delete presentation", () => deletePresenter(record));
      deleteButton.classList.add("delete-button");
      hostActions.append(deleteButton);
    }
    if (focusDisplay && window.matchMedia("(max-width: 680px)").matches) hostStage.scrollIntoView({ block: "center" });
  } catch (error) {
    if (request !== selectionRequest) return;
    stagePlaceholder(hostStage, errorMessage(error));
  }
}

async function deletePresenter(record) {
  const label = record.parcel ? `parcel ${record.parcel} (${record.name})` : record.name;
  if (!confirm(`Delete the presentation for ${label}?`)) return;
  const request = selectionRequest;
  try {
    await send(`/api/submissions/${record.id}`, hostCode, { method: "DELETE" });
    if (request === selectionRequest) {
      selectionRequest++;
      resetHostViewer("Presentation deleted");
    }
    await refreshQueue();
  } catch (error) {
    if (request === selectionRequest) setHint($("host-hint"), errorMessage(error));
  }
}

function displayManagement() {
  $("unlock-panel").hidden = queueUnlocked || !managementOpen;
  $("manage-uploads").hidden = queueUnlocked;
  $("manage-uploads").setAttribute("aria-expanded", String(!queueUnlocked && managementOpen));
  $("copy-invite").hidden = !queueUnlocked;
  $("lock-queue").hidden = !queueUnlocked;
}

async function unlockQueue(token) {
  const request = ++queueRequest;
  const button = $("unlock-button");
  button.disabled = true;
  $("refresh-queue").disabled = true;
  setFeedback($("unlock-message"));
  try {
    const data = await send("/api/submissions", token);
    if (request !== queueRequest) return;
    hostCode = token;
    write("sessionStorage", "host-code", token);
    hostCodeInput.value = "";
    queueUnlocked = true;
    queueLoaded = true;
    managementOpen = false;
    presenters = data.presentations.sort((a, b) => a.name.localeCompare(b.name));
    displayManagement();
    renderQueue();
    if (selectedPresenter) openPresenter(selectedPresenter, { focusDisplay: false });
  } catch (error) {
    if (request !== queueRequest) return;
    setFeedback($("unlock-message"), errorMessage(error), true);
    if (error.status === 401) {
      hostCode = "";
      write("sessionStorage", "host-code", "");
    }
    managementOpen = true;
    displayManagement();
    if (!queueLoaded) refreshQueue();
  } finally {
    button.disabled = false;
    if (request === queueRequest) $("refresh-queue").disabled = false;
  }
}

async function refreshQueue() {
  const request = ++queueRequest;
  const button = $("refresh-queue");
  button.disabled = true;
  try {
    const data = await send(queueUnlocked ? "/api/submissions" : "/api/program", queueUnlocked ? hostCode : undefined);
    if (request !== queueRequest) return;
    queueLoaded = true;
    const previous = presenters.find((item) => item.id === selectedPresenter);
    presenters = data.presentations.sort((a, b) => a.name.localeCompare(b.name));
    const current = presenters.find((item) => item.id === selectedPresenter);
    if (previous && !current) {
      selectionRequest++;
      resetHostViewer("Presentation removed");
    }
    renderQueue();
    if (current && previous?.updatedAt !== current.updatedAt) openPresenter(current.id, { focusDisplay: false });
  } catch (error) {
    if (request === queueRequest) $("queue-status").textContent = errorMessage(error);
  } finally {
    if (request === queueRequest) button.disabled = false;
  }
}

$("manage-uploads").addEventListener("click", () => {
  managementOpen = !managementOpen;
  displayManagement();
  if (managementOpen) hostCodeInput.focus();
});
$("unlock-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (hostCodeInput.value.trim()) unlockQueue(hostCodeInput.value.trim());
});
$("refresh-queue").addEventListener("click", refreshQueue);
$("lock-queue").addEventListener("click", () => {
  hostCode = "";
  write("sessionStorage", "host-code", "");
  queueRequest++;
  selectionRequest++;
  queueUnlocked = false;
  managementOpen = false;
  presenters = presenters.filter((item) => item.parcel);
  resetHostViewer();
  renderQueue();
  displayManagement();
  refreshQueue();
  $("manage-uploads").focus();
});
async function copyClassLink(code, button) {
  const link = new URL("./", location.href);
  link.hash = new URLSearchParams({ class: code });
  try {
    await navigator.clipboard.writeText(link.href);
    button.textContent = "Class link copied";
  } catch {
    prompt("Copy this class upload link", link.href);
  }
  setTimeout(() => { button.textContent = "Copy class link"; }, 2200);
}

$("copy-class-link").hidden = !classCode;
$("copy-class-link").addEventListener("click", (event) => copyClassLink(classCode, event.currentTarget));

$("copy-invite").addEventListener("click", async () => {
  const button = $("copy-invite");
  button.disabled = true;
  try {
    const { classCode: code } = await send("/api/invite", hostCode);
    await copyClassLink(code, button);
  } catch (error) {
    $("queue-status").textContent = errorMessage(error);
  } finally {
    button.disabled = false;
  }
});

const program = createProgram({
  async getProgram() {
    const data = await send("/api/program");
    return data.presentations;
  },
  getPresentation: (parcel) => send(`/api/program/${parcel}`),
  sourceFor,
  fillViewer,
  errorMessage,
  setVisible(visible) {
    document.querySelector(".page").hidden = visible;
    document.querySelector(".site-header").hidden = visible;
    if (visible) {
      resetRehearsal();
      selectionRequest++;
      hostStage.replaceChildren();
      $("upload-footer").hidden = true;
      document.body.dataset.view = "program";
      document.title = "ARCH 606 · Presentation";
    } else {
      showView();
      if (selectedPresenter) openPresenter(selectedPresenter, { focusDisplay: false });
    }
  },
});

$("start-program").addEventListener("click", (event) => program.start("host", PARCEL_ORDER[0], event.currentTarget));
$("preview-program").addEventListener("click", (event) => program.start("class", PARCEL_ORDER[0], event.currentTarget));

resetRehearsal();
resetHostViewer();
syncDraft();
showView();
if (invitedClass || location.hash === "#upload" || location.hash === "#rehearsal") {
  requestAnimationFrame(() => $(invitedClass ? "upload" : location.hash.slice(1))?.scrollIntoView());
}
