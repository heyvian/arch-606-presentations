export const MAX_FILE_SIZE = 50 * 1024 * 1024;
export const PARCEL_ORDER = Object.freeze([9, 8, 7, 6, 5, 4, 3, 2, "break", 1, 14, 13, 12, 11, 10]);

export function parcelNumber(value) {
  return /^(?:[1-9]|1[0-4])$/.test(String(value)) ? Number(value) : null;
}

const FILE_TYPES = {
  pdf: ["PDF", "pdf", "application/pdf"],
  ppt: ["PowerPoint", "native"],
  pptx: ["PowerPoint", "native"],
  pps: ["PowerPoint", "native"],
  ppsx: ["PowerPoint", "native"],
  pptm: ["PowerPoint", "native"],
  ppsm: ["PowerPoint", "native"],
  odp: ["OpenDocument", "native"],
  key: ["Keynote", "native"],
  png: ["Image", "image", "image/png"],
  jpg: ["Image", "image", "image/jpeg"],
  jpeg: ["Image", "image", "image/jpeg"],
  webp: ["Image", "image", "image/webp"],
  gif: ["Image", "image", "image/gif"],
  avif: ["Image", "image", "image/avif"],
  mp4: ["Video", "video", "video/mp4"],
  m4v: ["Video", "video", "video/mp4"],
  webm: ["Video", "video", "video/webm"],
  mov: ["Video", "video", "video/quicktime"],
  ogv: ["Video", "video", "video/ogg"],
  mp3: ["Audio", "audio", "audio/mpeg"],
  m4a: ["Audio", "audio", "audio/mp4"],
  ogg: ["Audio", "audio", "audio/ogg"],
  wav: ["Audio", "audio", "audio/wav"],
  flac: ["Audio", "audio", "audio/flac"],
};

export const acceptedFiles = Object.keys(FILE_TYPES).map((key) => `.${key}`).join(",");

export function cleanName(value) {
  return String(value ?? "").normalize("NFKC").trim().replace(/\s+/gu, " ");
}

export function fileFormat(filename) {
  const extension = filename.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase();
  const type = Object.hasOwn(FILE_TYPES, extension) && FILE_TYPES[extension];
  if (!type) return null;
  const [label, viewer, mime = "application/octet-stream"] = type;
  return { extension, label, viewer, mime };
}

export function sharedLink(value) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol === "https:" && !url.username && !url.password) return url;
  } catch {
    return null;
  }
  return null;
}

export function linkFormat(url) {
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const pathname = url.pathname;
  const direct = fileFormat(pathname);
  const original = url.href;
  if (host === "docs.google.com" && /^\/presentation\/(?:u\/\d+\/)?d\//.test(pathname)) {
    const match = pathname.match(/^\/presentation\/(?:u\/\d+\/)?d\/(e\/)?([\w-]+)/);
    if (match) {
      const base = `https://docs.google.com/presentation/d/${match[1] || ""}${match[2]}`;
      const query = new URLSearchParams({ start: "false", loop: "false" });
      const resourceKey = url.searchParams.get("resourcekey");
      if (resourceKey) query.set("resourcekey", resourceKey);
      const present = new URL(`${base}/${match[1] ? "pub" : "present"}`);
      if (resourceKey) present.searchParams.set("resourcekey", resourceKey);
      return { label: "Google Slides", viewer: "embed", src: `${base}/embed?${query}`, open: present.href, original };
    }
  }
  if (host === "canva.com" && /^\/design\//.test(pathname)) {
    const match = pathname.match(/^\/design\/([\w-]+)\/([\w-]+)\/(?:edit|view)(?:\/|$)/);
    if (match) {
      const view = new URL(`https://www.canva.com/design/${match[1]}/${match[2]}/view`);
      view.search = url.search;
      const open = view.href;
      view.searchParams.set("embed", "");
      return { label: "Canva", viewer: "embed", src: view.href, open, original };
    }
  }
  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtu.be" || host === "youtube-nocookie.com") {
    const id = (host === "youtu.be" ? pathname.split("/")[1] : url.searchParams.get("v") || pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1]) || "";
    if (/^[\w-]{11}$/.test(id)) return { label: "YouTube", viewer: "embed", src: `https://www.youtube-nocookie.com/embed/${id}`, open: original };
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const match = pathname.match(/^\/(?:video\/)?(\d+)(?:\/([a-f0-9]+))?\/?$/);
    if (match) {
      const player = new URL(`https://player.vimeo.com/video/${match[1]}`);
      const hash = match[2] || url.searchParams.get("h");
      if (hash) player.searchParams.set("h", hash);
      return { label: "Vimeo", viewer: "embed", src: player.href, open: original };
    }
  }
  if (host === "drive.google.com") {
    const id = pathname.match(/^\/file\/d\/([\w-]+)\//)?.[1];
    if (id) {
      const preview = new URL(`https://drive.google.com/file/d/${id}/preview`);
      const key = url.searchParams.get("resourcekey");
      if (key) preview.searchParams.set("resourcekey", key);
      return { label: "Google Drive", viewer: "embed", src: preview.href, open: original };
    }
  }
  if (direct && direct.viewer !== "native") return { ...direct, src: original, open: original };
  return { label: host, viewer: "external", open: original };
}

export function googleSlidesPdf(url) {
  if (url.hostname !== "docs.google.com" || (url.port && url.port !== "443")) return null;
  const match = url.pathname.match(/^\/presentation\/(?:u\/\d+\/)?d\/(e\/)?([\w-]+)(?:\/|$)/);
  if (!match) return null;
  const [, published, id] = match;
  const target = new URL(`/presentation/d/${published || ""}${id}/${published ? "pub" : "export/pdf"}`, "https://docs.google.com");
  if (published) target.searchParams.set("output", "pdf");
  const resourceKey = url.searchParams.get("resourcekey");
  if (resourceKey) target.searchParams.set("resourcekey", resourceKey);
  return target;
}

export function isMediaLink(url) {
  const { viewer, label } = linkFormat(url);
  return ["image", "audio", "video"].includes(viewer) || ["YouTube", "Vimeo"].includes(label);
}
