import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "../worker/index.js";

const origin = "https://heyvian.github.io";
const classCode = "test-class-key";
const hostCode = "test-host-key";

function fixture() {
  const objects = new Map();
  const tasks = [];
  const BUCKET = {
    async get(key, options) {
      const item = objects.get(key);
      if (!item) return null;
      const range = options?.range;
      const data = range ? item.data.subarray(range.offset, range.offset + range.length) : item.data;
      return { ...item, json: () => JSON.parse(data), body: data };
    },
    async head(key) { return objects.get(key); },
    async put(key, value, options) {
      const existing = objects.get(key);
      const only = options.onlyIf;
      if (only?.etagMatches && existing?.etag !== only.etagMatches) return null;
      if (only?.etagDoesNotMatch === "*" && existing) return null;
      const data = Buffer.from(await new Response(value).arrayBuffer());
      const item = { data, size: data.length, etag: crypto.randomUUID(), customMetadata: options.customMetadata };
      objects.set(key, item);
      return item;
    },
    async delete(key) { objects.delete(key); },
    async list({ prefix }) {
      return { objects: [...objects].filter(([key]) => key.startsWith(prefix)).map(([, item]) => item) };
    },
  };
  return async (path, { method = "GET", token, headers = {}, body } = {}) => {
    const requestHeaders = { Origin: origin, ...headers };
    if (token) requestHeaders["X-Presentation-Code"] = token;
    const response = await worker.fetch(
      new Request(`https://storage.example${path}`, { method, headers: requestHeaders, body }),
      { BUCKET, CLASS_CODE: classCode, HOST_CODE: hostCode },
      { waitUntil: (task) => tasks.push(task) },
    );
    await Promise.all(tasks.splice(0));
    return response;
  };
}

function submitLink(send, { parcel = "9", name = "First Presenter", token = classCode } = {}) {
  return send("/api/submissions", {
    method: "POST",
    token,
    headers: { "X-Parcel": parcel, "X-Presenter": name, "Content-Type": "application/json" },
    body: JSON.stringify({ url: "https://example.com/presentation.mp4" }),
  });
}

test("the class upload code replaces the same parcel and public preview reads the latest submission", async () => {
  const send = fixture();
  assert.equal((await submitLink(send, { token: "wrong" })).status, 401);
  assert.equal((await submitLink(send, { parcel: "15" })).status, 400);
  const first = await submitLink(send);
  assert.equal(first.status, 201);
  assert.equal((await first.json()).replaced, false);

  const update = await submitLink(send, { name: "New Presenter" });
  assert.equal(update.status, 201);
  const result = await update.json();
  assert.equal(result.replaced, true);
  assert.equal(result.presentation.name, "New Presenter");
  assert.equal(result.presentation.parcel, 9);

  const second = await submitLink(send, { parcel: "8", name: "New Presenter" });
  assert.equal(second.status, 201);
  assert.equal((await second.json()).replaced, false);
  const program = await send("/api/program");
  assert.equal(program.headers.get("Access-Control-Allow-Origin"), origin);
  const { presentations } = await program.json();
  assert.deepEqual(presentations.map(({ parcel, name }) => [parcel, name]), [[9, "New Presenter"], [8, "New Presenter"]]);
  assert.equal((await send("/api/submissions/parcel-9", { method: "DELETE", token: classCode })).status, 401);
  assert.equal((await send("/api/submissions/parcel-9", { method: "DELETE", token: hostCode })).status, 204);
  assert.equal((await send("/api/program/9")).status, 404);
  assert.equal((await send("/api/program/8")).status, 200);
});

test("a file upload is playable through its signed URL, and an interrupted upload leaves it in place", async (context) => {
  globalThis.FixedLengthStream = class extends TransformStream {
    constructor(expected) {
      let received = 0;
      super({
        transform(data, controller) {
          received += data.length;
          if (received > expected) throw new Error("Too many bytes");
          controller.enqueue(data);
        },
        flush() { if (received !== expected) throw new Error("Upload ended early"); },
      });
    }
  };
  context.after(() => { delete globalThis.FixedLengthStream; });
  const send = fixture();
  const content = "%PDF-1.7 demo";
  function upload(body, length) {
    return send("/api/submissions", {
      method: "POST",
      token: classCode,
      headers: {
        "X-Parcel": "9", "X-Presenter": "PDF Presenter",
        "X-File-Name": "Presentation.pdf", "X-File-Size": String(length),
      },
      body,
    });
  }
  assert.equal((await upload(content, content.length)).status, 201);
  assert.equal((await upload("short", content.length)).status, 400);
  const record = await (await send("/api/program/9")).json();
  assert.equal(record.label, "Presentation.pdf");
  const bytes = await send(record.viewUrl, { headers: { Range: "bytes=0-4" } });
  assert.equal(bytes.status, 206);
  assert.equal(await bytes.text(), "%PDF-");
  assert.equal((await send(record.viewUrl.replace(/.$/, record.viewUrl.endsWith("f") ? "0" : "f"))).status, 403);
});

test("Google Slides import accepts a shared export and refuses redirects outside Google", async (context) => {
  const send = fixture();
  const payload = JSON.stringify({ url: "https://docs.google.com/presentation/d/test_deck/edit" });
  const options = { method: "POST", token: classCode, body: payload };
  const network = context.mock.method(globalThis, "fetch", async (target) => {
    assert.equal(String(target), "https://docs.google.com/presentation/d/test_deck/export/pdf");
    return new Response("%PDF-1.7 fixture", { headers: { "Content-Type": "application/pdf" } });
  });
  assert.equal((await send("/api/slides/export", { ...options, token: undefined })).status, 401);
  assert.equal(network.mock.callCount(), 0);
  const imported = await send("/api/slides/export", options);
  assert.equal(imported.status, 200);
  assert.equal(await imported.text(), "%PDF-1.7 fixture");
  network.mock.mockImplementation(async () => Response.redirect("https://other.example/deck.pdf"));
  assert.equal((await send("/api/slides/export", options)).status, 422);
  assert.equal(network.mock.callCount(), 2);
});
