/* global game, Actor */
import { createdDocsTracker, requireSystemActive, SYSTEM_ID } from "../helpers.js";
import {
  SHEET_THEME_SETTINGS,
  SheetThemeConfig,
} from "/systems/fitd-generic/module/apps/sheet-theme-config.js";

const rootVar = (name) => document.documentElement.style.getPropertyValue(name).trim();

export default function register(quench) {
  quench.registerBatch(
    "fitd-generic.sheet-theme",
    (context) => {
      const { describe, it, assert, before, after } = context;
      const tracker = createdDocsTracker();
      const saved = {};

      before(async () => {
        requireSystemActive();
        for (const key of SHEET_THEME_SETTINGS) saved[key] = game.settings.get(SYSTEM_ID, key);
      });

      after(async () => {
        for (const [key, value] of Object.entries(saved)) {
          await game.settings.set(SYSTEM_ID, key, value);
        }
        await tracker.cleanup();
      });

      describe("menu", function () {
        it("moves every theme setting out of the plain settings list", function () {
          for (const key of SHEET_THEME_SETTINGS) {
            const setting = game.settings.settings.get(`${SYSTEM_ID}.${key}`);
            assert.isOk(setting, `${key} registered`);
            assert.isFalse(setting.config, `${key} hidden from the settings list`);
            assert.equal(setting.scope, "world");
          }
        });

        it("registers a GM-only menu whose window shows every setting", async function () {
          const menu = game.settings.menus.get(`${SYSTEM_ID}.sheetThemeMenu`);
          assert.isOk(menu, "menu registered");
          assert.isTrue(menu.restricted);
          const app = new SheetThemeConfig();
          await app.render(true);
          try {
            for (const key of SHEET_THEME_SETTINGS) {
              assert.isOk(app.element.querySelector(`[name="${key}"]`), `${key} field`);
            }
          } finally {
            await app.close();
          }
        });

        it("hides the custom icon pickers until Custom is picked", async function () {
          await game.settings.set(SYSTEM_ID, "PipIconStyle", "pill");
          const app = new SheetThemeConfig();
          await app.render(true);
          try {
            const group = app.element.querySelector('[data-custom-for="PipIconStyle"]');
            assert.isTrue(group.classList.contains("hidden"));
            const select = app.element.querySelector('[name="PipIconStyle"]');
            select.value = "custom";
            select.dispatchEvent(new Event("change"));
            assert.isFalse(group.classList.contains("hidden"));
          } finally {
            await app.close();
          }
        });
      });

      describe("applying to the page", function () {
        it("sets and clears the highlight and text colors", async function () {
          await game.settings.set(SYSTEM_ID, "HighlightColor", "#00ff00");
          await game.settings.set(SYSTEM_ID, "TextColor", "#112233");
          assert.equal(rootVar("--fitd-highlight"), "#00ff00");
          assert.equal(rootVar("--fitd-text"), "#112233");
          await game.settings.set(SYSTEM_ID, "HighlightColor", null);
          await game.settings.set(SYSTEM_ID, "TextColor", null);
          assert.equal(rootVar("--fitd-highlight"), "");
          assert.equal(rootVar("--fitd-text"), "");
        });

        it("uses a custom coin icon only when Coin Icon is Custom", async function () {
          await game.settings.set(SYSTEM_ID, "CoinIconCustom", "icons/svg/coins.svg");
          await game.settings.set(SYSTEM_ID, "CoinIconStyle", "bar");
          assert.include(rootVar("--fitd-coin-icon"), "gold-bar.svg");
          await game.settings.set(SYSTEM_ID, "CoinIconStyle", "custom");
          assert.include(rootVar("--fitd-coin-icon"), "icons/svg/coins.svg");
        });

        it("puts the custom pip class on sheets and the icon on the page", async function () {
          await game.settings.set(SYSTEM_ID, "PipIconCustom", "icons/svg/skull.svg");
          await game.settings.set(SYSTEM_ID, "PipIconStyle", "custom");
          assert.include(rootVar("--fitd-custom-pip-icon"), "icons/svg/skull.svg");
          const actor = tracker.track(
            await Actor.create({ name: "Quench Theme PC", type: "character" }),
          );
          await actor.sheet.render(true);
          try {
            const el = actor.sheet.element[0] ?? actor.sheet.element;
            assert.isTrue(el.classList.contains("custom-icons"));
            assert.isFalse(el.classList.contains("sharp-icons"));
          } finally {
            await actor.sheet.close();
          }
          await game.settings.set(SYSTEM_ID, "PipIconStyle", "pill");
          assert.equal(rootVar("--fitd-custom-pip-icon"), "", "cleared when not Custom");
        });
      });
    },
    { displayName: "fitd-generic: sheet theme" },
  );
}
