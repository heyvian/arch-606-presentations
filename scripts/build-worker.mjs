import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const projectId = process.argv[2];
if (!projectId) throw new Error("Pass the Sites project ID as the first argument.");

const [formats, worker] = await Promise.all([
  readFile(new URL("../docs/formats.js", import.meta.url), "utf8"),
  readFile(new URL("../worker/index.js", import.meta.url), "utf8"),
]);
const sharedImport = /^import \{ [^\n]+ \} from "\.\.\/docs\/formats\.js";\n/;
assert.match(worker, sharedImport);
const source = formats + "\n" + worker.replace(sharedImport, "");
const module = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
assert.equal(typeof module.default?.fetch, "function");

const dist = new URL("../dist/", import.meta.url);
await Promise.all([
  mkdir(new URL(".openai/", dist), { recursive: true }),
  mkdir(new URL("server/", dist), { recursive: true }),
]);
await Promise.all([
  writeFile(new URL(".openai/hosting.json", dist), JSON.stringify({
    project_id: projectId,
    d1: null,
    r2: { binding: "BUCKET" },
  }, null, 2) + "\n"),
  writeFile(new URL("server/index.js", dist), source),
]);
