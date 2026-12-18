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
  material: "100% organic cotton",
  returnsPolicyUrl: "https://help.lucyandyak.com/en-US/wondering-about-return-costs-672070",
  deliveryOptions: [
    { label: "Standard", cost: 495 },
    { label: "Locker", cost: 450 },
    { label: "Local pickup", cost: 395 },
  ],
};

// Audited public page observations (docs/shopping-evidence.md): the retailer
// pools a rating across product versions — it is not variant-specific and not
// a purchase or owner count. UI display only; never sent to OpenUI.
export const featuredReviewSnapshot = {
  checked: "17 Dec 2026",
  rating: "4.8",
  reviewCount: 4732,
  versions: ["Black cotton", "Dark green corduroy", "Tulip & Moons print"],
};

// Canonical links carrying the same variant through specimen, brief and desk.
export const featuredPaths = {
  trace: `/trace?sample=${featuredDungarees.slug}`,
  field: `/field?piece=${featuredDungarees.slug}`,
  market: `/market?piece=${featuredDungarees.slug}`,
  decision: `/field?piece=${featuredDungarees.slug}&question=wear`,
};

// Style/wear/market references for the five-lens prototype — frozen desk
// research (docs/shopping-evidence.md#wear-and-price-check), observation date
// item.checked. Display only; never sent to OpenUI, never an offer input.
export const styleSources = {
  tee: "https://lucyandyak.com/collections/black-dungarees",
  hoodie: "https://www.afashionoddity.co.uk/2020/how-to-wear-lucy-yak-dungarees/",
  winter: "https://junomagazine.com/blogs/reviews/reviews-and-best-buys-clothing",
};

export const wearNotes = [
  {
    label: "Daily wear",
    scope: "Black cotton · size not shown",
    body: "A review on the listing mentions everyday comfort and several ways to style the pair. I can\u2019t confirm the length or how often it was worn.",
    source: "Lucy & Yak reviews",
    url: featuredDungarees.url,
  },
  {
    label: "Fit",
    scope: "Black cotton · 2020 account",
    body: "A loose cut and adjustable straps left room for a jumper. The deep pockets stood out, too. I can\u2019t verify the same cut or size today.",
    source: "A Fashion Oddity",
    url: styleSources.hoodie,
  },
  {
    label: "After a year",
    scope: "Original denim · different fabric",
    body: "JUNO describes frequent wear for about a year, with little visible change. That\u2019s an account of denim, not a durability test of this cotton pair.",
    source: "JUNO · 2023",
    url: styleSources.winter,
  },
  {
    label: "Care",
    scope: "Brand guidance · not a wear report",
    body: "Dark colours can fade. Lucy & Yak suggests washing inside out and air drying. Follow the care label; I don\u2019t know how quickly this pair will fade.",
    source: "Lucy & Yak care",
    url: "https://lucyandyak.com/pages/how-to-care-for-your-dungarees",
  },
];

export const pairTickets = [
  {
    id: "green",
    name: "Green cord",
    detail: "Green Bay corduroy · UK 12 Regular",
    price: 5000,
    was: 7200,
    eligible: true,
    url: "https://lucyandyak.com/products/original-corduroy-dungarees-in-green-bay?variant=58192629039478",
  },
  {
    id: "cord",
    name: "Black cord",
    detail: "Black corduroy · UK 12 Regular",
    price: 7200,
    eligible: true,
    url: "https://lucyandyak.com/products/original-organic-corduroy-dungarees-in-black-new-sku?variant=57688879661430",
  },
  {
    id: "denim",
    name: "Denim",
    detail: "Washed black denim · UK 12 Regular",
    price: 3700,
    was: 7500,
    eligible: false,
    reason: "Sold out in UK 12 Regular at the check. Not proof of a sale.",
    url: "https://lucyandyak.com/products/original-denim-dungarees-in-washed-black-new-sku?variant=55538372936054",
  },
  {
    id: "size",
    name: "Cotton 6R",
    detail: "Black cotton · UK 6 Regular",
    price: 4100,
    eligible: false,
    reason: "Different size. The \u201cfrom £41\u201d price did not apply to UK 12 Regular.",
    url: "https://lucyandyak.com/products/original-organic-cotton-dungarees-black?variant=39267551608935",
  },
];

export const excludedResale = "https://www.vinted.co.uk/items/11034977891-lucy-yak-black-denim-dungarees-size-12-r";
