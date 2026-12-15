# yml_source

Compendium content for this system lives here as YAML. It is empty on purpose:
the system ships with no game content, so you can add the playbooks, abilities,
items, and factions for whatever Forged in the Dark game you run.

Layout:

```
yml_source/<game>/<sidebar_folder>/<compendium>/_pack.yml
yml_source/<game>/<sidebar_folder>/<compendium>/<document>.yml
```

To add a compendium:

1. Add the pack to `packs` in `system.json` (name, label, type, path ending in
   `.db`, optional `game`), and place it in `packFolders`.
2. Create its folder here with a `_pack.yml` that repeats the same name, label,
   type, and path.
3. Add one YAML file per document. Each needs `_id` and `name`.
4. Run `npm run packs:build` to compile into `packs/`.

If you already have packs built in Foundry, `npm run packs:extract` turns them
back into YAML here.
