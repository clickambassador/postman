import Ajv from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readdirSync } from "node:fs";
import { createServer } from "node:http";
import { test } from "node:test";
import { promisify } from "node:util";
import { flows } from "../scripts/flows.mjs";
import { check, collection, environment } from "../scripts/generate.mjs";
import { example, loadSpec, operations } from "../scripts/lib.mjs";

const doc = loadSpec();
const ops = operations(doc);
const ajv = new Ajv({ strict: false, allErrors: true });
addFormats(ajv);
ajv.addSchema(doc, "doc");
const validator = (schema) => ajv.compile(JSON.parse(JSON.stringify(schema).replaceAll('"#/', '"doc#/')));

test("the flows fit the OpenAPI document: ten per audience", () => {
  assert.deepEqual(check(doc), []);
  for (const audience of ["business", "creator"]) assert.equal(flows.filter((f) => f.audience === audience).length, 10);
});

test("a flow that does not fit is refused", () => {
  const bad = (step, pattern) => assert.match(check(doc, [{ audience: "business", slug: "x", steps: [step] }]).join("\n"), pattern);
  bad({ op: "campaigns.nope" }, /no such operation/);
  bad({ op: "profile.get" }, /is a creator operation/);
  bad({ op: "campaigns.get" }, /path value "id" missing/);
  bad({ op: "campaigns.refund", path: { id: "{campaignId}" }, dryRun: true }, /does not support dry_run/);
  bad({ op: "campaigns.fund", path: { id: "{campaignId}" }, body: { amountCents: 10.5 } }, /body/);
  bad({ op: "participations.list", query: {} }, /query "campaignId" is required/);
  bad({ op: "campaigns.create", body: { type: "clipping", name: "n" }, save: { x: "data.nope" } }, /the answer has no data.nope/);
});

test("the collection holds every operation once, with a valid example body", () => {
  const c = collection(doc);
  const requests = c.item.flatMap((audience) => audience.item.flatMap((area) => area.item));
  assert.equal(requests.length, ops.length);
  assert.deepEqual(c.item.map((f) => f.name), ["Business", "Creator", "Both audiences"]);
  for (const folder of c.item) assert.equal(folder.auth.type, "bearer");
  assert.match(c.event[0].script.exec.join("\n"), /Idempotency-Key/);
  assert.deepEqual(environment(doc).values.map((v) => v.key), ["baseUrl", "businessApiKey", "creatorApiKey"]);
  for (const o of ops) {
    if (!o.bodySchema) continue;
    const validate = validator(o.bodySchema);
    for (const all of [true, false])
      assert.ok(validate(example(doc, o.bodySchema, { all })), `${o.id}: ${ajv.errorsText(validate.errors)}`);
  }
  const noAuth = requests.filter((r) => r.request.auth?.type === "noauth").length;
  assert.equal(noAuth, ops.filter((o) => o.op.security.length === 0).length);
});

// A stand-in for the API: checks each request against the document and answers with an example of its success schema.
function mock(seen) {
  const routes = ops.map((o) => ({ o, pattern: new RegExp("^" + o.path.replace(/\{[^}]+\}/g, "[^/]+") + "$"), validate: o.bodySchema && validator(o.bodySchema) }));
  return createServer(async (req, res) => {
    const url = new URL(req.url, "http://mock");
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const route = routes.find((r) => r.o.method === req.method && r.pattern.test(url.pathname));
    const fail = (status, message) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify({ error: { code: "invalid", message } }));
    if (!route) return fail(404, `no operation for ${req.method} ${url.pathname}`);
    const { o, validate } = route;
    if (o.op.security.length && !/^Bearer ca_/.test(req.headers.authorization ?? "")) return fail(401, "no token");
    if (req.method !== "GET" && !req.headers["idempotency-key"]) return fail(422, "no Idempotency-Key");
    for (const name of url.searchParams.keys()) if (!o.params.some((p) => p.in === "query" && p.name === name)) return fail(422, `unknown query ${name}`);
    if (validate && (raw || o.bodyRequired) && !validate(JSON.parse(raw || "{}"))) return fail(422, ajv.errorsText(validate.errors));
    seen.push(o.id);
    const [status, ok] = Object.entries(o.op.responses).find(([s]) => s.startsWith("2"));
    res.writeHead(url.searchParams.get("dry_run") ? 200 : Number(status), { "content-type": "application/json" });
    res.end(JSON.stringify(example(doc, ok.content["application/json"].schema, { all: true })));
  });
}

async function withMock(run) {
  const seen = [];
  const server = mock(seen).listen(0, "127.0.0.1");
  await new Promise((done) => server.once("listening", done));
  const env = { PATH: process.env.PATH, CLICKAMBASSADOR_BASE_URL: `http://127.0.0.1:${server.address().port}` };
  for (const v of ["CAMPAIGN_ID", "CREATOR_ID", "PARTICIPATION_ID", "PUBLICATION_ID", "PACKAGE_ID", "ORDER_ID", "SOCIAL_ACCOUNT_ID", "CONVERSATION_ID"])
    env[v] = "11111111-1111-4111-8111-111111111111";
  Object.assign(env, { CREATOR_CODE: "ANNA10", INVITATION_TOKEN: "invite-token" });
  const bash = (file, extra) =>
    promisify(execFile)("bash", [file], { env: { ...env, ...extra } }).catch((e) => {
      throw new Error(`${file}: ${e.stdout}${e.stderr}`);
    });
  try {
    await run(bash, seen);
  } finally {
    server.close();
  }
}

test("every curl script runs to the end against a mock of the API", () =>
  withMock(async (bash, seen) => {
    for (const audience of ["business", "creator"]) {
      const files = readdirSync(`curl/${audience}`).sort();
      assert.equal(files.length, 10);
      for (const [i, file] of files.entries()) {
        seen.length = 0;
        await bash(`curl/${audience}/${file}`, { CLICKAMBASSADOR_API_KEY: audience === "business" ? "ca_org_test" : "ca_cre_test", CONFIRM_MONEY: "yes" });
        assert.deepEqual(seen, flows.filter((f) => f.audience === audience)[i].steps.map((s) => s.op), file);
      }
    }
  }));

test("a curl script stops before moving money unless told to", () =>
  withMock(async (bash, seen) => {
    await bash("curl/creator/08-get-paid.sh", { CLICKAMBASSADOR_API_KEY: "ca_cre_test" });
    assert.deepEqual(seen, ["payout_profile.get", "payout_methods.list", "payout_account.onboarding.start", "creator.payouts.request"]); // the dry run only
  }));
