import { ensureXpTriggersJournal, rerenderSystemSheets } from "./xp-triggers.js";
import { ATTRIBUTE_LAYOUT_SETTING, DEFAULT_ATTRIBUTE_LAYOUT } from "./data/attributes.js";
import { AttributeLayoutConfig, onAttributeLayoutChange } from "./apps/attribute-layout-config.js";

export const registerSystemSettings = function () {
  // Character attributes and actions: names, hints, and how many. Edited
  // through the menu below, not the plain settings list.
  game.settings.register("fitd-generic", ATTRIBUTE_LAYOUT_SETTING, {
    scope: "world",
    config: false,
    type: Array,
    default: foundry.utils.deepClone(DEFAULT_ATTRIBUTE_LAYOUT),
    onChange: onAttributeLayoutChange,
  });

  game.settings.registerMenu("fitd-generic", "attributeLayoutMenu", {
    name: game.i18n.localize("BITD.AttributeLayout.Title"),
    label: game.i18n.localize("BITD.AttributeLayout.Button"),
    hint: game.i18n.localize("BITD.AttributeLayout.MenuHint"),
    icon: "fas fa-list-ol",
    type: AttributeLayoutConfig,
    restricted: true,
  });

  game.settings.register("fitd-generic", "SheetTheme", {
    name: game.i18n.localize("BITD.Settings.SheetTheme.Name"),
    hint: game.i18n.localize("BITD.Settings.SheetTheme.Hint"),
    config: true,
    scope: "world",
    type: String,
    choices: {
      classic: game.i18n.localize("BITD.Settings.SheetTheme.Classic"),
      light: game.i18n.localize("BITD.Settings.SheetTheme.Light"),
      dark: game.i18n.localize("BITD.Settings.SheetTheme.Dark"),
    },
    default: "dark",
    onChange: () => {
      for (const app of Object.values(ui.windows).concat(
        Array.from(foundry.applications.instances?.values?.() ?? []),
      )) {
        const el = app.element;
        const hasSystemClass = el?.classList?.contains?.("fitd") ?? el?.hasClass?.("fitd");
        if (hasSystemClass) app.render(false);
      }
    },
  });

  game.settings.register("fitd-generic", "SheetBackgroundColor", {
    name: game.i18n.localize("BITD.Settings.SheetBackgroundColor.Name"),
    hint: game.i18n.localize("BITD.Settings.SheetBackgroundColor.Hint"),
    config: true,
    scope: "world",
    type: new foundry.data.fields.ColorField({ initial: "#3b3b3b" }),
    onChange: applySheetBackgroundColor,
  });

  game.settings.register("fitd-generic", "SheetBackgroundOpacity", {
    name: game.i18n.localize("BITD.Settings.SheetBackgroundOpacity.Name"),
    hint: game.i18n.localize("BITD.Settings.SheetBackgroundOpacity.Hint"),
    config: true,
    scope: "world",
    type: Number,
    range: { min: 0, max: 1, step: 0.05 },
    default: 0.65,
    onChange: applySheetBackgroundColor,
  });

  game.settings.register("fitd-generic", "PipIconStyle", {
    name: game.i18n.localize("BITD.Settings.PipIconStyle.Name"),
    hint: game.i18n.localize("BITD.Settings.PipIconStyle.Hint"),
    config: true,
    scope: "world",
    type: String,
    choices: {
      pill: game.i18n.localize("BITD.Settings.PipIconStyle.Pill"),
      sharp: game.i18n.localize("BITD.Settings.PipIconStyle.Sharp"),
      meat: game.i18n.localize("BITD.Settings.PipIconStyle.Meat"),
      plain: game.i18n.localize("BITD.Settings.PipIconStyle.Plain"),
      square: game.i18n.localize("BITD.Settings.PipIconStyle.Square"),
    },
    default: "pill",
    onChange: () => {
      for (const app of Object.values(ui.windows).concat(
        Array.from(foundry.applications.instances?.values?.() ?? []),
      )) {
        const el = app.element;
        const hasSystemClass = el?.classList?.contains?.("fitd") ?? el?.hasClass?.("fitd");
        if (hasSystemClass) app.render(false);
      }
    },
  });
  game.settings.register("fitd-generic", "ClockColor", {
    name: game.i18n.localize("BITD.Settings.ClockColor.Name"),
    hint: game.i18n.localize("BITD.Settings.ClockColor.Hint"),
    config: true,
    scope: "world",
    type: String,
    choices: {
      auto: game.i18n.localize("BITD.Settings.ClockColor.Auto"),
      black: game.i18n.localize("BITD.Colors.Black"),
      blue: game.i18n.localize("BITD.Colors.Blue"),
      green: game.i18n.localize("BITD.Colors.Green"),
      grey: game.i18n.localize("BITD.Colors.Grey"),
      red: game.i18n.localize("BITD.Colors.Red"),
      white: game.i18n.localize("BITD.Colors.White"),
      yellow: game.i18n.localize("BITD.Colors.Yellow"),
    },
    default: "auto",
    onChange: () => {
      for (const app of Object.values(ui.windows).concat(
        Array.from(foundry.applications.instances?.values?.() ?? []),
      )) {
        const el = app.element;
        const hasSystemClass = el?.classList?.contains?.("fitd") ?? el?.hasClass?.("fitd");
        if (hasSystemClass) app.render(false);
      }
    },
  });

  game.settings.register("fitd-generic", "tokenAutoRotateDefaultApplied", {
    scope: "world",
    config: false,
    type: Boolean,
    default: false,
  });

  game.settings.register("fitd-generic", "GambitsMax", {
    name: game.i18n.localize("BITD.Settings.GambitsMax.Name"),
    hint: game.i18n.localize("BITD.Settings.GambitsMax.Hint"),
    config: true,
    scope: "world",
    type: Number,
    range: { min: 0, max: 12, step: 1 },
    default: 0,
  });

  game.settings.register("fitd-generic", "ActionRoll", {
    name: game.i18n.localize("BITD.Settings.Action.Name"),
    hint: game.i18n.localize("BITD.Settings.Action.Hint"),
    config: true,
    default: true,
    scope: "world",
    type: new foundry.data.fields.BooleanField(),
    requiresReload: true,
  });

  game.settings.register("fitd-generic", "ThreatRoll", {
    name: game.i18n.localize("BITD.Settings.Threat.Name"),
    hint: game.i18n.localize("BITD.Settings.Threat.Hint"),
    config: true,
    scope: "world",
    type: new foundry.data.fields.BooleanField(),
    requiresReload: true,
  });

  game.settings.register("fitd-generic", "RollNotes", {
    name: game.i18n.localize("BITD.Settings.RollNotes.Name"),
    hint: game.i18n.localize("BITD.Settings.RollNotes.Hint"),
    config: true,
    default: false,
    scope: "world",
    type: new foundry.data.fields.BooleanField(),
  });

  game.settings.register("fitd-generic", "PushYourself", {
    name: game.i18n.localize("BITD.Settings.Push.Name"),
    hint: game.i18n.localize("BITD.Settings.Push.Hint"),
    config: true,
    scope: "world",
    type: new foundry.data.fields.BooleanField(),
    requiresReload: true,
  });

  game.settings.register("fitd-generic", "DeepCutLoad", {
    name: game.i18n.localize("BITD.Settings.Load.Name"),
    hint: game.i18n.localize("BITD.Settings.Load.Hint"),
    config: true,
    scope: "world",
    type: new foundry.data.fields.BooleanField(),
    requiresReload: true,
  });

  game.settings.register("fitd-generic", "ClockXP", {
    name: game.i18n.localize("BITD.Settings.ClockXP.Name"),
    hint: game.i18n.localize("BITD.Settings.ClockXP.Hint"),
    config: true,
    scope: "world",
    type: new foundry.data.fields.BooleanField(),
    requiresReload: true,
  });

  game.settings.register("fitd-generic", "CustomXpTriggers", {
    name: game.i18n.localize("BITD.Settings.CustomXpTriggers.Name"),
    hint: game.i18n.localize("BITD.Settings.CustomXpTriggers.Hint"),
    config: true,
    scope: "world",
    type: new foundry.data.fields.BooleanField(),
    onChange: async (value) => {
      if (value) await ensureXpTriggersJournal();
      rerenderSystemSheets();
    },
  });

  game.settings.register("fitd-generic", "Edge", {
    name: game.i18n.localize("BITD.Settings.Edge.Name"),
    hint: game.i18n.localize("BITD.Settings.Edge.Hint"),
    config: true,
    scope: "world",
    type: new foundry.data.fields.BooleanField(),
    requiresReload: true,
  });

  game.settings.register("fitd-generic", "PublicClocks", {
    name: game.i18n.localize("BITD.Settings.PublicClocks.Name"),
    hint: game.i18n.localize("BITD.Settings.PublicClocks.Hint"),
    config: true,
    scope: "world",
    type: new foundry.data.fields.BooleanField(),
    requiresReload: true,
  });
};

export function applySheetBackgroundColor() {
  const hex = game.settings.get("fitd-generic", "SheetBackgroundColor") || "#3b3b3b";
  const opacity = game.settings.get("fitd-generic", "SheetBackgroundOpacity") ?? 0.65;
  const rgba = foundry.utils.Color.from(hex).toRGBA(opacity);
  document.documentElement.style.setProperty("--fitd-sheet-bg", rgba);
}

export function overrideTokenAutoRotateDefault() {
  const tokenAutoRotate = game.settings.settings.get("core.tokenAutoRotate");
  if (!tokenAutoRotate) return;
  tokenAutoRotate.default = false;
  if (tokenAutoRotate.type) tokenAutoRotate.type.initial = false;
}

export async function applyTokenAutoRotateDefault() {
  if (!game.user.isGM) return;
  if (!game.settings.settings.has("core.tokenAutoRotate")) return;
  if (game.settings.get("fitd-generic", "tokenAutoRotateDefaultApplied")) return;
  await game.settings.set("core", "tokenAutoRotate", false);
  await game.settings.set("fitd-generic", "tokenAutoRotateDefaultApplied", true);
}
