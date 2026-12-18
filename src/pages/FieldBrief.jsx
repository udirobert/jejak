import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Renderer } from "@openuidev/react-lang";
import {
  ArrowRight,
  CircleAlert,
  LoaderCircle,
  ReceiptText,
  RotateCcw,
  ScanSearch,
  Sparkles,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import ScreenShell from "@/components/ScreenShell";
import GarmentStamp from "@/components/journal/GarmentStamp";
import TraceWorkbench, { WearPlanner } from "@/components/journal/TraceWorkbench";
import StampAlbum, { useAlbumRail } from "@/components/journal/StampAlbum";
import JournalButton from "@/components/journal/JournalButton";
import BriefComparison from "@/components/journal/BriefComparison";
import { useApp } from "@/lib/AppContext";
import { FIELD_BRIEF_FACTS, FIELD_BRIEF_FIXTURE } from "@/openui/fixtures";
import { fieldBriefLibrary, FeaturedReveal } from "@/openui/library";
import { inspectFieldBriefProgram } from "@/openui/validate";
import { minor } from "@/lib/priceDesk";
import { formatMoney } from "@/lib/money";
import { featuredDungarees, featuredPaths } from "@/data/featuredDungarees";
import { featuredProgram, featuredFacts, featuredProduct } from "@/openui/featuredBrief";
import WearBrief from "@/components/journal/WearBrief";

const EXAMPLES = [
  "Organic cotton hoodie, £68",
  "Nike running trainers, £80",
  "Ethiopian coffee beans, £12",
  "Silicone phone case, £20",
];

function parsePrice(text) {
  const input = String(text || "");
  const match = input.match(/(?:£|s\$|\$)\s*(\d+(?:\.\d{1,2})?)/i) || input.match(/(\d+(?:\.\d{1,2})?)\s*(?:gbp|sgd|dollars?|pounds?)/i);
  if (!match) return null;
  const value = Number(match[1]);
  return value > 0 ? value : null;
}

function actionGuess(event) {
  const raw = event?.formState?.jejakGuess?.pct;
  if (raw && typeof raw === "object" && typeof raw.value === "number") return raw.value;
  return typeof raw === "number" ? raw : null;
}

function matchingSeedProduct(seedProduct, description) {
  const productName = String(seedProduct?.name ?? "").trim().toLowerCase();
  const object = String(description ?? "").trim().toLowerCase();
  return productName && object.startsWith(productName) ? seedProduct : null;
}

// Keyed wrapper: navigating between query variants remounts the brief so a
// stale program can never render under a different object's link.
export default function FieldBrief() {
  const [params] = useSearchParams();
  if (params.get("piece") === featuredDungarees.slug && params.get("question") === "wear") return <WearBrief />;
  return <Brief key={params.toString()} featured={params.get("piece") === featuredDungarees.slug} />;
}

function Brief({ featured }) {
  const albumRail = useAlbumRail();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const autoStarted = useRef(false);
  const { market, product, featuredBuy } = useApp();
  const [description, setDescription] = useState(
    featured
      ? `${featuredDungarees.name} · ${featuredDungarees.detail} · ${formatMoney(featuredDungarees.price / 100, featuredDungarees.currency, { minDigits: 0, maxDigits: 2 })}`
      : EXAMPLES[0]
  );
  const [program, setProgram] = useState(featured ? featuredProgram : FIELD_BRIEF_FIXTURE);
  const [facts, setFacts] = useState(featured ? featuredFacts : FIELD_BRIEF_FACTS);
  const [source, setSource] = useState("fixture");
  const [generation, setGeneration] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [renderErrors, setRenderErrors] = useState([]);
  const [guessReceipt, setGuessReceipt] = useState(null);
  const [featuredSkipped, setFeaturedSkipped] = useState(false);
  const [scanPiece, setScanPiece] = useState(null);

  const programInspection = useMemo(() => inspectFieldBriefProgram(program, facts), [program, facts]);

  const loadFixture = useCallback(() => {
    setProgram(featured ? featuredProgram : FIELD_BRIEF_FIXTURE);
    setFacts(featured ? featuredFacts : FIELD_BRIEF_FACTS);
    setSource("fixture");
    setGeneration(null);
    setError(null);
    setRenderErrors([]);
    setGuessReceipt(null);
    setFeaturedSkipped(false);
    setScanPiece(null);
  }, [featured]);

  const generate = useCallback(async (event, override = null, seedProduct = null) => {
    event?.preventDefault();
    const clean = String(override ?? description).trim();
    if (!clean || loading) return;
    setLoading(true);
    setError(null);
    setRenderErrors([]);
    setGuessReceipt(null);
    setFeaturedSkipped(false);
    setScanPiece(null);
    try {
      const response = await base44.functions.invoke("openuiFieldBrief", {
        description: clean,
        market: featured ? "GB" : market,
        price: featured ? featuredDungarees.price / 100 : parsePrice(clean),
        product: seedProduct ?? undefined,
      });
      const data = response?.data ?? response;
      if (!data?.ok) {
        const detail = data?.reason === "invalid_generation"
          ? `The model output did not pass the OpenUI contract after ${data.attempts || 2} attempts.`
          : data?.error || "This object could not be traced.";
        throw new Error(detail);
      }
      if (!data.facts || !data.program) throw new Error("This response is missing the facts or interface.");
      const inspection = inspectFieldBriefProgram(data.program, data.facts);
      if (inspection.errors.length) throw new Error(`Generated program failed local validation: ${inspection.errors[0]}`);
      if (featured) {
        // A live featured brief must be generated from the curated scan
        // context itself and match its facts exactly — no borrowed output.
        if (data.generation?.factsSource !== "scan_context") {
          throw new Error("Live generation did not use the curated scan context.");
        }
        const strict = inspectFieldBriefProgram(data.program, featuredFacts);
        if (strict.errors.length) {
          throw new Error(`Live brief failed the curated facts contract: ${strict.errors[0]}`);
        }
      } else {
        // A valid generic live result can hand its own object to the desk —
        // same name, currency and price only, no comparisons attached. The
        // returned product quote wins over anything typed into the textarea.
        const quote = data.product?.markets?.[market];
        const price = minor(quote?.price);
        setScanPiece(price && quote.currency === (market === "SG" ? "SGD" : "GBP") ? {
          id: data.product.id ?? "field-result",
          source: "scan",
          name: data.facts.productName,
          brand: data.product.brand || "",
          quantity: 1,
          currency: quote.currency,
          price,
        } : null);
      }
      setProgram(data.program);
      setFacts(data.facts);
      setSource("live");
      setGeneration(data.generation ?? { status: "live" });
    } catch (err) {
      // On any failure the curated example stays on screen — never a badge
      // claiming live output that did not happen.
      if (featured) loadFixture();
      setError(featured ? "I couldn’t verify a live brief." : err instanceof Error ? err.message : String(err));
      setScanPiece(null);
    } finally {
      setLoading(false);
    }
  }, [description, loading, market, featured, loadFixture]);

  useEffect(() => {
    if (featured) return; // the curated example never auto-traces from params
    const object = searchParams.get("object")?.trim().slice(0, 200);
    if (!object || autoStarted.current) return;
    autoStarted.current = true;
    setDescription(object);
    if (searchParams.get("autostart") === "1") void generate(null, object, matchingSeedProduct(product, object));
  }, [searchParams, generate, product, featured]);

  const handleAction = useCallback((event) => {
    if (!event || typeof event.type !== "string") return;
    if (event.type === "open_url") {
      const url = event.params?.url;
      if (typeof url !== "string" || !url) return;
      if (url.startsWith("/")) navigate(url);
      else window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
    if (event.type === "LockGuess") {
      setGuessReceipt({
        pct: actionGuess(event),
        label: event.humanFriendlyMessage || "Guess locked",
        at: new Date().toISOString(),
      });
    }
  }, [navigate]);

  const featuredRevealValue = featured
    ? {
        revealed: !!guessReceipt || featuredSkipped,
        skipped: featuredSkipped,
        skip: () => setFeaturedSkipped(true),
        price: featuredDungarees.price,
        facts: featuredFacts,
        range: featuredProduct.split.labour.pct,
        guessPct: guessReceipt?.pct ?? null,
        comparison: <BriefComparison />,
      }
    : null;

  const proofPanel = (
    <div className="rounded-[20px] border border-journal-rule bg-journal-paper-deep/70 p-4">
      <div className="flex items-center gap-2 font-plexmono text-[10px] font-bold uppercase tracking-[0.14em] text-journal-ink-soft">
        <ReceiptText size={13} />
        Proof panel
      </div>
      <dl className="mt-3 grid gap-2 text-xs">
        <div className="flex justify-between gap-3">
          <dt className="text-journal-ink-soft">program source</dt>
          <dd className={source === "live" ? "font-bold text-journal-materials" : "font-bold text-journal-labour"}>
            {source === "live" ? "live" : featured ? "curated example" : "fixture"}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-journal-ink-soft">contract</dt>
          <dd className="font-bold text-journal-ink">
            {programInspection.errors.length ? "contract error" : "parser + facts validated"}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-journal-ink-soft">renderer errors</dt>
          <dd className={renderErrors.length ? "font-bold text-journal-stamp" : "font-bold text-journal-materials"}>
            {renderErrors.length}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-journal-ink-soft">generation attempts</dt>
          <dd className="font-bold text-journal-ink">{generation?.attempts ?? "not live"}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-journal-ink-soft">facts source</dt>
          <dd className="font-bold text-journal-ink">{generation?.factsSource ?? (featured ? "curated example" : "curated fixture")}</dd>
        </div>
      </dl>
      {featured && !(guessReceipt || featuredSkipped) ? (
        <p className="mt-3 font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
          Program text stays hidden until you lock or skip — no spoilers.
        </p>
      ) : (
        <details className="mt-3 rounded-xl border border-journal-rule bg-journal-card/70 p-3 text-xs text-journal-ink">
          <summary className="cursor-pointer font-plexmono text-[10px] font-bold uppercase tracking-[0.12em] text-journal-ink-soft">
            OpenUI program
          </summary>
          <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-all font-mono text-[10px] leading-relaxed text-journal-ink-soft">
            {program}
          </pre>
        </details>
      )}
      {guessReceipt ? (
        <div className="mt-3 rounded-xl border border-journal-materials/30 bg-journal-materials/10 p-3 text-xs text-journal-ink">
          <strong>Action round-trip:</strong> {guessReceipt.label}
          {typeof guessReceipt.pct === "number" ? ` at ${guessReceipt.pct}%` : ""}
        </div>
      ) : null}
      {error ? (
        <div className="mt-3 flex gap-2 rounded-xl border border-journal-stamp/30 bg-journal-stamp/10 p-3 text-xs leading-relaxed text-journal-ink">
          <CircleAlert size={15} className="mt-0.5 shrink-0 text-journal-stamp" />
          <span>{error}</span>
        </div>
      ) : null}
    </div>
  );

  return (
    <ScreenShell section="Field brief" showCurrency={!featured} showHelp={!featured}>
      <div className="mx-auto grid w-full max-w-[1180px] gap-5 px-4 pb-8 lg:grid-cols-[330px_minmax(0,1fr)] lg:px-8">
        <aside className={featured ? "sa-rail lg:sticky lg:top-5 lg:self-start" : "lg:sticky lg:top-5 lg:self-start"}>
          {featured ? (
            <div className="rounded-[24px] border border-journal-rule bg-journal-card/90 p-4 shadow-[0_18px_50px_rgba(30,27,22,0.08)]">
              <div className="flex items-center gap-2 font-plexmono text-[11px] font-bold uppercase tracking-[0.15em] text-journal-stamp">
                <Sparkles size={14} />
                {loading ? "Live request · curated inputs" : source === "live" && !renderErrors.length ? "Live brief · curated inputs" : "Curated example"}
              </div>
              <div className="mt-3 flex items-start gap-3">
                <div className="w-16 shrink-0 lg:w-20"><GarmentStamp compact /></div>
                <div className="min-w-0">
                  <p className="break-words font-serif-display text-2xl leading-[0.95] tracking-[-0.03em] text-journal-ink">
                    {featuredDungarees.name}
                  </p>
                  <p className="mt-1 break-words font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
                    {featuredDungarees.detail} · {formatMoney(featuredDungarees.price / 100, featuredDungarees.currency, { minDigits: 0, maxDigits: 2 })}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-journal-ink-soft">
                I used an illustrative apparel split, not the brand&rsquo;s accounts.
              </p>
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-plexmono text-[10px] uppercase tracking-[0.12em]">
                <a href={featuredDungarees.url} target="_blank" rel="noreferrer"
                  className="text-journal-ink underline decoration-journal-stamp underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp">
                  Product listing
                </a>
                <a href={featuredDungarees.suppliersUrl} target="_blank" rel="noreferrer"
                  className="text-journal-ink underline decoration-journal-stamp underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-journal-stamp">
                  Supplier list
                </a>
              </p>
              {featuredBuy?.price != null && featuredBuy.price !== featuredDungarees.price ? (
                <p className="mt-2 font-plexmono text-[10px] uppercase tracking-[0.12em] text-journal-ink-soft">
                  Your price scenario: {formatMoney(featuredBuy.price / 100, "GBP")}
                </p>
              ) : null}
              <button
                type="button"
                disabled={loading}
                onClick={(event) => generate(event, description, featuredProduct)}
                className="mt-4 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-journal-ink px-5 py-3 font-plexmono text-xs font-bold uppercase tracking-[0.08em] text-journal-card transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? <LoaderCircle size={15} className="animate-spin" /> : <ScanSearch size={15} />}
                {loading ? "Tracing and composing" : "Generate live brief"}
              </button>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
                <JournalButton to={featuredPaths.market} variant="secondary">Check cost per wear</JournalButton>
                <JournalButton to={featuredPaths.trace} variant="secondary">Back to specimen</JournalButton>
              </div>
              {error ? (
                <div role="alert" className="mt-3 flex gap-2 rounded-xl border border-journal-stamp/30 bg-journal-stamp/10 p-3 text-xs leading-relaxed text-journal-ink">
                  <CircleAlert size={15} className="mt-0.5 shrink-0 text-journal-stamp" />
                  <span>{error} I’m showing the curated example instead.</span>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="rounded-[24px] border border-journal-rule bg-journal-card/90 p-5 shadow-[0_18px_50px_rgba(30,27,22,0.08)]">
              <div className="flex items-center gap-2 font-plexmono text-[11px] font-bold uppercase tracking-[0.15em] text-journal-stamp">
                <Sparkles size={14} />
                OpenUI application proof
              </div>
              <h1 className="mt-3 font-serif-display text-4xl leading-[0.95] tracking-[-0.04em] text-journal-ink">
                Ask for an object. Get the interface.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-journal-ink-soft">
                A scan becomes a generated evidence brief: route, money receipt, labour guess challenge and next action — rendered by OpenUI, not written as chat.
              </p>

              <form className="mt-5" onSubmit={generate}>
                <label htmlFor="field-object" className="font-plexmono text-[10px] font-bold uppercase tracking-[0.14em] text-journal-ink-soft">
                  Object to trace
                </label>
                <textarea
                  id="field-object"
                  value={description}
                  onChange={(event) => { setDescription(event.target.value); setScanPiece(null); }}
                  rows={3}
                  maxLength={200}
                  className="mt-2 w-full resize-none rounded-2xl border border-journal-rule bg-journal-paper px-4 py-3 text-sm text-journal-ink outline-none transition focus:border-journal-stamp"
                  placeholder="Organic cotton hoodie, £68"
                />
                <button
                  type="submit"
                  disabled={loading || !description.trim()}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-journal-ink px-5 py-3 font-plexmono text-xs font-bold uppercase tracking-[0.08em] text-journal-card transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? <LoaderCircle size={15} className="animate-spin" /> : <ScanSearch size={15} />}
                  {loading ? "Tracing and composing" : "Generate live brief"}
                </button>
              </form>

              <div className="mt-4 flex flex-wrap gap-2">
                {EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => { setDescription(example); setScanPiece(null); }}
                    className="rounded-full border border-journal-rule bg-journal-paper px-3 py-1.5 text-xs text-journal-ink-soft transition hover:border-journal-stamp hover:text-journal-ink"
                  >
                    {example}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={loadFixture}
                className="mt-4 inline-flex items-center gap-2 font-plexmono text-[11px] font-bold uppercase tracking-[0.1em] text-journal-ink-soft underline-offset-4 hover:text-journal-ink hover:underline"
              >
                <RotateCcw size={13} />
                Load labelled fixture
              </button>

              {scanPiece && !loading && !error ? (
                <div className="mt-3">
                  <JournalButton to="/market" state={{ desk: "scan", pieces: [scanPiece] }}>
                    Check cost per wear
                  </JournalButton>
                </div>
              ) : null}
            </div>
          )}

          {featured ? (
            !loading ? (
              <details className="mt-4">
                <summary className="cursor-pointer font-plexmono text-[10px] font-bold uppercase tracking-[0.14em] text-journal-ink-soft">
                  Proof panel
                </summary>
                <div className="mt-2">{proofPanel}</div>
              </details>
            ) : null
          ) : (
            <div className="mt-4">{proofPanel}</div>
          )}
          {featured && albumRail ? (
            <div className="mt-4">
              <StampAlbum />
            </div>
          ) : null}
        </aside>

        <main className="min-w-0">
          {featured ? (
            <div className="mb-4">
              <WearPlanner />
            </div>
          ) : null}
          {loading && featured ? (
            <TraceWorkbench pending={loading} />
          ) : (
          <>
          {loading ? (
            <div className="mb-4 flex items-center gap-3 rounded-[18px] border border-journal-rule bg-journal-card/90 px-4 py-3 text-sm text-journal-ink-soft">
              <LoaderCircle size={16} className="animate-spin text-journal-stamp" />
              Tracing the object, validating the facts, then composing the interface.
            </div>
          ) : null}
          {program && !programInspection.errors.length ? (
            <FeaturedReveal.Provider value={featuredRevealValue}>
            <Renderer
              key={program}
              library={fieldBriefLibrary}
              response={program}
              isStreaming={false}
              onAction={handleAction}
              onError={setRenderErrors}
            />
            </FeaturedReveal.Provider>
          ) : program ? (
            <div className="rounded-[24px] border border-dashed border-journal-stamp/50 bg-journal-card/70 p-10 text-center text-journal-ink">
              This program failed the facts contract and was not rendered.
            </div>
          ) : (
            <div className="rounded-[24px] border border-dashed border-journal-rule bg-journal-card/70 p-10 text-center text-journal-ink-soft">
              Generate a live field brief or load the labelled fixture.
            </div>
          )}
          </>
          )}
          {renderErrors.length && !loading ? (
            <details className="mt-4 rounded-[18px] border border-journal-stamp/40 bg-journal-card p-4 text-xs text-journal-ink" open>
              <summary className="cursor-pointer font-bold text-journal-stamp">Renderer errors</summary>
              {renderErrors.map((renderError, index) => (
                <p key={`${renderError.code || "error"}-${index}`} className="mt-2">
                  {renderError.code || "error"}: {renderError.message}
                </p>
              ))}
            </details>
          ) : null}
          {!featured ? (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-[18px] border border-journal-rule bg-journal-card/70 px-4 py-3 text-xs text-journal-ink-soft">
              <span>Fixture is labelled. Live output only renders after server and browser contract validation.</span>
              <ArrowRight size={14} className="shrink-0" />
            </div>
          ) : null}
        </main>
        {featured && !albumRail ? (
          <div className="order-last">
            <StampAlbum />
          </div>
        ) : null}
      </div>
    </ScreenShell>
  );
}
