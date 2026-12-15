/* global game, Actor */
import { createdDocsTracker, requireSystemActive, SYSTEM_ID } from "../helpers.js";
import {
  ATTRIBUTE_LAYOUT_SETTING,
  DEFAULT_ATTRIBUTE_LAYOUT,
  getAttributeLayout,
} from "/systems/fitd-generic/module/data/attributes.js";
import { BladesHelpers } from "/systems/fitd-generic/module/blades-helpers.js";
import { AttributeLayoutConfig } from "/systems/fitd-generic/module/apps/attribute-layout-config.js";

/** A four-attribute, three-action game, nothing like the Blades default. */
const FOUR_BY_THREE = [
  {
    label: "Body",
    hint: "Your physical self.",
    actions: [{ label: "Brawl" }, { label: "Climb" }, { label: "Endure" }],
  },
  { label: "Mind", hint: "", actions: [{ label: "Plan" }, { label: "Read" }, { label: "Fix" }] },
  {
    label: "Heart",
    hint: "",
    actions: [{ label: "Charm" }, { label: "Lie" }, { label: "Inspire" }],
  },
  { label: "Spirit", hint: "", actions: [{ label: "Pray" }, { label: "Sense" }, { label: "Hex" }] },
];

async function setLayout(layout) {
  await game.settings.set(SYSTEM_ID, ATTRIBUTE_LAYOUT_SETTING, layout);
}

export default function register(quench) {
  quench.registerBatch(
    "fitd-generic.attribute-layout",
    (context) => {
      const { describe, it, assert, before, after } = context;
      const tracker = createdDocsTracker();
      let saved;

      before(async () => {
        requireSystemActive();
        saved = foundry.utils.deepClone(game.settings.get(SYSTEM_ID, ATTRIBUTE_LAYOUT_SETTING));
      });

      after(async () => {
        await setLayout(saved ?? foundry.utils.deepClone(DEFAULT_ATTRIBUTE_LAYOUT));
        await tracker.cleanup();
      });

      describe("setting and menu", function () {
        it("registers the layout setting with the Blades default", function () {
          const setting = game.settings.settings.get(`${SYSTEM_ID}.${ATTRIBUTE_LAYOUT_SETTING}`);
          assert.isOk(setting, "layout setting registered");
          assert.equal(setting.scope, "world");
          assert.deepEqual(
            setting.default.map((a) => a.key),
            ["insight", "prowess", "resolve"],
          );
        });

        it("registers a GM-only menu that opens the editor", async function () {
          const menu = game.settings.menus.get(`${SYSTEM_ID}.attributeLayoutMenu`);
          assert.isOk(menu, "menu registered");
          assert.isTrue(menu.restricted);
          const app = new AttributeLayoutConfig();
          await app.render(true);
          try {
            const fieldsets = app.element.querySelectorAll("[data-attribute-index]");
            assert.lengthOf(fieldsets, getAttributeLayout().length);
          } finally {
            await app.close();
          }
        });
      });

      describe("a 4x3 layout", function () {
        let actor;

        before(async () => {
          await setLayout(FOUR_BY_THREE);
          actor = tracker.track(
            await Actor.create({ name: "Quench Layout PC", type: "character" }),
          );
        });

        it("normalizes and stores keys", function () {
          const layout = getAttributeLayout();
          assert.deepEqual(
            layout.map((a) => a.key),
            ["body", "mind", "heart", "spirit"],
          );
          assert.deepEqual(
            layout[0].actions.map((a) => a.key),
            ["brawl", "climb", "endure"],
          );
        });

        it("gives a new character the layout's attributes and actions", function () {
          const attrs = actor.system.attributes;
          assert.deepEqual(Object.keys(attrs), ["body", "mind", "heart", "spirit"]);
          for (const attr of Object.values(attrs)) assert.lengthOf(Object.keys(attr.skills), 3);
          assert.equal(attrs.body.label, "Body");
          assert.equal(attrs.body.hint, "Your physical self.");
          assert.equal(attrs.body.skills.brawl.label, "Brawl");
        });

        it("counts dice per attribute and rolls vice on the lowest", async function () {
          await actor.update({
            "system.attributes.body.skills.brawl.value": 2,
            "system.attributes.body.skills.climb.value": 1,
            "system.attributes.mind.skills.plan.value": 1,
            "system.attributes.heart.skills.charm.value": 1,
            "system.attributes.spirit.skills.pray.value": 1,
            "system.attributes.spirit.skills.hex.value": 3,
          });
          const dice = actor.getRollData().dice_amount;
          assert.equal(dice.brawl, 2);
          assert.equal(dice.body, 2, "two actions with dots");
          assert.equal(dice.mind, 1);
          assert.equal(dice.spirit, 2);
          assert.equal(dice["BITD.Vice"], 1, "vice uses the lowest attribute");
          assert.equal(actor.getWeakestAttribute(), "mind", "first lowest wins");
        });

        it("treats layout keys as actions and attributes for rolls", function () {
          assert.isTrue(BladesHelpers.isAttributeAction("brawl"));
          assert.isTrue(BladesHelpers.isAttributeAttribute("spirit"));
          assert.isFalse(BladesHelpers.isAttributeAction("hunt"), "old Blades action is gone");
          assert.equal(BladesHelpers.getRollLabel("hex"), "Hex");
        });

        it("draws four attribute blocks on the sheet with the new names", async function () {
          this.timeout(10000);
          const sheet = actor.sheet;
          await sheet.render(true);
          try {
            const blocks = sheet.element.querySelectorAll(".attributes-row .attribute");
            assert.lengthOf(blocks, 4);
            const labels = Array.from(
              sheet.element.querySelectorAll(".attributes-row .attribute-label"),
            ).map((el) => el.textContent.trim());
            assert.deepEqual(labels, ["Body", "Mind", "Heart", "Spirit"]);
            const actions = Array.from(
              sheet.element.querySelectorAll(".attributes-row .attribute-skill-label"),
            ).map((el) => el.textContent.trim());
            assert.lengthOf(actions, 12);
            assert.include(actions, "Endure");
          } finally {
            await sheet.close();
          }
        });

        it("keeps dots when an attribute and action are renamed", async function () {
          const layout = getAttributeLayout();
          layout[0].label = "Physique";
          layout[0].actions[0].label = "Punch";
          await setLayout(layout);
          const attrs = actor.system.attributes;
          assert.equal(attrs.body.label, "Physique");
          assert.equal(attrs.body.skills.brawl.label, "Punch");
          assert.equal(attrs.body.skills.brawl.value, 2, "dots survive the rename");
        });

        it("hides a removed action but restores its dots when added back", async function () {
          const layout = getAttributeLayout();
          const removed = layout[3].actions.pop();
          await setLayout(layout);
          assert.notProperty(actor.system.attributes.spirit.skills, "hex");
          assert.equal(actor._source.system.attributes.spirit.skills.hex.value, 3);

          layout[3].actions.push(removed);
          await setLayout(layout);
          assert.equal(actor.system.attributes.spirit.skills.hex.value, 3);
        });
      });

      describe("a character made before the layout changed", function () {
        it("stores a full entry when a dot lands on a new attribute", async function () {
          await setLayout(foundry.utils.deepClone(DEFAULT_ATTRIBUTE_LAYOUT));
          const actor = tracker.track(
            await Actor.create({ name: "Quench Layout Old PC", type: "character" }),
          );
          assert.notProperty(actor._source.system.attributes, "body");

          await setLayout(FOUR_BY_THREE);
          assert.property(actor.system.attributes, "body", "derived data follows the layout");
          await actor.update({ "system.attributes.body.skills.climb.value": 2 });

          const stored = actor._source.system.attributes.body;
          assert.equal(stored.skills.climb.value, 2);
          assert.equal(stored.exp_max, 6, "seeded from a blank entry");
          assert.equal(stored.skills.brawl.max, 3, "sibling actions seeded too");
          assert.equal(actor.getRollData().dice_amount.body, 1);
          assert.equal(
            actor._source.system.attributes.insight !== undefined,
            true,
            "old data kept",
          );
        });
      });

      describe("reset to default", function () {
        it("brings back the Blades attributes on an existing character", async function () {
          const actor = tracker.track(
            await Actor.create({ name: "Quench Layout Reset PC", type: "character" }),
          );
          await setLayout(foundry.utils.deepClone(DEFAULT_ATTRIBUTE_LAYOUT));
          assert.deepEqual(Object.keys(actor.system.attributes), ["insight", "prowess", "resolve"]);
          assert.equal(
            game.i18n.localize(actor.system.attributes.insight.skills.hunt.label),
            game.i18n.localize("BITD.SkillsHunt"),
          );
        });
      });
    },
    { displayName: "Attribute layout" },
  );
}
