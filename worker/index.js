import { cleanName, fileFormat, googleSlidesPdf, linkFormat, MAX_FILE_SIZE, parcelNumber, sharedLink } from "../docs/formats.js";

const REQUIRED_SECRETS = ["CLASS_CODE", "HOST_CODE"];
const ID = /^[a-f0-9]{64}$/;
const ASSET = /^[a-f0-9-]{36}$/;
const SIGNED_LIFETIME = 8 * 60 * 60;
const MAX_LINK_BODY = 8192;
const encoder = new TextEncoder();
const FRONTEND_ORIGIN = "https://heyvian.github.io";

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function fail(status, message) {
  throw new RequestError(status, message);
}

function json(value, status = 200) {
  return Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
}

function hex(buffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function sha256(value) {
  return hex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}

async function authorize(request, secret, message) {
  const token = request.headers.get("X-Presentation-Code");
  if (!token || token.length > 128) fail(401, message);
  const [given, expected] = await Promise.all([sha256(token), sha256(secret)]);
  if (!constantTimeEqual(given, expected)) fail(401, message);
}

function constantTimeEqual(first, second) {
  let difference = first.length ^ second.length;
  for (let index = 0; index < second.length; index++) difference |= (first.charCodeAt(index) || 0) ^ second.charCodeAt(index);
  return difference === 0;
}

function decodedHeader(request, key) {
  try {
    return decodeURIComponent(request.headers.get(key) || "");
  } catch {
    fail(400, "The submission contains an invalid name.");
  }
}

async function readSmallJson(request) {
  const reader = request.body?.getReader();
  if (!reader) fail(400, "Add a presentation link.");
  const decoder = new TextDecoder();
  let total = 0;
  let body = "";
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    total += chunk.value.byteLength;
    if (total > MAX_LINK_BODY) {
      await reader.cancel();
      fail(413, "The presentation link is too long.");
    }
    body += decoder.decode(chunk.value, { stream: true });
  }
  try {
    return JSON.parse(body + decoder.decode());
  } catch {
    fail(400, "Add a valid presentation link.");
  }
}

function publicRecord(record) {
  const { id, name, kind, label, format, updatedAt } = record;
  return { id, parcel: parcelNumber(record.parcel), name, kind, label, format, updatedAt };
}

async function readRecord(store, id) {
  const object = await store.get(`presenters/${id}`);
  if (!object) return { version: null, record: null };
  return { version: object.etag, record: await object.json() };
}

async function updateRecord(store, id, update) {
  const key = `presenters/${id}`;
  for (let attempt = 0; attempt < 6; attempt++) {
    const previous = await readRecord(store, id);
    const next = update(previous.record);
    const written = await store.put(key, JSON.stringify(next), {
      onlyIf: previous.version ? { etagMatches: previous.version } : { etagDoesNotMatch: "*" },
      customMetadata: next.deleted ? { deleted: "true" } : { ...publicRecord(next), parcel: String(next.parcel) },
    });
    if (written) return { previous: previous.record, next };
  }
  fail(409, "This parcel is being updated. Try again.");
}

function removeAsset(ctx, store, record) {
  if (record?.asset) {
    ctx.waitUntil(store.delete(`files/${record.asset}`).catch(() => console.error("Unable to remove an old presentation file.")));
  }
}

async function saveUpload(request, store, label, format) {
  const lengthHeader = request.headers.get("X-File-Size");
  const length = /^\d+$/.test(lengthHeader || "") ? Number(lengthHeader) : NaN;
  if (!Number.isSafeInteger(length) || length < 1 || !request.body) fail(400, "Choose a non-empty presentation file.");
  if (length > MAX_FILE_SIZE) fail(413, "Files can be up to 50 MB. Share a link for a larger presentation.");

  // Workers require an exact, bounded stream length for a streaming R2 upload.
  const stream = new FixedLengthStream(length);
  const asset = crypto.randomUUID();
  const results = await Promise.allSettled([
    request.body.pipeTo(stream.writable),
    store.put(`files/${asset}`, stream.readable, { customMetadata: { label, mime: format.mime } }),
  ]);
  if (results.some((result) => result.status === "rejected")) {
    await store.delete(`files/${asset}`).catch(() => {});
    fail(400, "The file upload was interrupted. Try again.");
  }
  return asset;
}

async function submit(request, env, ctx) {
  await authorize(request, env.CLASS_CODE, "Open the class upload link from your host to submit.");
  const parcel = parcelNumber(request.headers.get("X-Parcel"));
  if (!parcel) fail(400, "Choose a parcel number from 1 to 14. If you do not see the parcel field, refresh the page.");
  const name = cleanName(decodedHeader(request, "X-Presenter"));
  if (!name || name.length > 100 || /[\p{Cc}\p{Cf}]/u.test(name)) fail(400, "Enter a full name of up to 100 characters.");

  const store = env.BUCKET;
  const id = `parcel-${parcel}`;
  let presentation;
  if (request.headers.has("X-File-Name")) {
    const label = decodedHeader(request, "X-File-Name");
    const format = fileFormat(label);
    if (!format || label.length > 255 || /[\p{Cc}\/\\]/u.test(label)) {
      fail(400, "Choose a supported file or share it as a link.");
    }
    const source = sharedLink(decodedHeader(request, "X-Source-Link"));
    const asset = await saveUpload(request, store, label, format);
    presentation = { kind: "file", label, format: format.extension.toUpperCase(), asset, sourceUrl: source?.href };
  } else {
    const body = await readSmallJson(request);
    const url = sharedLink(body?.url);
    if (!url) fail(400, "Enter a valid HTTPS presentation link.");
    const format = linkFormat(url).label;
    presentation = { kind: "link", label: format, format: "LINK", url: url.href };
  }

  try {
    const { previous, next } = await updateRecord(store, id, () => ({
      ...presentation,
      id,
      parcel,
      name,
      updatedAt: new Date().toISOString(),
    }));
    removeAsset(ctx, store, previous);
    return json({ presentation: publicRecord(next), replaced: !!previous && !previous.deleted }, 201);
  } catch (error) {
    removeAsset(ctx, store, presentation);
    throw error;
  }
}

async function listPresentations(store, prefix = "presenters/") {
  const presentations = [];
  let cursor;
  do {
    const page = await store.list({ prefix, include: ["customMetadata"], cursor });
    for (const object of page.objects) {
      const info = object.customMetadata;
      if (info?.id && !info.deleted) presentations.push(publicRecord(info));
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return json({ presentations });
}

async function signature(secret, asset, mode, expires) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, encoder.encode(`${asset}:${mode}:${expires}`)));
}

async function getPresentation(env, id) {
  const { record } = await readRecord(env.BUCKET, id);
  if (!record || record.deleted) fail(404, "This presentation was removed. Refresh the queue.");
  if (record.kind === "link") return json({ ...publicRecord(record), url: record.url });

  const expires = Math.floor(Date.now() / 1000) + SIGNED_LIFETIME;
  const modes = ["inline", "download"];
  const [viewUrl, downloadUrl] = await Promise.all(modes.map(async (mode) => {
    const token = await signature(env.HOST_CODE, record.asset, mode, expires);
    return `/api/assets/${record.asset}/${mode}/${expires}/${token}`;
  }));
  return json({ ...publicRecord(record), viewUrl, downloadUrl, sourceUrl: record.sourceUrl });
}

async function deletePresentation(env, ctx, id) {
  const { previous } = await updateRecord(env.BUCKET, id, (current) => {
    if (!current || current.deleted) fail(404, "This presentation has already been removed.");
    return { deleted: true };
  });
  removeAsset(ctx, env.BUCKET, previous);
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

function byteRange(value, total) {
  const match = value.match(/^bytes=(\d*)-(\d*)$/);
  if (!match || (!match[1] && !match[2])) return null;
  const offset = match[1] ? Number(match[1]) : Math.max(0, total - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
  if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(end) || offset > end) return null;
  return { offset, length: end - offset + 1 };
}

function disposition(mode, name) {
  const fallback = name.replace(/[^\x20-\x7e]|["\\]/g, "_");
  const encoded = encodeURIComponent(name).replace(/['()*]/g, (character) => `%${character.charCodeAt(0).toString(16)}`);
  return `${mode}; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

async function serveAsset(request, env, asset, mode, expiry, token = "") {
  const expires = Number(expiry);
  if (!Number.isSafeInteger(expires) || expires < Date.now() / 1000 ||
      !ID.test(token) || !constantTimeEqual(token, await signature(env.HOST_CODE, asset, mode, expires))) {
    fail(403, "This presentation link has expired or is invalid. Reopen it from the host queue.");
  }

  const key = `files/${asset}`;
  const object = await env.BUCKET.head(key);
  if (!object) fail(404, "This file has been replaced or removed. Reopen the presenter from the queue.");
  const { label, mime } = object.customMetadata;
  const headers = new Headers({
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    "Content-Type": mime,
    "Content-Disposition": disposition(mode === "inline" && mime !== "application/octet-stream" ? "inline" : "attachment", label),
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
  });

  const rangeHeader = request.headers.get("Range");
  const range = rangeHeader ? byteRange(rangeHeader, object.size) : null;
  if (rangeHeader && !range) {
    headers.set("Content-Range", `bytes */${object.size}`);
    return new Response(null, { headers, status: 416 });
  }
  if (range) headers.set("Content-Range", `bytes ${range.offset}-${range.offset + range.length - 1}/${object.size}`);
  headers.set("Content-Length", range?.length ?? object.size);
  const status = range ? 206 : 200;
  if (request.method === "HEAD") return new Response(null, { headers, status });
  const body = await env.BUCKET.get(key, range ? { range } : undefined);
  if (!body) fail(404, "This file was removed.");
  return new Response(body.body, { headers, status });
}

function permittedGoogleDownload(url) {
  return url.protocol === "https:" && !url.username && !url.password && !url.port &&
    (url.hostname === "docs.google.com" || url.hostname.endsWith(".googleusercontent.com"));
}

async function exportSlides(request, env) {
  await authorize(request, env.CLASS_CODE, "Open the class upload link to import slides.");
  const body = await readSmallJson(request);
  const link = sharedLink(body?.url);
  let target = link && googleSlidesPdf(link);
  if (!target) fail(422, "Upload a PDF export for this link.");
  const timeout = AbortSignal.timeout(18000);
  const unavailable = "This Google Slides link could not be exported. Check its sharing permissions or attach a PDF export.";

  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const response = await fetch(target, { redirect: "manual", signal: timeout, headers: { Accept: "application/pdf" } });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("Location");
        await response.body?.cancel();
        if (!location) fail(422, unavailable);
        target = new URL(location, target);
        if (!permittedGoogleDownload(target)) fail(422, unavailable);
        continue;
      }
      if (!response.ok || !response.body || !response.headers.get("Content-Type")?.startsWith("application/pdf")) {
        await response.body?.cancel();
        fail(422, unavailable);
      }
      if (Number(response.headers.get("Content-Length")) > MAX_FILE_SIZE) {
        await response.body.cancel();
        fail(413, "The exported PDF exceeds 50 MB.");
      }
      let bytes = 0;
      const limited = response.body.pipeThrough(new TransformStream({
        transform(chunk, controller) {
          bytes += chunk.byteLength;
          if (bytes > MAX_FILE_SIZE) controller.error(new Error("The exported PDF exceeds 50 MB."));
          else controller.enqueue(chunk);
        },
      }));
      return new Response(limited, { headers: { "Content-Type": "application/pdf", "Cache-Control": "no-store" } });
    }
  } catch (error) {
    if (error instanceof RequestError) throw error;
  }
  fail(422, unavailable);
}

async function route(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;
  if (!env.BUCKET || REQUIRED_SECRETS.some((key) => !env[key])) fail(503, "Presentation storage is being set up.");

  if (path === "/api/health" && method === "GET") return json({ ready: true });
  if (path === "/api/submissions" && method === "POST") return submit(request, env, ctx);
  if (path === "/api/slides/export" && method === "POST") return exportSlides(request, env);

  const parcel = parcelNumber(path.match(/^\/api\/program\/([^/]+)$/)?.[1]);
  if (method === "GET" && (path === "/api/program" || parcel)) {
    return parcel ? getPresentation(env, `parcel-${parcel}`) : listPresentations(env.BUCKET, "presenters/parcel-");
  }

  const [, asset, mode, expiry, proof] = path.match(/^\/api\/assets\/([^/]+)\/(inline|download)(?:\/(\d+)\/([a-f0-9]+))?$/) || [];
  if (ASSET.test(asset || "") && (method === "GET" || method === "HEAD")) return serveAsset(request, env, asset, mode, expiry, proof);

  const [, id] = path.match(/^\/api\/submissions\/([^/]+)$/) || [];
  const validId = ID.test(id || "") || (id?.startsWith("parcel-") && parcelNumber(id.slice(7)));
  if (path === "/api/submissions" || path === "/api/invite" || validId) {
    await authorize(request, env.HOST_CODE, "Enter the host code to open the queue.");
    if (path === "/api/invite" && method === "GET") return json({ classCode: env.CLASS_CODE });
    if (path === "/api/submissions" && method === "GET") return listPresentations(env.BUCKET);
    if (validId && method === "GET") return getPresentation(env, id);
    if (validId && method === "DELETE") return deletePresentation(env, ctx, id);
  }

  fail(404, "This address does not exist.");
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get("Origin");
    const allowedOrigin = origin === (env.FRONTEND_ORIGIN || FRONTEND_ORIGIN);
    let response;
    try {
      if (request.method === "OPTIONS") {
        if (!allowedOrigin) fail(403, "This site is not allowed to use the presentation API.");
        response = new Response(null, { status: 204 });
      } else {
        response = await route(request, env, ctx);
      }
    } catch (error) {
      if (error instanceof RequestError) {
        response = json({ error: error.message }, error.status);
      } else {
        console.error("Presentation request failed", error?.name);
        response = json({ error: "Presentation storage could not complete the request. Try again." }, 500);
      }
    }
    if (allowedOrigin) {
      response.headers.set("Access-Control-Allow-Origin", origin);
      response.headers.set("Access-Control-Allow-Headers", "Content-Type, Range, X-Presentation-Code, X-Parcel, X-Presenter, X-File-Name, X-File-Size, X-Source-Link");
      response.headers.set("Access-Control-Expose-Headers", "Accept-Ranges, Content-Range, Content-Disposition");
      response.headers.set("Access-Control-Allow-Methods", "GET, HEAD, POST, DELETE, OPTIONS");
      response.headers.set("Access-Control-Max-Age", "600");
      response.headers.set("Vary", "Origin");
    }
    return response;
  },
};
