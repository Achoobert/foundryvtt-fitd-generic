import { generateRandomId } from "./compat.js";
import { openFormDialog } from "./lib/dialog-compat.js";
import { getAttributes } from "./data/attributes.js";

export class BladesHelpers {
  /**
   * Identifies duplicate items by type and returns a array of item ids to remove
   *
   * @param {Object} item_data
   * @param {Document} actor
   * @returns {Array}
   *
   */
  static removeDuplicatedItemType(item_data, actor) {
    let dupe_list = [];
    let distinct_types = [
      "crew_type",
      "crew_reputation",
      "class",
      "vice",
      "background",
      "heritage",
      "prison",
    ];
    let allowed_types = ["item"];
    let should_be_distinct = distinct_types.includes(item_data.type);
    // If the Item has the exact same name - remove it from list.
    // Remove Duplicate items from the array.
    actor.items.forEach((i) => {
      let has_double = item_data.type === i.type;
      const same_name = i.name === item_data.name;
      if (
        (same_name || (should_be_distinct && has_double)) &&
        !allowed_types.includes(item_data.type) &&
        item_data._id !== i.id
      ) {
        dupe_list.push(i.id);
      }
    });

    return dupe_list;
  }

  /**
   * Get a nested dynamic attribute.
   * @param {Object} obj
   * @param {string} property
   */
  static getNestedProperty(obj, property) {
    return property.split(".").reduce((r, e) => {
      return r[e];
    }, obj);
  }

  /**
   * Add item functionality
   */
  static _addOwnedItem(event, actor) {
    event.preventDefault();
    const a = event.currentTarget;
    const item_type = a.dataset.itemType;

    let data = {
      name: generateRandomId(),
      type: item_type,
    };
    return actor.createEmbeddedDocuments("Item", [data]);
  }

  /**
   * Every compendium document of a given type, from any pack the world can see
   * (this system's own packs and any content module). Uses the pack index to
   * skip packs that hold nothing of that type before loading documents.
   */
  static async getCompendiumDocumentsByType(item_type) {
    const documentName = item_type === "npc" ? "Actor" : "Item";
    const results = [];
    for (const pack of game.packs) {
      if (pack.documentName !== documentName) continue;
      const index = await pack.getIndex({ fields: ["type"] });
      const ids = index.filter((e) => e.type === item_type).map((e) => e._id);
      if (!ids.length) continue;
      const docs = await pack.getDocuments({ _id__in: ids });
      results.push(...docs);
    }
    return results;
  }

  static async getAllItemsByType(item_type) {
    let list_of_items = [];
    let world_items = [];
    let compendium_items = [];

    if (item_type === "npc" || item_type === "crew") {
      world_items = game.actors
        .filter((e) => e.type === item_type)
        .map((e) => {
          return e;
        });
    } else {
      world_items = game.items
        .filter((e) => e.type === item_type)
        .map((e) => {
          return e;
        });
    }

    if (item_type != "crew") {
      compendium_items = await this.getCompendiumDocumentsByType(item_type);
      list_of_items = world_items.concat(compendium_items);
    } else {
      list_of_items = world_items;
    }

    list_of_items.sort(function (a, b) {
      let nameA = a.name.toUpperCase();
      let nameB = b.name.toUpperCase();
      return nameA.localeCompare(nameB);
    });
    return list_of_items;
  }

  /* -------------------------------------------- */

  /**
   * Returns the label for attribute.
   *
   * @param {string} attribute_name
   * @returns {string}
   */
  static getAttributeLabel(attribute_name) {
    let attribute_labels = {};

    for (const [att_name, attribute] of Object.entries(getAttributes())) {
      attribute_labels[att_name] = attribute.label;
      for (const [skill_name, skill_label] of Object.entries(attribute.skills)) {
        attribute_labels[skill_name] = skill_label;
      }
    }

    return attribute_labels[attribute_name];
  }

  /**
   * Returns the label for roll type.
   *
   * @param {string} roll_name
   * @returns {string}
   */
  static getRollLabel(roll_name) {
    for (const [att_name, attribute] of Object.entries(getAttributes())) {
      if (att_name == roll_name) {
        return attribute.label;
      }
      for (const [skill_name, skill_label] of Object.entries(attribute.skills)) {
        if (skill_name == roll_name) {
          return skill_label;
        }
      }
    }

    return roll_name;
  }

  /**
   * Returns true if the attribute is an action
   *
   * @param {string} attribute_name
   * @returns {Boolean}
   */
  static isAttributeAction(attribute_name) {
    for (const attribute of Object.values(getAttributes())) {
      if (attribute_name in attribute.skills) {
        return true;
      }
    }

    return false;
  }

  /**
   * Returns true if the attribute is an attribute
   *
   * @param {string} attribute_name
   * @returns {Boolean}
   */
  static isAttributeAttribute(attribute_name) {
    return attribute_name in getAttributes();
  }

  /**
   * Transient reminder that the player owes themselves an xp mark.
   */
  static notifyXpReminder() {
    ui.notifications?.info?.(game.i18n.localize("BITD.XpReminder"));
  }

  static getProperCase(name) {
    return name.charAt(0).toUpperCase() + name.substr(1).toLowerCase();
  }

  /**
   * Color used by clocks that are embedded in a sheet (healing, memories,
   * faction goals). "auto" means red.
   */
  static sheetClockColor() {
    try {
      const setting = game.settings.get("fitd-generic", "ClockColor");
      if (setting && setting !== "auto") return setting;
    } catch (e) {
      // settings not registered yet
    }
    return "red";
  }

  /** Clock face URL from the SVG themes. */
  static clockImageUrl(type, value, color = "black") {
    const size = String(type);
    const tick = String(value ?? 0);
    const themeColor = color || "black";
    return `systems/fitd-generic/themes/${themeColor}/${size}clock_${tick}.svg`;
  }

  /**
   * Creates options for faction clocks.
   *
   * @param {int[]} sizes
   *  array of possible clock sizes
   * @param {int} default_size
   *  default clock size
   * @param {int} current_size
   *  current clock size
   * @returns {string}
   *  html-formatted option string
   */
  static createListOfClockSizes(sizes, default_size, current_size) {
    let text = ``;

    sizes.forEach((size) => {
      text += `<option value="${size}"`;
      if (!current_size && size === default_size) {
        text += ` selected`;
      } else if (size === current_size) {
        text += ` selected`;
      }

      text += `>${size}</option>`;
    });

    return text;
  }

  // adds an NPC to the character as an acquaintance of neutral standing
  static async addAcquaintance(actor, acq) {
    let current_acquaintances = actor.system.acquaintances;
    let acquaintance = {
      id: acq.id,
      name: acq.name,
      description_short: acq.system.description_short,
      standing: "neutral",
    };
    let unique_id = !current_acquaintances.some((oldAcq) => {
      return oldAcq.id == acq.id;
    });
    if (unique_id) {
      await actor.update({
        system: { acquaintances: current_acquaintances.concat([acquaintance]) },
      });
    } else {
      ui.notifications.info(game.i18n.localize("BITD.log.info.SameNPC"));
    }
  }

  static async removeAcquaintance(actor, acqId) {
    let current_acquaintances = actor.system.acquaintances;
    let updated_acquaintances = current_acquaintances.filter(
      (acq) => acq._id !== acqId && acq.id !== acqId,
    );
    await actor.update({ system: { acquaintances: updated_acquaintances } });
  }

  static async importAcquaintance(actor, acqId) {
    //try to import from a compendium
    try {
      let pack = null;
      for (const p of game.packs) {
        if (p.documentName !== "Actor") continue;
        if ((await p.getIndex()).has(acqId)) {
          pack = p;
          break;
        }
      }
      let new_actor = await game.actors.importFromCompendium(pack, acqId);
      //get the UUID of newly created actor
      let new_id = new_actor.id;
      console.log(new_id);
      //get array index of Acquaintance being updated
      let old_index = await actor.system.acquaintances.findIndex((e) => e.id == acqId);
      // update Acquaintance on actor with new UUID
      let updated_acquaintances = actor.system.acquaintances;
      updated_acquaintances[old_index].id = new_id;
      await actor.update({ system: { acquaintances: updated_acquaintances } });
      await new_actor.sheet.render(true);
    } catch (error) {
      ui.notifications.warn(game.i18n.localize("BITD.log.warn.NoNPC"));
      console.error(error);
    }
  }

  static async addCustomContact(actor) {
    const dialogContent = `
    <form>
      <div class="form-group">
        <label>Name:</label>
        <input type="text" name="name" required />
      </div>
      <div class="form-group">
        <label>Description:</label>
        <input type="text" name="description_short" />
      </div>
      <div class="form-group">
        <label>Standing:</label>
        <select name="standing">
          <option value="neutral">Neutral</option>
          <option value="friend">Friend</option>
          <option value="rival">Rival</option>
        </select>
      </div>
    </form>
  `;

    const result = await openFormDialog({
      title: "Add Custom Contact",
      content: dialogContent,
      okLabel: "Add Contact",
      cancelLabel: "Cancel",
      defaultButton: "ok",
    });

    if (!result) {
      return false;
    }

    const name = String(result.name ?? "").trim();
    if (!name) {
      ui.notifications?.warn?.("Name is required for a custom contact.");
      return false;
    }

    const newContact = {
      id: generateRandomId(),
      name,
      description_short: String(result.description_short ?? ""),
      standing: result.standing ?? "neutral",
    };

    const acquaintances = actor.system.acquaintances || [];
    acquaintances.push(newContact);
    await actor.update({ "system.acquaintances": acquaintances });
    return true;
  }

  static async getSourcedItemsByType(item_type) {
    const limited_items = await this.getAllItemsByType(item_type);
    return limited_items;
  }

  static async getItemByType(item_type, item_id) {
    let game_items = await this.getAllItemsByType(item_type);
    let item = game_items.find((item) => item.id === item_id);
    return item;
  }

  static async getPlaybookAcquaintances(actor_type, selected_playbook) {
    let all_acquaintances = await this.getSourcedItemsByType("npc");
    let playbook_acquaintances = [];
    if (actor_type == "character") {
      playbook_acquaintances = all_acquaintances.filter(
        (i) => i.system.associated_class === selected_playbook,
      );
    } else if (actor_type == "crew") {
      playbook_acquaintances = all_acquaintances.filter(
        (i) => i.system.associated_crew_type === selected_playbook,
      );
    }
    return playbook_acquaintances;
  }

  static async import_pb_contacts(actor, playbook) {
    const pb_type = await actor.type;
    const pb_actor = await this.getPlaybookAcquaintances(pb_type, playbook);
    const LM = pb_actor.length;
    let i = 0;
    while (i < LM) {
      const new_acq = pb_actor[i];
      await this.addAcquaintance(actor, new_acq);
      i++;
    }
  }

  /** Every class item from any compendium, used to backfill class effects. */
  static async loadCompendiumClasses() {
    return this.getCompendiumDocumentsByType("class");
  }

  /**
   * Add any active effects the compendium class has that the actor's embedded
   * class item is missing (e.g. a class embedded before an effect was
   * added to it). Existing effects are never changed or removed.
   * @returns {Promise<number>} how many effects were added
   */
  static async syncClassEffectsFromCompendium(actor, compendiumClasses = null) {
    if (actor?.type !== "character") return 0;
    const owned = actor.items.filter((i) => i.type === "class");
    if (!owned.length) return 0;
    compendiumClasses ??= await this.loadCompendiumClasses();

    let added = 0;
    for (const item of owned) {
      const sourceUuid = item._stats?.compendiumSource;
      const source =
        (sourceUuid && compendiumClasses.find((c) => c.uuid === sourceUuid)) ||
        compendiumClasses.find((c) => c.name === item.name);
      if (!source) continue;
      const missing = source.effects
        .filter((effect) => !item.effects.has(effect.id))
        .map((effect) => effect.toObject());
      if (!missing.length) continue;
      await item.createEmbeddedDocuments("ActiveEffect", missing, { keepId: true });
      added += missing.length;
    }
    return added;
  }

  static async addCrew(actor, dropped_crew) {
    let current_crew = actor.system.crew;
    let new_crew = {
      id: dropped_crew.id,
      name: dropped_crew.name,
      description: dropped_crew.system.description,
      img: dropped_crew.img,
    };

    let unique_id = !current_crew.some((oldAcq) => {
      return oldAcq.id == dropped_crew.id;
    });

    if (unique_id) {
      actor.update({ system: { crew: [new_crew] } });
    } else {
      ui.notifications.info(game.i18n.localize("BITD.log.info.SameCrew"));
    }
  }

  static async removeCrew(actor, crewId) {
    let current_crew = actor.system.crew;
    let updated_crew = current_crew.filter((acq) => acq._id !== crewId && acq.id !== crewId);
    await actor.update({ system: { crew: updated_crew } });
  }

  /**
   * Groups items by their system.class property.
   * Items without a class are grouped under "General".
   *
   * @param {Array} item_list - Array of item objects
   * @returns {Object} Object with class names as keys and arrays of items as values
   */
  static groupItemsByClass(item_list) {
    let grouped_items = {};
    let generics = [];

    const addToGroup = (key, item) => {
      if (!(key in grouped_items) || !Array.isArray(grouped_items[key])) {
        grouped_items[key] = [];
      }
      grouped_items[key].push(item);
    };

    for (const item of item_list) {
      // Crew upgrades store ownership on system.crew_type; abilities/gear use system.class.
      const classVal = foundry.utils.getProperty(item, "system.class");
      const crewTypeVal = foundry.utils.getProperty(item, "system.crew_type");

      if (classVal) {
        addToGroup(classVal, item);
      } else if (crewTypeVal && crewTypeVal.trim() !== "") {
        // crew_type may be a comma-separated list (e.g. "Shadows, Smugglers")
        // so the upgrade shows under every listed crew type's group.
        crewTypeVal
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
          .forEach((t) => addToGroup(t, item));
      } else {
        generics.push(item);
      }
    }

    // Generics first (they apply to everyone), then the class groups alphabetically.
    let sorted = {};
    if (generics.length > 0) {
      sorted["General"] = generics;
    }
    Object.keys(grouped_items)
      .sort()
      .forEach((key) => {
        sorted[key] = grouped_items[key];
      });

    return sorted;
  }

  /**
   * Removes the class prefix from an item name.
   * e.g., "(Cutter) Not to be Trifled With" -> "Not to be Trifled With"
   *
   * @param {string} name - The item name
   * @returns {string} The name without the class prefix
   */
  static trimClassFromName(name) {
    return name.replace(/^\([^)]*\)\s*/, "");
  }

  /**
   * Strips HTML tags from a string.
   *
   * @param {string} html - HTML string to strip
   * @returns {string} Plain text without HTML tags
   */
  static stripHtml(html) {
    if (!html) return "";
    let doc = new DOMParser().parseFromString(html, "text/html");
    return doc.body.textContent || "";
  }
}
