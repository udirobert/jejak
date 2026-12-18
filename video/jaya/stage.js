// stage.js — deterministic per-frame compositor for the Jaya films.
// window.FILM = timeline {scenes,cues}, window.SVGS = captured Jaya markup.
// Exposes window.render(ms); every visual is positioned from ms only.
(function () {
  const F = window.FILM, S = window.SVGS;
  const W = F.film === "short" ? 720 : 1280, H = F.film === "short" ? 1280 : 720;
  const SHORT = F.film === "short";
  const CAP_SAFE = SHORT ? 215 : 110; // px kept clear at the bottom for captions
  const layers = document.getElementById("layers");
  const capEl = document.getElementById("cap");
  const $ = (tag, cls, css, parent) => {
    const d = document.createElement(tag);
    if (cls) d.className = cls;
    if (css) d.style.cssText = css;
    (parent || layers).appendChild(d);
    return d;
  };
  const OPEN_MOUTH = (s) =>
    `<g transform="translate(130 115) scale(1 ${s.toFixed(2)}) translate(-130 -115)"><path d="M116 112 Q130 108 144 112 Q142 122 130 123 Q118 122 116 112 Z" fill="#6d2c1c" stroke="#241d15" stroke-width="1.4"/><path d="M120 112 Q130 110 140 112" fill="none" stroke="#fff" stroke-width="1.4"/></g>`;

  let jayaN = 0;
  function jaya(key, h, closeup) {
    const wrap = $("div", "jaya", `position:absolute;overflow:hidden`);
    const tag = "u" + (jayaN++);
    wrap.innerHTML = S[key]
      .replace(/url\(#(j[gr]-\w+)\)/g, "url(#$1" + tag + ")")
      .replace(/id="(j[gr]-\w+)"/g, 'id="$1' + tag + '"');
    const svgEl = wrap.querySelector("svg");
    svgEl.querySelector("style")?.remove();
    if (closeup) svgEl.setAttribute("viewBox", "37 -14 186 240");
    svgEl.style.height = h + "px"; svgEl.style.width = "auto";
    const mouth = svgEl.querySelector("[data-mouth]");
    const closed = mouth.innerHTML;
    const eyes = svgEl.querySelector("[data-eyes]");
    return { wrap, mouth, eyes, closed, openAmt: -1 };
  }
  function setMouth(j, env) {
    const amt = env == null || env < 0.2 ? 0 : Math.min(1, 0.35 + env * 0.85);
    if (Math.abs(amt - j.openAmt) < 0.04) return;
    j.openAmt = amt;
    j.mouth.innerHTML = amt === 0 ? j.closed : OPEN_MOUTH(amt);
  }
  function setBlink(j, t) {
    const cyc = (t + 1.2) % 3.7; // never start closed
    const s = cyc < 0.12 ? 0.12 : 1;
    j.eyes.setAttribute("transform", `translate(130 88) scale(1 ${s}) translate(-130 -88)`);
  }
  function envAt(cue, t) {
    if (t < cue.s || t > cue.e) return 0;
    const i = Math.floor((t - cue.s) * 1000 / 40);
    return cue.env[i] ?? 0;
  }
  const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  // vis(t, at, dur): fade+rise progress from absolute time `at`
  const vis = (t, at, dur = 0.5) => ease((t - at) / dur);
  const apply = (el, t, at, dur = 0.5, dy = 16) => {
    if (el.dataset.base === undefined) el.dataset.base = el.style.transform || "";
    const p = vis(t, at, dur);
    el.style.opacity = p;
    el.style.transform = (el.dataset.base ? el.dataset.base + " " : "") + `translateY(${(1 - p) * dy}px)`;
    el.style.display = p <= 0 ? "none" : "";
  };
  const img = (name) => `assets/${name}.png`;
  function pic(name, w, css, parent) {
    const p = $("div", "panel", css, parent);
    const im = document.createElement("img");
    im.src = img(name); im.style.width = w + "px";
    p.appendChild(im);
    return p;
  }
  function stampCard(j, stampW, rot = -1.4) {
    const c = $("div", "jstamp", `padding:${stampW * 0.1}px;transform:rotate(${rot}deg);`);
    const inner = $("div", "inner", "", c);
    inner.style.overflow = "hidden";
    inner.appendChild(j.wrap); j.wrap.style.position = "relative";
    const m = $("div", "mono", "position:absolute;top:6px;left:8px;font-size:9px;letter-spacing:.16em;color:#6b6153", c);
    m.textContent = "JEJAK / 01";
    $("div", "tape", "", c);
    return c;
  }
  function cancelMark(parent, txt, css) {
    const m = $("div", "mono", `position:absolute;border:2px solid rgba(179,68,41,.75);border-radius:50%;color:#b34429;text-align:center;font-size:11px;padding:14px 8px;line-height:1.5;transform:rotate(11deg);background:rgba(246,239,224,.55);${css || ""}`, parent);
    m.innerHTML = txt;
    return m;
  }
  function headline(txt, css) {
    const h = $("div", "word", `position:absolute;font-style:italic;font-weight:600;color:#241d15;${css}`);
    h.textContent = txt;
    return h;
  }
  function ringPulse(parent, css) {
    const r = $("div", "", `position:absolute;width:54px;height:54px;border:3px solid #b34429;border-radius:50%;${css}`, parent);
    r.dataset.ring = "1";
    return r;
  }

  const st = { jayas: [], dyn: [], pick: null };

  // ── LONG scenes ────────────────────────────────────────────
  function buildIntro(_0, scene) {
    const lt = (t) => t - scene.s;
    if (!SHORT) {
      const j = jaya("jayaPresent", 426, true);
      const card = stampCard(j, 330);
      card.style.cssText += ";right:110px;top:120px";
      cancelMark(card, "UK · LISTED<br>17 DEC<br>2026", "top:-26px;right:-24px;width:78px;height:78px;");
      const L = $("div", "abs", "left:80px;top:180px;width:560px");
      L.innerHTML = `<div class="word" style="font-size:110px;font-style:italic;font-weight:600;color:#241d15;line-height:.95">jejak</div>
        <div style="font-size:30px;font-style:italic;font-family:Fraunces,Georgia,serif;color:#5a4f3e;margin-top:14px">Your second opinion before you buy.</div>
        <div class="mono" style="margin-top:46px;font-size:38px;font-weight:700;color:#b34429;letter-spacing:.02em">jejak.base44.app</div>`;
      st.jayas = [j];
      st.dyn = [(t) => apply(card, t, scene.s, 0.6)];
    } else {
      const L = $("div", "abs", "left:0;right:0;top:56px;text-align:center");
      L.innerHTML = `<div class="word" style="font-size:80px;font-style:italic;font-weight:600;color:#241d15">jejak</div>
        <div style="font-size:24px;font-style:italic;font-family:Fraunces,Georgia,serif;color:#5a4f3e;margin-top:10px">Your second opinion before you buy.</div>
        <div class="mono" style="margin-top:12px;font-size:30px;font-weight:700;color:#b34429">jejak.base44.app</div>`;
      const j = jaya("jayaPresent", 542, true);
      const card = stampCard(j, 420);
      card.style.cssText += ";left:50%;margin-left:-210px;top:330px";
      cancelMark(card, "UK · LISTED<br>17 DEC<br>2026", "top:-26px;right:-22px;width:74px;height:74px;");
      st.jayas = [j];
      st.dyn = [(t) => apply(card, t, scene.s, 0.6)];
    }
  }

  function buildProduct(_0, scene) {
    const lt = (t) => t - scene.s;
    const cue = scene.cues;
    headline("Start with the link.", `left:80px;top:44px;font-size:56px`);
    const f = pic("hero-form", 620, `left:70px;top:150px;transform:rotate(-1.6deg)`);
    const ring = ringPulse(f, "left:76%;top:46%;opacity:0");
    const idc = pic("idstrip", 560, `left:110px;top:420px;transform:rotate(1deg)`);
    idc.style.display = "none";
    const j = jaya("jayaTee", 400);
    j.wrap.style.cssText += ";right:110px;top:220px";
    const tag = $("div", "mono", `position:absolute;right:120px;top:130px;font-size:20px;color:#241d15`);
    tag.textContent = "UK 12 Regular · £59";
    st.jayas = [j];
    const atRing = cue[1] ? cue[1].s : scene.s + 1.5;   // "I pasted a link"
    const atStrip = cue[2] ? cue[2].s : scene.s + 3.5;  // "fifty-nine pounds"
    st.dyn = [
      (t) => apply(f, t, scene.s + 0.2),
      (t) => { const p = (Math.sin((t - atRing) * 7) + 1) / 2; ring.style.opacity = t > atRing && t < atRing + 2 ? 0.35 + 0.6 * p : 0; },
      (t) => apply(idc, t, atStrip),
    ];
  }

  function buildReviews(_0, scene) {
    const cue = scene.cues;
    headline("Do those reviews match?", `left:70px;top:44px;font-size:56px`);
    const j = jaya("jayaCurious", 380);
    j.wrap.style.cssText += ";left:60px;top:220px";
    const p = pic("reviews", 640, `right:60px;top:150px;transform:rotate(1.2deg)`);
    const hl = $("div", "mono", `position:absolute;right:90px;top:540px;font-size:22px;color:#241d15;background:#efe6cf;border:1px solid rgba(45,33,22,.3);padding:10px 16px;transform:rotate(-1deg)`);
    hl.innerHTML = `<b>4,732 reviews</b> · multiple versions`;
    hl.style.display = "none";
    st.jayas = [j];
    const atChip = cue[1] ? cue[1].s : scene.s + 1.5; // "But look closer."
    st.dyn = [(t) => apply(p, t, scene.s + 0.15), (t) => apply(hl, t, atChip)];
  }

  function buildOutfit(_0, scene) {
    const beats = scene.cues.map((c) => c.s);
    const swapH = SHORT ? beats[1] + 0.8 : beats[2], swapB = SHORT ? Infinity : beats[3];
    const atMine = SHORT ? Infinity : beats[4];
    const h = SHORT ? 625 : 425;
    const j0 = jaya("jayaTee", h), j1 = jaya("jayaHoodie", h), j2 = jaya("jayaBag", h);
    const pos = SHORT ? `;left:189px;top:328px` : `;right:120px;top:158px`;
    for (const j of [j0, j1, j2]) { j.wrap.style.cssText += pos; j.wrap.style.display = "none"; }
    j0.wrap.style.display = "";
    const l0 = pic("looks-default", SHORT ? 560 : 500, `left:${SHORT ? 69 : 80}px;top:${SHORT ? 130 : 150}px;transform:rotate(-1.4deg)`);
    const l1 = pic("looks-hoodie", SHORT ? 560 : 500, `left:${SHORT ? 69 : 80}px;top:${SHORT ? 130 : 150}px;transform:rotate(-1.4deg)`);
    const l2 = pic("looks-bag", SHORT ? 560 : 500, `left:${SHORT ? 69 : 80}px;top:${SHORT ? 130 : 150}px;transform:rotate(-1.4deg)`);
    l1.style.display = "none"; l2.style.display = "none";
    if (!SHORT) headline("Would I wear it?", `left:80px;top:44px;font-size:56px`);
    const ep = pic("extras", SHORT ? 560 : 470, `left:${SHORT ? 60 : 90}px;top:${SHORT ? 660 : 340}px;transform:rotate(1deg)`);
    ep.style.display = "none";
    st.jayas = [j0, j1, j2];
    st.dyn = [
      (t) => {
        const which = t >= swapB ? 2 : t >= swapH ? 1 : 0;
        [j0, j1, j2].forEach((j, i) => (j.wrap.style.display = i === which ? "" : "none"));
        l0.style.display = which === 0 ? "" : "none";
        l1.style.display = which === 1 ? "" : "none";
        l2.style.display = which === 2 ? "" : "none";
      },
      (t) => apply(ep, t, atMine),
    ];
    st.pick = (t) => (t >= swapB ? j2 : t >= swapH ? j1 : j0);
  }

  function buildPrice(_0, scene) {
    const cue = scene.cues;
    if (!SHORT) {
      const title = headline("The £41 deal?", `left:80px;top:44px;font-size:56px`);
      const tk = pic("ticket-uk6", 160, `left:120px;top:135px;transform:rotate(-2deg)`);
      const ex = pic("excluded", 430, `left:80px;top:385px;transform:rotate(.8deg)`);
      const rs = $("div", "redstamp", `left:325px;top:212px`);
      rs.textContent = "DIFFERENT SIZE";
      const big = $("div", "mono", `position:absolute;left:120px;top:325px;font-size:24px;color:#241d15`);
      big.innerHTML = "<b>£41 · UK 6</b>";
      const j = jaya("jayaCurious", 340);
      j.wrap.style.cssText += ";right:70px;top:200px";
      st.jayas = [j];
      const atPair = cue[2] ? cue[2].s : scene.s + 4;
      const pp = pic("pair", 480, `left:60px;top:120px;transform:rotate(1deg)`);
      const pr = $("div", "abs", `left:590px;top:210px;font-size:26px;color:#241d15`);
      pr.innerHTML = `<div class="word" style="font-size:44px;font-style:italic;color:#b34429">£9 less up front</div>
        <div class="mono" style="margin-top:18px;font-size:24px">Black cotton · <b>£63.95</b></div>
        <div class="mono" style="margin-top:8px;font-size:24px">Green cord · <b>£54.95</b></div>
        <div class="mono" style="margin-top:14px;font-size:16px;color:#6b6153">Delivered · UK 12 Regular · 17 Dec 2026</div>`;
      for (const e of [pp, pr]) e.style.display = "none";
      const first = [tk, ex, rs, big, j.wrap];
      st.dyn = [
        (t) => apply(tk, t, scene.s + 0.2), (t) => apply(big, t, scene.s + 0.4),
        (t) => { const show = t >= atPair; first.forEach((e) => (e.style.opacity = show ? 0.12 : e.style.opacity)); if (!show) { apply(ex, t, cue[1]?.s ?? scene.s + 1.6); apply(rs, t, cue[1]?.s ?? scene.s + 1.6); } },
        (t) => apply(pp, t, atPair, 0.5), (t) => apply(pr, t, atPair + 0.15, 0.5),
        (t) => { if (t >= atPair) j.wrap.style.display = "none"; },
        (t) => { title.textContent = t >= atPair ? "Same size, different fabric." : "The £41 deal?"; if (t >= atPair) first.forEach((e) => (e.style.display = "none")); },
      ];
    } else {
      // SHORT compare: only the real pair + labelled delivered prices
      const pp = pic("pair", 430, `left:${(720 - 460) / 2}px;top:150px;transform:rotate(.8deg)`);
      const pr = $("div", "abs", `left:0;right:0;top:640px;text-align:center;font-size:26px;color:#241d15`);
      pr.innerHTML = `<div class="mono" style="font-size:26px">Black cotton · <b>£63.95</b></div>
        <div class="mono" style="margin-top:6px;font-size:26px">Green cord · <b>£54.95</b></div>
        <div class="mono" style="margin-top:10px;font-size:16px;color:#6b6153">Delivered · 17 Dec 2026</div>`;
      const w1 = $("div", "mono", `position:absolute;left:0;right:0;top:820px;text-align:center;font-size:28px;color:#241d15`);
      w1.innerHTML = "Green: <b>20 wears</b>";
      const w2 = $("div", "word", `position:absolute;left:0;right:0;top:870px;text-align:center;font-size:38px;font-style:italic;color:#b34429`);
      w2.textContent = "Black wins at 24 wears";
      const me = $("div", "mono", `position:absolute;left:0;right:0;top:930px;text-align:center;font-size:15px;color:#6b6153`);
      me.textContent = "My estimates";
      for (const e of [w1, w2, me]) e.style.display = "none";
      st.dyn = [
        (t) => apply(pp, t, scene.s + 0.15), (t) => apply(pr, t, scene.s + 0.3),
        (t) => apply(w1, t, cue[1]?.s ?? scene.s + 1.6),
        (t) => apply(w2, t, cue[2]?.s ?? scene.s + 3),
        (t) => apply(me, t, (cue[2]?.s ?? scene.s + 3) + 0.3),
      ];
      st.jayas = [];
    }
  }

  function buildPayoff(_0, scene) {
    const cue = scene.cues;
    const mk = (txt, sub, x, y, w, bg, fg) => {
      const c = $("div", "panel", `left:${x}px;top:${y}px;width:${w}px;background:${bg};color:${fg};text-align:center;padding:22px 10px`);
      c.innerHTML = `<div class="word" style="font-size:${SHORT ? 44 : 40}px">${txt}</div><div class="mono" style="font-size:${SHORT ? 26 : 22}px;margin-top:8px">${sub}</div>`;
      return c;
    };
    if (!SHORT) {
      headline("How many wears?", `left:0;right:0;top:36px;font-size:50px;text-align:center`);
      const a = mk("Green · 20 wears", "£2.75/wear", 100, 110, 480, "#e3ece2", "#1f4a3c");
      const b = mk("Black · 60 wears", "£1.07/wear", 700, 110, 480, "#2b2620", "#f6efdf");
      const be = $("div", "word", "position:absolute;left:0;right:0;top:290px;text-align:center;font-size:46px;color:#b34429;font-style:italic");
      be.textContent = "Black wins at 24 wears";
      const tag = $("div", "mono", "position:absolute;left:0;right:0;top:265px;text-align:center;font-size:15px;color:#6b6153");
      tag.textContent = "Given Green · 20 wears · my estimates";
      const cp = pic("cmp", 520, "left:380px;top:365px;transform:rotate(.8deg)");
      const atB = cue[1] ? cue[1].s : scene.s + 2;      // "black pair needs 24 wears"
      const atA = cue[2] ? cue[2].s : scene.s + 3.5;    // "at sixty wears"
      for (const e of [b, be, tag, cp]) e.style.display = "none";
      st.dyn = [
        (t) => apply(a, t, scene.s + 0.2),
        (t) => apply(be, t, atB), (t) => apply(tag, t, atB + 0.2),
        (t) => apply(b, t, atA),
        (t) => apply(cp, t, atA + 0.4),
      ];
    } else {
      const a = mk("Green · 20 wears", "£2.75/wear", 60, 130, 280, "#e3ece2", "#1f4a3c");
      const b = mk("Black · 60 wears", "£1.07/wear", 380, 130, 280, "#2b2620", "#f6efdf");
      const pp = pic("pair", 400, `left:160px;top:430px;transform:rotate(.8deg)`);
      const tag = $("div", "mono", "position:absolute;left:0;right:0;top:390px;text-align:center;font-size:16px;color:#6b6153");
      tag.textContent = "My estimates · illustrative";
      st.dyn = [
        (t) => apply(a, t, scene.s + 0.2), (t) => apply(b, t, (cue[1]?.s ?? scene.s + 1.5)),
        (t) => apply(pp, t, scene.s + 0.4),
      ];
    }
    st.jayas = [];
  }

  function buildEnd(_0, scene) {
    const j = jaya("jayaPresent", SHORT ? 426 : 300, true);
    const card = stampCard(j, SHORT ? 330 : 240);
    card.style.cssText += `;${SHORT ? "left:50%;margin-left:-165px;top:280px" : "left:80px;top:120px"}`;
    const L = $("div", "abs", SHORT ? "left:0;right:0;top:800px;text-align:center" : "left:430px;top:200px;width:780px");
    L.innerHTML = `<div class="word" style="font-size:${SHORT ? 72 : 92}px;font-style:italic;font-weight:600;color:#241d15;line-height:1">jejak</div>
      <div style="font-size:${SHORT ? 24 : 28}px;font-style:italic;font-family:Fraunces,Georgia,serif;color:#5a4f3e;margin-top:12px">Your second opinion before you buy.</div>
      <div class="mono" style="margin-top:34px;font-size:${SHORT ? 36 : 44}px;font-weight:700;color:#b34429">jejak.base44.app</div>
      <div class="mono" style="margin-top:20px;font-size:${SHORT ? 15 : 14}px;color:#6b6153;letter-spacing:.18em">PROTOTYPE PREVIEW</div>`;
    st.jayas = [j];
    st.dyn = [];
  }

  const BUILDERS = {
    intro: buildIntro, product: buildProduct, reviews: buildReviews,
    outfit: buildOutfit, price: buildPrice, payoff: buildPayoff, end: buildEnd,
    look: buildOutfit, compare: buildPrice,
  };

  let cur = -1;
  window.render = (ms) => {
    const t = ms / 1000;
    const si = F.scenes.findIndex((s) => t >= s.s && t < s.e);
    const idx = si < 0 ? F.scenes.length - 1 : si;
    const sc = F.scenes[idx];
    if (idx !== cur) {
      cur = idx;
      layers.innerHTML = "";
      st.jayas = []; st.dyn = []; st.pick = null;
      (BUILDERS[sc.id] || buildEnd)(0, sc);
    }
    for (const fn of st.dyn) fn(t);
    const cue = sc.cues.find((c) => t >= c.s - 0.05 && t <= c.e + 0.25);
    if (cue) { capEl.textContent = cue.cap; capEl.style.display = "block"; }
    else capEl.style.display = "none";
    const act = cue ? envAt(cue, t) : 0;
    const active = st.pick ? [st.pick(t)] : st.jayas.filter((j) => j.wrap.style.display !== "none");
    for (const j of active) { setMouth(j, act); setBlink(j, t); }
    return sc.id;
  };
})();
