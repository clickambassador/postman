// Reads the OpenAPI document and builds example values from its schemas. Used by every generator in this repository.
import { readFileSync } from "node:fs";

export const SPEC = new URL("../openapi/openapi.json", import.meta.url);
export const loadSpec = () => JSON.parse(readFileSync(SPEC, "utf8"));
export const UUID = "00000000-0000-4000-8000-000000000000";

export function deref(doc, node) {
  while (node && typeof node.$ref === "string")
    node = node.$ref.slice(2).split("/").reduce((n, key) => n?.[key], doc);
  return node;
}

/** Every operation: { id, method, path, audience, area, op, params, bodySchema, bodyRequired }. */
export function operations(doc) {
  const out = [];
  for (const [path, item] of Object.entries(doc.paths))
    for (const [method, op] of Object.entries(item)) {
      const body = deref(doc, op.requestBody);
      out.push({
        id: op.operationId,
        method: method.toUpperCase(),
        path,
        audience: op["x-ca-audience"],
        area: op.tags.at(-1),
        op,
        params: (op.parameters ?? []).map((p) => deref(doc, p)),
        bodySchema: body?.content?.["application/json"]?.schema,
        bodyRequired: Boolean(body?.required),
      });
    }
  return out;
}

const pad = (text, schema) => text.padEnd(schema.minLength ?? 0, "x").slice(0, schema.maxLength ?? Infinity);

/**
 * An example value that satisfies a schema. `all` fills optional properties too (for documentation);
 * without it only what is required (for a request that should simply work).
 */
export function example(doc, schema, { all = false, name = "", depth = 0 } = {}) {
  schema = deref(doc, schema);
  if (!schema || depth > 8) return null;
  if ("example" in schema) return schema.example;
  if ("const" in schema) return schema.const;
  if (schema.enum) return schema.enum[0];
  const union = schema.anyOf ?? schema.oneOf;
  if (union) return example(doc, union.find((s) => s.type !== "null") ?? union[0], { all, name, depth });
  if ("default" in schema && schema.default !== null) return schema.default;
  const type = [].concat(schema.type).find((t) => t !== "null");
  switch (type) {
    case "object": {
      const out = {};
      for (const [key, s] of Object.entries(schema.properties ?? {}))
        if (all || (schema.required ?? []).includes(key)) out[key] = example(doc, s, { all, name: key, depth: depth + 1 });
      return out;
    }
    case "array": {
      const item = example(doc, schema.items, { all, name, depth: depth + 1 });
      return Array.from({ length: Math.max(schema.minItems ?? 0, 1) }, () => item);
    }
    case "integer":
    case "number": {
      const min = schema.exclusiveMinimum !== undefined ? schema.exclusiveMinimum + 1 : (schema.minimum ?? 0);
      const wanted = /cents$/i.test(name) ? 10000 : 1; // money is integer cents: 10000 is 100.00
      return Math.min(Math.max(wanted, min), schema.maximum ?? Infinity);
    }
    case "boolean":
      return true;
    case "string":
      if (schema.format === "uuid") return UUID;
      if (schema.format === "date-time") return "2027-01-01T00:00:00.000Z";
      if (schema.format === "date") return "2027-01-01";
      if (schema.format === "uri") return "https://example.com/" + (name || "page");
      if (schema.format === "email") return "name@example.com";
      // shortcut: the document has five kinds of pattern (a country code, a hex colour, slugs, a media type); a new kind fails the tests, extend here then.
      if (schema.pattern === "^[A-Z]{2}$") return "US";
      if (schema.pattern) return schema.pattern.includes("#") ? "#336699" : schema.pattern.includes("\\/") ? "video/mp4" : "example";
      if (/currency$/i.test(name)) return "USD";
      if (/^country$/i.test(name)) return "US";
      return pad(name ? `Example ${name}` : "example", schema);
    default:
      return null;
  }
}
