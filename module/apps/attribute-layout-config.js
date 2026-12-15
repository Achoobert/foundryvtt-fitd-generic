import {
  ATTRIBUTE_LAYOUT_SETTING,
  DEFAULT_ATTRIBUTE_LAYOUT,
  SYSTEM_ID,
  getAttributeLayout,
  normalizeLayout,
} from "../data/attributes.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * GM window for renaming, adding, removing, and reordering character
 * attributes and actions. Edits stay in a working copy until Save writes the
 * world setting; every open character sheet then redraws with the new layout.
 *
 * Labels and hints may be i18n keys (the default layout uses them). The form
 * shows the translated text; if the GM leaves it unchanged, the key is kept so
 * other languages still translate it.
 */
export class AttributeLayoutConfig extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "fitd-attribute-layout",
    tag: "form",
    classes: ["fitd-attribute-layout"],
    window: {
      title: "BITD.AttributeLayout.Title",
      icon: "fas fa-list-ol",
      resizable: true,
    },
    position: { width: 620, height: 720 },
    form: {
      handler: AttributeLayoutConfig._onSubmit,
      submitOnChange: false,
      closeOnSubmit: true,
    },
    actions: {
      addAttribute: AttributeLayoutConfig._onAddAttribute,
      removeAttribute: AttributeLayoutConfig._onRemoveAttribute,
      moveAttribute: AttributeLayoutConfig._onMoveAttribute,
      addAction: AttributeLayoutConfig._onAddAction,
      removeAction: AttributeLayoutConfig._onRemoveAction,
      moveAction: AttributeLayoutConfig._onMoveAction,
      resetDefault: AttributeLayoutConfig._onResetDefault,
    },
  };

  static PARTS = {
    form: {
      template: `systems/${SYSTEM_ID}/templates/apps/attribute-layout.html`,
      scrollable: [".attribute-layout-list"],
    },
  };

  /** Working copy of the layout, edited in place until saved. */
  layout = getAttributeLayout();

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const show = (text) => game.i18n.localize(text ?? "");
    return {
      ...context,
      attributes: this.layout.map((attr, a) => ({
        index: a,
        key: attr.key,
        label: attr.label,
        hint: attr.hint,
        shownLabel: show(attr.label),
        shownHint: show(attr.hint),
        isFirst: a === 0,
        isLast: a === this.layout.length - 1,
        actions: attr.actions.map((act, i) => ({
          index: i,
          key: act.key,
          label: act.label,
          hint: act.hint,
          shownLabel: show(act.label),
          shownHint: show(act.hint),
          isFirst: i === 0,
          isLast: i === attr.actions.length - 1,
        })),
      })),
    };
  }

  /**
   * Read every input back into the working copy. Called before any button
   * changes the structure, so typed-but-unsaved text survives the re-render.
   */
  _syncFromForm() {
    const form = this.element;
    if (!form) return;
    const keep = (input) => {
      const value = input.value.trim();
      const original = input.dataset.original ?? "";
      // Unchanged translated text keeps its i18n key.
      if (original && value === game.i18n.localize(original)) return original;
      return value;
    };
    for (const attrEl of form.querySelectorAll("[data-attribute-index]")) {
      const attr = this.layout[Number(attrEl.dataset.attributeIndex)];
      if (!attr) continue;
      const label = attrEl.querySelector(":scope > .attribute-fields [name=label]");
      const hint = attrEl.querySelector(":scope > .attribute-fields [name=hint]");
      if (label) attr.label = keep(label);
      if (hint) attr.hint = keep(hint);
      for (const actEl of attrEl.querySelectorAll("[data-action-index]")) {
        const act = attr.actions[Number(actEl.dataset.actionIndex)];
        if (!act) continue;
        const actLabel = actEl.querySelector("[name=label]");
        const actHint = actEl.querySelector("[name=hint]");
        if (actLabel) act.label = keep(actLabel);
        if (actHint) act.hint = keep(actHint);
      }
    }
  }

  _attrIndex(target) {
    return Number(target.closest("[data-attribute-index]")?.dataset.attributeIndex);
  }

  _actionIndex(target) {
    return Number(target.closest("[data-action-index]")?.dataset.actionIndex);
  }

  static async _onAddAttribute() {
    this._syncFromForm();
    const label = game.i18n.localize("BITD.AttributeLayout.NewAttribute");
    this.layout.push({
      key: "",
      label,
      hint: "",
      actions: [{ key: "", label: game.i18n.localize("BITD.AttributeLayout.NewAction"), hint: "" }],
    });
    this.render();
  }

  static async _onRemoveAttribute(event, target) {
    this._syncFromForm();
    this.layout.splice(this._attrIndex(target), 1);
    this.render();
  }

  static async _onMoveAttribute(event, target) {
    this._syncFromForm();
    const from = this._attrIndex(target);
    const to = from + Number(target.dataset.direction);
    if (to < 0 || to >= this.layout.length) return;
    const [moved] = this.layout.splice(from, 1);
    this.layout.splice(to, 0, moved);
    this.render();
  }

  static async _onAddAction(event, target) {
    this._syncFromForm();
    const attr = this.layout[this._attrIndex(target)];
    attr?.actions.push({
      key: "",
      label: game.i18n.localize("BITD.AttributeLayout.NewAction"),
      hint: "",
    });
    this.render();
  }

  static async _onRemoveAction(event, target) {
    this._syncFromForm();
    const attr = this.layout[this._attrIndex(target)];
    attr?.actions.splice(this._actionIndex(target), 1);
    this.render();
  }

  static async _onMoveAction(event, target) {
    this._syncFromForm();
    const attr = this.layout[this._attrIndex(target)];
    if (!attr) return;
    const from = this._actionIndex(target);
    const to = from + Number(target.dataset.direction);
    if (to < 0 || to >= attr.actions.length) return;
    const [moved] = attr.actions.splice(from, 1);
    attr.actions.splice(to, 0, moved);
    this.render();
  }

  static async _onResetDefault() {
    this.layout = foundry.utils.deepClone(DEFAULT_ATTRIBUTE_LAYOUT);
    this.render();
  }

  static async _onSubmit() {
    this._syncFromForm();
    const layout = normalizeLayout(this.layout);
    await game.settings.set(SYSTEM_ID, ATTRIBUTE_LAYOUT_SETTING, layout);
  }
}

/**
 * After the layout setting changes, re-prepare every character so derived
 * attributes follow it, and redraw any open sheet.
 */
export function onAttributeLayoutChange() {
  for (const actor of game.actors ?? []) {
    if (actor.type !== "character") continue;
    actor.reset();
    if (actor.sheet?.rendered) actor.sheet.render(false);
  }
}
