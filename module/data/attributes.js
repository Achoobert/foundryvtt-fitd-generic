/**
 * Attribute and action layout for character sheets.
 *
 * Every Forged in the Dark game names its attributes and actions differently,
 * and some use a different count (four attributes of three actions, and so on).
 * The GM edits the layout in a world setting (see AttributeLayoutConfig), and
 * everything that used to read a fixed list reads it from here instead.
 *
 * A layout is an ordered list:
 *   [{ key, label, hint, actions: [{ key, label, hint }] }]
 * `key` is what actor data is stored under and never changes once made.
 * `label` and `hint` are display text: an i18n key or plain text both work,
 * since game.i18n.localize returns plain text unchanged.
 */

export const SYSTEM_ID = "fitd-generic";
export const ATTRIBUTE_LAYOUT_SETTING = "attributeLayout";

/** Keys the roll code already uses for its own roll types. */
const RESERVED_KEYS = new Set(["resistance", "vice", "bitd.vice"]);

const action = (key, name) => ({
  key,
  label: `BITD.Skills${name}`,
  hint: `BITD.Skills${name}Context`,
});

const attribute = (key, name, actions) => ({
  key,
  label: `BITD.Skills${name}`,
  hint: `BITD.Skills${name}Context`,
  actions,
});

/** The Blades in the Dark shape: three attributes of four actions. */
export const DEFAULT_ATTRIBUTE_LAYOUT = Object.freeze([
  attribute("insight", "Insight", [
    action("hunt", "Hunt"),
    action("study", "Study"),
    action("survey", "Survey"),
    action("tinker", "Tinker"),
  ]),
  attribute("prowess", "Prowess", [
    action("finesse", "Finesse"),
    action("prowl", "Prowl"),
    action("skirmish", "Skirmish"),
    action("wreck", "Wreck"),
  ]),
  attribute("resolve", "Resolve", [
    action("attune", "Attune"),
    action("command", "Command"),
    action("consort", "Consort"),
    action("sway", "Sway"),
  ]),
]);

/**
 * Turn display text into a storage key: lowercase letters, digits, and
 * underscores, starting with a letter.
 */
export function slugifyKey(text) {
  const slug = String(text ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!slug) return "";
  return /^[a-z]/.test(slug) ? slug : `k_${slug}`;
}

function uniqueKey(wanted, fallback, used) {
  let base = slugifyKey(wanted) || slugifyKey(fallback) || "item";
  if (RESERVED_KEYS.has(base)) base = `${base}_1`;
  let key = base;
  for (let n = 2; used.has(key); n++) key = `${base}_${n}`;
  used.add(key);
  return key;
}

/**
 * Clean up a layout from the setting or the config form. Drops entries with no
 * label, makes every key unique across attributes and actions (they share one
 * namespace, because rolls look them up by key alone), and falls back to the
 * default layout if nothing usable is left.
 */
export function normalizeLayout(raw) {
  const list = Array.isArray(raw) ? raw : Object.values(raw ?? {});
  const used = new Set();
  const out = [];

  for (const attr of list) {
    if (!attr || typeof attr !== "object") continue;
    const label = String(attr.label ?? "").trim();
    if (!label) continue;
    const actionsIn = Array.isArray(attr.actions)
      ? attr.actions
      : Object.values(attr.actions ?? {});
    const actions = [];
    // Reserve the attribute key first so actions can't steal it.
    const key = uniqueKey(attr.key, label, used);
    for (const act of actionsIn) {
      if (!act || typeof act !== "object") continue;
      const actLabel = String(act.label ?? "").trim();
      if (!actLabel) continue;
      actions.push({
        key: uniqueKey(act.key, actLabel, used),
        label: actLabel,
        hint: String(act.hint ?? "").trim(),
      });
    }
    out.push({ key, label, hint: String(attr.hint ?? "").trim(), actions });
  }

  return out.length ? out : foundry.utils.deepClone(DEFAULT_ATTRIBUTE_LAYOUT);
}

/** The layout in use: the world setting once settings exist, else the default. */
export function getAttributeLayout() {
  try {
    if (game?.settings?.settings?.has(`${SYSTEM_ID}.${ATTRIBUTE_LAYOUT_SETTING}`)) {
      return normalizeLayout(game.settings.get(SYSTEM_ID, ATTRIBUTE_LAYOUT_SETTING));
    }
  } catch (err) {
    // settings storage not ready yet
  }
  return foundry.utils.deepClone(DEFAULT_ATTRIBUTE_LAYOUT);
}

/**
 * The layout as a keyed object, the shape older code expects:
 *   { insight: { label, hint, skills: { hunt: label, ... } } }
 */
export function getAttributes(layout = getAttributeLayout()) {
  return Object.fromEntries(
    layout.map((attr) => [
      attr.key,
      {
        label: attr.label,
        hint: attr.hint,
        skills: Object.fromEntries(attr.actions.map((a) => [a.key, a.label])),
        hints: Object.fromEntries(attr.actions.map((a) => [a.key, a.hint])),
      },
    ]),
  );
}

/** Fresh actor data for a layout: every attribute and action at zero. */
export function buildInitialAttributes(layout = getAttributeLayout()) {
  return Object.fromEntries(
    layout.map((attr) => [
      attr.key,
      {
        exp: 0,
        exp_max: 6,
        bonus: 0,
        label: attr.label,
        skills: Object.fromEntries(
          attr.actions.map((a) => [a.key, { label: a.label, value: 0, max: 3, min: 0 }]),
        ),
      },
    ]),
  );
}

/**
 * Merge stored actor data onto the layout. The result has exactly the layout's
 * attributes and actions, in layout order, with labels and hints from the
 * layout. Stored values for keys the layout no longer has stay in the source
 * data untouched, so removing and re-adding an action does not lose its dots.
 */
export function applyLayoutToAttributes(stored, layout = getAttributeLayout()) {
  const out = {};
  for (const attr of layout) {
    const src = stored?.[attr.key] ?? {};
    const skills = {};
    for (const act of attr.actions) {
      const s = src.skills?.[act.key] ?? {};
      skills[act.key] = {
        ...s,
        label: act.label,
        hint: act.hint,
        value: Number(s.value ?? 0) || 0,
        max: s.max ?? 3,
        min: Number(s.min ?? 0) || 0,
      };
    }
    out[attr.key] = {
      ...src,
      exp: Number(src.exp ?? 0) || 0,
      exp_max: Number(src.exp_max ?? 6) || 6,
      bonus: Number(src.bonus ?? 0) || 0,
      label: attr.label,
      hint: attr.hint,
      skills,
    };
  }
  return out;
}
