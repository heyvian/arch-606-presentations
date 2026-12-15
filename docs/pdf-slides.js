const library = new URL("./vendor/pdfjs/", import.meta.url);
let pdfModule;

function loadPdfModule() {
  pdfModule ??= import(new URL("pdf.min.mjs", library)).then((pdf) => {
    pdf.GlobalWorkerOptions.workerSrc = new URL("pdf.worker.min.mjs", library).href;
    return pdf;
  });
  return pdfModule;
}

function loadDocument(libraryModule, url, options = {}) {
  return libraryModule.getDocument({
    url,
    isEvalSupported: false,
    standardFontDataUrl: new URL("standard_fonts/", library).href,
    wasmUrl: new URL("wasm/", library).href,
    ...options,
  });
}

export async function firstSlideImage(url, signal) {
  const libraryModule = await loadPdfModule();
  signal.throwIfAborted();
  const task = loadDocument(libraryModule, url, { disableStream: true, disableAutoFetch: true });
  const close = () => task.destroy().catch(() => {});
  signal.addEventListener("abort", close, { once: true });
  try {
    const pdf = await task.promise;
    const page = await pdf.getPage(1);
    signal.throwIfAborted();
    const original = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: 1000 / Math.max(original.width, original.height) });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.ceil(viewport.width));
    canvas.height = Math.max(1, Math.ceil(viewport.height));
    await page.render({ canvas, viewport }).promise;
    return canvas.toDataURL("image/jpeg", .9);
  } finally {
    signal.removeEventListener("abort", close);
    if (!signal.aborted) await close();
  }
}

function addLinks(sheet, annotations, viewport, jump) {
  for (const annotation of annotations) {
    if (annotation.subtype !== "Link" || !annotation.rect) continue;
    const external = /^(?:https?:|mailto:)/i.test(annotation.url || "");
    if (!external && !annotation.dest) continue;
    const link = document.createElement(external ? "a" : "button");
    if (external) {
      link.href = annotation.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.setAttribute("aria-label", "Open slide link");
    } else {
      link.type = "button";
      link.addEventListener("click", () => jump(annotation.dest));
      link.setAttribute("aria-label", "Go to linked slide");
    }
    const [x1, y1, x2, y2] = viewport.convertToViewportRectangle(annotation.rect);
    link.className = "pdf-link";
    Object.assign(link.style, {
      left: `${Math.min(x1, x2)}px`,
      top: `${Math.min(y1, y2)}px`,
      width: `${Math.abs(x2 - x1)}px`,
      height: `${Math.abs(y2 - y1)}px`,
    });
    sheet.append(link);
  }
}

export function showPdf(stage, url, onPage, onError, { lastPage = false } = {}) {
  let documentTask;
  let pdf;
  let rendering;
  let pageNumber = 1;
  let generation = 0;
  let closed = false;

  async function jump(destination) {
    try {
      const target = typeof destination === "string" ? await pdf.getDestination(destination) : destination;
      if (!target?.length || closed) return;
      const [reference] = target;
      const index = typeof reference === "object" ? await pdf.getPageIndex(reference) : reference;
      if (closed || !Number.isInteger(index) || index < 0 || index >= pdf.numPages) return;
      pageNumber = index + 1;
      render();
    } catch {
      // A broken link inside an otherwise readable PDF should not stop playback.
    }
  }

  async function render() {
    if (!pdf || closed || !stage.clientWidth || !stage.clientHeight) return;
    const turn = ++generation;
    rendering?.cancel();
    const number = pageNumber;
    try {
      const page = await pdf.getPage(number);
      if (turn !== generation || closed) return;
      const original = page.getViewport({ scale: 1 });
      const scale = Math.min(stage.clientWidth / original.width, stage.clientHeight / original.height);
      const viewport = page.getViewport({ scale });
      const density = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(8000000 / (viewport.width * viewport.height)));
      const sheet = document.createElement("div");
      sheet.className = "pdf-sheet";
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.floor(viewport.width * density));
      canvas.height = Math.max(1, Math.floor(viewport.height * density));
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", `PDF slide ${number} of ${pdf.numPages}`);
      sheet.append(canvas);
      rendering = page.render({ canvas, viewport, transform: [density, 0, 0, density, 0, 0] });
      await rendering.promise;
      if (turn !== generation || closed) return;
      stage.replaceChildren(sheet);
      onPage(number, pdf.numPages);
      const annotations = await page.getAnnotations({ intent: "display" }).catch(() => []);
      if (turn === generation && !closed) addLinks(sheet, annotations, viewport, jump);
    } catch (error) {
      if (closed || turn !== generation || error.name === "RenderingCancelledException") return;
      onError();
    }
  }

  const resize = new ResizeObserver(render);
  resize.observe(stage);
  (async () => {
    try {
      const libraryModule = await loadPdfModule();
      if (closed) return;
      documentTask = loadDocument(libraryModule, url);
      pdf = await documentTask.promise;
      if (lastPage) pageNumber = pdf.numPages;
      if (!closed) render();
    } catch {
      if (!closed) onError();
    }
  })();

  return {
    turn(amount) {
      const next = pageNumber + amount;
      if (!pdf || closed || next < 1 || next > pdf.numPages) return false;
      pageNumber = next;
      render();
      return true;
    },
    close() {
      closed = true;
      resize.disconnect();
      rendering?.cancel();
      documentTask?.destroy().catch(() => {});
    },
  };
}
