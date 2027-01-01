import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync("index.html", "utf8");
const start = source.indexOf("function resolveAiPreviewAsset(files,sourcePath,extension){");
const end = source.indexOf("$(\"generateBtn\").onclick", start);
assert(start >= 0 && end > start, "AI preview helpers were not found in index.html.");
const helpers = new Function(source.slice(start, end) + "; return { resolveAiPreviewAsset, composeAiPreview };")();
const { resolveAiPreviewAsset, composeAiPreview } = helpers;

const files = {
  "index.html": '<!doctype html><html><head><link rel="stylesheet" href="./styles.css?v=4"></head><body><h1>Preview test</h1><script src="./scripts/app.js?cache=1"></script></body></html>',
  "styles.css": "body { background: purple; }",
  "scripts/app.js": "document.body.dataset.previewLoaded = 'yes';"
};
const preview = composeAiPreview(files);
assert(preview.includes("<style>body { background: purple; }</style>"), "CSS with a query string was not embedded.");
assert(preview.includes("document.body.dataset.previewLoaded"), "Nested JavaScript with a query string was not embedded.");
assert(!/href=["'][^"']*styles\.css/i.test(preview), "A local stylesheet reference remained in the preview.");
assert(!/src=["'][^"']*app\.js/i.test(preview), "A local script reference remained in the preview.");

const collision = {
  "index.html": '<link rel="stylesheet" href="theme.css">',
  "one/theme.css": "body { color: red; }",
  "two/theme.css": "body { color: blue; }"
};
assert.equal(resolveAiPreviewAsset(collision, "theme.css", "css"), null, "Ambiguous basename fallback must not select the wrong file.");
assert.equal(resolveAiPreviewAsset(files, "../outside.css", "css"), null, "Parent traversal must not resolve to an unrelated file.");

console.log("AI preview regression tests passed: query strings, nested paths, and ambiguous file names.");
