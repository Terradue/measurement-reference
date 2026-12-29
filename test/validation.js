const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Ajv = require("ajv");
const ajv = new Ajv({ strict: false, strictNumbers: true, allErrors: true });
require("ajv-formats")(ajv);
require("ajv-formats-draft2019")(ajv);
const uri =
  "https://stac-extensions.github.io/measurement-reference/v0.1.0/schema.json";
const base = "https://schemas.stacspec.org/v1.1.0/item-spec/json-schema/";
for (const file of fs.readdirSync(__dirname + "/schemas")) {
  const schema = require("./schemas/" + file);
  // Resolve by retrieval URL, including upstream common.json's misspelled $id.
  ajv.addSchema(schema, new URL(file, schema.$id).href);
}
const core = ajv.getSchema(base + "item.json");
const schema = require("../json-schema/schema.json");
assert.equal(schema.$id, uri);
assert.equal(ajv.validateSchema(schema), true);
ajv.addSchema(schema);
const validate = ajv.getSchema(uri);
const key = "mref:references";
const field = (...refs) => ({ [key]: refs });
const point = { type: "Point", coordinates: [1, 2] };
const ref = { type: "baseline", geometry: point };
const whole = { type: "baseline", scope: "footprint" };
const item = {
  type: "Feature",
  stac_extensions: [uri],
  properties: field(ref),
  assets: {},
};
function positive(name, data) {
  test(name, () => {
    for (const check of [core, validate])
      assert.ok(check(data), ajv.errorsText(check.errors));
  });
}
const files = fs.readdirSync("examples").filter((f) => f.endsWith(".json"));
assert.ok(files.length >= 11);
for (const file of files) positive(file, require("../examples/" + file));
const sample = require("../examples/snapping-psi.json");
const polygon = sample.geometry.coordinates;
positive("custom type, MultiPolygon and unrelated extension", {
  ...sample,
  stac_extensions: [
    uri,
    "https://stac-extensions.github.io/projection/v2.0.0/schema.json",
  ],
  properties: {
    ...sample.properties,
    "proj:code": "EPSG:4326",
    custom: true,
    ...field({
      type: "comparison",
      geometry: { type: "MultiPolygon", coordinates: [polygon] },
    }),
  },
});
function negative(name, data, keyword, path) {
  test(name, () => {
    assert.equal(validate(data), false);
    assert.ok(
      validate.errors.some(
        (e) => e.keyword === keyword && e.instancePath === path,
      ),
      JSON.stringify(validate.errors),
    );
  });
}
const p = "/properties/" + key;
function bad(name, r, keyword, path = "") {
  negative(name, { ...item, properties: field(r) }, keyword, p + "/0" + path);
}
negative("empty", { ...item, properties: field() }, "minItems", p);
bad("missing type", { geometry: point }, "required");
bad("missing location", { type: "baseline" }, "oneOf");
bad("two locations", { ...ref, ...whole }, "oneOf");
bad("invalid scope", { ...whole, scope: "global" }, "const", "/scope");
for (const radius of [0, -1, "Inf"])
  bad(
    "radius " + radius,
    { ...ref, radius },
    typeof radius === "number" ? "exclusiveMinimum" : "type",
    "/radius",
  );
bad("footprint radius", { ...whole, radius: 1 }, "required");
bad(
  "polygon radius",
  { ...ref, geometry: sample.geometry, radius: 1 },
  "const",
  "/geometry/type",
);
bad("missing unit", { ...ref, value: 1, quantity: "height" }, "dependencies");
bad("missing quantity", { ...ref, value: 1, unit: "m" }, "dependencies");
for (const name of [
  "type",
  "id",
  "unit",
  "quantity",
  "description",
  "geometry",
  "value",
])
  bad("invalid " + name, { ...ref, [name]: false }, "type", "/" + name);
bad(
  "unsupported",
  {
    ...ref,
    geometry: {
      type: "LineString",
      coordinates: [
        [1, 2],
        [3, 4],
      ],
    },
  },
  "enum",
  "/geometry/type",
);
bad(
  "missing coordinates",
  { ...ref, geometry: { type: "Point" } },
  "required",
  "/geometry",
);
for (const [coordinates, keyword, suffix] of [
  [[1], "minItems", ""],
  [[1, 2, 3, 4], "maxItems", ""],
  [[181, 0], "maximum", "/0"],
  [[0, -91], "minimum", "/1"],
  [[0, "2"], "type", "/1"],
])
  bad(
    "position " + JSON.stringify(coordinates),
    { ...ref, geometry: { ...point, coordinates } },
    keyword,
    "/geometry/coordinates" + suffix,
  );
const { stac_extensions, ...undeclared } = item;
negative("undeclared", undeclared, "required", "");
negative(
  "wrong version",
  { ...item, stac_extensions: [uri + "x"] },
  "contains",
  "/stac_extensions",
);
negative(
  "no field",
  { ...item, properties: {}, assets: { data: { href: "data.tif" } } },
  "anyOf",
  "",
);
negative("misplaced", { ...item, properties: {}, ...field(ref) }, "anyOf", "");
negative(
  "invalid sibling asset",
  { ...item, assets: { a: field(ref), b: field() } },
  "minItems",
  "/assets/b/" + key,
);
negative(
  "misplaced alongside valid field",
  { ...item, ...field(ref) },
  "false schema",
  "/" + key,
);
negative(
  "unknown namespace field",
  { ...item, properties: { ...field(ref), "mref:other": 1 } },
  "false schema",
  "/properties/mref:other",
);
negative("non-array", { ...item, properties: { [key]: ref } }, "type", p);
negative("no assets or defaults", { ...item, properties: {} }, "anyOf", "");
bad(
  "empty polygon",
  { ...ref, geometry: { type: "Polygon", coordinates: [] } },
  "minItems",
  "/geometry/coordinates",
);
bad(
  "short ring",
  {
    ...ref,
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [0, 0],
          [1, 1],
          [0, 0],
        ],
      ],
    },
  },
  "minItems",
  "/geometry/coordinates/0",
);
bad(
  "empty multipoint",
  { ...ref, geometry: { type: "MultiPoint", coordinates: [] } },
  "minItems",
  "/geometry/coordinates",
);
