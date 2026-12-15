/**
 * Define a set of template paths to pre-load
 * Pre-loaded templates are compiled and cached for fast access when rendering
 * @return {Promise}
 */
import { loadHandlebarsTemplates } from "./compat.js";

export const preloadHandlebarsTemplates = async function () {
  // Define template paths to load
  const templatePaths = [
    // Actor Sheet Partials
    "systems/fitd-generic/templates/parts/coins.html",
    "systems/fitd-generic/templates/parts/attributes.html",
    "systems/fitd-generic/templates/parts/turf-list.html",
    "systems/fitd-generic/templates/parts/turf-header.html",
    "systems/fitd-generic/templates/parts/cohort-block.html",
    "systems/fitd-generic/templates/parts/factions.html",
    "systems/fitd-generic/templates/parts/active-effects.html",
  ];

  // Load the template parts
  return loadHandlebarsTemplates(templatePaths);
};
