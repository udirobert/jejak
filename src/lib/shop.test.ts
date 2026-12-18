import { assertEquals, assert, assertMatch } from "jsr:@std/assert";
import { matchProduct, parseShipping, comparePieces, costFor, pieces } from "./shop.js";

const BLACK = "https://lucyandyak.com/products/original-organic-cotton-dungarees-black?variant=39267551707239";

Deno.test("exact variant link matches the featured black cotton pair", () => {
  const m = matchProduct(BLACK);
  assert(m?.exact);
  assertEquals(m.exact.id, "cotton");
  assertEquals(m.exact.price, 5900);
  assertEquals(m.exact.shipping, 495);
});

Deno.test("tracking parameters do not break an exact match", () => {
  const m = matchProduct(BLACK + "&utm_source=newsletter&fbclid=abc");
  assert(m?.exact);
  assertEquals(m.exact.id, "cotton");
});

Deno.test("bare brand path returns variant options without picking one", () => {
  const m = matchProduct("https://lucyandyak.com/products/original-organic-cotton-dungarees-black");
  assert(m);
  assertEquals(m.exact, null);
  assert(m.options.length >= 2);
  assert(m.options.every((o) => o.brand === "Lucy & Yak"));
});

Deno.test("same path with unknown or multiple variants is not auto-matched", () => {
  assertEquals(matchProduct(BLACK.replace("39267551707239", "99999999"))?.exact, null);
  const multi = matchProduct(BLACK + "&variant=39267551608935");
  assertEquals(multi?.exact, null);
});

Deno.test("lookalike hostnames and other shops are unmatched, never official", () => {
  assertEquals(matchProduct("https://lucyandyak.com.evil.example/products/original-organic-cotton-dungarees-black?variant=39267551707239")?.exact, null);
  const other = matchProduct("https://www.example-shop.co.uk/products/jacket?variant=1");
  assert(other);
  assertEquals(other.exact, null);
  assertEquals(other.options, []);
});

Deno.test("invalid and unsafe links are rejected", () => {
  for (const raw of [
    "not a url",
    "javascript:alert(1)",
    "https://user:pw@lucyandyak.com/x",
    "https://lucyandyak.com/",
    "ftp://lucyandyak.com/x",
    "",
  ]) assertEquals(matchProduct(raw), null);
});

Deno.test("blank delivery is unknown; explicit 0 is free shipping", () => {
  assertEquals(parseShipping(""), { value: null, known: false });
  assertEquals(parseShipping("   "), { value: null, known: false });
  assertEquals(parseShipping("0"), { value: 0, known: true });
  assertEquals(parseShipping("0.00"), { value: 0, known: true });
  assertEquals(parseShipping("4.95"), { value: 495, known: true });
  assertEquals(parseShipping("abc"), { value: null, known: false });
  const free = costFor({ price: 5900, shipping: 0 }, 60);
  assertEquals(free?.delivered, 5900);
  const unknown = costFor({ price: 5900, shipping: null }, 60);
  assertEquals(unknown?.perWear, null);
});

Deno.test("60 wears on black beats 20 on green: £1.07 vs £2.75, break-even 24", () => {
  const black = pieces.find((p) => p.id === "cotton")!;
  const green = pieces.find((p) => p.id === "green")!;
  const c = comparePieces(black, 60, green, 20);
  assert(c);
  assertEquals(c.a.perWear, 107);
  assertEquals(c.b.perWear, 275);
  assertEquals(c.threshold, 24);
  assertEquals(c.cheaper, "piece");
});

Deno.test("at 20 wears the green ticket wins", () => {
  const black = pieces.find((p) => p.id === "cotton")!;
  const green = pieces.find((p) => p.id === "green")!;
  const c = comparePieces(black, 20, green, 20);
  assert(c);
  assertEquals(c.cheaper, "alternative");
});

Deno.test("ineligible tickets cannot enter a comparison", () => {
  const black = pieces.find((p) => p.id === "cotton")!;
  for (const id of ["denim", "size"]) {
    const excluded = pieces.find((p) => p.id === id)!;
    assertEquals(excluded.eligible, false);
    assertEquals(comparePieces(black, 60, excluded, 20), null);
    assertEquals(comparePieces(excluded, 60, black, 20), null);
  }
});
