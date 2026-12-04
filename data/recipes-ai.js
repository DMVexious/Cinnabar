// AI-proposed fusion recipes, checked by tools/merge_ai_recipes.cjs: every result is a dictionary word.
// Merged into window.RECIPES after recipes-extra.js. Safe to regenerate; do not edit by hand.
(() => {
  const extra = {};
  for (const k of Object.keys(extra)) {
    const cur = window.RECIPES[k] || (window.RECIPES[k] = []);
    for (const [r, t] of extra[k]) if (!cur.some(([x]) => x === r)) cur.push([r, t]);
  }
})();
