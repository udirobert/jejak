import React, { useEffect, useRef, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { createPortal } from "react-dom";
import Jaya from "@/components/journal/Jaya";
import ProductGallery, { productSlides } from "@/components/journal/ProductGallery";
import WatchButton from "@/components/journal/WatchButton";
import { GarmentArt } from "@/components/journal/GarmentStamp";
import StampArt from "@/components/journal/StampArt";
import { stampPlates, outfitSlot } from "@/components/journal/stampPlates";
import { useStampDrag } from "@/components/journal/useStampDrag";
import {
  featuredDungarees as item,
  featuredPaths,
  featuredReviewSnapshot,
  wearNotes,
} from "@/data/featuredDungarees";
import { pieces, matchProduct, parseMinor, parseShipping, costFor, comparePieces } from "@/lib/shop";
import { useApp } from "@/lib/AppContext";
import { formatMoney } from "@/lib/money";
import { useSliderTick } from "@/hooks/useSliderTick";
import "@/components/journal/shop.css";

const displayFont = { fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' };
const money = (pence) => formatMoney(pence / 100, item.currency);
const FABRIC = { cotton: "cotton", green: "green", cord: "cord", denim: "denim", size: "cotton" };
const lookPlates = stampPlates.filter((p) => outfitSlot[p.hs]);
const slotOf = (hs) => outfitSlot[hs];
const OUTFIT_ORDER = ["top", "feet", "bag"];
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

// One local photo per stamp — object URL, decoded before it counts, revoked
// on removal and when the page unmounts. Never leaves the tab.
function PhotoFlip({ photo, onAdd, onRemove, alt }) {
  const input = useRef(null);
  const [err, setErr] = useState("");
  const pick = async (f) => {
    if (!f) return;
    if (!IMAGE_TYPES.includes(f.type)) { setErr("JPEG, PNG or WebP only — no SVG."); return; }
    if (f.size > 8 * 1024 * 1024) { setErr("Under 8 MB please."); return; }
    const u = URL.createObjectURL(f);
    try {
      const im = new Image();
      im.src = u;
      await im.decode();
    } catch {
      URL.revokeObjectURL(u);
      setErr("That file wouldn't open as an image.");
      return;
    }
    setErr("");
    onAdd(f, u);
  };
  return (
    <div className="sh-photo">
      <input ref={input} type="file" accept={IMAGE_TYPES.join(",")} hidden
        onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
      {photo ? (
        <figure className="sh-photo-fig">
          <img src={photo.url} alt={alt} />
          <figcaption>
            <span className="sh-wrap">{photo.name}</span>
            <button type="button" className="sh-mini" onClick={onRemove}>Remove</button>
          </figcaption>
        </figure>
      ) : (
        <button type="button" className="sh-mini" onClick={() => input.current?.click()}>Add a photo</button>
      )}
      {err ? <p className="sh-err" role="alert">{err}</p> : null}
    </div>
  );
}

// The five-variant stamp rail reused on hero and compare.
function PieceTicket({ p, onPick, selected = false, bind = null }) {
  return (
    <button type="button" {...(bind ? bind(p.id) : {})} className={`sh-ticket sh-ticket-${p.id}${selected ? " sh-ticket-on" : ""}`}
      aria-pressed={selected} onClick={() => onPick(p)}>
      {p.id === "denim" ? <span className="sh-flag">Sold out</span> : null}
      {p.id === "size" ? <span className="sh-flag">UK 6</span> : null}
      <GarmentArt width="52" height="62" fabric={FABRIC[p.id]} title={`Ink study: ${p.detail}`} />
      <span className="sh-tname">{p.name}</span>
      <span className="sh-tprice">{p.was ? <s>{money(p.was)}<span className="sr-only"> retailer reference price</span></s> : null} {money(p.price)}</span>
    </button>
  );
}

// Two rows of delivered/per-wear + editable wears, shared by snapshot and
// manual comparisons. Wear inputs keep whatever is typed; invalid pauses the verdict.
function WearTable({ aName, aUrl, aCost, aWearKey, aDefault, bName, bUrl, bCost, bWearKey, bDefault, wears, setWear, cmp }) {
  return (
    <div className="sh-cmp" aria-live="polite">
      <div className="sh-cmp-row">
        <span className="sh-wrap"><strong>{aName}</strong> · <a href={aUrl} target="_blank" rel="noreferrer" className="sh-link">listing ↗</a></span>
        <span className="sh-fig">{aCost.delivered == null ? "delivery unknown" : `${money(aCost.delivered)} delivered`}</span>
        <label>wears
          <input type="number" min="1" max="200" step="1" aria-label={`Your wears for ${aName}`}
            value={wears[aWearKey] ?? String(aDefault)}
            onChange={(e) => setWear(aWearKey, e.target.value)} />
        </label>
        <span className="sh-fig">{cmp && aCost.perWear != null ? `${money(aCost.perWear)}/wear` : "—"}</span>
      </div>
      <div className="sh-cmp-row">
        <span className="sh-wrap"><strong>{bName}</strong> · <a href={bUrl} target="_blank" rel="noreferrer" className="sh-link">listing ↗</a></span>
        <span className="sh-fig">{bCost.delivered == null ? "delivery unknown" : `${money(bCost.delivered)} delivered`}</span>
        <label>wears
          <input type="number" min="1" max="200" step="1" aria-label={`Your wears for ${bName}`}
            value={wears[bWearKey] ?? String(bDefault)}
            onChange={(e) => setWear(bWearKey, e.target.value)} />
        </label>
        <span className="sh-fig">{cmp && bCost.perWear != null ? `${money(bCost.perWear)}/wear` : "—"}</span>
      </div>
      {cmp ? (
        <p className="sh-verdict">
          {cmp.cheaper === "piece" ? `${aName} costs less per wear` : cmp.cheaper === "alternative" ? `${bName} costs less per wear` : "Even on per-wear cost"}
          {" · "}Break-even: {cmp.threshold} {cmp.threshold === 1 ? "wear" : "wears"} on {aName}
        </p>
      ) : (
        <p className="sh-note">Whole wears between 1 and 200 for both, and delivery known on both, to compare per wear.</p>
      )}
      <p className="sh-note">Both wear counts are your estimates, not a forecast.</p>
    </div>
  );
}

export default function Shop() {
  const { setFeaturedBuy } = useApp();
  const deepLinked = useRef(new URLSearchParams(window.location.search).get("sample") === item.slug).current;
  const nextStamp = useRef(0);
  const [stamps, setStamps] = useState(() => (deepLinked ? [{ kind: "piece", piece: pieces[0], key: "piece-cotton" }] : []));
  const [current, setCurrent] = useState(() => (deepLinked ? 0 : -1));
  const [url, setUrl] = useState("");
  const [urlErr, setUrlErr] = useState("");
  const [pending, setPending] = useState(null);
  const [manualDraft, setManualDraft] = useState(null);
  const [section, setSection] = useState("style");
  const [outfit, setOutfit] = useState({ top: "6109", feet: "6404", bag: null });
  const [extras, setExtras] = useState({});
  const [sel, setSel] = useState(null); // compare: piece id or manual key
  const [wears, setWears] = useState({}); // key -> raw input string
  const [notice, setNotice] = useState("");
  const headRef = useRef(null);
  const jayaRef = useRef(null);
  const photos = useRef(new Map());
  useEffect(() => () => { for (const u of photos.current.values()) URL.revokeObjectURL(u); }, []);

  const active = current >= 0 ? stamps[current] : null;
  const activePiece = active?.kind === "piece" ? active.piece : null;
  const isBlack = activePiece?.id === "cotton";
  const comparePool = activePiece ? pieces.filter((p) => p.id !== activePiece.id) : [];
  const manualOthers = stamps.filter((s) => s.kind === "manual" && s.key !== active?.key);
  const selPiece = comparePool.find((p) => p.id === sel) || null;
  const selManual = manualOthers.find((s) => s.key === sel) || null;

  const setWear = (key, v) => setWears((w) => ({ ...w, [key]: v }));
  const validWear = (key, dflt) => {
    const v = wears[key] ?? String(dflt);
    return /^[0-9]+$/.test(v) && Number(v) >= 1 && Number(v) <= 200 ? Number(v) : null;
  };

  const editUrl = (e) => { setUrl(e.target.value); setUrlErr(""); setPending(null); setManualDraft(null); };

  const clearTransients = () => {
    setUrl(""); setUrlErr(""); setPending(null); setManualDraft(null);
    setNotice(""); setSel(null);
  };

  const open = (entry) => {
    const key = entry.piece ? `piece-${entry.piece.id}` : `manual-${++nextStamp.current}`;
    const i = stamps.findIndex((s) => s.key === key);
    const idx = i >= 0 ? i : stamps.length;
    setStamps((prev) => (i >= 0 ? prev : [...prev, { ...entry, key }]));
    setCurrent(idx);
    clearTransients();
    setSection(entry.piece && !entry.piece.eligible ? "compare" : "style");
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => headRef.current?.focus({ preventScroll: true }));
  };

  const switchTo = (i) => {
    setCurrent(i);
    clearTransients();
    setSection(stamps[i].piece && !stamps[i].piece.eligible ? "compare" : "style");
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => headRef.current?.focus({ preventScroll: true }));
  };

  const clearStamps = () => {
    for (const u of photos.current.values()) URL.revokeObjectURL(u);
    photos.current.clear();
    setStamps([]); setCurrent(-1); clearTransients();
    setOutfit({ top: "6109", feet: "6404", bag: null }); setExtras({}); setWears({});
  };

  const submitUrl = (e) => {
    e.preventDefault();
    setUrlErr(""); setPending(null); setManualDraft(null);
    const m = matchProduct(url);
    if (!m) { setUrlErr("I couldn't read that link — it needs to be a full https product page."); return; }
    if (m.exact) return open({ kind: "piece", piece: m.exact });
    if (m.options.length) return setPending(m);
    setManualDraft({ url: m.url, host: new URL(m.url).hostname.replace(/^www\./, ""), name: "", spec: "", price: "", shipping: "" });
    setUrl("");
  };

  const addPhoto = (stampKey) => (f, u) => {
    const old = photos.current.get(stampKey);
    if (old) URL.revokeObjectURL(old);
    photos.current.set(stampKey, u);
    setStamps((prev) => prev.map((s) => (s.key === stampKey ? { ...s, photo: { url: u, name: f.name } } : s)));
  };
  const removePhoto = (stampKey) => () => {
    const old = photos.current.get(stampKey);
    if (old) { URL.revokeObjectURL(old); photos.current.delete(stampKey); }
    setStamps((prev) => prev.map((s) => (s.key === stampKey ? { ...s, photo: null } : s)));
  };

  // Outfit + compare tickets share one drag onto the lookbox.
  const drag = useStampDrag(jayaRef, (hs) => {
    const slot = slotOf(hs);
    if (slot) {
      setOutfit((o) => ({ ...o, [slot]: hs }));
      setNotice(`${stampPlates.find((p) => p.hs === hs)?.name || "Stamp"} on Jaya`);
    } else {
      setSel(hs);
      setNotice(`${pieces.find((p) => p.id === hs)?.name || "Ticket"} selected`);
    }
  });
  const extra = (hs) => extras[hs] || { owned: false, cost: "" };
  const setExtra = (hs, patch) => setExtras((prev) => ({ ...prev, [hs]: { ...extra(hs), ...patch } }));
  const outfitHs = OUTFIT_ORDER.map((s) => outfit[s]).filter(Boolean);
  const extraKnown = outfitHs.every((hs) => extra(hs).owned || parseMinor(extra(hs).cost) != null);
  const extraTotal = extraKnown ? outfitHs.reduce((sum, hs) => sum + (extra(hs).owned ? 0 : parseMinor(extra(hs).cost)), 0) : null;

  // piece-vs-piece comparison
  const aWears = activePiece ? validWear(`piece-${activePiece.id}`, activePiece.id === "cotton" ? 60 : 20) : null;
  const bWears = selPiece ? validWear(`piece-${selPiece.id}`, selPiece.id === "cotton" ? 60 : 20) : null;
  const aCost = activePiece ? costFor(activePiece, aWears ?? 20) : null;
  const bCost = selPiece ? costFor(selPiece, bWears ?? 20) : null;
  const cmp = activePiece?.eligible && selPiece?.eligible && aWears && bWears
    ? comparePieces(activePiece, aWears, selPiece, bWears) : null;

  // manual-vs-manual comparison
  const mWears = active?.kind === "manual" ? validWear(active.key, 20) : null;
  const oWears = selManual ? validWear(selManual.key, 20) : null;
  const mCost = active?.kind === "manual" ? costFor({ price: active.price, shipping: active.shipping }, mWears ?? 20) : null;
  const oCost = selManual ? costFor({ price: selManual.price, shipping: selManual.shipping }, oWears ?? 20) : null;
  const manualCmp = active?.kind === "manual" && selManual && mWears && oWears && mCost?.delivered != null && oCost?.delivered != null
    ? comparePieces({ ...active, eligible: true }, mWears, { ...selManual, eligible: true }, oWears)
    : null;

  const ghostPlate = drag.ghost ? lookPlates.find((p) => p.hs === drag.ghost.key) : null;
  const ghostPiece = drag.ghost && !ghostPlate ? pieces.find((p) => p.id === drag.ghost.key) : null;
  const heroJaya = <Jaya className="sh-jaya" fabric={activePiece ? FABRIC[activePiece.id] : "cotton"} top={outfit.top} feet={outfit.feet} bag={Boolean(outfit.bag)} mood="smile" />;

  // Photo-first gallery (docs/consumer-feel.md §7): retailer photos when the
  // piece data carries them, then the shopper's own photo, then the ink
  // illustration — labelled, never passed off as a photograph.
  const gallerySlides = productSlides({
    images: activePiece?.images || active?.images || [],
    photoUrl: active?.photo?.url || null,
    name: activePiece?.name || active?.name || "Piece",
    illustration: activePiece
      ? <GarmentArt width="150" height="178" fabric={FABRIC[activePiece.id]} title={`Ink study: ${activePiece.detail}`} />
      : <span className="sh-initial" aria-hidden="true">{(active?.name || "?")[0].toUpperCase()}</span>,
  });

  return (
    <div className="sh-page">
      <header className="sh-head">
        <Link to="/" className="sh-logo" style={displayFont}>jejak</Link>
        <p className="sh-folio">SHOPPING JOURNAL / 01</p>
        {/* The same four verbs as everywhere else — the shopping journal is
            its own designed surface, but wayfinding never changes shape. */}
        <nav className="sh-verbs" aria-label="Primary">
          <NavLink to="/trace" className={({ isActive }) => `sh-verb${isActive ? " sh-verb-on" : ""}`}>Scan</NavLink>
          <NavLink to="/market" className={({ isActive }) => `sh-verb${isActive ? " sh-verb-on" : ""}`}>Prices</NavLink>
          <NavLink to="/atlas" className={({ isActive }) => `sh-verb${isActive ? " sh-verb-on" : ""}`}>Atlas</NavLink>
          <NavLink to="/journal" className={({ isActive }) => `sh-verb${isActive ? " sh-verb-on" : ""}`}>Journal</NavLink>
        </nav>
        <Link to={featuredPaths.trace} className="sh-link">Trace →</Link>
      </header>

      <main className="sh-desk">
        {!active ? (
          <section className="sh-intro" aria-label="Start with a link">
            <div className="sh-intro-copy">
              <h1 ref={headRef} tabIndex={-1} style={displayFont}>
                Found something <em>you love?</em>
              </h1>
              <p className="sh-sub">Your second opinion before you buy.</p>
              <form className="sh-url" onSubmit={submitUrl}>
                <label htmlFor="sh-url">Product page link (https)</label>
                <div className="sh-url-row">
                  <input id="sh-url" type="text" inputMode="url" autoComplete="off" spellCheck="false"
                    placeholder="Paste a product link" value={url}
                    onChange={editUrl} />
                  <button type="submit" className="sh-primary">Make a stamp</button>
                </div>
                {urlErr ? <p className="sh-err" role="alert">{urlErr}</p> : null}
              </form>
              <button type="button" className="sh-secondary"
                onClick={() => open({ kind: "piece", piece: pieces[0] })}>
                Try the Lucy &amp; Yak example
              </button>
              <p className="sh-note">
                UK prototype · five checked Lucy &amp; Yak variants · other UK links use your details
              </p>
              {stamps.length ? (
                <div className="sh-stamps-row" role="group" aria-label="Your stamps">
                  <span className="sh-note">Your stamps:</span>
                  {stamps.map((s, i) => (
                    <button key={s.key} type="button" className="sh-mini" onClick={() => switchTo(i)}>
                      {s.piece?.name || s.name}
                    </button>
                  ))}
                  <button type="button" className="sh-mini" onClick={clearStamps}>Clear stamps</button>
                </div>
              ) : null}
              {pending ? (
                <div className="sh-pending" role="group" aria-label="Pick the exact variant">
                  <p>Which version is it? I won&rsquo;t guess.</p>
                  <div className="sh-rail">
                    {pending.options.map((p) => <PieceTicket key={p.id} p={p} onPick={(x) => open({ kind: "piece", piece: x })} />)}
                  </div>
                  <button type="button" className="sh-mini" onClick={() => {
                    setManualDraft({ url: pending.url, host: new URL(pending.url).hostname.replace(/^www\./, ""), name: "", spec: "", price: "", shipping: "" });
                    setPending(null);
                  }}>None of these — enter details myself</button>
                </div>
              ) : null}
              {manualDraft ? (
                <ManualForm draft={manualDraft} setDraft={setManualDraft}
                  onDone={(entry) => open({ kind: "manual", ...entry })} onCancel={() => setManualDraft(null)} />
              ) : null}
              <div className="sh-rail" role="group" aria-label="Five checked Lucy and Yak variants">
                {pieces.map((p) => <PieceTicket key={p.id} p={p} onPick={(x) => open({ kind: "piece", piece: x })} />)}
              </div>
            </div>
            <div className="sh-hero-stamp">
              <div className="sh-jaya-stamp">
                <span className="sh-serial">JEJAK / 01</span>
                <Jaya className="sh-jaya" top="6109" feet="6404" bag pose="present" />
                <span className="sh-cancel" aria-hidden="true">UK · LISTED · 17 DEC 2026</span>
              </div>
              <p className="sh-jaya-cap">Hi, I&rsquo;m Jaya.</p>
            </div>
          </section>
        ) : (
          <section className="sh-open" aria-label="Stamp details">
            <div className="sh-left">
              <div className="sh-idstrip">
                <strong>{activePiece ? activePiece.brand : active.host}</strong>
                <span className="sh-wrap">{activePiece ? `${activePiece.detail} · ${money(activePiece.price)}` : `${active.name}${active.spec ? ` · ${active.spec}` : ""}`}</span>
                {activePiece ? <span>{activePiece.checked} · not live stock</span> : <span>your details · check the listing</span>}
                <a href={activePiece ? activePiece.url : active.url} target="_blank" rel="noreferrer" className="sh-link">Open listing ↗</a>
                <WatchButton item={{ key: `shop:${activePiece?.id || active.key}`, name: activePiece?.name || active.name, priceMinor: activePiece ? activePiece.price : active.price, currency: item.currency, url: activePiece ? activePiece.url : active.url }} />
                <button type="button" className="sh-mini" onClick={() => { setCurrent(-1); clearTransients(); }}>New piece</button>
                {stamps.length ? <button type="button" className="sh-mini" onClick={clearStamps}>Clear stamps</button> : null}
              </div>

              <div ref={jayaRef} className={`sh-lookbox${drag.dragging ? " sh-lookbox-drag" : ""}${drag.over ? " sh-lookbox-over" : ""}`}
                data-drop-hint={drag.dragging ? "Drop here" : undefined}>
                {!activePiece ? (
                  <div className="sh-bigticket">
                    <span className="sh-initial" aria-hidden="true">{(active.name || "?")[0].toUpperCase()}</span>
                    <p className="sh-wrap"><strong>{active.name}</strong>{active.spec ? ` · ${active.spec}` : ""}</p>
                    <p>{active.host}</p>
                    <p>{money(active.price)} · your entry</p>
                    <p className="sh-note">{active.photo ? "Your photo is in the gallery below" : "Add a photo below"}</p>
                  </div>
                ) : section === "compare" && selPiece?.eligible && activePiece?.eligible ? (
                  <div className="sh-jaya-pair">
                    <Jaya className="sh-jaya-sm" fabric={FABRIC[activePiece.id]} top={outfit.top} feet={outfit.feet} bag={Boolean(outfit.bag)} />
                    <Jaya className="sh-jaya-sm" fabric={FABRIC[selPiece.id]} top={outfit.top} feet={outfit.feet} bag={Boolean(outfit.bag)} pose="present" />
                  </div>
                ) : heroJaya}
              </div>
              <ProductGallery slides={gallerySlides} ariaLabel={`Photos of ${activePiece ? activePiece.name : active.name}`} />
              <PhotoFlip key={active.key} photo={active.photo} onAdd={addPhoto(active.key)} onRemove={removePhoto(active.key)}
                alt="Your photo of this piece" />
              {stamps.length > 1 ? (
                <div className="sh-stamps-row" role="group" aria-label="Your stamps">
                  {stamps.map((s, i) => (
                    <button key={s.key} type="button" aria-pressed={i === current} className={`sh-mini${i === current ? " sh-mini-on" : ""}`}
                      onClick={() => switchTo(i)}>
                      {s.piece?.name || s.name}
                    </button>
                  ))}
                </div>
              ) : null}
              <p className="sh-live" aria-live="polite">{notice}</p>
            </div>

            <div className="sh-right">
              <h1 ref={headRef} tabIndex={-1} style={displayFont}>
                {section === "style" ? <>Would I actually <em>wear it?</em></>
                  : section === "reviews" ? <>What do people <em>think?</em></>
                  : <>Is the other ticket <em>worth it?</em></>}
              </h1>
              <nav className="sh-sections" aria-label="Sections">
                {[["style", activePiece ? "Style" : "My item"], ["reviews", "Reviews"], ["compare", "Compare"]].map(([k, label]) => (
                  <button key={k + label} type="button" aria-pressed={section === k}
                    className={`sh-tab${section === k ? " sh-tab-on" : ""}`} onClick={() => { setSection(k); }}>
                    {label}
                  </button>
                ))}
              </nav>
              {isBlack ? (
                <Link to={featuredPaths.trace} className="sh-link">Full evidence →</Link>
              ) : null}

              {section === "style" ? (
                <div className="sh-sec">
                  {activePiece ? (
                    activePiece.eligible ? (
                      <>
                        <p className="sh-quote">Try pieces you already own. This illustration shows a look, not the fit.</p>
                        <div className="sh-looks" role="group" aria-label="Outfit stamps — tap or drag onto Jaya">
                          {lookPlates.map((p) => {
                            const slot = slotOf(p.hs);
                            const on = outfit[slot] === p.hs;
                            return (
                              <button key={p.hs} type="button" {...drag.bind(p.hs)} aria-pressed={on}
                                className={`sh-look${on ? " sh-look-on" : ""}`}
                                onClick={() => { setOutfit((o) => ({ ...o, [slot]: p.hs })); setNotice(`${p.name} on Jaya`); }}>
                                <StampArt plate={p} index={stampPlates.indexOf(p)} className="sh-look-art" />
                                {on ? <span className="sh-tick" aria-hidden="true">✓</span> : null}
                                <span className="sr-only">{p.name}</span>
                              </button>
                            );
                          })}
                        </div>
                        <p className="sh-note">Drag stamps onto Jaya · tap one to wear it</p>
                        <button type="button" className="sh-mini" aria-pressed={Boolean(outfit.bag)}
                          onClick={() => setOutfit((o) => ({ ...o, bag: o.bag ? null : "4202" }))}>
                          {outfit.bag ? "Remove bag" : "Add bag"}
                        </button>
                        <fieldset className="sh-extras">
                          <legend>New spend on the extras? (your estimate)</legend>
                          {outfitHs.map((hs) => {
                            const plate = stampPlates.find((p) => p.hs === hs);
                            const ex = extra(hs);
                            return (
                              <div key={hs} className="sh-extra">
                                <span>{plate?.name}</span>
                                <label><input type="checkbox" checked={ex.owned} aria-label={`${plate?.name} already mine`}
                                  onChange={(e) => setExtra(hs, { owned: e.target.checked })} /> Already mine</label>
                                {!ex.owned ? (
                                  <label>Extra cost £<input type="text" inputMode="decimal" aria-label={`Extra cost for ${plate?.name}`}
                                    value={ex.cost} onChange={(e) => setExtra(hs, { cost: e.target.value })} placeholder="—" /></label>
                                ) : null}
                              </div>
                            );
                          })}
                          {extraTotal == null ? (
                            <p className="sh-note">Mark each extra as owned or name a cost — then I&rsquo;ll add it up.</p>
                          ) : (
                            <p className="sh-total">Illustrative spend: {money(activePiece.price + activePiece.shipping)} + {money(extraTotal)} extras = <strong>{money(activePiece.price + activePiece.shipping + extraTotal)}</strong></p>
                          )}
                        </fieldset>
                      </>
                    ) : (
                      <div className="sh-reviews">
                        <p className="sh-flag-big">{activePiece.id === "size" ? "Not a match for the UK 12 Regular example" : "Excluded"}</p>
                        <p>{activePiece.reason || "Not a like-for-like option."}</p>
                        <a href={activePiece.url} target="_blank" rel="noreferrer" className="sh-link">Its listing ↗</a>
                      </div>
                    )
                  ) : (
                    <ManualCost key={active.key} active={active} setStamps={setStamps} wears={mWears} setWears={(v) => setWear(active.key, v)} />
                  )}
                </div>
              ) : null}

              {section === "reviews" ? (
                <div className="sh-sec">
                  <p className="sh-quote">{isBlack ? "Which reviews match this pair?" : "What can I check myself?"}</p>
                  {isBlack ? (
                    <div className="sh-reviews">
                      <p className="sh-rating" style={displayFont}>{featuredReviewSnapshot.rating}<span> / 5 · {featuredReviewSnapshot.reviewCount.toLocaleString("en-GB")} reviews</span></p>
                      <div className="sh-swatches">
                        {featuredReviewSnapshot.versions.map((v, i) => (
                          <span key={v} className={`sh-sw sh-sw-${i}`}>{v}</span>
                        ))}
                      </div>
                      <p className="sh-note">Multiple versions — reviews aren&rsquo;t just this UK 12 Regular.</p>
                      <p className="sh-wear"><strong>{wearNotes[0].label} · {wearNotes[0].scope}</strong><br />{wearNotes[0].body}</p>
                      <a href={wearNotes[0].url} target="_blank" rel="noreferrer" className="sh-link">{wearNotes[0].source} ↗</a>
                    </div>
                  ) : (
                    <div className="sh-reviews">
                      <p>I don&rsquo;t have verified reviews for {activePiece ? `the ${activePiece.name.toLowerCase()} version` : "this piece"}.</p>
                      <a href={activePiece ? activePiece.url : active.url} target="_blank" rel="noreferrer" className="sh-link">Check its listing ↗</a>
                      <p className="sh-note">The group rating doesn&rsquo;t isolate this version.</p>
                    </div>
                  )}
                </div>
              ) : null}

              {section === "compare" ? (
                <div className="sh-sec">
                  <p className="sh-quote">Which would you reach for more often?</p>
                  {activePiece && !activePiece.eligible ? (
                    <div className="sh-reviews">
                      <p className="sh-flag-big">{activePiece.id === "size" ? "Not a match for the UK 12 Regular example" : "Excluded"}</p>
                      <p>{activePiece.reason}</p>
                      <a href={activePiece.url} target="_blank" rel="noreferrer" className="sh-link">Its listing ↗</a>
                      <button type="button" className="sh-secondary" onClick={() => open({ kind: "piece", piece: pieces[0] })}>Switch to the black cotton pair</button>
                    </div>
                  ) : activePiece ? (
                    <>
                      <div className="sh-rail" role="group" aria-label="Other tickets — tap or drag onto Jaya">
                        {comparePool.map((p) => (
                          <PieceTicket key={p.id} p={p} selected={sel === p.id} bind={drag.bind} onPick={(x) => { setSel(x.id); }} />
                        ))}
                      </div>
                      {!selPiece ? <p className="sh-note">Tap another ticket to compare it against {activePiece.name}.</p> : null}
                      {selPiece && !selPiece.eligible ? (
                        <div className="sh-reviews">
                          <p className="sh-flag-big">{selPiece.id === "size" ? "Not a match for the UK 12 Regular example" : "Excluded"}</p>
                          <p>{selPiece.reason}</p>
                          <a href={selPiece.url} target="_blank" rel="noreferrer" className="sh-link">Its listing ↗</a>
                        </div>
                      ) : null}
                      {selPiece?.eligible ? (
                        <>
                          <WearTable
                            aName={activePiece.name} aUrl={activePiece.url} aCost={aCost}
                            aWearKey={`piece-${activePiece.id}`} aDefault={activePiece.id === "cotton" ? 60 : 20}
                            bName={selPiece.name} bUrl={selPiece.url} bCost={bCost} bWearKey={`piece-${selPiece.id}`} bDefault={selPiece.id === "cotton" ? 60 : 20}
                            wears={wears} setWear={setWear} cmp={cmp} />
                          {cmp?.a?.delivered != null && cmp?.b?.delivered != null ? (
                            <p className="sh-fig sh-delta">
                              {cmp.a.delivered - cmp.b.delivered > 0
                                ? `${selPiece.name} is ${money(cmp.a.delivered - cmp.b.delivered)} less up front`
                                : `${selPiece.name} is ${money(cmp.b.delivered - cmp.a.delivered)} more up front`}
                            </p>
                          ) : null}
                          {isBlack && cmp ? (
                            <>
                              <Link to={featuredPaths.market} className="sh-primary sh-desk-link"
                                onClick={() => setFeaturedBuy((prev) => ({ ...prev, price: item.price, shipping: item.shipping, netResale: 0, wears: aWears, alternativeWears: bWears, alternativeCost: selPiece.price + selPiece.shipping, frequency: null, years: null, occasion: null, stage: 3 }))}>
                                Test on Price Desk
                              </Link>
                              <p className="sh-note">Uses listing prices and resets resale to £0.</p>
                            </>
                          ) : null}
                        </>
                      ) : null}
                    </>
                  ) : (
                    <div className="sh-reviews">
                      {manualOthers.length === 0 ? (
                        <p className="sh-note">Add a second link below and I&rsquo;ll put your two pieces side by side.</p>
                      ) : (
                        <>
                          <p className="sh-note">Compare {active.name} against another of your pieces — your prices, your links.</p>
                          <div className="sh-stamps-row">
                            {manualOthers.map((s) => (
                              <button key={s.key} type="button" aria-pressed={sel === s.key}
                                className={`sh-mini${sel === s.key ? " sh-mini-on" : ""}`} onClick={() => { setSel(s.key); }}>
                                {s.name}{s.spec ? ` · ${s.spec}` : ""} · {s.host}
                              </button>
                            ))}
                          </div>
                          {selManual ? (
                            <WearTable
                              aName={`A · ${active.name} · ${active.host}`} aUrl={active.url} aCost={mCost} aWearKey={active.key} aDefault={20}
                              bName={`B · ${selManual.name} · ${selManual.host}`} bUrl={selManual.url} bCost={oCost} bWearKey={selManual.key} bDefault={20}
                              wears={wears} setWear={setWear} cmp={manualCmp} />
                          ) : null}
                        </>
                      )}
                    </div>
                  )}
                </div>
              ) : null}

              <form className="sh-url sh-url-sm" onSubmit={submitUrl}>
                <label htmlFor="sh-url2">Add a link</label>
                <div className="sh-url-row">
                  <input id="sh-url2" type="text" inputMode="url" autoComplete="off" spellCheck="false"
                    placeholder="Paste a product link" value={url} onChange={editUrl} />
                  <button type="submit" className="sh-mini">Add</button>
                </div>
                {urlErr ? <p className="sh-err" role="alert">{urlErr}</p> : null}
              </form>
              {pending ? (
                <div className="sh-pending" role="group" aria-label="Pick the exact variant">
                  <p>Which version?</p>
                  <div className="sh-rail">{pending.options.map((p) => <PieceTicket key={p.id} p={p} onPick={(x) => open({ kind: "piece", piece: x })} />)}</div>
                  <button type="button" className="sh-mini" onClick={() => {
                    setManualDraft({ url: pending.url, host: new URL(pending.url).hostname.replace(/^www\./, ""), name: "", spec: "", price: "", shipping: "" });
                    setPending(null);
                  }}>None of these — enter details myself</button>
                </div>
              ) : null}
              {manualDraft ? (
                <ManualForm draft={manualDraft} setDraft={setManualDraft}
                  onDone={(entry) => open({ kind: "manual", ...entry })} onCancel={() => setManualDraft(null)} />
              ) : null}
            </div>
          </section>
        )}
      </main>
      {ghostPlate
        ? createPortal(
            <div className="drag-ghost" aria-hidden="true" style={{ transform: `translate(${drag.ghost.x}px, ${drag.ghost.y}px)` }}>
              <StampArt plate={ghostPlate} index={stampPlates.indexOf(ghostPlate)} className="sh-look-art" />
            </div>, document.body)
        : null}
      {ghostPiece
        ? createPortal(
            <div className="drag-ghost" aria-hidden="true" style={{ transform: `translate(${drag.ghost.x}px, ${drag.ghost.y}px)` }}>
              <GarmentArt width="44" height="54" fabric={FABRIC[ghostPiece.id]} title="" />
            </div>, document.body)
        : null}
    </div>
  );
}

// Shopper-entered piece: their own link, name, spec and prices.
function ManualForm({ draft, setDraft, onDone, onCancel }) {
  const [err, setErr] = useState("");
  const submit = (e) => {
    e.preventDefault();
    const price = parseMinor(draft.price);
    if (price == null) { setErr("I need a £ item price (e.g. 59 or 59.00)."); return; }
    if (String(draft.shipping).trim() !== "" && !parseShipping(draft.shipping).known && !/^0(?:\.00?)?$/.test(draft.shipping.trim())) {
      setErr("Delivery should be a £ amount — or leave it blank if you don't know.");
      return;
    }
    const ship = parseShipping(draft.shipping);
    onDone({
      url: draft.url, host: draft.host, name: draft.name.trim() || "Your piece",
      spec: draft.spec.trim(), price, shipping: ship.known ? ship.value : null,
      photo: null,
    });
  };
  const f = (k) => ({ value: draft[k], onChange: (e) => setDraft((d) => ({ ...d, [k]: e.target.value })) });
  return (
    <form className="sh-manual" onSubmit={submit}>
      <p className="sh-note sh-wrap">I couldn&rsquo;t match this link to a checked variant at <strong>{draft.host}</strong>. Enter the listing details you see.</p>
      <label>What is it?<input type="text" {...f("name")} placeholder="e.g. Wool cardigan" /></label>
      <label>Colour / size<input type="text" {...f("spec")} placeholder="e.g. Oat · M" /></label>
      <label>Item price £<input type="text" inputMode="decimal" {...f("price")} placeholder="59.00" /></label>
      <label>Delivery £<input type="text" inputMode="decimal" {...f("shipping")} placeholder="blank = I don’t know" /></label>
      {err ? <p className="sh-err" role="alert">{err}</p> : null}
      <div className="sh-row">
        <button type="submit" className="sh-primary">Add to my stamps</button>
        <button type="button" className="sh-mini" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

// Manual stamp: shopper's own numbers, editable delivery, wears slider.
function ManualCost({ active, setStamps, wears, setWears }) {
  const tickWears = useSliderTick(10);
  const [ship, setShip] = useState(active.shipping == null ? "" : (active.shipping / 100).toFixed(2));
  const [err, setErr] = useState("");
  const w = wears ?? 20;
  const cost = wears == null ? null : costFor({ price: active.price, shipping: active.shipping }, w);
  const saveShip = () => {
    const s = parseShipping(ship);
    if (String(ship).trim() !== "" && !s.known) { setErr("A £ amount, or blank if unknown."); return; }
    setErr("");
    setStamps((prev) => prev.map((x) => (x.key === active.key ? { ...x, shipping: s.known ? s.value : null } : x)));
  };
  return (
    <div className="sh-manual-cost">
      <p className="sh-wrap"><strong>{active.name}</strong>{active.spec ? ` · ${active.spec}` : ""}</p>
      <p className="sh-fig">
        {money(active.price)}{active.shipping == null ? " · delivery unknown" : ` + ${money(active.shipping)} = ${money(active.price + active.shipping)}`}
      </p>
      <label className="sh-wears">Delivery £ (blank = unknown)
        <span className="sh-url-row">
          <input type="text" inputMode="decimal" aria-label="Delivery in pounds" value={ship}
            onChange={(e) => setShip(e.target.value)} placeholder="—" />
          <button type="button" className="sh-mini" onClick={saveShip}>Save</button>
        </span>
      </label>
      {err ? <p className="sh-err" role="alert">{err}</p> : null}
      <label className="sh-wears">How often would you wear it? <strong>{wears ?? "—"}</strong>
        <input type="range" min="1" max="200" step="1" aria-label="Wears" value={w} onChange={(e) => { tickWears(Number(e.target.value)); setWears(e.target.value); }} />
      </label>
      <p className="sh-total">
        {wears == null ? "Choose a whole wear count."
          : active.shipping == null ? "Add a delivery figure for a per-wear cost."
          : `≈ ${money(cost.perWear)} per wear — your estimate`}
      </p>
      <a href={active.url} target="_blank" rel="noreferrer" className="sh-link">Back to the listing ↗</a>
    </div>
  );
}
