import { createdDocsTracker, requireSystemActive } from "../helpers.js";
import { BladesHelpers } from "/systems/fitd-generic/module/blades-helpers.js";

/**
 * Click a checkbox and wait for `until()`. `target` is the element or a fn that
 * looks it up. With a lookup fn, a click that landed on an element a pending
 * re-render then replaced (so the change never fired) is retried once on the
 * fresh element, after the old one has been gone long enough that a slow
 * update from the first click would already have shown up.
 */
async function fireChange(target, until) {
  const lookup = typeof target === "function" ? target : () => target;
  let checkbox = lookup();
  const wasChecked = checkbox.checked;
  checkbox.click();
  if (!until) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    return;
  }
  let retried = false;
  let detachedPolls = 0;
  for (let attempt = 0; attempt < 30; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    if (until()) return;
    if (retried || checkbox.isConnected) continue;
    const fresh = lookup();
    if (!fresh || fresh === checkbox || fresh.checked !== wasChecked) continue;
    if (++detachedPolls < 4) continue;
    checkbox = fresh;
    retried = true;
    checkbox.click();
  }
}

async function waitForOpenDialog() {
  let dialogEl;
  for (let attempt = 0; attempt < 20 && !dialogEl; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    const open = document.querySelectorAll("dialog[open]:not(.minimizing)");
    dialogEl = open[open.length - 1];
  }
  return dialogEl ?? null;
}

export default function register(quench) {
  quench.registerBatch(
    "fitd-generic.actor-sheet-catalogs",
    (context) => {
      const { describe, it, assert, after } = context;
      const tracker = createdDocsTracker();

      after(async () => {
        await tracker.cleanup();
      });

      describe("Special Abilities list", function () {
        it("shows only abilities the actor actually owns, regardless of class", async function () {
          requireSystemActive();

          const className = `Quench Class ${foundry.utils.randomID()}`;
          const classItem = tracker.track(await Item.create({ name: className, type: "class" }));

          const actor = tracker.track(
            await Actor.create({ name: "Quench Abilities PC", type: "character" }),
          );
          await actor.createEmbeddedDocuments("Item", [
            classItem.toObject(),
            {
              name: "(Some Other Class) Borrowed Ability",
              type: "ability",
              system: { class: "Some Other Class" },
            },
          ]);

          const sheet = actor.sheet;
          await sheet.render(true);
          try {
            const data = await sheet._prepareContext();
            assert.lengthOf(data.otherAbilities, 1);
            assert.equal(data.otherAbilities[0].name, "(Some Other Class) Borrowed Ability");
            assert.lengthOf(
              sheet.element.querySelectorAll(".special-abilities-panel .ability-catalog"),
              0,
            );
          } finally {
            await sheet.close();
          }
        });

        it("tracks ability uses with independent checkboxes reconciled by count", async function () {
          this.timeout(10000);
          requireSystemActive();

          const actor = tracker.track(
            await Actor.create({ name: "Quench Ability Uses PC", type: "character" }),
          );
          const [ability] = await actor.createEmbeddedDocuments("Item", [
            {
              name: "Limited Use Ability",
              type: "ability",
              system: { uses: 3, uses_text: "", uses_used: 0 },
            },
          ]);

          const sheet = actor.sheet;
          await sheet.render(true);
          try {
            const data = await sheet._prepareContext();
            assert.equal(data.otherAbilities[0].usesMax, 3);

            const usesBoxes = () =>
              sheet.element.querySelectorAll(
                `.other-abilities [data-item-id="${ability.id}"] .ability-uses-toggle`,
              );
            assert.lengthOf(usesBoxes(), 3, "should render one checkbox per uses slot");

            const boxes = Array.from(usesBoxes());
            boxes[0].checked = true;
            await fireChange(boxes[1], () => ability.system.uses_used === 2);
            assert.equal(
              ability.system.uses_used,
              2,
              "checked count should be written to system.uses_used",
            );
          } finally {
            await sheet.close();
          }
        });
      });

      describe("Loadout checklist", function () {
        it("renders one checkbox per system.num_available slot and reconciles owned copies when toggled", async function () {
          this.timeout(20000);
          requireSystemActive();

          const className = `Quench Class ${foundry.utils.randomID()}`;
          const classItem = tracker.track(await Item.create({ name: className, type: "class" }));
          tracker.track(
            await Item.create({
              name: "Test Bandolier",
              type: "item",
              system: { class: className, num_available: 2, load: 1 },
            }),
          );

          const actor = tracker.track(
            await Actor.create({ name: "Quench Loadout PC", type: "character" }),
          );
          await actor.createEmbeddedDocuments("Item", [classItem.toObject()]);

          const sheet = actor.sheet;

          const slotCheckbox = (slot) =>
            sheet.element.querySelector(`.items-panel .catalog-toggle[data-slot="${slot}"]`);

          await sheet.render(true);
          try {
            const data = await sheet._prepareContext();
            assert.lengthOf(data.itemCatalog, 1);
            assert.equal(data.itemCatalog[0].slots, 2);
            assert.equal(data.itemCatalog[0].ownedCount, 0);

            assert.lengthOf(
              Array.from(sheet.element.querySelectorAll(".items-panel .catalog-toggle")),
              2,
              "should render 2 slot checkboxes for num_available: 2",
            );

            const ownedBandoliers = () =>
              actor.items.filter((i) => i.type === "item" && i.name === "Test Bandolier");

            await fireChange(
              () => slotCheckbox(1),
              () => ownedBandoliers().length === 1 && slotCheckbox(1)?.checked === true,
            );
            assert.lengthOf(
              actor.items.filter((i) => i.type === "item" && i.name === "Test Bandolier"),
              1,
              "checking one slot should create one owned copy",
            );
            assert.isTrue(
              ownedBandoliers()[0].system.equipped,
              "a catalog-created copy should be equipped so it counts toward load",
            );
            assert.equal(
              (await sheet._prepareContext()).system.loadout,
              1,
              "checking a loadout slot should add its load to system.loadout",
            );

            await fireChange(
              () => slotCheckbox(2),
              () => ownedBandoliers().length === 2 && slotCheckbox(2)?.checked === true,
            );
            assert.lengthOf(
              actor.items.filter((i) => i.type === "item" && i.name === "Test Bandolier"),
              2,
              "checking both slots should create a second owned copy",
            );

            await fireChange(
              () => slotCheckbox(2),
              () => ownedBandoliers().length === 1 && slotCheckbox(2)?.checked === false,
            );
            assert.lengthOf(
              actor.items.filter((i) => i.type === "item" && i.name === "Test Bandolier"),
              1,
              "unchecking a slot should remove one owned copy",
            );
          } finally {
            await sheet.close();
          }
        });

        it("only counts items with system.equipped true toward system.loadout", async function () {
          requireSystemActive();

          const actor = tracker.track(
            await Actor.create({ name: "Quench Load Sum PC", type: "character" }),
          );
          await actor.createEmbeddedDocuments("Item", [
            { name: "Carried Sword", type: "item", system: { load: 3, equipped: true } },
            { name: "Stashed Anchor", type: "item", system: { load: 5, equipped: false } },
            { name: "Unset Equip Item", type: "item", system: { load: 2 } },
          ]);

          const sheet = actor.sheet;
          await sheet.render(true);
          try {
            const data = await sheet._prepareContext();
            assert.equal(
              data.system.loadout,
              3,
              "only the equipped item's load should count toward system.loadout",
            );
          } finally {
            await sheet.close();
          }
        });
      });

      describe("Strikethrough, reorder, and row controls", function () {
        async function waitFor(check) {
          for (let attempt = 0; attempt < 30; attempt++) {
            if (check()) return true;
            await new Promise((resolve) => setTimeout(resolve, 100));
          }
          return check();
        }

        function rightClick(el) {
          el.dispatchEvent(
            new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 }),
          );
        }

        it("right-click toggles strikethrough on an ability and an owned item", async function () {
          this.timeout(10000);
          requireSystemActive();

          const actor = tracker.track(
            await Actor.create({ name: "Quench Strike PC", type: "character" }),
          );
          const [ability, gear] = await actor.createEmbeddedDocuments("Item", [
            { name: "Strike Ability", type: "ability" },
            { name: "Strike Gear", type: "item", system: { load: 1 } },
          ]);

          const sheet = actor.sheet;
          await sheet.render(true);
          try {
            const abilityName = () =>
              sheet.element.querySelector(
                `.other-abilities [data-item-id="${ability.id}"] [data-strike-target]`,
              );
            const gearLabel = () =>
              sheet.element.querySelector(
                `.other-items [data-item-id="${gear.id}"] [data-strike-target]`,
              );
            assert.isOk(abilityName(), "ability name should be a strike target");
            assert.isOk(gearLabel(), "item label should be a strike target");

            rightClick(abilityName());
            assert.isTrue(
              await waitFor(() => abilityName()?.classList.contains("struck")),
              "right-click should strike the ability",
            );
            assert.isTrue(ability.getFlag("fitd-generic", "struck"));

            rightClick(abilityName());
            assert.isTrue(
              await waitFor(() => abilityName() && !abilityName().classList.contains("struck")),
              "second right-click should clear the strike",
            );
            assert.isFalse(ability.getFlag("fitd-generic", "struck"));

            rightClick(gearLabel());
            assert.isTrue(
              await waitFor(() => gearLabel()?.classList.contains("struck")),
              "right-click should strike the item",
            );
            assert.isTrue(gear.getFlag("fitd-generic", "struck"));
          } finally {
            await sheet.close();
          }
        });

        it("right-click strikes a loadout catalog row without owning it", async function () {
          this.timeout(10000);
          requireSystemActive();

          const className = `Quench Class ${foundry.utils.randomID()}`;
          const classItem = tracker.track(await Item.create({ name: className, type: "class" }));
          const source = tracker.track(
            await Item.create({
              name: "Strike Catalog Rope",
              type: "item",
              system: { class: className, load: 1 },
            }),
          );
          const actor = tracker.track(
            await Actor.create({ name: "Quench Strike Catalog PC", type: "character" }),
          );
          await actor.createEmbeddedDocuments("Item", [classItem.toObject()]);

          const sheet = actor.sheet;
          await sheet.render(true);
          try {
            const label = () =>
              sheet.element.querySelector(
                `.items-panel [data-source-id="${source.id}"] [data-strike-target]`,
              );
            assert.isOk(label(), "catalog row should be a strike target");
            rightClick(label());
            assert.isTrue(
              await waitFor(() => label()?.classList.contains("struck")),
              "right-click should strike the catalog row",
            );
            assert.isTrue(actor.getFlag("fitd-generic", "struckCatalog")?.[source.id]);
            assert.lengthOf(
              actor.items.filter((i) => i.name === "Strike Catalog Rope"),
              0,
              "striking a catalog row should not add the item",
            );
          } finally {
            await sheet.close();
          }
        });

        it("lists abilities and items by sort and gives each row a drag handle", async function () {
          requireSystemActive();

          const actor = tracker.track(
            await Actor.create({ name: "Quench Sort PC", type: "character" }),
          );
          await actor.createEmbeddedDocuments("Item", [
            { name: "Second Ability", type: "ability", sort: 200 },
            { name: "First Ability", type: "ability", sort: 100 },
            { name: "Second Gear", type: "item", sort: 200 },
            { name: "First Gear", type: "item", sort: 100 },
          ]);

          const sheet = actor.sheet;
          await sheet.render(true);
          try {
            const data = await sheet._prepareContext();
            assert.deepEqual(
              data.otherAbilities.map((a) => a.name),
              ["First Ability", "Second Ability"],
            );
            assert.deepEqual(
              data.otherItems.map((i) => i.name),
              ["First Gear", "Second Gear"],
            );

            // Rows only: checkboxes inside a row also carry data-item-id.
            const abilityRows = sheet.element.querySelectorAll(
              ".other-abilities .item[data-item-id]",
            );
            const itemRows = sheet.element.querySelectorAll(".other-items li[data-item-id]");
            assert.lengthOf(abilityRows, 2);
            assert.lengthOf(itemRows, 2);
            for (const row of [...abilityRows, ...itemRows]) {
              const handle = row.querySelector(".item-drag.draggable");
              assert.isOk(handle, "each row should have a drag handle");
              assert.equal(handle.getAttribute("draggable"), "true");
              assert.notProperty(
                handle.dataset,
                "itemId",
                "handle must not carry data-item-id or sorting picks the wrong siblings",
              );
              const controls = [...row.querySelectorAll(".item-control")].map((el) =>
                el.classList.contains("item-drag")
                  ? "move"
                  : el.classList.contains("item-post")
                    ? "chat"
                    : "delete",
              );
              assert.deepEqual(controls, ["move", "chat", "delete"], "row control order");
            }
          } finally {
            await sheet.close();
          }
        });

        it("sorting via drop reorders abilities", async function () {
          this.timeout(10000);
          requireSystemActive();

          const actor = tracker.track(
            await Actor.create({ name: "Quench Drop Sort PC", type: "character" }),
          );
          const [a, b] = await actor.createEmbeddedDocuments("Item", [
            { name: "Ability A", type: "ability", sort: 100 },
            { name: "Ability B", type: "ability", sort: 200 },
          ]);

          const sheet = actor.sheet;
          await sheet.render(true);
          try {
            const rowA = sheet.element.querySelector(`.other-abilities [data-item-id="${a.id}"]`);
            const dropTarget = rowA.querySelector(".item-name");
            await sheet._onDropItem({ target: dropTarget }, b);
            assert.isBelow(b.sort, a.sort, "B should sort before A after dropping on A");
            assert.lengthOf(
              actor.items.filter((i) => i.type === "ability"),
              2,
              "sorting should not duplicate the item",
            );
          } finally {
            await sheet.close();
          }
        });
      });

      describe("Header roll links", function () {
        it("Stress label opens the roll for the weakest attribute", async function () {
          requireSystemActive();
          const actor = tracker.track(
            await Actor.create({ name: "Quench Stress Roll PC", type: "character" }),
          );
          await actor.update({
            "system.attributes.insight.skills.hunt.value": 2,
            "system.attributes.insight.skills.study.value": 1,
            "system.attributes.prowess.skills.prowl.value": 1,
            "system.attributes.resolve.skills.sway.value": 2,
            "system.attributes.resolve.skills.consort.value": 1,
          });
          const dice = actor.getRollData().dice_amount;
          assert.isBelow(dice.prowess, dice.insight);
          assert.isBelow(dice.prowess, dice.resolve);

          const sheet = actor.sheet;
          await sheet.render(true);
          const calls = [];
          const original = actor.rollAttributePopup;
          actor.rollAttributePopup = async (name, n) => calls.push([name, n]);
          try {
            const link = sheet.element.querySelector('[data-action="bid.rollWeakestAttribute"]');
            assert.isOk(link, "stress label should be a roll link");
            link.click();
            await new Promise((resolve) => setTimeout(resolve, 200));
            assert.deepEqual(calls, [["prowess", dice.prowess]]);
          } finally {
            actor.rollAttributePopup = original;
            await sheet.close();
          }
        });

        it("Healing header opens the simple roll popup", async function () {
          this.timeout(10000);
          requireSystemActive();
          const crew = tracker.track(
            await Actor.create({ name: "Quench Healing Crew", type: "crew", system: { tier: 3 } }),
          );
          const actor = tracker.track(
            await Actor.create({
              name: "Quench Healing Roll PC",
              type: "character",
              system: { crew: [{ id: crew.id, name: crew.name }] },
            }),
          );
          const sheet = actor.sheet;
          await sheet.render(true);
          try {
            const link = sheet.element.querySelector(
              '.character-harm [data-action="bid.rollQuickPopup"]',
            );
            assert.isOk(link, "Healing header should be a roll link");
            link.click();
            const dialogEl = await waitForOpenDialog();
            assert.isOk(dialogEl, "the Simple Roll dialog should open");
            assert.include(dialogEl.textContent, "Simple Roll");
            assert.isTrue(
              dialogEl.querySelector('input[name="rollSelection"][value="healing"]')?.checked,
              "Healing radio should be preselected",
            );
            assert.equal(
              dialogEl.querySelector('input[name="qty"]')?.value,
              "3",
              "Dice pool should default to the crew tier",
            );
            dialogEl.querySelector('button[data-action="cancel"]')?.click();
            await new Promise((resolve) => setTimeout(resolve, 200));
          } finally {
            await sheet.close();
          }
        });
      });
    },
    { displayName: "Actor sheet catalogs (Special Abilities, Loadout)" },
  );
}
