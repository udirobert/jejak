// Curated retail example for the Burn the Chat demo — brand-published figures
// checked 17 Dec 2026, an independent example, not a live quote or endorsement.
export const featuredDungarees = {
  id: "ORI-BLA-COT-000-12R",
  slug: "lucy-yak-original",
  source: "retail",
  specimen: "dungarees",
  name: "Lucy & Yak Original Dungarees",
  brand: "Lucy & Yak",
  detail: "Black cotton · UK 12 Regular",
  currency: "GBP",
  quantity: 1,
  price: 5900,
  shipping: 495,
  checked: "17 Dec 2026",
  url: "https://lucyandyak.com/products/original-organic-cotton-dungarees-black?variant=39267551707239",
  deliveryUrl: "https://lucyandyak.com/pages/delivery",
  returnUrl: "https://help.lucyandyak.com/en-US/how-does-your-reyak-scheme-work-1111592",
  suppliersUrl: "https://lucyandyak.com/pages/our-supplier-partners",
};

// Canonical links carrying the same variant through specimen, brief and desk.
export const featuredPaths = {
  trace: `/trace?sample=${featuredDungarees.slug}`,
  field: `/field?piece=${featuredDungarees.slug}`,
  market: `/market?piece=${featuredDungarees.slug}`,
};
