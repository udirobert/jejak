import React from "react";
import { useApp } from "@/lib/AppContext";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import StellarTraceReceiptCard from "@/components/StellarTraceReceiptCard";
import PassportSign from "./PassportSign";
import Stamp from "./Stamp";
import MarginNote from "./MarginNote";

// The one place technical detail lives: ledger anchoring and verification.
// Plain explainer up top; terms like SHA-256/Testnet are allowed only inside
// this drawer.
export default function ProofDrawer({ open, onOpenChange }) {
  const { product, provenanceRecord } = useApp();

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="border-journal-rule bg-journal-paper font-grotesk text-journal-ink">
        <div className="mx-auto w-full max-w-2xl overflow-y-auto px-5 pb-10 pt-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-plexmono text-[10px] uppercase tracking-[0.16em] text-journal-stamp">
                Proof · field record
              </p>
              <DrawerTitle
                className="mt-1 font-serif-display text-3xl font-medium text-journal-ink"
                style={{ fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' }}
              >
                This record can't be quietly changed
              </DrawerTitle>
              <DrawerDescription className="mt-2 max-w-lg font-grotesk text-sm leading-relaxed text-journal-ink-soft">
                We save a fingerprint of this trace on a public ledger, so anyone — including you —
                can check later that nothing was edited after the fact.
              </DrawerDescription>
              <MarginNote tone="stamp" className="mt-3">
                brands change their stories — the ledger doesn't.
              </MarginNote>
            </div>
            <Stamp country="Field record" code="PROOF" date="JEJAK" rotation={5} className="h-14 w-14 shrink-0" />
          </div>

          <section className="mt-6 border-t border-journal-rule pt-5" aria-label="Ledger record">
            <StellarTraceReceiptCard autoAnchor={true} />
            <PassportSign
              recordHash={provenanceRecord?.recordHashHex}
              label={product?.name}
            />
          </section>

          <section className="mt-8 border-t border-journal-rule pt-5" aria-label="What is real vs estimated">
            <h3 className="font-serif-display text-2xl text-journal-ink" style={{ fontVariationSettings: '"opsz" 144, "SOFT" 50, "WONK" 1' }}>
              What's real vs estimated
            </h3>
            <div className="mt-3 space-y-2 font-grotesk text-sm leading-relaxed text-journal-ink-soft">
              <p><strong className="text-journal-ink">Real:</strong> the ledger fingerprint above, the label you scanned, and the photo you took.</p>
              <p><strong className="text-journal-ink">Estimated:</strong> the route upstream of the label, every money figure (always a range), and likely origins.</p>
            </div>
          </section>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
