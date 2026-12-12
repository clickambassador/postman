#!/usr/bin/env node
// Fetches the live OpenAPI document into openapi/openapi.json (no credentials needed).
import { writeFileSync } from "node:fs";
import { SPEC } from "./lib.mjs";

const base = (process.env.CLICKAMBASSADOR_BASE_URL ?? "https://clickambassador.com").replace(/\/$/, "");
const res = await fetch(`${base}/api/v1/openapi.json`, { headers: { "user-agent": "clickambassador-postman-sync" }, signal: AbortSignal.timeout(30_000) });
if (!res.ok) throw new Error(`openapi.json answered ${res.status}`);
const doc = await res.json();
if (!doc.paths) throw new Error("the answer is not an OpenAPI document");
writeFileSync(SPEC, JSON.stringify(doc, null, 2) + "\n");
console.log(`API document version ${doc.info.version}, ${Object.keys(doc.paths).length} paths`);
