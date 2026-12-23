import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Renderer } from "@openuidev/react-lang";
import { useReducedMotion } from "framer-motion";
import { LoaderCircle, Sparkles, Plus, ScanLine, FileUp, X } from "lucide-react";
import { base44 } from "@/api/base44Client";
import ScreenShell from "@/components/ScreenShell";
import Specimen from "@/components/journal/Specimen";
import GarmentStamp from "@/components/journal/GarmentStamp";
import StampAlbum, { useAlbumRail } from "@/components/journal/StampAlbum";
import JournalButton from "@/components/journal/JournalButton";
import ProductGallery, { productSlides } from "@/components/journal/ProductGallery";
import DecisionSeal from "@/components/journal/DecisionSeal";
import { useApp } from "@/lib/AppContext";
import { useAuth } from "@/lib/AuthContext";
import { minor, benchmark, deal, basketMix, readComparables, defaultScenario, trueCost, stockScenario, wearDecision } from "@/lib/priceDesk";
import { marketSnapshot } from "@/lib/marketSnapshot";
import { featuredDungarees, featuredPaths } from "@/data/featuredDungarees";
import { marketLibrary, inspectMarketProgram, DeskContext, deskMoney } from "@/openui/market";
import { modulesFor, sheet, validateSheet } from "../../base44/shared/marketSheet";
import { useSliderTick } from "@/hooks/useSliderTick";

const displayFont = { fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' };

// Illustrative input rows only, not historic real prices; given in pence.
const SAMPLE_PIECES = [
  { name: "Everyday Hoodie", brand: "Studio North", quantity: 1, currency: "GBP", price: 12000, source: "sample", id: "hoodie" },
  { name: "Running Trainers", brand: "Field Works", quantity: 2, currency: "GBP", price: 9000, source: "sample", id: "trainers" },
];
const SAMPLE_COMPS = {
  hoodie: { ask: [7900, 8900, 9500, 10500, 12000], sold: [3800, 4400, 4800, 5500, 6200, 7000] },
  trainers: { ask: [8500, 9900, 10000, 11000, 12500], sold: [7200, 6900, 6100, 6400, 5600, 5900] },
};

const SCENARIO_PARTS = new Set(['MarginTicket("resell")', 'MarginTicket("stock")', 'StockRun("batch")', 'TrueCost("wear")']);

function money(minorUnits, currency) {
  return deskMoney(minorUnits, currency);
}

function rowLabel(row) {
  const label = row.kind === "ask" ? "Asking" : row.kind === "undated" ? "Undated sale (review only)" : "Sold";
  const post = row.shipping == null ? " · postage unknown" : row.shipping === 0 ? " · free delivery" : ` · postage ${money(row.shipping, row.currency)}`;
  return label + post;
}

// Synthetic sample rows: illustrative only, equally spaced date markers.
function sampleRows(piece, kind) {
  const prices = SAMPLE_COMPS[piece.id]?.[kind];
  if (!prices) return [];
  const dayMs = 86400000;
  return prices.map((price, i) => ({
    id: `sample-${piece.id}-${kind}-${i}`,
    kind,
    currency: piece.currency,
    price,
    title: `Illustrative ${kind === "ask" ? "listing" : "sale"} ${i + 1}`,
    url: null,
    date: kind === "sold"
      ? new Date(Date.now() - (prices.length - 1 - i) * (60 * dayMs / (prices.length - 1))).toISOString().slice(0, 10)
      : null,
    condition: "",
    source: "sample",
    synthetic: true,
  }));
}

function pieceKey(piece) {
  return `${piece.source}:${piece.id ?? piece.name}`;
}

// Pieces can carry display metadata (title/detail/specimen/selectorLabel) —
// snapshot and curated retail pieces use it so the desk never guesses names.
function pieceTitle(p) {
  return p.title ?? p.name;
}
function pieceDetail(p) {
  return p.detail ?? null;
}

function ModeSwitch({ mode, setMode }) {
  const modes = [["buy", "Buy"], ["resell", "Resell"], ["stock", "Stock"]];
  return (
    <div role="group" aria-label="Price desk mode" className="flex border-b border-journal-rule">
      {modes.map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={mode === key}
          onClick={() => setMode(key)}
          className={`flex-1 min-h-[44px] px-3 py-2 font-plexmono text-[11px] uppercase tracking-[0.14em] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp ${
            mode === key
              ? "bg-journal-ink text-journal-paper"
              : "text-journal-ink-soft hover:text-journal-ink hover:bg-journal-paper"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

// Red thread drawn as one continuous path from the tag's eyelet back to the
// garment; kept inside the tag so it can't drift, counter-rotated to stay level.
function PriceTag({ piece, markedPrice, caption = "price check", small = false }) {
  return (
    <div className={`relative rotate-[4deg] ${small ? "w-24" : "w-40"}`}>
      <div className={`relative border border-journal-rule bg-journal-paper shadow-[4px_6px_0_0_rgba(30,27,22,0.16)] ${small ? "px-2 pb-1.5 pt-3.5" : "px-4 pb-3 pt-5"}`}>
        <div className={`absolute ${small ? "-top-1 h-2.5 w-2.5" : "-top-1 h-3.5 w-3.5"} left-1/2 -translate-x-1/2 rounded-full border-2 border-journal-ink bg-journal-paper-deep`} />
        <p className="border-b border-dashed border-journal-rule pb-1 text-center font-plexmono text-[8px] uppercase tracking-[0.18em] text-journal-ink-soft">
          {caption}
        </p>
        <p className={`mt-1.5 text-center font-serif-display leading-none text-journal-ink ${small ? "text-2xl" : "text-4xl"}`} style={displayFont}>
          {money(markedPrice, piece.currency)}
        </p>
        {!small && (
          <>
            <p className="mt-1 break-words text-center font-hand text-base leading-none text-journal-ink-soft">
              {piece.brand || "unbranded"}
            </p>
            <div className="mt-3 flex h-5 items-stretch justify-center gap-[2px]" aria-hidden="true">
              {[3, 1, 2, 1, 4, 1, 1, 3, 1, 2, 1, 3].map((w, i) => (
                <span key={i} className="bg-journal-ink" style={{ width: w }} />
              ))}
            </div>
            <p className="mt-1 text-center font-plexmono text-[8px] tracking-[0.3em] text-journal-ink-soft">
              {piece.id ? String(piece.id).toUpperCase().slice(0, 10) : "PIECE"}
            </p>
          </>
        )}
      </div>
      <svg aria-hidden="true" viewBox="0 0 100 40" preserveAspectRatio="none"
        className={`pointer-events-none absolute z-10 -rotate-[4deg] origin-right overflow-visible ${small ? "right-1/2 top-0 h-9 w-[calc(100vw-10rem)]" : "right-1/2 top-0 h-9 w-[114px]"}`}>
        <path
          d={small ? "M 0 95 C 30 -5 63 22 78 5 Q 96 -9 100 2" : "M 0 -12 C 45 -35 40 5 68 -8 Q 95 -23 100 3"}
          fill="none" stroke="var(--j-stamp)" vectorEffect="non-scaling-stroke"
          strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function ImportReview({ staged, onToggle, onApply, onCancel }) {
  const chosen = staged.rows.filter((r) => r.checked).length;
  const [query, setQuery] = useState("");
  const shown = staged.rows.filter((r) => r.title.toLowerCase().includes(query.trim().toLowerCase()));
  const hasUndated = staged.rows.some((r) => r.kind === "undated");
  return (
    <div className="mt-3 border border-journal-rule bg-journal-card p-3">
      <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft">
        Review before adding — tick the rows that match on model, size and condition. They may not be exact matches.
        {staged.skipped > 0 ? ` ${staged.skipped} row${staged.skipped === 1 ? "" : "s"} skipped by the importer.` : ""}
      </p>
      {hasUndated && (
        <p className="mt-1 font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-stamp">
          No sale date: you can keep these rows for reference, but they cannot affect medians, history or resale assumptions.
        </p>
      )}
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Filter by style code or title"
        aria-label="Filter staged rows by style code or title"
        className="mt-2 w-full border border-journal-rule bg-journal-paper px-2 py-1.5 font-grotesk text-[13px] text-journal-ink placeholder:text-journal-ink-soft/70"
      />
      <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto">
        {shown.map((row) => (
          <li key={row.id} className="flex items-start gap-2 border border-journal-rule/60 bg-journal-paper px-2 py-1.5">
            <input
              id={`imp-${row.id}`}
              type="checkbox"
              checked={row.checked}
              onChange={() => onToggle(row.id)}
              className="mt-1 h-4 w-4 shrink-0 accent-[#C8442B]"
            />
            <label htmlFor={`imp-${row.id}`} className="min-w-0 flex-1 cursor-pointer">
              <span className="block break-words text-[13px] text-journal-ink">{row.title}</span>
              <span className="block font-plexmono text-[9px] uppercase tracking-[0.08em] text-journal-ink-soft">
                {rowLabel(row)}{row.date ? ` · ${row.date}` : ""}{row.condition ? ` · ${row.condition}` : ""}{row.merchant ? ` · ${row.merchant}` : ""}
                {" · item "}{money(row.price, row.currency)}
                {row.shipping != null ? ` · delivered ${money(row.price + row.shipping, row.currency)}` : " · delivered unknown"}
                {row.url ? (
                  <> · <a href={row.url} target="_blank" rel="noopener noreferrer" className="underline decoration-journal-stamp underline-offset-2" onClick={(e) => e.stopPropagation()}>listing</a></>
                ) : null}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={onApply} disabled={!chosen}
          className="inline-flex min-h-[44px] items-center rounded-[2px] bg-journal-ink px-4 py-2 font-grotesk text-sm font-medium text-journal-paper shadow-[3px_3px_0_0_var(--j-stamp)] disabled:opacity-40">
          Keep {chosen || ""} record{chosen === 1 ? "" : "s"}
        </button>
        <button type="button" onClick={onCancel}
          className="min-h-[44px] font-grotesk text-sm text-journal-ink-soft underline underline-offset-4 hover:text-journal-ink">
          Discard
        </button>
      </div>
    </div>
  );
}

// Keyed wrapper: a new ?piece= link on the same route remounts the desk.
export default function Market() {
  const location = useLocation();
  return <MarketDesk key={location.search} />;
}

function MarketDesk() {
  const location = useLocation();
  const albumRail = useAlbumRail();
  const reduce = useReducedMotion();
  const tickStage = useSliderTick(1);
  const tickPrice = useSliderTick(500); // £5 detents on the price slider
  const { product, market, photo, customPrice, featuredBuy, setFeaturedBuy, reset } = useApp();
  const { isAuthenticated } = useAuth();
  const deskState = location.state || {};
  const deskKind = deskState.desk;

  const initialPieces = useMemo(() => {
    // A scan/receipt/journal sends priced pieces via history state; a scan
    // without them still builds one from the live session product.
    if (Array.isArray(deskState.pieces) && deskState.pieces.length) {
      return deskState.pieces
        .filter((p) => p && p.name && Number.isInteger(p.price) && p.price > 0)
        .map((p, i) => ({
          quantity: 1, brand: "", ...p, id: p.id ?? `line-${i}`,
          source: p.source || deskKind,
          photo: deskKind === "scan" && product && p.id === product.id ? photo : null,
        }));
    }
    if (deskKind === "scan") {
      const m = product?.markets?.[market];
      const price = m ? minor(customPrice ?? m.price) : null;
      if (m && price) {
        return [{
          name: product.name, brand: product.brand || "", quantity: 1,
          currency: m.currency, price, source: "scan", id: product.id,
          adjusted: customPrice != null, photo,
        }];
      }
      // A scan with no price lands on an empty desk, not the sample.
      return [];
    }
    const featured = new URLSearchParams(location.search).get("piece") === featuredDungarees.slug;
    return featured ? [featuredDungarees] : [...marketSnapshot, featuredDungarees, ...SAMPLE_PIECES];
  }, []);

  const [pieces, setPieces] = useState(initialPieces);
  const [activeIdx, setActiveIdx] = useState(0);
  const [mode, setMode] = useState("buy");
  const [evidenceOnly, setEvidenceOnly] = useState(false);
  const [imports, setImports] = useState(() =>
    // The reviewed eBay snapshot behaves like pre-vetted imports: same
    // exclusions, dedupe and evidence-only handling.
    Object.fromEntries(marketSnapshot.map((p) => [pieceKey(p), p.rows]))); // pieceKey -> rows[]
  const [excluded, setExcluded] = useState({}); // pieceKey -> Set(ids)
  const [overridesByKey, setOverridesByKey] = useState({});
  const [featuredOfferId, setFeaturedOfferId] = useState(null); // featured buy offer selection — page-local, never persisted
  const [lastEdit, setLastEdit] = useState(null); // originating featured patch, for undo validity
  const [staged, setStaged] = useState(null); // {forKey, rows, skipped}
  const [rowQuery, setRowQuery] = useState("");
  const [importError, setImportError] = useState(null);
  const [addingPiece, setAddingPiece] = useState(false);
  const [draft, setDraft] = useState({ name: "", brand: "", currency: "GBP", price: "" });
  const [formError, setFormError] = useState(null);
  const [program, setProgram] = useState(null); // model-composed canonical sheet
  const [composeState, setComposeState] = useState({ status: "idle", error: null });
  const composeToken = useRef(0);
  const importToken = useRef(0);
  const fileInput = useRef(null);
  const stagedRef = useRef(null);

  const piece = pieces[Math.min(activeIdx, Math.max(pieces.length - 1, 0))] ?? null;
  const key = piece ? pieceKey(piece) : "empty";
  const importedRows = piece ? (imports[key] || []) : [];
  const excludedIds = excluded[key] || new Set();
  const hasRealEvidence = importedRows.length > 0;

  const baseRows = useMemo(() => {
    if (!piece) return [];
    if (hasRealEvidence) return importedRows;
    if (piece.source === "sample") return [...sampleRows(piece, "ask"), ...sampleRows(piece, "sold")];
    return [];
  }, [hasRealEvidence, importedRows, piece]);

  // Excluded rows are out of the scale, the benchmark and the trail entirely.
  const visibleRows = useMemo(
    () => (evidenceOnly ? importedRows : baseRows).filter((r) => !excludedIds.has(r.id)),
    [evidenceOnly, importedRows, baseRows, excludedIds],
  );

  // Undated sale records stay inspectable but never feed prices or history.
  const eligible = visibleRows.filter((r) => r.kind !== "undated");
  const reviewCount = visibleRows.length - eligible.length;

  const askRows = visibleRows.filter((r) => r.kind === "ask");
  const soldRows = visibleRows.filter((r) => r.kind === "sold");
  const bench = useMemo(() => ({
    ask: benchmark(askRows, "ask", piece?.currency || "GBP"),
    sold: benchmark(soldRows, "sold", piece?.currency || "GBP"),
  }), [askRows, soldRows, piece?.currency]);

  const scenarioKey = `${key}:${mode}`;
  // The featured example's Buy edits persist through in-app navigation via
  // AppContext (memory only — a reload resets them, never a stored value).
  const featuredBuyMode = piece === featuredDungarees && mode === "buy";
  const focusBuy = featuredBuyMode && !evidenceOnly;
  const overrides = featuredBuyMode ? featuredBuy : (overridesByKey[scenarioKey] || {});
  // The resell desk inherits the buy desk's delivered cost as its default
  // acquisition figure; unknown delivery means the user must enter it.
  const buy = { ...defaultScenario(piece ?? { price: 1 }, bench.sold.median), ...(piece === featuredDungarees ? featuredBuy : overridesByKey[`${key}:buy`]) };
  const acquisition = piece ? trueCost(buy)?.delivered : null;
  const scenario = piece ? { ...defaultScenario(piece, bench.sold.median), ...overrides } : defaultScenario({ price: 1 }, null);
  if (featuredBuyMode) scenario.offerId = featuredOfferId;
  if (mode === "resell" && overrides.price === undefined && acquisition != null) scenario.price = acquisition;
  const missingCost = mode === "resell" && acquisition == null && overrides.price === undefined;
  const updateScenario = useCallback((patch) => {
    if (featuredBuyMode) {
      // Only monetary/slider assumptions persist — offer selection stays
      // page-local so it cannot leak into another entry or visit.
      if ("offerId" in patch) setFeaturedOfferId(patch.offerId);
      const rest = { ...patch };
      delete rest.offerId;
      setFeaturedBuy((prev) => ({ ...prev, ...rest }));
      setLastEdit(patch);
      return;
    }
    setOverridesByKey((prev) => ({
      ...prev,
      [scenarioKey]: { ...prev[scenarioKey], ...patch },
    }));
  }, [scenarioKey, featuredBuyMode, setFeaturedBuy]);
  const resetScenario = useCallback(() => {
    if (featuredBuyMode) {
      setFeaturedOfferId(null);
      setFeaturedBuy({});
      setLastEdit(null);
      return;
    }
    setOverridesByKey((prev) => ({ ...prev, [scenarioKey]: {} }));
  }, [scenarioKey, featuredBuyMode, setFeaturedBuy]);
  const hasOverrides = Object.keys(overrides).length > 0;
  const saleIsDefault = overrides.salePrice === undefined;

  const resell = piece && !missingCost ? deal({
    price: scenario.salePrice, feePct: scenario.feePct, overhead: scenario.overhead,
    targetPct: 0, units: 1, soldUnits: 1, cost: scenario.price,
  }) : null;
  const stock = piece ? stockScenario(scenario) : null;
  const cost = piece ? trueCost(scenario) : null;
  const wear = piece && mode === "buy" ? wearDecision(scenario) : null;

  // Stable slider ceiling: piece price and sold benchmark only — never the
  // controlled value, so dragging can't run away.
  const sliderMax = piece ? Math.min(999999999, Math.max(piece.price * 2, (bench.sold.high || 0) * 2, 30000, acquisition || 0, overrides.price || 0, overrides.salePrice || 0, overrides.cost || 0)) : 30000;

  // A sample piece with real imports behaves as a real item; a manual or
  // imported collection never mixes with the fictional sample pieces.
  // Snapshot pieces are single reviewed offers — never pooled into a basket
  // with samples, manual pieces or each other.
  const mixPieces = piece && piece.source !== "snapshot" && piece.source !== "retail"
    ? pieces.filter((p) => p.currency === piece.currency && p.source !== "snapshot" && p.source !== "retail" &&
        (piece.source === "sample"
          ? !hasRealEvidence && !evidenceOnly && p.source === "sample"
          : p.source !== "sample"))
    : [];
  const mix = mixPieces.length > 1 ? basketMix(mixPieces) : null;

  const context = {
    mode,
    asks: askRows.length > 0,
    sold: soldRows.length > 0,
    basket: !!mix,
  };

  const localProgram = useMemo(() => {
    const parts = modulesFor(context).filter((p) => !evidenceOnly || !SCENARIO_PARTS.has(p));
    return sheet(parts);
     
  }, [mode, context.asks, context.sold, context.basket, evidenceOnly]);

  // The rendered program: validated model output, or the local composition.
  // Evidence-only always renders the local sheet — no scenario modules.
  const modelProgram = !evidenceOnly && program && validateSheet(program, context) && !inspectMarketProgram(program).errors.length
    ? program
    : null;
  const activeProgram = modelProgram ?? localProgram;
  const sheetInspection = useMemo(() => inspectMarketProgram(activeProgram), [activeProgram]);

  const invalidate = useCallback(() => {
    composeToken.current++;
    setProgram(null);
    setComposeState({ status: "idle", error: null });
  }, []);

  const cancelImport = useCallback(() => {
    importToken.current++;
    setStaged(null);
    setImportError(null);
    setRowQuery("");
  }, []);

  const selectPiece = (idx) => {
    setActiveIdx(idx);
    cancelImport();
    invalidate();
  };

  const openImport = () => {
    cancelImport();
    fileInput.current?.click();
  };

  useEffect(() => {
    if (staged) stagedRef.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [staged, reduce]);

  const onFiles = async (event) => {
    const files = [...(event.target.files || [])];
    event.target.value = "";
    const id = ++importToken.current;
    setImportError(null);
    if (!files.length || !piece) return;
    try {
      const accepted = [];
      let skipped = 0;
      const seen = new Set(importedRows.map((r) => r.id));
      for (const file of files) {
        if (file.size > 2 * 1024 * 1024) throw new Error(`${file.name} is over 2 MB.`);
        const payload = JSON.parse(await file.text());
        if (id !== importToken.current) return;
        const out = readComparables(payload, piece.currency);
        skipped += out.skipped;
        for (const row of [...out.accepted, ...out.undated]) {
          if (seen.has(row.id)) { skipped++; continue; }
          seen.add(row.id);
          accepted.push({ ...row, checked: false });
        }
      }
      if (id !== importToken.current) return;
      if (!accepted.length) {
        setImportError(skipped ? `Nothing usable — ${skipped} row${skipped === 1 ? "" : "s"} skipped.` : "No rows in those exports.");
        return;
      }
      setStaged({ forKey: key, rows: accepted, skipped });
    } catch (err) {
      if (id !== importToken.current) return;
      setImportError(err instanceof Error ? err.message : "Could not read that file.");
    }
  };

  const applyStaged = () => {
    if (!staged || staged.forKey !== key) return;
    const chosen = staged.rows.filter((r) => r.checked).map(({ checked, ...row }) => row);
    if (chosen.length) {
      const firstImport = !(imports[key] || []).length;
      setImports((prev) => ({ ...prev, [key]: [...(prev[key] || []), ...chosen] }));
      if (firstImport) {
        // Real rows replace synthetic ones — any sale assumption built on the
        // synthetic sold median is stale.
        setOverridesByKey((prev) => {
          const next = { ...prev };
          delete next[`${key}:resell`];
          return next;
        });
      }
    }
    setStaged(null);
    invalidate();
  };

  const toggleRow = (id) => {
    // An excluded offer can no longer be cited as the observed ask.
    if (scenario.offerId === id) updateScenario({ offerId: null });
    setExcluded((prev) => {
      const next = new Set(prev[key] || []);
      if (next.has(id)) next.delete(id); else next.add(id);
      return { ...prev, [key]: next };
    });
    invalidate();
  };

  const addPiece = (event) => {
    event.preventDefault();
    const name = draft.name.trim();
    const price = minor(draft.price);
    if (!name) { setFormError("Give the piece a name."); return; }
    if (!price) { setFormError("Enter a positive price like 45 or 45.00."); return; }
    setFormError(null);
    const next = { name: name.slice(0, 80), brand: draft.brand.trim().slice(0, 60), quantity: 1, currency: draft.currency, price, source: "custom", id: `piece-${Date.now()}` };
    setPieces((prev) => [...prev, next]);
    setActiveIdx(pieces.length);
    setAddingPiece(false);
    setDraft({ name: "", brand: "", currency: "GBP", price: "" });
    cancelImport();
    invalidate();
  };

  const compose = async () => {
    if (!isAuthenticated || evidenceOnly) return;
    const token = ++composeToken.current;
    setComposeState({ status: "loading", error: null });
    try {
      const response = await base44.functions.invoke("openuiMarket", context);
      const data = response?.data ?? response;
      if (token !== composeToken.current) return; // stale — piece/mode changed
      const canonical = data?.ok ? validateSheet(data.program, context) : null;
      if (!canonical || inspectMarketProgram(canonical).errors.length) {
        throw new Error("The model's sheet failed validation — kept the local one.");
      }
      setProgram(canonical);
      setComposeState({ status: "done", error: null });
    } catch (err) {
      if (token !== composeToken.current) return;
      setComposeState({ status: "error", error: err instanceof Error ? err.message : "Composition unavailable." });
    }
  };

  // Sticker/delivery is the only possibly observed figure — the snapshot
  // ticket or a selected offer; once edited, every stage is an assumption.
  const cited = scenario.offerId != null
    ? importedRows.find((r) => r.id === scenario.offerId && !excludedIds.has(r.id))
    : null;
  const observed = cited != null && cited.price === scenario.price && (cited.shipping ?? null) === scenario.shipping;

  // The decision receipt's evidence basis. A retail piece pinned to its
  // brand-published figures counts as observed; once edited it is a scenario.
  const retailObserved = piece?.source === "retail" && !cited
    && scenario.price === piece.price && (scenario.shipping ?? null) === (piece.shipping ?? null);
  const sealEvidenceKind = !piece ? "none"
    : piece.source === "sample" && !hasRealEvidence ? "sample"
    : piece.source === "snapshot" ? "snapshot"
    : piece.source === "retail" ? "retail"
    : importedRows.length ? "imported"
    : "none";
  // Editing any input remounts the seal — a seal belongs to one exact scenario.
  const sealKey = piece ? `${key}:${mode}:${JSON.stringify([
    scenario.price, scenario.shipping, scenario.wears, scenario.netResale,
    scenario.alternativeCost, scenario.alternativeWears, scenario.stage, scenario.offerId,
    scenario.salePrice, scenario.feePct, scenario.overhead, scenario.cost,
    scenario.inbound, scenario.markdownPct, scenario.units, scenario.soldUnits, scenario.targetPct,
  ])}` : "empty";
  const [sealedOnce, setSealedOnce] = useState(false);
  useEffect(() => setSealedOnce(false), [sealKey]);
  const sealVerdict = mode === "buy" ? cost : mode === "resell" ? resell : stock;

  // Headline result per mode — editorial, with the vermilion accent on the
  // price difference only. Evidence-only hides every scenario number.
  const headline = (() => {
    if (!piece) return { accent: "Nothing on the desk", rest: "add a piece or a receipt to start" };
    if (evidenceOnly) {
      return hasRealEvidence
        ? { accent: `${eligible.length}`, rest: `reviewed comparison${eligible.length === 1 ? "" : "s"} on the desk` }
        : { accent: "Evidence only", rest: "no scenarios or sample comparisons shown" };
    }
    if (mode === "buy") {
      const values = [scenario.price, cost?.delivered, cost?.adjusted, cost?.perWear];
      const labels = ["sticker price", "with delivery", "after resale", "per wear"];
      const value = values[scenario.stage];
      if (value == null) return { accent: "Postage unknown", rest: "add delivery to finish the receipt" };
      const truth = scenario.stage <= 1
        ? (observed
          ? (cited.source === "snapshot" ? "asking price" : "imported offer")
          : "scenario")
        : "assumption";
      return {
        accent: `${value < 0 ? "hypothetical surplus " : ""}${money(Math.abs(value), piece.currency)}`,
        rest: `${labels[scenario.stage]} · ${truth}`,
      };
    }
    if (mode === "resell") {
      if (missingCost) return { accent: "Buy cost needed", rest: "confirm total including delivery" };
      if (!resell) return { accent: "Unworkable", rest: "this scenario cannot be computed" };
      return {
        accent: `${resell.contribution < 0 ? "−" : "+"}${money(Math.abs(resell.contribution), piece.currency)}`,
        rest: "contribution per sale",
      };
    }
    if (!stock) return { accent: "Unworkable", rest: "this scenario cannot be computed" };
    if (stock.ceiling == null) return { accent: "No workable buy price", rest: "at this margin" };
    const brokeEven = stock.breakEven != null && stock.breakEven <= scenario.units;
    return {
      accent: `${money(stock.ceiling, piece.currency)}`,
      rest: brokeEven ? `max supplier price · break-even ${stock.breakEven} sold` : "max supplier price · cannot break even on this batch",
    };
  })();

  // One-click comparison to the cheapest same-size snapshot ask with known
  // delivery — snapshot rows only, never imported offers.
  const snapshotAsks = askRows.filter((r) => r.source === "snapshot" && r.shipping != null);
  const lowest = snapshotAsks.slice().sort((a, b) => (a.price + a.shipping) - (b.price + b.shipping))[0];
  const gap = lowest && cost?.delivered != null ? cost.delivered - lowest.price - lowest.shipping : null;
  const showCompare = mode === "buy" && !evidenceOnly && scenario.stage === 1
    && observed && cited.source === "snapshot"
    && snapshotAsks.some((r) => r.id === scenario.offerId);

  const mainSliderLabel = mode === "stock" ? "Selling price" : mode === "resell" ? "Total buy cost incl. delivery" : "Price under review";

  const sourceBadge = piece === featuredDungarees
    ? { label: `Brand listing · ${piece.checked} · example`, tone: "ink" }
    : piece?.source === "snapshot"
    ? { label: "eBay UK · 16 Dec 2026 · snapshot", tone: "ink" }
    : piece?.source === "sample"
    ? (hasRealEvidence
      ? { label: "Illustrative item · imported comparisons", tone: "ink" }
      : { label: "Illustrative sample", tone: "stamp" })
    : piece?.source === "scan" && !piece.adjusted
    ? { label: "Scan · estimated price", tone: "ink" }
    : { label: hasRealEvidence ? "Imported comparisons" :
        { scan: "Your scan", receipt: "From your receipt", journal: "From your journal", custom: "Your piece" }[piece?.source] || "On the desk",
        tone: "ink" };

  // The hanging tag follows the cost stage — captioned so a per-wear figure
  // can never be misread as a price. Evidence only restores the ticket.
  const tagStages = ["sticker", "delivered", "after resale", "per wear"];
  const tagValues = [scenario.price, cost?.delivered, cost?.adjusted, cost?.perWear];
  const showStage = mode === "buy" && !evidenceOnly && tagValues[scenario.stage] != null;
  const tagValue = evidenceOnly ? piece?.price : showStage ? tagValues[scenario.stage] : scenario.price;
  const tagCaption = evidenceOnly ? "ticket"
    : missingCost ? "sticker"
    : mode === "resell" ? "buy cost"
    : mode === "stock" ? "sell price"
    : showStage ? tagStages[scenario.stage]
    : "sticker";

  const desk = {
    mode, piece, currency: piece?.currency || "GBP",
    askRows, soldRows, bench, cost, missingCost,
    markedPrice: evidenceOnly ? (piece?.price ?? 0) : mode === "resell" ? buy.price : scenario.price,
    scenario, updateScenario, resetScenario, hasOverrides, saleIsDefault,
    resell, stock, mix, sliderMax,
    hasRealEvidence, evidenceOnly, featuredBuyMode, openImport, lastEdit,
    // filled in below once built — the cost-maths panel rides into the sheet
    stagePanel: null,
  };

  const inputCls = "w-full border border-journal-rule bg-journal-paper px-3 py-2 font-grotesk text-sm text-journal-ink outline-none focus:border-journal-stamp";

  const deskActions = (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-journal-rule pb-3">
      <button type="button" onClick={() => { setAddingPiece((v) => !v); setFormError(null); }}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[2px] bg-journal-ink px-4 py-2 font-grotesk text-sm font-medium text-journal-paper shadow-[3px_3px_0_0_var(--j-stamp)] transition hover:-translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp">
        <Plus size={15} /> New piece
      </button>
      <JournalButton variant="secondary" to="/trace" onClick={() => reset()}>
        <ScanLine size={14} /> Scan / receipt
      </JournalButton>
      <button type="button" onClick={openImport}
        className="inline-flex min-h-[40px] items-center gap-1.5 font-grotesk text-sm font-medium text-journal-ink underline decoration-journal-stamp underline-offset-4 hover:text-journal-stamp focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp">
        <FileUp size={14} /> Add comparisons
      </button>
    </div>
  );

  const stagePanel = piece ? (
    <>
      <p className="font-serif-display text-[clamp(28px,3vw,40px)] leading-[1.05] text-journal-ink" style={displayFont}>
        <em className="italic text-journal-stamp">{headline.accent}</em>{" "}
        <span className="text-[0.6em]">{headline.rest}</span>
      </p>
      {!evidenceOnly && mode === "buy" && scenario.stage === 1 && scenario.shipping != null && (
        <p className="mt-1 font-plexmono text-[11px] tracking-[0.04em] text-journal-ink-soft">
          Item {money(scenario.price, piece.currency)} + {money(scenario.shipping, piece.currency)} delivery
        </p>
      )}
      {!evidenceOnly && featuredBuyMode && hasOverrides && (
        <p className="mt-1 font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-ink-soft">
          Your price scenario: item {money(scenario.price, piece.currency)} · delivery {scenario.shipping == null ? "unknown" : money(scenario.shipping, piece.currency)} · {scenario.wears} wears
        </p>
      )}
      {showCompare && gap > 0 && (
        <button type="button"
          onClick={() => updateScenario({ price: lowest.price, shipping: lowest.shipping, offerId: lowest.id, stage: 1 })}
          className="mt-1 font-grotesk text-sm font-medium text-journal-ink underline decoration-journal-stamp underline-offset-4 hover:text-journal-stamp focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp">
          See {money(lowest.price + lowest.shipping, piece.currency)} delivered · {money(gap, piece.currency)} less
        </button>
      )}
      {showCompare && gap === 0 && (
        <p className="mt-1 font-plexmono text-[11px] tracking-[0.04em] text-journal-ink-soft">
          Lowest delivered of {snapshotAsks.length} matching snapshot offers
        </p>
      )}
      {piece.source === "sample" && !hasRealEvidence && !evidenceOnly && (
        <p className="mt-1 font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
          illustrative comparison rows — import real listings to replace them
        </p>
      )}
      {!evidenceOnly && mode === "buy" && (
        <div className="mt-3">
          <input
            type="range"
            min={0}
            max={3}
            step={1}
            value={scenario.stage}
            onChange={(e) => { const v = Number(e.target.value); tickStage(v); updateScenario({ stage: v }); }}
            className="mk-range mt-1 w-full"
            aria-label="True cost stage"
            aria-valuetext={["sticker", "delivered", "resale", "per wear"][scenario.stage]}
          />
          <div className="mt-1 flex justify-between">
            {["Sticker", "Delivered", "Resale", "Per wear"].map((stop, i) => (
              <button key={stop} type="button" aria-pressed={scenario.stage === i}
                onClick={() => updateScenario({ stage: i })}
                className={`font-plexmono text-[10px] uppercase tracking-[0.12em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp ${
                  scenario.stage === i ? "text-journal-stamp underline decoration-journal-stamp underline-offset-4" : "text-journal-ink-soft hover:text-journal-ink"
                }`}>
                {stop}
              </button>
            ))}
          </div>
        </div>
      )}
      {!evidenceOnly && mode !== "buy" && (
        <label className="mt-3 block font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
          {mainSliderLabel} · {money(scenario.price, piece.currency)}
          <input
            type="range"
            min={1}
            max={sliderMax}
            step={1}
            value={scenario.price}
            onChange={(e) => { const v = Number(e.target.value); tickPrice(v); updateScenario({ price: v }); }}
            className="mk-range mt-1 w-full"
            aria-label={`${mainSliderLabel}, ${money(scenario.price, piece.currency)}`}
          />
        </label>
      )}
      {!evidenceOnly && missingCost && (
        <button type="button" onClick={() => updateScenario({ price: buy.price })}
          className="mt-2 font-grotesk text-sm font-medium text-journal-ink underline decoration-journal-stamp underline-offset-4 hover:text-journal-stamp focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp">
          Use sticker only
        </button>
      )}
      {!evidenceOnly && hasOverrides && !focusBuy && (
        <button type="button" className="mk-reset" onClick={resetScenario}>Reset scenario</button>
      )}

    </>
  ) : null;
  desk.stagePanel = stagePanel;

  return (
    <ScreenShell section="Price desk" showCurrency={false} showHelp={false}>
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        multiple
        className="hidden"
        onChange={onFiles}
        aria-label="Import Monid eBay or Google Shopping export JSON files"
      />
      <div className="mx-auto w-full max-w-[1180px] px-4 pt-4 lg:px-8 lg:pt-6">

        {/* ── Compact action line — everything starts here ── */}
        {!focusBuy && deskActions}

        {addingPiece && (
          <form onSubmit={addPiece} className="mt-3 grid gap-2 border border-journal-rule bg-journal-card p-3 sm:grid-cols-2 lg:max-w-2xl">
            <label className="font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
              Name
              <input required maxLength={80} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className={`mt-1 ${inputCls}`} placeholder="Denim jacket" />
            </label>
            <label className="font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
              Brand
              <input maxLength={60} value={draft.brand} onChange={(e) => setDraft({ ...draft, brand: e.target.value })}
                className={`mt-1 ${inputCls}`} placeholder="Optional" />
            </label>
            <label className="font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
              Currency
              <select value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value })} className={`mt-1 ${inputCls}`}>
                <option value="GBP">GBP £</option>
                <option value="SGD">SGD S$</option>
              </select>
            </label>
            <label className="font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
              Price
              <input required inputMode="decimal" value={draft.price}
                onChange={(e) => setDraft({ ...draft, price: e.target.value })} className={`mt-1 ${inputCls}`} placeholder="45.00" />
            </label>
            {formError && <p className="text-sm text-journal-stamp sm:col-span-2">{formError}</p>}
            <div className="flex items-end gap-3 sm:col-span-2">
              <JournalButton type="submit">Add to the desk</JournalButton>
              <button type="button" onClick={() => { setAddingPiece(false); setFormError(null); }}
                className="inline-flex min-h-[44px] items-center gap-1 font-grotesk text-sm text-journal-ink-soft hover:text-journal-ink">
                <X size={14} /> Cancel
              </button>
            </div>
          </form>
        )}

        <div ref={stagedRef}>
          {staged && (
            <ImportReview
              staged={staged}
              onToggle={(id) => setStaged((s) => ({ ...s, rows: s.rows.map((r) => r.id === id ? { ...r, checked: !r.checked } : r) }))}
              onApply={applyStaged}
              onCancel={cancelImport}
            />
          )}
          {importError && <p className="mt-2 text-sm text-journal-stamp">{importError}</p>}
        </div>

        {!piece ? (
          <div className="mt-6 border border-dashed border-journal-rule bg-journal-card/70 p-8 text-center">
            <p className="font-serif-display text-2xl italic text-journal-ink" style={displayFont}>Nothing priced on the desk</p>
            <p className="mt-2 text-sm text-journal-ink-soft">Add a piece above, or scan something — this scan carried no price to check.</p>
          </div>
        ) : (
          <div className={`mt-3 lg:grid ${focusBuy ? "lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-7" : "lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-10"}`}>

            {/* ── Stage: the sample book left page (desktop) ── */}
            <section aria-label="Item on the desk" className={`relative hidden lg:block lg:self-start${pieces.length === 1 ? " mk-specimen-column" : ""}${focusBuy ? " sa-rail" : ""}`}>
              <div className={`relative border border-journal-rule bg-journal-paper-deep/40 ${focusBuy ? "p-4" : "p-5"} shadow-[0_14px_34px_-16px_rgba(30,27,22,0.4)]`}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-plexmono text-[10px] uppercase tracking-[0.18em] text-journal-stamp">
                    Price desk · specimen
                  </p>
                  {piece.source === "sample" && !hasRealEvidence && (
                    <span className="inline-block rotate-3 border-[1.5px] border-journal-stamp px-2 py-0.5 font-plexmono text-[9px] uppercase tracking-[0.12em] text-journal-stamp shadow-[inset_0_0_0_1.5px_var(--j-card),inset_0_0_0_3px_var(--j-stamp)]">
                      Illustrative sample
                    </span>
                  )}
                </div>
                {/* garment with the tag threaded to its hem */}
                <div className="relative mt-3">
                  <div className={`relative ${focusBuy ? "ml-[8%] w-[52%] max-w-[145px]" : "mx-auto w-[62%] max-w-[240px]"}`}>
                    <ProductGallery
                      slides={productSlides({
                        images: piece.images || [],
                        photoUrl: piece.photo || null,
                        name: piece.name,
                        illustration: piece === featuredDungarees
                          ? <GarmentStamp compact />
                          : <Specimen id={piece.specimen ?? piece.id} className="h-40 w-40" drawIn={!reduce} />,
                      })}
                      ariaLabel={`Photos of ${piece.name}`}
                    />
                    <div className="pointer-events-none absolute inset-y-2 -left-3 flex flex-col justify-between" aria-hidden="true">
                      {Array.from({ length: 9 }).map((_, i) => (
                        <span key={i} className="h-px w-3 bg-journal-ink" />
                      ))}
                    </div>
                  </div>
                  <div className={`absolute bottom-0 ${focusBuy ? "right-[2%] w-[44%] max-w-[160px] [&>div]:w-full [&>div>div]:px-2" : "right-[6%] w-[38%]"}`}>
                    <PriceTag piece={piece} markedPrice={tagValue} caption={tagCaption} />
                  </div>
                </div>
                <h1 className={`${focusBuy ? "mt-2" : "mt-4"} break-words font-serif-display ${focusBuy ? "text-[clamp(28px,2.7vw,36px)]" : "text-[clamp(30px,4vw,48px)]"} font-medium leading-[0.95] text-journal-ink`} style={displayFont}>
                  {pieceTitle(piece)}
                </h1>
                <p className="mt-1 break-words font-plexmono text-[11px] uppercase tracking-[0.14em] text-journal-ink-soft">
                  {pieceDetail(piece) || piece.brand || "unbranded"} · starting ticket {money(piece.price, piece.currency)}
                  {piece.source === "scan" ? (piece.adjusted ? " · adjusted estimate" : " · estimated") : ""}
                </p>
                {/* piece selector lives with the specimen */}
                {pieces.length > 1 && (
                  <div className="mt-4 border-t border-dashed border-journal-rule pt-3">
                    <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft">On the desk</p>
                    <div role="group" aria-label="Pieces on the desk" className="mt-1.5 flex flex-wrap gap-1.5">
                      {pieces.map((p, i) => (
                        <button key={pieceKey(p)} type="button" aria-pressed={i === activeIdx}
                          onClick={() => selectPiece(i)}
                          className={`min-h-[40px] max-w-[220px] border px-3 py-1.5 text-left font-grotesk text-[13px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp ${
                            i === activeIdx
                              ? "border-journal-ink bg-journal-ink text-journal-paper"
                              : "border-journal-rule bg-journal-card text-journal-ink hover:border-journal-ink"
                          }`}>
                          <span className="block break-words leading-tight">{p.selectorLabel ?? pieceTitle(p)}{p.source === "sample" ? " · demo" : ""}</span>
                          <span className="block font-plexmono text-[9px] uppercase tracking-[0.1em] opacity-70">{money(p.price, p.currency)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              {focusBuy && albumRail ? (
                <div className="mt-4">
                  <StampAlbum />
                </div>
              ) : null}
            </section>

            {/* ── Sheet: perforated right page ── */}
            <section aria-label="Price sheet" className="relative">
              <div className="border-journal-rule/70 bg-journal-card/80 lg:border-l-2 lg:border-dashed lg:pl-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`font-plexmono text-[10px] uppercase tracking-[0.16em] ${sourceBadge.tone === "stamp" ? "text-journal-stamp" : "text-journal-ink"}`}>
                    {sourceBadge.label}
                  </span>
                  {focusBuy ? (
                    <div className="flex min-w-0 max-w-full flex-wrap items-center gap-x-4 gap-y-2">
                      <JournalButton variant="secondary" to={featuredPaths.field} className="whitespace-nowrap">Open field brief</JournalButton>
                      {hasOverrides && <button type="button" className="mk-reset" onClick={resetScenario}>Reset scenario</button>}
                      <details className="mk-tools">
                        <summary>Desk tools</summary>
                        <div className="flex min-w-0 flex-wrap items-center gap-3">
                          <div className="w-full min-w-0">{deskActions}</div>
                          {reviewCount > 0 && (
                            <span className="font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
                              {reviewCount} undated sale record{reviewCount === 1 ? "" : "s"} · reference only
                            </span>
                          )}
                          <label className="flex items-center gap-2 font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
                            <input type="checkbox" checked={evidenceOnly}
                              onChange={(e) => { setEvidenceOnly(e.target.checked); invalidate(); }}
                              className="h-4 w-4 accent-[#C8442B]" />
                            Evidence only
                          </label>
                        </div>
                      </details>
                    </div>
                  ) : (
                    <>
                      {reviewCount > 0 && (
                        <span className="font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
                          {reviewCount} undated sale record{reviewCount === 1 ? "" : "s"} · reference only
                        </span>
                      )}
                      <label className="flex items-center gap-2 font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
                        <input type="checkbox" checked={evidenceOnly}
                          onChange={(e) => { setEvidenceOnly(e.target.checked); invalidate(); }}
                          className="h-4 w-4 accent-[#C8442B]" />
                        Evidence only
                      </label>
                    </>
                  )}
                </div>

                {/* phone: compact specimen + tag + thread above the mode switch */}
                <div className="mt-3 flex items-end gap-3 lg:hidden">
                  <div className={`relative shrink-0 ${piece === featuredDungarees ? "w-[62px]" : "w-24"}`}>
                    {piece.photo ? (
                      <img src={piece.photo} alt={piece.name} className="aspect-square w-full border border-journal-rule object-cover" />
                    ) : piece === featuredDungarees ? (
                      <GarmentStamp compact />
                    ) : (
                      <Specimen id={piece.specimen ?? piece.id} className="w-full" />
                    )}
                  </div>
                  <div className="relative min-w-0 flex-1">
                    {piece !== featuredDungarees && (
                      <div className="ml-auto flex justify-end">
                        <PriceTag piece={piece} markedPrice={tagValue} caption={tagCaption} small />
                      </div>
                    )}
                    <h1 className="mt-1 break-words text-right font-serif-display text-xl font-medium leading-tight text-journal-ink" style={displayFont}>
                      {pieceTitle(piece)}
                    </h1>
                    {pieceDetail(piece) && (
                      <p className="break-words text-right font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
                        {pieceDetail(piece)}
                      </p>
                    )}
                    {pieces.length > 1 ? (
                      <select
                        aria-label="Piece on the desk"
                        value={activeIdx}
                        onChange={(e) => selectPiece(Number(e.target.value))}
                        className="mt-1 w-full border border-journal-rule bg-journal-card px-2 py-1.5 text-right font-plexmono text-[10px] uppercase tracking-[0.1em] text-journal-ink"
                      >
                        {pieces.map((p, i) => (
                          <option key={pieceKey(p)} value={i}>{p.selectorLabel ?? pieceTitle(p)}{p.source === "sample" ? " · demo" : ""} · {money(p.price, p.currency)}</option>
                        ))}
                      </select>
                    ) : (
                      <p className="break-words text-right font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
                        {piece.brand || "unbranded"} · ticket {money(piece.price, piece.currency)}
                      </p>
                    )}
                  </div>
                </div>

                {piece === featuredDungarees && (
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-dashed border-journal-rule pb-1.5">
                    <p className="font-plexmono text-[10px] uppercase tracking-[0.1em] leading-relaxed text-journal-ink-soft">
                      {money(piece.price, piece.currency)} + {money(piece.shipping, piece.currency)}{" "}<a href={piece.deliveryUrl} target="_blank" rel="noreferrer" className="underline decoration-journal-stamp underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp">UK standard</a>
                      {" · example"}
                    </p>
                    <details className="font-plexmono text-[10px] uppercase tracking-[0.1em] leading-relaxed text-journal-ink-soft">
                      <summary className="cursor-pointer underline decoration-journal-stamp underline-offset-2">Source &amp; terms</summary>
                      <p className="mt-1">
                        Lucy &amp; Yak listed {money(piece.price, piece.currency)} + {money(piece.shipping, piece.currency)} UK standard for this
                        {" "}<a href={piece.url} target="_blank" rel="noreferrer" className="underline decoration-journal-stamp underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp">order</a>, checked {piece.checked}. Independent example, not a live quote.
                        {" "}<a href={piece.returnUrl} target="_blank" rel="noreferrer" className="underline decoration-journal-stamp underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp">Re:Yak</a>
                        {" "}offers a £25 voucher for eligible UK returns, not cash. £60 minimum spend · valid 12 months · wash first, keep neck/back label intact. Not deducted.
                      </p>
                    </details>
                  </div>
                )}
                <div className="mt-2 border border-journal-rule bg-journal-paper">
                  <ModeSwitch mode={mode} setMode={(m) => { setMode(m); invalidate(); }} />
                  {!focusBuy && <div className="px-4 py-3">{stagePanel}</div>}
                </div>

                {/* the verdict below can be sealed — say so before the long sheet, or nobody finds it */}
                {piece && !evidenceOnly && sealVerdict && (
                  <button
                    type="button"
                    onClick={() => document.getElementById("decision-seal")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" })}
                    className="mt-2 flex w-full items-center justify-between border border-dashed border-journal-stamp/60 bg-journal-stamp/5 px-3 py-2 text-left font-grotesk text-[13px] text-journal-ink transition hover:bg-journal-stamp/10"
                  >
                    {sealedOnce ? (
                      <span>Sealed — check it, or change one penny and watch it break.</span>
                    ) : (
                      <span>Seal this verdict — fingerprint on a public ledger, signed by your passkey.</span>
                    )}
                    <span className="ml-3 shrink-0 font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-stamp">{sealedOnce ? "the proof ↓" : "seal it ↓"}</span>
                  </button>
                )}

                {/* OpenUI sheet */}
                <div className="mt-2" key={`${key}-${mode}-${evidenceOnly}`} style={reduce ? undefined : { animation: "mk-fade-in 0.4s ease-out" }}>
                  <DeskContext.Provider value={desk}>
                    {sheetInspection.errors.length ? (
                      <p className="border border-dashed border-journal-stamp/50 p-3 text-sm text-journal-ink">
                        The sheet could not be composed: {sheetInspection.errors[0]}
                      </p>
                    ) : (
                      <Renderer library={marketLibrary} response={activeProgram} isStreaming={false} />
                    )}
                  </DeskContext.Provider>
                </div>

                {/* the decision receipt — sealing is the one act that isn't ephemeral */}
                {piece && !evidenceOnly && sealVerdict && (
                  <div id="decision-seal">
                  <DecisionSeal
                    key={sealKey}
                    piece={piece}
                    mode={mode}
                    scenario={scenario}
                    cost={cost}
                    wear={wear}
                    resell={resell}
                    stock={stock}
                    bench={bench}
                    cited={cited}
                    observed={observed || retailObserved}
                    evidenceKind={sealEvidenceKind}
                    onSealChange={setSealedOnce}
                  />
                  </div>
                )}

                {/* imported rows management — separate from the maths */}
                {importedRows.length > 0 && (
                  <div className="mt-3 border border-journal-rule bg-journal-card p-3">
                    <p className="font-plexmono text-[10px] uppercase tracking-[0.14em] text-journal-ink-soft">
                      {piece.source === "snapshot"
                        ? "Snapshot offers — untick to exclude from the maths"
                        : "Imported comparisons — untick to exclude from the maths"}
                    </p>
                    {piece.source === "snapshot" && (
                      <p className="mt-1 font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
                        New, title-matched offers via Monid / eBay UK. Availability and authenticity not verified. Delivery may vary.
                      </p>
                    )}
                    {reviewCount > 0 && (
                      <p className="mt-1 font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-stamp">
                        {reviewCount} undated sale record{reviewCount === 1 ? "" : "s"} kept for reference — they cannot affect medians, history or resale assumptions.
                      </p>
                    )}
                    <input
                      type="search"
                      value={rowQuery}
                      onChange={(e) => setRowQuery(e.target.value)}
                      placeholder="Filter by style code or title"
                      aria-label="Filter imported rows by style code or title"
                      className="mt-2 w-full border border-journal-rule bg-journal-paper px-2 py-1.5 font-grotesk text-[13px] text-journal-ink placeholder:text-journal-ink-soft/70"
                    />
                    <ul className="mt-2 max-h-52 space-y-1 overflow-y-auto">
                      {importedRows.filter((row) => row.title.toLowerCase().includes(rowQuery.trim().toLowerCase())).map((row) => (
                        <li key={row.id} className="flex items-start gap-2 px-1 py-0.5">
                          <input id={`row-${row.id}`} type="checkbox" checked={!excludedIds.has(row.id)}
                            onChange={() => toggleRow(row.id)} className="mt-1 h-4 w-4 shrink-0 accent-[#C8442B]" />
                          <label htmlFor={`row-${row.id}`} className="min-w-0 flex-1 cursor-pointer text-[12px] text-journal-ink">
                            <span className="block break-words">{row.title}</span>
                            <span className="font-plexmono text-[9px] uppercase tracking-[0.08em] text-journal-ink-soft">
                              {rowLabel(row)}{row.date ? ` · ${row.date}` : ""}{row.condition ? ` · ${row.condition}` : ""}{row.merchant ? ` · ${row.merchant}` : ""}
                              {" · item "}{money(row.price, row.currency)}
                              {row.shipping != null ? ` · delivered ${money(row.price + row.shipping, row.currency)}` : " · delivered unknown"}
                              {row.url ? (
                                <> · <a href={row.url} target="_blank" rel="noopener noreferrer" className="underline decoration-journal-stamp underline-offset-2" onClick={(e) => e.stopPropagation()}>listing</a></>
                              ) : null}
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* compose + how it was built */}
                <div className="mt-5 border-t border-dashed border-journal-rule pt-3">
                  {isAuthenticated && !evidenceOnly && (
                    <button
                      type="button"
                      onClick={compose}
                      disabled={composeState.status === "loading"}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-[2px] border border-journal-ink px-4 py-2 font-grotesk text-sm font-medium text-journal-ink transition hover:-translate-y-px hover:bg-journal-ink hover:text-journal-paper disabled:opacity-50"
                    >
                      {composeState.status === "loading" ? <LoaderCircle size={14} className="animate-spin" /> : <Sparkles size={14} />}
                      Compose with OpenUI
                    </button>
                  )}
                  {composeState.error && (
                    <p className="mt-2 text-sm text-journal-stamp">{composeState.error} The local sheet below still works.</p>
                  )}
                  <details className="mt-3 text-xs text-journal-ink-soft">
                    <summary className="cursor-pointer font-plexmono text-[10px] uppercase tracking-[0.14em] hover:text-journal-ink">
                      How this desk was built
                    </summary>
                    <p className="mt-2">
                      Source: <strong>{modelProgram ? "model-composed OpenUI" : "local OpenUI rules"}</strong>.
                      {" "}The local sheet is deterministic — no model involved.
                      {!isAuthenticated && " Sign in to let the model re-order this sheet."}
                    </p>
                    <pre className="mt-2 max-h-36 overflow-auto whitespace-pre-wrap break-all border border-journal-rule bg-journal-card p-2 font-mono text-[10px] leading-relaxed text-journal-ink-soft">
                      {activeProgram}
                    </pre>
                  </details>
                </div>
              </div>
            </section>
          </div>
        )}
        {focusBuy && !albumRail ? (
          <div className="mt-4">
            <StampAlbum />
          </div>
        ) : null}
      </div>
      <style>{`@keyframes mk-fade-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){.mk-part{animation:none!important}}`}</style>
    </ScreenShell>
  );
}
