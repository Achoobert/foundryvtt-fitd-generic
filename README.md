# Forged in the Dark (Generic) for Foundry VTT

A Foundry VTT game system for any Forged in the Dark game. It gives you
character, crew, faction, NPC, and clock sheets plus the dice rolls, but no
game content. You bring the playbooks, abilities, items, and factions for the
game you run.

Manifest URL:

```console
https://github.com/Achoobert/foundryvtt-fitd-generic/releases/latest/download/system.json
```

This is an unofficial work in progress. The goal is nice player-facing sheets
and rolls, not a perfect model of every rulebook.

## Usage

`"Item"` covers playbooks (classes), crew types, upgrades, items, abilities,
heritages, backgrounds, vices, and so on.

- Click a box on any bar to fill it. Click or right-click a filled box to clear it.
- Add items with the link on the sheet, or drag them in from a compendium or the
  Items sidebar.
- Click an added item (playbook, vice, background, and so on) to see its details.
- To make a custom ability, create a new Item of that type, fill it in, then drag
  it onto the sheet or add it with the sheet button.
- Optional rules (Deep Cuts load, XP clocks, push yourself, threat rolls, and
  more) live in the system settings.

## Attributes and actions

Every Forged in the Dark game names its attributes and actions its own way, and
some use a different number of them. As GM, open **Game Settings → Configure
Settings → Forged in the Dark (Generic) → Edit Attributes and Actions**.

- Rename any attribute or action, and give it an optional tooltip.
- Add or remove attributes, and add or remove actions under each one.
- Reorder them with the arrows.
- **Reset to default** brings back the Blades in the Dark layout
  (Insight, Prowess, Resolve with four actions each).

Changes apply to every character right away, no reload needed. Each attribute
and action keeps a storage key (shown small in the editor) that does not change
when you rename it, so dots stay put. Removing an action only hides it, so adding
it back with the same key brings its dots back.

## Adding your game's content

The system ships with no compendium packs. You can:

- Build Items and Actors in your world and use them right away. Sheet catalogs
  list world items of the right type.
- Put them in a compendium from any module. Sheet catalogs also read every
  compendium the world can see, so a content module just works.
- Keep content in this repo as YAML under `yml_source/` and build it with
  `npm run packs:build`. See [yml_source/README.md](yml_source/README.md).

## Clocks

- Create an Actor of type "🕛 clock" in the Actors tab.
- Drag it onto a scene to share it with players.

## Supported Languages

- English
- Older translations from the upstream system are still here but untested.

## Troubleshooting

- Can't find an item you dropped? Check the "All Items" tab on the sheet.

## Credits

- This work is based on Blades in the Dark (found at <http://www.bladesinthedark.com/>), product of One Seven Design, developed and authored by John Harper, and licensed for our use under the Creative Commons Attribution 3.0 Unported license (<http://creativecommons.org/licenses/by/3.0/>).
- This system started as a fork of the Blades in the Dark system for Foundry VTT, made and maintained by Megastruktur (<https://github.com/megastruktur/foundryvtt-blades-in-the-dark>), with later work by drewg13, justinross, Dez384, and others.
- It was then split out of the Blades '68 system (<https://github.com/Achoobert/foundryvtt_blades68>), with the Blades '68 content and rules removed.
- Some assets were taken from here (thank you timdenee and joesinghaus): <https://github.com/joesinghaus/Blades-in-the-Dark>
- Some icons are from <https://game-icons.net/>, licensed under CC BY 3.0 (<https://creativecommons.org/licenses/by/3.0/>):
  - [Bowie knife](https://game-icons.net/1x1/skoll/bowie-knife.html) by Skoll (modified)
  - [Gold bar](https://game-icons.net/1x1/willdabeast/gold-bar.html) by Willdabeast
  - [Key](https://game-icons.net/1x1/sbed/key.html) by sbed
  - [Meat](https://game-icons.net/1x1/lorc/meat.html) by Lorc
  - [Money stack](https://game-icons.net/1x1/delapouite/money-stack.html) by Delapouite
  - [Pill](https://game-icons.net/1x1/lorc/pill.html) by Lorc
