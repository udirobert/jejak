// Reviewed subset of EveryInfra /ebay/search via Monid, 2026-12-16 UTC.
// Only brand-new, standalone BV2654-010 listings with explicit sizes.
const offers = {
  M: [
    ["366119346699", 2273, 371],
    ["880172957046", 3456, 1728],
    ["117146745197", 4671, 1734],
    ["388965472583", 6073, 1805],
  ],
  L: [
    ["307211564957", 2799, 0],
    ["257898827826", 4671, 2482],
  ],
};

export const marketSnapshot = Object.entries(offers).map(([size, listings]) => {
  const name = `Club Fleece / ${size}`;
  const rows = listings.map(([id, price, shipping]) => ({
    id: `ask:${id}`, kind: "ask", currency: "GBP", price, shipping,
    title: `Nike BV2654-010 / Black / ${size}`, date: "2026-12-16",
    condition: "Brand new", source: "snapshot", merchant: "eBay UK",
    url: `https://www.ebay.co.uk/itm/${id}`,
  }));
  const ticket = size === "M" ? rows[1] : rows[0];
  return {
    name, id: `BV2654-010-${size}`, brand: "Nike", quantity: 1, currency: "GBP",
    source: "snapshot", price: ticket.price, shipping: ticket.shipping, rows,
    ticketId: ticket.id,
    // Snapshot pieces carry a style code, not a receipt name: the h1 stays
    // clean and the colour/style/size go on a quiet line beneath it.
    title: "Nike Club Fleece",
    detail: `Black · BV2654-010 · Size ${size}`,
    specimen: "hoodie",
    selectorLabel: `Nike ${name}`,
  };
});
