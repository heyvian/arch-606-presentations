import { parcels } from "./cover-parcels.js";
import { firstSlideImage } from "./pdf-slides.js?v=fifth-city-cover";

const svgNamespace = "http://www.w3.org/2000/svg";

function svgElement(name, attributes = {}) {
  const element = document.createElementNS(svgNamespace, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

function firstVideoFrame(url, signal) {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    function finish(image) {
      signal.removeEventListener("abort", cancel);
      video.onloadeddata = video.onerror = null;
      video.removeAttribute("src");
      video.load();
      resolve(image);
    }
    const cancel = () => finish(null);
    if (signal.aborted) return cancel();
    signal.addEventListener("abort", cancel, { once: true });
    video.crossOrigin = "anonymous";
    video.muted = true;
    video.preload = "auto";
    video.onerror = cancel;
    video.onloadeddata = () => {
      try {
        const scale = 1000 / Math.max(video.videoWidth, video.videoHeight);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
        canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
        finish(canvas.toDataURL("image/jpeg", .9));
      } catch {
        cancel();
      }
    };
    video.src = url;
  });
}

async function previewImage(source, signal) {
  if (source.viewer === "pdf") return firstSlideImage(source.src, signal);
  if (source.viewer === "image") return source.src;
  if (source.viewer === "video") return firstVideoFrame(source.src, signal);
  return null;
}

export function showProgramCover(stage, { entries, stops, thumbnails, getPresentation, sourceFor }) {
  const controller = new AbortController();
  const included = new Set(stops);
  const jobs = [];
  const cover = document.createElement("article");
  cover.className = "program-cover";
  const composition = document.createElement("div");
  composition.className = "cover-composition";
  const heading = document.createElement("h2");
  heading.textContent = "Fifth City";
  const map = svgElement("svg", {
    class: "cover-map",
    viewBox: "50 148 1124 464",
    role: "img",
    "aria-label": "West Village masterplan with fourteen numbered parcels and previews of the submitted presentations",
  });
  map.append(svgElement("image", { width: 1224, height: 792, href: "./assets/break-masterplan.webp?v=river-life" }));
  const definitions = svgElement("defs");
  map.append(definitions);

  for (const { number, labelX, path, bounds } of parcels) {
    const [x, y, width, height] = bounds;
    const clipId = `cover-parcel-${number}`;
    const clip = svgElement("clipPath", { id: clipId });
    clip.append(svgElement("path", { d: path }));
    definitions.append(clip);

    const parcel = svgElement("g", { "data-parcel": number });
    const entry = included.has(number) ? entries.get(number) : null;
    const name = svgElement("title");
    name.textContent = entry ? `Parcel ${number} · ${entry.name}` : `Parcel ${number}`;
    const base = svgElement("path", { d: path, class: "cover-parcel-base" });
    const image = svgElement("image", {
      class: "cover-parcel-preview", x, y, width, height,
      "clip-path": `url(#${clipId})`, preserveAspectRatio: "xMidYMid slice",
    });
    const outline = svgElement("path", { d: path, class: "cover-parcel-outline" });
    const label = svgElement("text", { x: labelX, y: 587, class: "cover-parcel-number" });
    label.textContent = number;
    parcel.append(name, base, image, outline, label);
    map.append(parcel);

    if (entry?.kind === "studio") {
      image.setAttribute("href", "./assets/poly-nation-cover.webp");
    } else if (entry && thumbnails.has(number)) {
      image.setAttribute("href", thumbnails.get(number));
    } else if (entry) {
      jobs.push({ number, image });
    }
  }

  composition.append(map, heading);
  cover.append(composition);
  stage.replaceChildren(cover);

  const pending = jobs.values();
  async function preparePreviews() {
    for (;;) {
      if (controller.signal.aborted) return;
      const { done, value } = pending.next();
      if (done) return;
      const { number, image } = value;
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(25000)]);
      try {
        const record = await getPresentation(number, signal);
        const preview = await previewImage(sourceFor(record), signal);
        if (!preview || signal.aborted) continue;
        thumbnails.set(number, preview);
        image.setAttribute("href", preview);
      } catch {
        // Keep the parcel's outline and number when its preview is unavailable.
      }
    }
  }
  for (let index = 0; index < Math.min(3, jobs.length); index++) preparePreviews();
  return () => controller.abort();
}
