/**
 * Unit tests for the attribute layout helpers in module/data/attributes.js.
 * These are pure functions, so they run under node with a tiny foundry stub.
 *
 * Run: node --test scripts/test-attribute-layout.mjs
 */
import assert from "node:assert/strict";
import test from "node:test";

globalThis.foundry = { utils: { deepClone: (v) => structuredClone(v) } };

const {
  DEFAULT_ATTRIBUTE_LAYOUT,
  applyLayoutToAttributes,
  buildInitialAttributes,
  getAttributeLayout,
  getAttributes,
  normalizeLayout,
  slugifyKey,
} = await import("../module/data/attributes.js");

const FOUR_BY_THREE = [
  { label: "Body", actions: [{ label: "Brawl" }, { label: "Climb" }, { label: "Endure" }] },
  { label: "Mind", actions: [{ label: "Plan" }, { label: "Read" }, { label: "Tinker" }] },
  { label: "Heart", actions: [{ label: "Charm" }, { label: "Lie" }, { label: "Inspire" }] },
  { label: "Spirit", actions: [{ label: "Pray" }, { label: "Sense" }, { label: "Hex" }] },
];

test("default layout is the Blades 3x4 shape with stable keys", () => {
  assert.deepEqual(
    DEFAULT_ATTRIBUTE_LAYOUT.map((a) => a.key),
    ["insight", "prowess", "resolve"],
  );
  assert.ok(DEFAULT_ATTRIBUTE_LAYOUT.every((a) => a.actions.length === 4));
  assert.equal(DEFAULT_ATTRIBUTE_LAYOUT[0].actions[0].key, "hunt");
  assert.equal(DEFAULT_ATTRIBUTE_LAYOUT[0].hint, "BITD.SkillsInsightContext");
});

test("getAttributeLayout falls back to the default without settings", () => {
  globalThis.game = undefined;
  const layout = getAttributeLayout();
  assert.deepEqual(layout, structuredClone(DEFAULT_ATTRIBUTE_LAYOUT));
  layout[0].label = "changed";
  assert.notEqual(DEFAULT_ATTRIBUTE_LAYOUT[0].label, "changed", "default must not be mutated");
});

test("getAttributeLayout reads the world setting when registered", () => {
  globalThis.game = {
    settings: {
      settings: new Map([["fitd-generic.attributeLayout", {}]]),
      get: () => FOUR_BY_THREE,
    },
  };
  const layout = getAttributeLayout();
  assert.deepEqual(
    layout.map((a) => a.key),
    ["body", "mind", "heart", "spirit"],
  );
  assert.ok(layout.every((a) => a.actions.length === 3));
  globalThis.game = undefined;
});

test("slugifyKey makes safe storage keys", () => {
  assert.equal(slugifyKey("Hunt"), "hunt");
  assert.equal(slugifyKey("  Sleight of Hand! "), "sleight_of_hand");
  assert.equal(slugifyKey("Ça Marche"), "ca_marche");
  assert.equal(slugifyKey("3rd Eye"), "k_3rd_eye");
  assert.equal(slugifyKey("!!!"), "");
});

test("normalizeLayout keeps existing keys and slugs new ones from labels", () => {
  const layout = normalizeLayout([
    {
      key: "insight",
      label: "Smarts",
      actions: [{ key: "hunt", label: "Track" }, { label: "New Thing" }],
    },
  ]);
  assert.equal(layout[0].key, "insight", "renaming keeps the key");
  assert.equal(layout[0].label, "Smarts");
  assert.deepEqual(
    layout[0].actions.map((a) => a.key),
    ["hunt", "new_thing"],
  );
});

test("normalizeLayout makes keys unique across attributes and actions", () => {
  const layout = normalizeLayout([
    { label: "Tinker", actions: [{ label: "Tinker" }, { label: "Tinker" }] },
    { label: "Other", actions: [{ label: "Tinker" }] },
  ]);
  const keys = layout.flatMap((a) => [a.key, ...a.actions.map((x) => x.key)]);
  assert.equal(new Set(keys).size, keys.length, `keys should be unique: ${keys}`);
  assert.equal(layout[0].key, "tinker", "attribute claims its key first");
});

test("normalizeLayout avoids keys the roll code reserves", () => {
  const layout = normalizeLayout([{ label: "Resistance", actions: [{ label: "Vice" }] }]);
  assert.notEqual(layout[0].key, "resistance");
  assert.notEqual(layout[0].actions[0].key, "vice");
});

test("normalizeLayout drops blank labels and falls back when empty", () => {
  const layout = normalizeLayout([
    { label: "  ", actions: [{ label: "x" }] },
    { label: "Keep", actions: [{ label: "" }, { label: "Act" }] },
  ]);
  assert.equal(layout.length, 1);
  assert.deepEqual(
    layout[0].actions.map((a) => a.label),
    ["Act"],
  );
  assert.deepEqual(normalizeLayout([]), structuredClone(DEFAULT_ATTRIBUTE_LAYOUT));
  assert.deepEqual(normalizeLayout(null), structuredClone(DEFAULT_ATTRIBUTE_LAYOUT));
});

test("normalizeLayout accepts object-shaped lists from form data", () => {
  const layout = normalizeLayout({
    0: { label: "A", actions: { 0: { label: "One" }, 1: { label: "Two" } } },
  });
  assert.deepEqual(
    layout[0].actions.map((a) => a.key),
    ["one", "two"],
  );
});

test("getAttributes gives the keyed shape older code expects", () => {
  const attrs = getAttributes(normalizeLayout(FOUR_BY_THREE));
  assert.deepEqual(Object.keys(attrs), ["body", "mind", "heart", "spirit"]);
  assert.deepEqual(attrs.body.skills, { brawl: "Brawl", climb: "Climb", endure: "Endure" });
});

test("buildInitialAttributes zeroes every attribute and action", () => {
  const attrs = buildInitialAttributes(normalizeLayout(FOUR_BY_THREE));
  assert.equal(Object.keys(attrs).length, 4);
  assert.deepEqual(attrs.mind.skills.read, { label: "Read", value: 0, max: 3, min: 0 });
  assert.equal(attrs.mind.exp, 0);
  assert.equal(attrs.mind.exp_max, 6);
});

test("applyLayoutToAttributes follows the layout and keeps stored dots", () => {
  const stored = {
    insight: {
      exp: 2,
      exp_max: 6,
      bonus: 0,
      label: "old",
      skills: { hunt: { value: 2, max: 3, min: 0 } },
    },
    prowess: { exp: 0, skills: { wreck: { value: 1 } } },
  };
  const layout = normalizeLayout([
    {
      key: "insight",
      label: "Smarts",
      hint: "",
      actions: [{ key: "hunt", label: "Track" }, { label: "Snoop" }],
    },
  ]);
  const out = applyLayoutToAttributes(stored, layout);

  assert.deepEqual(Object.keys(out), ["insight"], "attributes outside the layout are hidden");
  assert.equal(out.insight.label, "Smarts", "label comes from the layout");
  assert.equal(out.insight.exp, 2);
  assert.equal(out.insight.skills.hunt.value, 2, "renamed action keeps its dots");
  assert.equal(out.insight.skills.hunt.label, "Track");
  assert.equal(out.insight.skills.snoop.value, 0, "new action starts at 0");
  assert.equal(out.insight.skills.snoop.max, 3);
  assert.equal(stored.prowess.skills.wreck.value, 1, "stored data is not touched");
});
