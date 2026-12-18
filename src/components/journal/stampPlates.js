// Illustrated album plates keyed by HS category code — [hs, name, field, ink].
// Category illustrations only; shared by the stamp album and the style lens.
export const stampPlates = [
  ["6110", "Hoodie", "#e7ab83", "#884032"],
  ["6404", "Trainers", "#92b6bc", "#185068"],
  ["6204", "Dress", "#dfc476", "#873835"],
  ["4202", "Bag", "#aec4a0", "#305044"],
  ["090111", "Coffee", "#e4ad7d", "#6f4034"],
  ["6203", "Jeans", "#a1c1d4", "#2c466a"],
  ["9503", "Toy bear", "#d9a9a0", "#75422e"],
  ["6109", "Tee", "#9abcad", "#254641"],
  ["1806", "Chocolate", "#d5a0a1", "#633332"],
  ["6403", "Boots", "#d5c684", "#6b3d2e"],
  ["0902", "Tea", "#afc392", "#2c5743"],
  ["847130", "Laptop", "#9fb4cf", "#333e57"],
].map(([hs, name, field, ink]) => ({ hs, name, field, ink }));

// Which style slot an album plate can fill when the style workbench is open.
export const outfitSlot = { '6110': 'top', '6109': 'top', '6403': 'feet', '6404': 'feet', '4202': 'bag' };
