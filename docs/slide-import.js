import { API_ORIGIN } from "./config.js?v=parcels";
import { fileFormat, googleSlidesPdf, MAX_FILE_SIZE } from "./formats.js?v=fifth-city";

const powerpoint = new Set(["pptx", "pptm", "ppsx", "ppsm"]);

async function readFileResponse(response, filename) {
  if (!response.ok || !response.body) throw new Error("The link could not be downloaded.");
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > MAX_FILE_SIZE) {
      await reader.cancel();
      throw new Error("The download exceeds 50 MB.");
    }
    chunks.push(value);
  }
  return new File(chunks, filename);
}

async function convertPowerPoint(file, signal, onProgress) {
  const { default: PptxRenderer } = await import("./vendor/pptx-browser/src/index.js");
  const renderer = new PptxRenderer();
  try {
    signal.throwIfAborted();
    await renderer.load(file, (_percent, message) => {
      signal.throwIfAborted();
      onProgress(message);
    });
    if (!renderer.slideCount) throw new Error("This deck has no slides.");
    const ratio = renderer.slideSize.cx / renderer.slideSize.cy;
    const width = Math.max(1, Math.floor(Math.min(1920, 1920 * ratio)));
    const pdf = await renderer.toPdf({
      width,
      quality: .9,
      onProgress(done, count) {
        signal.throwIfAborted();
        onProgress(`Preparing slide ${done} of ${count}…`);
      },
    });
    return new File([pdf], file.name.replace(/\.[^.]+$/, ".pdf"), { type: "application/pdf" });
  } finally {
    renderer.destroy();
  }
}

export async function importSlidePdf({ file, url, classCode }, { signal, onProgress }) {
  const extension = fileFormat(file?.name || url?.pathname || "")?.extension;
  let slides;
  if (file && powerpoint.has(extension)) {
    slides = await convertPowerPoint(file, signal, onProgress);
  } else if (url && googleSlidesPdf(url)) {
    if (!classCode) throw new Error("Open the class upload link to import Google Slides.");
    const result = await fetch(new URL("/api/slides/export", API_ORIGIN), {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "application/json", "X-Presentation-Code": classCode },
      body: JSON.stringify({ url: url.href }),
      signal,
    });
    if (!result.ok) {
      const response = await result.json().catch(() => null);
      throw new Error(response?.error || "This Google Slides link could not be exported.");
    }
    slides = await readFileResponse(result, "Google Slides.pdf");
  } else if (url && (extension === "pdf" || powerpoint.has(extension))) {
    const response = await fetch(url, { credentials: "omit", signal });
    const filename = url.pathname.split("/").at(-1) || `Slides.${extension}`;
    const imported = await readFileResponse(response, filename);
    slides = extension === "pdf" ? imported : await convertPowerPoint(imported, signal, onProgress);
  } else {
    throw new Error("Save or download the deck as a PDF and attach it below.");
  }
  if (slides.size > MAX_FILE_SIZE) throw new Error("The slides exceed 50 MB. Attach a smaller PDF export.");
  if (await slides.slice(0, 5).text() !== "%PDF-") throw new Error("This link didn’t return a PDF. Attach a PDF export instead.");
  signal.throwIfAborted();
  return slides;
}
