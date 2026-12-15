/**
 * A simple and flexible system for world-building using an arbitrary collection of character and item attributes
 * Author: Atropos
 * Software License: GNU GPLv3
 */

// Import Modules
import {
  registerSystemSettings,
  applyTokenAutoRotateDefault,
  overrideTokenAutoRotateDefault,
  applySheetBackgroundColor,
} from "./settings.js";
import { registerXpTriggerHooks } from "./xp-triggers.js";
import { registerTokenActionHud } from "./token-action-hud.js";
import { preloadHandlebarsTemplates } from "./blades-templates.js";
import { bladesRoll, simpleRollPopup } from "./blades-roll.js";
import { BladesHelpers } from "./blades-helpers.js";
import { BladesActor } from "./blades-actor.js";
import { BladesItem } from "./blades-item.js";
import { BladesItemSheet } from "./blades-item-sheet.js";
import { BladesActorSheet } from "./blades-actor-sheet.js";
import { BladesActiveEffect } from "./blades-active-effect.js";
import { BladesCrewSheet } from "./blades-crew-sheet.js";
import { BladesClockSheet } from "./blades-clock-sheet.js";
import { BladesNPCSheet } from "./blades-npc-sheet.js";
import { BladesFactionSheet } from "./blades-faction-sheet.js";
import {
  getActorSheetClass,
  getItemSheetClass,
  registerActorSheet,
  unregisterActorSheet,
  registerItemSheet,
  unregisterItemSheet,
} from "./compat.js";
import { ClockData } from "./data/clock.js";
import { NPCData } from "./data/npc.js";
import { FactionData } from "./data/faction.js";
import { CrewData } from "./data/crew.js";
import { CharacterData } from "./data/character.js";
import { AbilityItemData } from "./data/items/ability.js";
import { ClassItemData } from "./data/items/class.js";
import { CohortItemData } from "./data/items/cohort.js";
import { CrewAbilityItemData } from "./data/items/crew_ability.js";
import { CrewTypeItemData } from "./data/items/crew_type.js";
import { CrewUpgradeItemData } from "./data/items/crew_upgrade.js";
import { FactionItemData } from "./data/items/faction.js";
import { HuntingGroundsItemData } from "./data/items/hunting_grounds.js";
import { ItemItemData } from "./data/items/item.js";
import { PrisonItemData } from "./data/items/prison.js";
import { SimpleItemData } from "./data/items/simple.js";

window.BladesHelpers = BladesHelpers;

/* -------------------------------------------- */
/*  Foundry VTT Initialization                  */
/* -------------------------------------------- */
Hooks.once("init", async function () {
  console.log(`Initializing Forged in the Dark (Generic) System`);

  game.blades = {
    dice: bladesRoll,
    roller: simpleRollPopup,
  };
  game.system.bladesClocks = {
    sizes: [4, 6, 8, 10, 12],
  };

  game.system.traumas = [
    "cold",
    "haunted",
    "obsessed",
    "paranoid",
    "reckless",
    "soft",
    "unstable",
    "vicious",
  ];

  CONFIG.Item.documentClass = BladesItem;
  CONFIG.Actor.documentClass = BladesActor;
  CONFIG.ActiveEffect.documentClass = BladesActiveEffect;

  CONFIG.Actor.dataModels = {
    "🕛 clock": ClockData,
    npc: NPCData,
    factions: FactionData,
    crew: CrewData,
    character: CharacterData,
  };

  CONFIG.Item.dataModels = {
    faction: FactionItemData,
    item: ItemItemData,
    class: ClassItemData,
    ability: AbilityItemData,
    heritage: SimpleItemData,
    background: SimpleItemData,
    vice: SimpleItemData,
    hunting_grounds: HuntingGroundsItemData,
    crew_upgrade: CrewUpgradeItemData,
    cohort: CohortItemData,
    crew_type: CrewTypeItemData,
    crew_reputation: SimpleItemData,
    crew_ability: CrewAbilityItemData,
    prison: PrisonItemData,
  };

  // Register System Settings
  registerSystemSettings();
  applySheetBackgroundColor();

  // Optional: Token Action HUD Core integration (no-op without the module)
  registerTokenActionHud();

  if (game.settings.get("fitd-generic", "PublicClocks")) {
    Hooks.on("preCreateActor", (actor, createData, options, userId) => {
      if (actor.type === "\uD83D\uDD5B clock") {
        actor.updateSource({
          "ownership.default": CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER,
        });
      }
    });
  }

  // Is the value Turf side.
  Handlebars.registerHelper("is_turf_side", function (value, options) {
    if (["left", "right", "top", "bottom"].includes(value)) {
      return options.fn(this);
    } else {
      return options.inverse(this);
    }
  });

  const BASE_TURF_NAMES = ["base", "lair", "prison", "bitd.base", "bitd.lair", "bitd.prison"];
  Handlebars.registerHelper("is_base_turf", (name) => {
    return BASE_TURF_NAMES.includes(
      String(name ?? "")
        .trim()
        .toLowerCase(),
    );
  });

  // Multiboxes.
  Handlebars.registerHelper("multiboxes", function (selected, options) {
    let html = options.fn(this);

    // Fix for single non-array values.
    if (!Array.isArray(selected)) {
      selected = [selected];
    }

    if (typeof selected !== "undefined") {
      selected.forEach((selected_value) => {
        if (selected_value !== false) {
          let escapedValue = RegExp.escape(Handlebars.escapeExpression(selected_value));
          let rgx = new RegExp(' value=\"' + escapedValue + '\"');
          let oldHtml = html;
          html = html.replace(rgx, "$& checked");
          while (oldHtml === html && escapedValue >= 0) {
            escapedValue--;
            rgx = new RegExp(' value=\"' + escapedValue + '\"');
            html = html.replace(rgx, "$& checked");
          }
        }
      });
    }
    return html;
  });

  // Trauma Counter
  Handlebars.registerHelper("traumacounter", function (selected, options) {
    let html = options.fn(this);

    var count = 0;
    for (const trauma in selected) {
      if (selected[trauma] === true) {
        count++;
      }
    }

    //if (count > 4) count = 4;

    const rgx = new RegExp(' value=\"' + count + '\"');
    return html.replace(rgx, "$& checked");
  });

  // NotEquals handlebar.
  Handlebars.registerHelper("noteq", (a, b, options) => {
    return a !== b ? options.fn(this) : "";
  });

  //Less than comparison
  Handlebars.registerHelper("lteq", (a, b) => {
    return a <= b;
  });

  //Greater than comparison
  Handlebars.registerHelper("gteq", (a, b) => {
    return a >= b;
  });

  Handlebars.registerHelper("oneless", (a) => {
    return a - 1;
  });

  // True if a value is in an array (used by the turf header option pickers).
  Handlebars.registerHelper("includes", (arr, value) => {
    return Array.isArray(arr) && arr.includes(value);
  });

  // True if the actor owns at least one item of the given type (used to hide trait labels).
  Handlebars.registerHelper("hasItemType", (items, type) => {
    return (items || []).some((i) => i?.type === type);
  });

  //Reputation and Turf Bar on Crew Sheet
  Handlebars.registerHelper("repturf", (_id, turfs_amount, max_rep, options) => {
    let html = options.fn(this);
    var turfs_amount_int = parseInt(turfs_amount) || 0;
    for (let i = 1; i <= max_rep; i++) {
      const claimedClass = i > max_rep - turfs_amount_int ? " turf-claimed" : "";
      html += `<input type="radio" id="crew-${_id}-reputation-${i}" name="system.reputation" value="${i}" dtype="Radio"><label class="radio-toggle${claimedClass}" for="crew-${_id}-reputation-${i}"></label>`;
    }

    return html;
  });

  // Enrich the HTML replace /n with <br>
  Handlebars.registerHelper("html", (options) => {
    let text = options.hash["text"].replace(/\n/g, "<br />");

    return new Handlebars.SafeString(text);
  });

  // times_from_1 left as legacy code to not break Alternate Sheets compatibility
  Handlebars.registerHelper("times_from_1", function (n, block) {
    var accum = "";
    for (var i = 1; i <= n; ++i) {
      accum += block.fn(i);
    }
    return accum;
  });

  // times_from_0 left as legacy code to not break Alternate Sheets compatibility
  Handlebars.registerHelper("times_from_0", function (n, block) {
    var accum = "";
    for (var i = 0; i <= n; ++i) {
      accum += block.fn(i);
    }
    return accum;
  });

  Handlebars.registerHelper("times_from", function (start, n, block) {
    let accum = "";
    for (let i = start; i <= n; ++i) {
      accum += block.fn(i);
    }
    return accum;
  });

  // Concat helper
  // https://gist.github.com/adg29/f312d6fab93652944a8a1026142491b1
  // Usage: (concat 'first 'second')
  Handlebars.registerHelper("concat", function () {
    var outStr = "";
    for (var arg in arguments) {
      if (typeof arguments[arg] != "object") {
        outStr += arguments[arg];
      }
    }
    return outStr;
  });

  /**
   * @inheritDoc
   * Takes label from Selected option instead of just plain value.
   */

  Handlebars.registerHelper("selectOptionsWithLabel", function (choices, options) {
    const localize = options.hash["localize"] ?? false;
    let selected = options.hash["selected"] ?? null;
    let blank = options.hash["blank"] || null;
    selected = selected instanceof Array ? selected.map(String) : [String(selected)];

    // Create an option
    const option = (key, object) => {
      if (localize) object.label = game.i18n.localize(object.label);
      let isSelected = selected.includes(key);
      html += `<option value="${key}" ${isSelected ? "selected" : ""}>${object.label}</option>`;
    };

    // Create the options
    let html = "";
    if (blank) option("", blank);
    Object.entries(choices).forEach((e) => option(...e));

    return new Handlebars.SafeString(html);
  });

  /**
   * Create appropriate Blades clock
   */
  // Shared markup for both clock helpers so the two cannot drift apart.
  // Both emit `data-action="bid.radioToggle"` so the AppV2 sheets pick the
  // clicks up and cycle/decrement the value.
  const renderBladesClock = function ({
    parameter_name,
    type,
    color,
    current_value,
    uniq_id,
    zeroLabel,
  }) {
    let html = "";

    if (current_value === null || current_value === "null") {
      current_value = 0;
    }

    if (parseInt(current_value) > parseInt(type)) {
      current_value = type;
    }

    if (zeroLabel) {
      html += `<label class="clock-zero-label" for="clock-0-${uniq_id}}"><i class="fab fa-creative-commons-zero nullifier"></i></label>`;
    }
    html += `<div id="blades-clock-${uniq_id}" class="blades-clock clock-${type} clock-${type}-${current_value}" style="background-image:url('${BladesHelpers.clockImageUrl(type, current_value, color)}');">`;

    let zero_checked = parseInt(current_value) === 0 ? "checked" : "";
    html += `<input type="radio" value="0" id="clock-0-${uniq_id}}" data-dType="String" name="${parameter_name}" ${zero_checked}>`;

    for (let i = 1; i <= parseInt(type); i++) {
      let checked = parseInt(current_value) === i ? "checked" : "";
      html += `
        <input type="radio" value="${i}" id="clock-${i}-${uniq_id}" data-dType="String" name="${parameter_name}" ${checked}>
        <label class="radio-toggle" data-action="bid.radioToggle" for="clock-${i}-${uniq_id}"></label>
      `;
    }

    html += `</div>`;
    return html;
  };

  Handlebars.registerHelper(
    "blades-clock-color",
    function (parameter_name, type, color, current_value, uniq_id) {
      return renderBladesClock({
        parameter_name,
        type,
        color: color === undefined ? BladesHelpers.sheetClockColor() : color,
        current_value,
        uniq_id,
        zeroLabel: true,
      });
    },
  );
  // Clocks embedded in sheets; color comes from the ClockColor world setting
  Handlebars.registerHelper(
    "blades-clock",
    function (parameter_name, type, current_value, uniq_id) {
      return renderBladesClock({
        parameter_name,
        type,
        color: BladesHelpers.sheetClockColor(),
        current_value,
        uniq_id,
        zeroLabel: false,
      });
    },
  );

  Handlebars.registerHelper("pc", function (string) {
    return BladesHelpers.getProperCase(string);
  });

  Handlebars.registerHelper("getSetting", function (string) {
    return game.settings.get("fitd-generic", string);
  });
});

/**
 * core.tokenAutoRotate isn't registered yet during "init" (Foundry registers it right
 * after firing that hook), so the default-value override has to happen on "setup".
 */
Hooks.once("setup", function () {
  overrideTokenAutoRotateDefault();
});

/**
 * Once the entire VTT framework is initialized, register sheets. Sheet
 * registration is delayed until the ready hook so the DocumentSheetConfig
 * API and the new foundry.documents collections are guaranteed to exist on V13+ while still
 * allowing the compatibility helpers to fall back on older cores.
 */
Hooks.once("ready", async function () {
  const actorSheetClass = getActorSheetClass();
  const itemSheetClass = getItemSheetClass();

  unregisterActorSheet("core", actorSheetClass);
  registerActorSheet("blades", BladesActorSheet, {
    types: ["character"],
    makeDefault: true,
  });
  registerActorSheet("blades", BladesCrewSheet, {
    types: ["crew"],
    makeDefault: true,
  });
  registerActorSheet("blades", BladesFactionSheet, {
    types: ["factions"],
    makeDefault: true,
  });
  registerActorSheet("blades", BladesClockSheet, {
    types: ["\uD83D\uDD5B clock"],
    makeDefault: true,
  });
  registerActorSheet("blades", BladesNPCSheet, {
    types: ["npc"],
    makeDefault: true,
  });
  unregisterItemSheet("core", itemSheetClass);
  registerItemSheet("blades", BladesItemSheet, { makeDefault: true });

  for (const crewActor of game.actors) {
    if (crewActor.type !== "crew") continue;
    for (const item of crewActor.items) {
      await syncCrewUpgradeEffectGate(item);
    }
  }

  // Class items embedded before a class gained new effects (for example a new
  // stress box effect) keep their old copy; fill in what's missing.
  if (game.user.isActiveGM) {
    const characters = game.actors.filter(
      (a) => a.type === "character" && a.items.some((i) => i.type === "class"),
    );
    if (characters.length) {
      const classes = await BladesHelpers.loadCompendiumClasses();
      for (const actor of characters) {
        await BladesHelpers.syncClassEffectsFromCompendium(actor, classes);
      }
    }
  }

  await preloadHandlebarsTemplates();
  await applyTokenAutoRotateDefault();
  registerXpTriggerHooks();
});

/*
 * Hooks
 */

/**
 * Crew upgrades/abilities grant their bonuses (Mastery, extra Keys, extra stress/trauma) by
 * writing to the crew's own `system.scoundrel.*` via transferred Active Effects. Linked
 * characters read those values off the crew while rendering, so a change on the crew side has
 * to refresh any open character sheet that points at it.
 */
function rerenderLinkedCharacterSheets(crew) {
  if (crew?.type !== "crew") return;
  for (const actor of game.actors) {
    if (actor.type !== "character") continue;
    if (actor.system?.crew?.[0]?.id !== crew.id) continue;
    actor.reset();
    if (actor.sheet?.rendered) actor.sheet.render(false);
  }
}

/** Walk up from an embedded document to the Actor that owns it, if any. */
function ownerActorOf(doc) {
  let parent = doc?.parent;
  while (parent && parent.documentName !== "Actor") parent = parent.parent;
  return parent ?? null;
}

async function syncCrewUpgradeEffectGate(item) {
  if (item?.type !== "crew_upgrade" && item?.type !== "crew_ability") return;
  const price = Number(item.system?.price) || 0;
  const unlocked = Number(item.system?.unlocked) || 0;
  const shouldApply = price <= 0 || unlocked >= price;
  const toToggle = item.effects.filter((effect) => effect.disabled === shouldApply);
  if (!toToggle.length) return;
  await item.updateEmbeddedDocuments(
    "ActiveEffect",
    toToggle.map((effect) => ({ _id: effect.id, disabled: !shouldApply })),
  );
}

Hooks.on("updateActor", (actor) => rerenderLinkedCharacterSheets(actor));
for (const hook of ["createItem", "updateItem", "deleteItem"]) {
  Hooks.on(hook, (item) => rerenderLinkedCharacterSheets(ownerActorOf(item)));
}
for (const hook of ["createActiveEffect", "updateActiveEffect", "deleteActiveEffect"]) {
  Hooks.on(hook, (effect) => rerenderLinkedCharacterSheets(ownerActorOf(effect)));
}

Hooks.on("createItem", (item) => syncCrewUpgradeEffectGate(item));
Hooks.on("updateItem", (item, changes) => {
  if (
    foundry.utils.hasProperty(changes, "system.unlocked") ||
    foundry.utils.hasProperty(changes, "system.price")
  ) {
    syncCrewUpgradeEffectGate(item);
  }
});

Hooks.on("getSceneControlButtons", (controls) => {
  controls.tokens.tools.DiceRoller = {
    name: "DiceRoller",
    title: "BITD.DiceRoller",
    icon: "fas fa-dice",
    onChange: (event, active) => {
      simpleRollPopup();
    },
    button: true,
  };
});
