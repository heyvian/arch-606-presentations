import { API_ORIGIN } from "./config.js";
import { acceptedFiles, cleanName, fileFormat, linkFormat, MAX_FILE_SIZE, sharedLink } from "./formats.js";

const $ = (id) => document.getElementById(id);
const form = $("submission-form");
const nameInput = $("presenter-name");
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
let classCode = invite.get("class") || read("localStorage", "class-code");
let hostCode = invite.get("host") || read("sessionStorage", "host-code");
if (invite.has("class") || invite.has("host")) {
  write("localStorage", "class-code", classCode);
  write("sessionStorage", "host-code", hostCode);
  startURL.hash = invite.has("class") ? "upload" : "";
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
    headers: { ...options.headers, "X-Presentation-Code": token },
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
  const isQueue = new URLSearchParams(location.search).get("view") === "queue";
  $("queue-view").hidden = !isQueue;
  $("submit-view").hidden = isQueue;
  $("return-to-submit").hidden = !isQueue;
  if (isQueue) {
    resetRehearsal();
    if (hostCode && !queueUnlocked) unlockQueue(hostCode);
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

function fillViewer(stage, actions, hint, source) {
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
    }
    media.addEventListener("error", () => {
      stagePlaceholder(stage, "This device could not preview the presentation.");
      setHint(hint, "Use the source or download the original file to try it in another player.");
    });
    stage.replaceChildren(media);
    if (document.fullscreenEnabled) {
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
  $("submit-button").disabled = uploading || !hasSource || !cleanName(nameInput.value);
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
      else reject(new Error(xhr.response?.error || "The upload did not finish. Try again or share a link."));
    });
    xhr.addEventListener("error", () => reject(new Error("The upload could not reach storage. Check your connection and try again.")));
    xhr.addEventListener("timeout", () => reject(new Error("The upload timed out. Try again or share a link.")));
    xhr.send(file);
  });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = $("submit-button");
  if (submitButton.disabled) return;
  const name = cleanName(nameInput.value);
  const message = $("submission-message");
  if (!classCode) {
    setFeedback(message, "Open the class upload link from your host to submit. You can still use Test run here.", true);
    return;
  }
  const file = selectedMode() === "file" ? selectedFile : null;
  const url = file ? null : sharedLink(urlInput.value);
  if (!name || (!file && !url)) return;
  const progress = $("upload-progress");
  const controls = [...form.elements].filter((control) => !control.disabled);
  const headers = { "X-Presenter": encodeURIComponent(name) };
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
    setFeedback(message, result.replaced ? `Updated the presentation for ${result.presentation.name}.` : `Submitted for ${result.presentation.name}.`);
  } catch (error) {
    setFeedback(message, errorMessage(error), true);
  } finally {
    uploading = false;
    controls.forEach((control) => { control.disabled = false; });
    submitButton.textContent = "Submit presentation";
    progress.hidden = true;
    syncDraft();
  }
});

function renderQueue() {
  const list = $("presenter-list");
  const focused = document.activeElement?.dataset.presenterId;
  const filter = $("presenter-filter").value.trim().toLowerCase();
  const shown = presenters.filter((item) => item.name.toLowerCase().includes(filter));
  $("queue-status").textContent = shown.length ?
    `${shown.length} ${shown.length === 1 ? "presenter" : "presenters"}` :
    (filter ? "No matching presenters." : "No presentations submitted yet.");

  const rows = shown.map((presentation) => {
    const row = document.createElement("li");
    const button = makeButton("", () => openPresenter(presentation.id));
    button.className = "";
    button.dataset.presenterId = presentation.id;
    button.setAttribute("aria-pressed", String(presentation.id === selectedPresenter));
    const label = document.createElement("span");
    const name = document.createElement("strong");
    name.textContent = presentation.name;
    const details = document.createElement("small");
    details.textContent = presentation.label;
    label.append(name, details);
    const chip = document.createElement("span");
    chip.className = "format";
    chip.textContent = presentation.format;
    button.append(label, chip);
    row.append(button);
    return row;
  });
  list.replaceChildren(...rows);
  if (focused) list.querySelector(`[data-presenter-id="${focused}"]`)?.focus();
}

function resetHostViewer(text = "Select a presenter to begin") {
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
  $("host-title").textContent = picked?.name || "Presentation";
  $("host-format").hidden = true;
  $("host-details").hidden = true;
  stagePlaceholder(hostStage, "Opening presentation…");
  try {
    const record = await send(`/api/submissions/${id}`, hostCode);
    if (request !== selectionRequest) return;
    $("host-title").textContent = record.name;
    $("host-format").textContent = record.format;
    $("host-format").hidden = false;
    $("host-details").textContent = `${record.label} · Updated ${dateFormat.format(new Date(record.updatedAt))}`;
    $("host-details").hidden = false;
    fillViewer(hostStage, hostActions, $("host-hint"), sourceFor(record));
    const deleteButton = makeButton("Delete presentation", () => deletePresenter(record));
    deleteButton.classList.add("delete-button");
    hostActions.append(deleteButton);
    if (focusDisplay && window.matchMedia("(max-width: 680px)").matches) hostStage.scrollIntoView({ block: "center" });
  } catch (error) {
    if (request !== selectionRequest) return;
    stagePlaceholder(hostStage, errorMessage(error));
  }
}

async function deletePresenter(record) {
  if (!confirm(`Delete the presentation for ${record.name}?`)) return;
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

function displayQueue() {
  $("unlock-panel").hidden = queueUnlocked;
  $("queue-workspace").hidden = !queueUnlocked;
  $("queue-header-actions").hidden = !queueUnlocked;
}

async function unlockQueue(token) {
  const request = ++queueRequest;
  const button = $("unlock-button");
  button.disabled = true;
  setFeedback($("unlock-message"));
  try {
    const data = await send("/api/submissions", token);
    if (request !== queueRequest) return;
    hostCode = token;
    write("sessionStorage", "host-code", token);
    hostCodeInput.value = "";
    queueUnlocked = true;
    presenters = data.presentations.sort((a, b) => a.name.localeCompare(b.name));
    displayQueue();
    renderQueue();
  } catch (error) {
    if (request !== queueRequest) return;
    setFeedback($("unlock-message"), errorMessage(error), true);
    if (error.status === 401) {
      hostCode = "";
      write("sessionStorage", "host-code", "");
    }
  } finally {
    if (request === queueRequest) button.disabled = false;
  }
}

async function refreshQueue() {
  const request = ++queueRequest;
  const button = $("refresh-queue");
  button.disabled = true;
  try {
    const data = await send("/api/submissions", hostCode);
    if (request !== queueRequest) return;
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

$("unlock-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (hostCodeInput.value.trim()) unlockQueue(hostCodeInput.value.trim());
});
$("presenter-filter").addEventListener("input", renderQueue);
$("refresh-queue").addEventListener("click", refreshQueue);
$("lock-queue").addEventListener("click", () => {
  hostCode = "";
  write("sessionStorage", "host-code", "");
  queueRequest++;
  selectionRequest++;
  queueUnlocked = false;
  presenters = [];
  resetHostViewer();
  renderQueue();
  displayQueue();
  $("refresh-queue").disabled = false;
  hostCodeInput.focus();
});
$("copy-invite").addEventListener("click", async () => {
  const button = $("copy-invite");
  button.disabled = true;
  try {
    const { classCode: code } = await send("/api/invite", hostCode);
    const link = new URL("./", location.href);
    link.hash = new URLSearchParams({ class: code });
    try {
      await navigator.clipboard.writeText(link.href);
      button.textContent = "Class link copied";
    } catch {
      prompt("Copy this class upload link", link.href);
    }
  } catch (error) {
    $("queue-status").textContent = errorMessage(error);
  } finally {
    button.disabled = false;
    setTimeout(() => { button.textContent = "Copy class link"; }, 2200);
  }
});

resetRehearsal();
resetHostViewer();
syncDraft();
showView();
if (location.hash === "#upload" || location.hash === "#rehearsal") {
  requestAnimationFrame(() => $(location.hash.slice(1))?.scrollIntoView());
}
