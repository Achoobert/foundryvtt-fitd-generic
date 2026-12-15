import { createdDocsTracker, requireSystemActive } from "../helpers.js";
import { BladesHelpers } from "/systems/fitd-generic/module/blades-helpers.js";

export default function register(quench) {
  quench.registerBatch(
    "fitd-generic.actors",
    (context) => {
      const { describe, it, assert, after } = context;
      const tracker = createdDocsTracker();

      after(async () => {
        await tracker.cleanup();
      });

      describe("character actor defaults", function () {
        it("creates a character with the Trauma/Coin defaults", async function () {
          requireSystemActive();
          const actor = tracker.track(await Actor.create({ name: "Quench PC", type: "character" }));

          assert.equal(actor.system.trauma.max, 4);
          assert.lengthOf(actor.system.trauma.options, 8);

          assert.equal(actor.system.stress.max, 9);
          assert.equal(actor.system.coins_max.hand, 4);
          assert.equal(actor.system.coins_max.stash, 40);
        });

        it("renders the character sheet without error", async function () {
          this.timeout(10000);
          const actor = tracker.track(
            await Actor.create({ name: "Quench Sheet Render", type: "character" }),
          );
          const sheet = actor.sheet;

          await sheet.render(true);
          try {
            assert.isTrue(sheet.rendered);
            assert.isAbove(sheet.element.querySelectorAll(".window-content").length, 0);
          } finally {
            await sheet.close();
          }
        });
      });

      describe("character load", function () {
        async function gearActor(name, load, count = 1) {
          const actor = tracker.track(await Actor.create({ name, type: "character" }));
          const items = Array.from({ length: count }, (_, i) => ({
            name: `Quench Gear ${i + 1}`,
            type: "item",
            system: { load, equipped: true },
          }));
          if (count) await actor.createEmbeddedDocuments("Item", items);
          return actor;
        }

        it("keeps the declared tier when carrying past its max", async function () {
          requireSystemActive();
          const actor = await gearActor("Quench Overload PC", 1, 5);
          await actor.update({ "system.selected_load_level": "BITD.Light" });

          assert.equal(actor.system.loadout, 5);
          assert.equal(actor.system.load_level, "BITD.Light", "tier must not auto-promote");
          assert.equal(actor.system.base_max_load, 3);
          assert.equal(actor.system.load_max, 3);
          assert.isTrue(actor.system.over_load);
        });

        it("raises the max when the player picks a heavier tier", async function () {
          requireSystemActive();
          const actor = await gearActor("Quench Tier PC", 1, 5);

          await actor.update({ "system.selected_load_level": "BITD.Normal" });
          assert.equal(actor.system.base_max_load, 5);
          assert.isFalse(actor.system.over_load);

          await actor.update({ "system.selected_load_level": "BITD.Heavy" });
          assert.equal(actor.system.base_max_load, 6);
        });

        it("defaults to Normal when no tier has been picked", async function () {
          requireSystemActive();
          const actor = await gearActor("Quench Default Tier PC", 0, 0);
          assert.equal(actor.system.selected_load_level, "");
          assert.equal(actor.system.load_level, "BITD.Normal");
          assert.equal(actor.system.base_max_load, 5);
        });

        it("reports no bonus and no sources without a bonus item", async function () {
          requireSystemActive();
          const actor = await gearActor("Quench No Bonus PC", 0, 0);
          assert.equal(actor.system.load_bonus, 0);
          assert.lengthOf(actor.getLoadBonusSources(), 0, "sheet hides the +N when this is empty");
        });

        it("adds an ability load_bonus on top of the tier max", async function () {
          requireSystemActive();
          const actor = await gearActor("Quench Bonus PC", 1, 1);
          await actor.update({ "system.selected_load_level": "BITD.Light" });
          await actor.createEmbeddedDocuments("Item", [
            {
              name: "Quench Rigging",
              type: "ability",
              system: { load_bonus: 2, description: "Free load." },
            },
          ]);

          assert.equal(actor.system.load_bonus, 2);
          assert.equal(actor.system.base_max_load, 3);
          assert.equal(actor.system.load_max, 5);

          const sources = actor.getLoadBonusSources();
          assert.lengthOf(sources, 1);
          assert.equal(sources[0].name, "Quench Rigging");
          assert.equal(sources[0].value, 2);
        });

        it("counts carried coin as 1 load each", async function () {
          requireSystemActive();
          const actor = await gearActor("Quench Coin PC", 1, 2);
          await actor.update({ "system.selected_load_level": "BITD.Normal" });
          assert.equal(actor.system.coin_load, 0);
          assert.equal(actor.system.loadout, 2, "gear only to start");

          await actor.update({ "system.coins": [3] });
          assert.equal(actor.system.coin_load, 3);
          assert.equal(actor.system.loadout, 5, "2 gear + 3 coin");
          assert.isFalse(actor.system.over_load);

          await actor.update({ "system.coins": [4] });
          assert.equal(actor.system.loadout, 6);
          assert.isTrue(actor.system.over_load, "coin alone can push you over");
        });

        it("ignores stashed coin, which has no weight", async function () {
          requireSystemActive();
          const actor = await gearActor("Quench Stash PC", 0, 0);
          await actor.update({ "system.coins_stashed": [12] });
          assert.equal(actor.system.coin_load, 0);
          assert.equal(actor.system.loadout, 0, "stash sits at the lair");
          assert.isFalse(actor.system.over_load);
        });
      });

      describe("crew actor defaults", function () {
        it("creates a crew with the tier/coin/turf/vault defaults", async function () {
          requireSystemActive();
          const actor = tracker.track(await Actor.create({ name: "Quench Crew", type: "crew" }));

          assert.equal(actor.system.tier, 0);
          assert.equal(actor.system.coins.max, 4);
          assert.equal(actor.system.turf.max, 6);
          assert.equal(actor.system.max.heat, 9);
          assert.equal(actor.system.max.tier, 4);
          assert.equal(actor.system.max.wanted, 4);
          assert.equal(actor.system.max.rep, 12);
        });
      });
    },
    { displayName: "Actor data model" },
  );
}
