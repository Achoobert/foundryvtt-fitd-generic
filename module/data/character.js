import { ATTRIBUTES } from "./attributes.js";

const { fields } = foundry.data;

/**
 * Base carrying capacity per declared load tier. These are the maximums the old
 * index-based lookup table produced, kept the same so existing characters do not
 * shift. Deep Cuts replaces Light/Normal/Heavy with Discreet/Conspicuous (see the
 * "DeepCutLoad" setting in module/settings.js).
 */
const BASE_MAX_LOAD = {
  "BITD.Light": 3,
  "BITD.Normal": 5,
  "BITD.Heavy": 6,
  "BITD.Discreet": 4,
  "BITD.Conspicuous": 6,
};

/** Which tiers the dropdown offers in each mode -- mirrors load_levels in blades-actor-sheet.js. */
const LOAD_TIERS = {
  base: ["BITD.Light", "BITD.Normal", "BITD.Heavy"],
  deepCut: ["BITD.Discreet", "BITD.Conspicuous"],
};

function deepCutLoad() {
  try {
    return Boolean(game.settings?.get("blades68", "DeepCutLoad"));
  } catch (err) {
    return false;
  }
}

export class CharacterData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    const str = (initial = "") => new fields.StringField({ required: true, blank: true, initial });
    const bool = (initial = false) => new fields.BooleanField({ required: true, initial });
    const num = (initial = 0) => new fields.NumberField({ required: true, initial, integer: true });
    const numArray = (initial = [0]) =>
      new fields.ArrayField(new fields.NumberField({ required: true, initial: 0, integer: true }), {
        required: true,
        initial,
      });

    const cohortStatus = () => ({
      weak: bool(),
      impaired: bool(),
      broken: bool(),
    });

    return {
      alias: str(),
      pronouns: str(),
      look: str(),
      heritage: str(),
      background: str(),
      "background-details": str(),
      vice: str(),
      "vice-purveyor": str(),
      playbook: str(),
      description: str(),

      crew: new fields.ArrayField(new fields.ObjectField(), { required: true, initial: [] }),

      edge: new fields.SchemaField({
        value: num(0),
        max: num(1),
      }),

      acquaintances: new fields.ArrayField(new fields.ObjectField(), {
        required: true,
        initial: [],
      }),
      acquaintances_label: str("BITD.Acquaintances"),

      stress: new fields.SchemaField({
        value: numArray([0]),
        max: num(9),
        max_default: num(9),
        name: str("BITD.Stress"),
        name_default: str("BITD.Stress"),
      }),
      trauma: new fields.SchemaField({
        max: num(4),
        max_default: num(4),
        value: numArray([0]),
        name: str("BITD.Trauma"),
        name_default: str("BITD.Trauma"),
        options: new fields.ArrayField(new fields.StringField({ required: true, blank: true }), {
          required: true,
          initial: [
            "BITD.TraumaCold",
            "BITD.TraumaHaunted",
            "BITD.TraumaObsessed",
            "BITD.TraumaParanoid",
            "BITD.TraumaReckless",
            "BITD.TraumaSoft",
            "BITD.TraumaUnstable",
            "BITD.TraumaVicious",
          ],
        }),
        list: new fields.ArrayField(new fields.StringField({ required: true, blank: true }), {
          required: true,
          initial: [],
        }),
      }),

      "healing-clock": numArray([0]),
      healing_clock: new fields.SchemaField({
        value: numArray([0]),
        max: num(4),
        min: num(0),
      }),

      experience: numArray([0]),
      experience_max: num(8),
      experience_clues: new fields.ArrayField(
        new fields.StringField({ required: true, blank: true }),
        {
          required: true,
          initial: ["BITD.ClassExpClue3", "BITD.ClassExpClue2"],
        },
      ),
      exp_clock: new fields.SchemaField({
        value: num(0),
        number: num(0),
        size: num(6),
        color: str("black"),
      }),

      coins: numArray([0]),
      coins_stashed: numArray([0]),
      coins_max: new fields.SchemaField({
        hand: num(4),
        stash: num(40),
      }),

      special_abilities: new fields.ArrayField(new fields.ObjectField(), {
        required: true,
        initial: [],
      }),
      loadout: num(0),
      load_level: str(),
      selected_load_level: str(),
      base_max_load: num(0),
      coin_load: num(0),
      load_max: num(0),
      load_bonus: num(0),
      over_load: bool(),

      harm: new fields.SchemaField({
        light: new fields.SchemaField({ one: str(), two: str() }),
        medium: new fields.SchemaField({ one: str(), two: str() }),
        heavy: new fields.SchemaField({ one: str() }),
        deadly: new fields.SchemaField({ one: str() }),
      }),
      "armor-uses": new fields.SchemaField({
        armor: bool(false),
        heavy: bool(false),
        special: bool(false),
        special_2: bool(false),
      }),

      attributes: new fields.SchemaField(
        Object.fromEntries(
          Object.entries(ATTRIBUTES).map(([attribute, { label, skills }]) => [
            attribute,
            new fields.SchemaField({
              exp: num(0),
              exp_max: num(6),
              bonus: num(0),
              label: str(label),
              skills: new fields.SchemaField(
                Object.fromEntries(
                  Object.entries(skills).map(([skill, skillLabel]) => [
                    skill,
                    new fields.SchemaField({
                      label: str(skillLabel),
                      value: num(0),
                      max: num(3),
                      min: num(0),
                    }),
                  ]),
                ),
              ),
            }),
          ]),
        ),
      ),
    };
  }

  prepareDerivedData() {
    const actor = this.parent;

    this.coin_load = this._computeCoinLoad();
    this.loadout = this._computeLoadout();
    this.load_bonus = typeof actor?.getLoadBonus === "function" ? actor.getLoadBonus() : 0;
    this.load_level = this._resolveLoadLevel();
    this.base_max_load = BASE_MAX_LOAD[this.load_level] ?? 0;
    this.load_max = this.base_max_load + this.load_bonus;
    this.over_load = this.loadout > this.load_max;

    if (!actor) return;

    if (typeof actor.getComputedAttributes === "function") {
      this.attributes = actor.getComputedAttributes();
    }
    if (typeof actor.getMaxStress === "function") {
      this.stress.max = actor.getMaxStress();
    }
    if (typeof actor.getMaxTrauma === "function") {
      this.trauma.max = actor.getMaxTrauma();
    }
    if (typeof actor.getHealingMin === "function") {
      this.healing_clock.value = actor.getHealingMin();
    }
  }

  _computeLoadout() {
    const items = this.parent?.items;
    let loadout = this._computeCoinLoad();
    if (!items) return loadout;
    for (const i of items) {
      if (i.type !== "item") continue;
      const load = parseInt(i.system?.load) || 0;
      if (i.system?.equipped) loadout += load;
      if (i.system?.bonus_equipped) loadout += load;
    }
    return Math.max(0, loadout);
  }

  /**
   * Coin on your person is 1 load each. Only the Coin track counts -- Stash
   * (system.coins_stashed) is money at the lair and has no weight. system.coins
   * is an ArrayField driven by the `multiboxes` radio helper, so the marked
   * amount is the largest entry rather than a plain number. A checked
   * (equipped) item with system.no_coin_load (Unsafe Stash) drops coin load to
   * 0: the coin is hidden somewhere, not on your person.
   */
  _computeCoinLoad() {
    const items = this.parent?.items;
    const stashed = items?.some(
      (i) =>
        i.type === "item" &&
        i.system?.no_coin_load &&
        (i.system?.equipped || i.system?.bonus_equipped),
    );
    if (stashed) return 0;
    const coins = this.coins;
    const values = Array.isArray(coins) ? coins : [coins];
    let marked = 0;
    for (const value of values) {
      const n = parseInt(value);
      if (Number.isFinite(n) && n > marked) marked = n;
    }
    return Math.max(0, marked);
  }

  /**
   * The load tier is whatever the player picked in the dropdown -- it is never
   * inferred from how much is currently carried. Carrying past the tier's max
   * is allowed; the sheet flags it (system.over_load) instead of promoting the
   * tier. Falls back to the default tier for characters created before the
   * dropdown was wired up.
   */
  _resolveLoadLevel() {
    const tiers = deepCutLoad() ? LOAD_TIERS.deepCut : LOAD_TIERS.base;
    if (tiers.includes(this.selected_load_level)) return this.selected_load_level;
    return deepCutLoad() ? "BITD.Discreet" : "BITD.Normal";
  }
}
