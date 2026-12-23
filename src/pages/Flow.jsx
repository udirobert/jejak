import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useApp } from "@/lib/AppContext";
import { getProduct } from "@/data";
import Home from "./Home";
import Identifying from "./Identifying";
import Journey from "./Journey";
import MoneySplit from "./MoneySplit";
import DetailDrawer from "@/components/DetailDrawer";
import HowWeEstimateDrawer from "@/components/HowWeEstimateDrawer";
import FeaturedTrace from "@/components/journal/FeaturedTrace";
import { featuredDungarees } from "@/data/featuredDungarees";

// Orchestrates the main demo flow based on the shared screen state.
export default function Flow() {
  const {
    screen,
    setImmersive,
    setProduct,
    setPhoto,
    setPhotoFile,
    setPhotoUrl,
    setLowConfidence,
    setCustomPrice,
    setMakerTip,
    setScreen,
  } = useApp();
  const [searchParams] = useSearchParams();
  const deepLinked = useRef(false);
  const reduce = useReducedMotion();

  // Deep link: /trace?sample=<id> jumps straight into that specimen's flow.
  useEffect(() => {
    if (deepLinked.current) return;
    const sample = searchParams.get("sample");
    const p = sample && getProduct(sample);
    if (!p) return;
    deepLinked.current = true;
    setProduct(p);
    setLowConfidence(false);
    setCustomPrice(null);
    setMakerTip(0);
    setPhoto(null);
    setPhotoFile(null);
    setPhotoUrl(null);
    setScreen("identifying");
  }, [searchParams]);
  const Current =
    {
      home: Home,
      identifying: Identifying,
      journey: Journey,
      split: MoneySplit,
    }[screen] || Home;

  // Tell the layout to hide the tab bar during the immersive trace flow; the
  // curated specimen is a standalone page, never an immersive trace screen.
  const featuredTrace = searchParams.get("sample") === featuredDungarees.slug;
  useEffect(() => {
    setImmersive(!featuredTrace && screen !== "home");
    return () => setImmersive(false);
  }, [featuredTrace, screen, setImmersive]);

  // Scroll to top whenever switching screens in the flow
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [screen, featuredTrace]);

  // Same directional, overlapping transition as route changes (AppLayout,
  // docs/consumer-feel.md §3): screen order decides forward/back, exit and
  // enter overlap instead of blinking serially.
  const SCREEN_ORDER = { home: 0, identifying: 1, journey: 2, split: 3 };
  const prevScreen = useRef(screen);
  const [[dir], setDir] = useState([1]);
  if (prevScreen.current !== screen) {
    const next = (SCREEN_ORDER[screen] ?? 0) < (SCREEN_ORDER[prevScreen.current] ?? 0) ? -1 : 1;
    if (next !== dir) setDir([next]);
    prevScreen.current = screen;
  }

  if (featuredTrace) return <FeaturedTrace />;

  return (
    <>
      <AnimatePresence mode="popLayout" custom={dir} initial={false}>
        <motion.div
          key={screen}
          custom={dir}
          variants={{
            enter: (d) => ({ opacity: 0, x: d * 28 }),
            center: { opacity: 1, x: 0 },
            exit: (d) => ({ opacity: 0, x: d * -28 }),
          }}
          initial={reduce ? false : "enter"}
          animate="center"
          exit={reduce ? undefined : "exit"}
          transition={{ type: "spring", stiffness: 300, damping: 32, mass: 0.9 }}
          className="w-full flex-1 flex flex-col"
        >
          <Current />
        </motion.div>
      </AnimatePresence>
      <DetailDrawer />
      <HowWeEstimateDrawer />
    </>
  );
}