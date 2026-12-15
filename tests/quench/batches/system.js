import { requireSystemActive } from "../helpers.js";

export default function register(quench) {
  quench.registerBatch(
    "fitd-generic.system",
    (context) => {
      const { describe, it, assert } = context;

      describe("FitD Generic system config", function () {
        it("is the active system", function () {
          const system = requireSystemActive();
          assert.equal(system.id, "fitd-generic");
        });

        it("exposes the dice API on game.blades", function () {
          requireSystemActive();
          assert.isFunction(game.blades?.dice, "game.blades.dice");
          assert.isFunction(game.blades?.roller, "game.blades.roller");
        });

        it("registers the standard clock sizes", function () {
          requireSystemActive();
          assert.deepEqual(game.system.bladesClocks?.sizes, [4, 6, 8, 10, 12]);
        });

        it("registers the 8 core trauma types", function () {
          requireSystemActive();
          assert.lengthOf(game.system.traumas, 8);
        });

        it("disables Foundry automatic token rotation by default", function () {
          requireSystemActive();
          const setting = game.settings.settings.get("core.tokenAutoRotate");
          if (!setting) this.skip();
          assert.equal(setting.default, false);
          assert.equal(game.settings.get("core", "tokenAutoRotate"), false);
        });
      });
    },
    { displayName: "System config" },
  );
}
