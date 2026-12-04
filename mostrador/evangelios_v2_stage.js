// Decoupled UI island for Evangelios V2 (<=25 KB w/ core, 0 V2.1 dark matter).
import { escapeHtml as H } from "./bridge_and_chapter.js";
import * as C from "./evangelios_v2_core.js";
import { formatLocalizedNumeralWeb as F } from "./i18n.js";
import { resolveLanguageCapabilities, resolveVehicularBridge3Step } from "./language_capability_core.js";

const CSS = `.e2{background:#F8F5F0;color:#1C1917;font:16px/1.6 system-ui;max-width:48rem;margin:auto;padding:1rem}.e2h,.e2r,.e2a{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem}.e2h{justify-content:space-between;margin-bottom:.6rem}.e2b,.e2c,.e2s{min-height:48px;min-width:48px;border:1px solid #D6CEC2;background:#FFF;color:#1C1917;border-radius:10px;padding:.5rem .8rem;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:.4rem;text-decoration:none;box-sizing:border-box}.e2p,.e2k.on{background:#69300C;color:#FFF;border-color:#69300C}.e2g{display:grid;grid-template-columns:repeat(auto-fit,minmax(12rem,1fr));gap:.6rem;margin:.6rem 0}.e2c{flex-direction:column;align-items:flex-start;text-align:left;width:100%}.e2t{font-size:.78rem;padding:.15rem .5rem;border-radius:999px;background:#F3ECE2;border:1px solid #D6CEC2}.e2d{width:11px;height:11px;border-radius:999px;border:1.5px solid #69300C;display:inline-block}.e2d.on{background:#69300C}.e2e{border-left:3px solid #69300C;background:#FFF;padding:.6rem .8rem;border-radius:8px;margin:.5rem 0}.e2v{background:#FFF;border:1px solid #D6CEC2;border-radius:10px;padding:.8rem;margin:.5rem 0}.e2lg .e2v{font-size:1.18rem;line-height:1.78}.e2dg{display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));gap:.6rem}.e2v sup{color:#69300C;font-weight:700;margin-right:.2rem}.e2va{font-weight:700;background:#F8F5F0;padding:.05rem .2rem;border-radius:4px}.e2bar{position:sticky;bottom:.5rem;display:flex;gap:.5rem;padding-top:.4rem}.e2sh{background:#FFF;border:2px solid #69300C;border-radius:12px;padding:.8rem;margin-top:.6rem}.e2ct{display:grid;grid-template-columns:repeat(auto-fit,minmax(10rem,1fr));gap:.5rem;margin:.5rem 0}.e2w{border:1px solid #69300C;padding:.5rem .7rem;border-radius:8px;font-size:.86rem;margin:.4rem 0}`;
const en = (s) => String(s.uiLocale || "es").startsWith("en");
const T = (s, a, b) => (en(s) ? a : b);
const B = (c, a, l) => `<button type="button" class="e2b ${c}" ${a}>${l}</button>`;
const S = (k, lbl, o, cur) => `<select class="e2s" data-eva-control="${k}" aria-label="${H(lbl)}">${o.map(([v, t]) => `<option value="${H(v)}"${v === cur ? " selected" : ""}>${H(t)}</option>`).join("")}</select>`;
const svgU = (id, sz) => `<svg width="${sz}" height="${sz}" aria-hidden="true"><use href="#${H(id)}"></use></svg>`;
const bkLbl = (st, bk) => C.resolveBookLabel(bk, st.bookNames, st.guardaDoc, st.lang);
const prBtn = (st) => B("e2p", 'id="evaV2PrintBtn" data-eva-action="toggle-print"', T(st, "Print / Configure", "Imprimir / Configurar"));

export function renderEvangeliosShelfHtml(st) {
  const pm = st.shelf.productMode, h2 = pm === "full_series" ? T(st, "Complete Series (4 Manuals)", "Serie Completa (4 Manuales)") : pm === "individual_manuals" ? T(st, "Individual Manuals", "Manuales Individuales") : T(st, "Not available", "Sin Evangelios en esta lengua");
  const lo = (st.langOptions?.length ? st.langOptions : [{ code: st.lang, label: st.lang }]).map((o) => [o.code, o.label]);
  const cards = st.shelf.books.map((b) => `<button type="button" class="e2c" data-eva-open-enc="${H(b.firstEncounterId)}" data-eva-book="${H(b.book)}"><span class="e2r">${svgU(C.EVA_BOOK_EMBLEMS[b.book] || "ico-book", 20)}<strong>${H(bkLbl(st, b.book))}</strong>${b.isPortion ? `<span class="e2t">${T(st, "Portion < 85%", "Porción < 85%")}</span>` : ""}</span><span>${b.encounterCount} ${T(st, "encounters", "encuentros")} · ${b.totalVerses} vv.</span></button>`).join("");
  return `<section class="e2" data-eva-screen="shelf" dir="${st.guarda.rtl ? "rtl" : "ltr"}"><header class="e2h"><h2>${H(h2)}</h2>${S("lang", T(st, "Language", "Idioma"), lo, st.lang)}</header><div class="e2g">${cards}</div><div class="e2bar">${prBtn(st)}</div>${st.printOpen ? renderEvangeliosPrintSheetHtml(st) : ""}</section>`;
}

export function renderEvangeliosReaderHtml(st) {
  const e = st.activeEncounter, eo = (st.encList?.length ? st.encList : [e]).map((x) => [x.id, C.formatHumanRange(bkLbl(st, x.book), x, st.lang, F)]);
  const hdr = C.formatHumanRange(bkLbl(st, e.book), e, st.lang, F), dots = [1, 2, 3, 4].map((n) => `<span class="e2d${n === e.station ? " on" : ""}" title="${T(st, "Station", "Estación")} ${n}"></span>`).join("");
  const fV = (ls, lc) => (ls?.length ? ls.map((v) => `<span class="${v.isAnchor ? "e2va" : ""}"><sup>${H(F(v.verse, lc))}</sup>${H(v.text)} </span>`).join("") : `<p>${H(st.fallbackNotice || T(st, "Portion offline or pending.", "Porción pendiente o sin conexión."))}</p>`);
  const vv = st.cfg?.diglossic && st.vehVerses?.length ? `<div class="e2dg"><article class="e2v" lang="${H(st.lang)}">${fV(st.verses, st.lang)}</article><article class="e2v" lang="${H(st.vehLang || "es")}">${fV(st.vehVerses, st.vehLang || "es")}</article></div>` : `<article class="e2v" lang="${H(st.lang)}">${fV(st.verses, st.lang)}</article>`;
  const sm = st.selectedMarks || {}, mt = [st.guarda.sh, st.guarda.q, st.guarda.st];
  const mks = st.guarda.marks.icons.map((m, i) => B(`e2k${sm[i] ? " on" : ""}`, `data-eva-chip="${i}" aria-pressed="${!!sm[i]}"`, `${m} ${H(mt[i] || "")}`)).join("");
  return `<section class="e2${+st.cfg?.fontPt >= 13 ? " e2lg" : ""}" data-eva-screen="reader" dir="${st.guarda.rtl ? "rtl" : "ltr"}"><header class="e2h">${B("", 'data-eva-action="back-shelf"', `← ${T(st, "Books", "Manuales")}`)}<strong>${H(hdr)}</strong>${S("encounter", T(st, "Encounter", "Encuentro"), eo, e.id)}</header><div class="e2r">${svgU(e.symbolId, 22)}${dots}<span class="e2t">${H(st.guarda.r || "Recontar")}</span></div><aside class="e2e"><strong>${H(st.echo.label)}</strong><p>${H(st.echo.text)}</p></aside>${vv}<div class="e2h">${mks}</div><div class="e2bar">${st.prevId ? B("", `data-eva-open-enc="${H(st.prevId)}"`, "‹") : ""}${prBtn(st)}${st.nextId ? B("", `data-eva-open-enc="${H(st.nextId)}"`, "›") : ""}${st.onOpenBible ? B("", `data-eva-open-bible="${H(e.startRef)}"`, T(st, "Bible", "Biblia")) : ""}</div>${st.printOpen ? renderEvangeliosPrintSheetHtml(st) : ""}</section>`;
}

export function renderEvangeliosPrintSheetHtml(st) {
  const c = st.cfg, bv = `${c.booklet4n ? "4n" : "book"}-${c.paper === "letter" ? "letter" : "a4"}`;
  const adv = st.advice?.recommendLibro1N ? `<div class="e2w">${en(st) ? `Booklet split into ${st.advice.estimatedParts} parts; conviene Libro 1..N.` : `Cuadernillo requiere ${st.advice.estimatedParts} partes; conviene Libro 1..N.`}</div>` : "";
  const cta = st.route.mode === "fast-path" ? `<a class="e2b e2p" href="${H(st.route.url)}" target="_blank" rel="noopener">${T(st, "Download Direct PDF", "Descargar PDF directo")}</a>` : B("e2p", 'data-eva-action="run-wasm-pdf"', T(st, "Generate Manual PDF", "Generar PDF manual"));
  const dl = (st.pdfLinks || []).map((u, i) => `<a class="e2b" href="${H(u.url)}" download="${H(u.name)}">↓ ${H(u.label || `PDF ${i + 1}`)}</a>`).join("");
  const lb = (k, a, b, o, cur) => `<label>${T(st, a, b)}${S(k, T(st, a, b), o, cur)}</label>`;
  return `<div id="evaV2PrintSheet" class="e2sh" role="region" aria-label="${T(st, "Print Options", "Opciones de impresión")}"><div class="e2ct">${lb("pace", "Pace", "Ritmo", [["1y", `1 ${T(st, "year", "año")}`], ["2y", `2 ${T(st, "years", "años")}`]], c.pace)}${lb("fontPt", "Font", "Letra", [["11.5", "11.5 pt"], ["13", "13.0 pt"]], c.fontPt >= 13 ? "13" : "11.5")}${lb("diglossic", "Diglossic", "Diglósico", [["0", "No"], ["1", T(st, "Yes", "Sí")]], c.diglossic ? "1" : "0")}${lb("binding", "Binding", "Encuadernación", [["book-a4", "Libro 1..N (A4)"], ["book-letter", "Libro 1..N (Carta)"], ["4n-a4", "Cuadernillo 4N (A4)"], ["4n-letter", "Cuadernillo 4N (Carta)"]], bv)}</div>${adv}<div class="e2a">${cta}${B("", 'data-eva-action="run-wasm-single"', T(st, "This encounter (2–4p)", "Solo este encuentro (2–4 págs.)"))}${dl}${st.wasmStatus ? `<span class="e2t">${H(st.wasmStatus)}</span>` : ""}</div></div>`;
}

export async function mountEvangeliosV2Stage({ rootEl, dataLayer: dL, dispatchWorker: dw = null, lang = "es", uiLocale = "es", initialEncounterId: iE = "", initialWeek: iW = "", catalog = null, doc: dA = null, onOpenBible = null, onChangeLang = null } = {}) {
  if (!rootEl || !dL) return null;
  rootEl.__evaV2Abort?.abort?.();
  const ac = new AbortController();
  rootEl.__evaV2Abort = ac;
  const doc = dA || rootEl.ownerDocument || (typeof document !== "undefined" ? document : null);
  if (doc?.createElement && !doc.getElementById?.("evaV2Style")) { const el = doc.createElement("style"); el.id = "evaV2Style"; el.textContent = CSS; doc.head?.appendChild?.(el); }
  const [plan, gDoc, svgRaw, arch, bNames, offCat] = await Promise.all([
    dL.loadEvangeliosV2Plan(), dL.loadEvangeliosV2Guarda(), dL.loadEvangeliosV2SymbolDefs(),
    dL.loadEvangeliosV2ArchiveIndex().catch(() => null), dL.loadBookNames?.(lang).catch(() => null) ?? null,
    catalog || (dL.loadOfflinePacksCatalog?.().catch(() => null) ?? null),
  ]);
  const svg = C.sanitizeInlineSymbolsSvg(svgRaw);
  if (doc?.createElement && svg && !doc.getElementById?.("evaV2SvgSprite")) { const b = doc.createElement("div"); b.id = "evaV2SvgSprite"; b.innerHTML = svg; doc.body?.prepend?.(b); }
  const allEnc = (plan?.encounters || []).map(C.expandPlanEncounter), cat = catalog || offCat;
  const capFor = (l) => resolveLanguageCapabilities(l, { catalog: cat }).evangelios;
  const shelf = C.summarizeEvangeliosShelf(allEnc, capFor(lang), arch, lang);
  const guarda = C.resolveGuardaForLocale(gDoc, lang, uiLocale), vehLang = resolveVehicularBridge3Step(lang, null, { catalog: cat }) || "es";
  const langOptions = (cat?.packs || []).filter((p) => p?.lang && capFor(p.lang).hasAnyEvangelio).map((p) => ({ code: p.lang, label: `${p.autonym || p.name || p.lang} (${p.lang})` }));
  const chC = new Map(), loadCh = async (l, b) => { const k = `${l}:${b}`; if (!chC.has(k)) { const r = await dL.loadBookText(l, b).catch(() => null); chC.set(k, r?.data?.chapters || r?.chapters || null); } return chC.get(k); };
  const st = {
    lang, vehLang, uiLocale, guarda, guardaDoc: gDoc, bookNames: bNames, shelf, langOptions, onOpenBible,
    screen: iE || iW ? "reader" : "shelf",
    encId: iE || (iW && allEnc.find((e) => e.annualWeek === +String(iW).replace(/\D/g, ""))?.id) || "mrk-01",
    printOpen: false, cfg: { pace: "1y", fontPt: 11.5, diglossic: false, booklet4n: false, paper: "a4" },
    verses: [], vehVerses: [], echo: { level: 4, label: "Guarda", text: guarda.sh || "" }, wasmStatus: "", pdfLinks: [], selectedMarks: {},
  };
  const clr = () => { for (const u of st.pdfLinks) try { URL.revokeObjectURL(u.url); } catch {} st.pdfLinks = []; };
  const mkEcho = (e, v, l = lang) => C.resolveEchoCascade4Level(e, { guardaLocale: guarda, anchorText: v.find((x) => x.isAnchor)?.text || v[0]?.text || "", lookupRangeText: (r) => C.extractRangeVerses(r, chC.get(`${l}:${C.parseOsisRange(r)?.book}`)) });

  async function paint() {
    const ls = C.filterEncountersByPace(allEnc, st.cfg.pace), enc = ls.find((e) => e.id === st.encId) || ls.find((e) => e.mergedIds?.includes(st.encId)) || allEnc.find((e) => e.id === st.encId) || ls[0] || allEnc[0];
    if (st.screen === "reader" && enc) {
      st.encId = enc.id;
      const eBks = [enc.otRef, enc.synRef, enc.ntRef, enc.locRef].map((r) => C.parseOsisRange(r)?.book).filter(Boolean);
      const bat = await dL.loadEvangeliosManualBooksBatched?.(lang, [enc.book, ...eBks], 3).catch(() => null);
      for (const [b, d] of Object.entries(bat || {})) if (!chC.has(`${lang}:${b}`)) chC.set(`${lang}:${b}`, d?.data?.chapters || d?.chapters || null);
      const r = C.resolveEncounterVersesTolerant(enc, await loadCh(lang, enc.book));
      st.verses = r.verses; st.vehVerses = st.cfg.diglossic ? C.resolveEncounterVersesTolerant(enc, await loadCh(vehLang, enc.book)).verses : []; st.echo = mkEcho(enc, r.verses);
    }
    const i = ls.findIndex((e) => e.id === enc?.id), bk = enc?.book || shelf.books[0]?.book || "MRK";
    st.advice = C.computeBookletPartsRecommendation({ totalVerses: allEnc.filter((e) => e.book === bk).reduce((a, e) => a + e.verseCount, 0), ...st.cfg });
    st.route = C.resolveHybridPdfRoute({ lang, bookCode: bk, archiveIndex: arch, online: typeof navigator === "undefined" || navigator.onLine !== false, ...st.cfg });
    st.activeEncounter = enc; st.encList = ls;
    st.prevId = i > 0 ? ls[i - 1].id : ""; st.nextId = i >= 0 && i + 1 < ls.length ? ls[i + 1].id : "";
    rootEl.innerHTML = st.screen === "reader" ? renderEvangeliosReaderHtml(st) : renderEvangeliosShelfHtml(st);
  }

  async function runExport(single) {
    if (typeof dw !== "function") return;
    const ls = C.filterEncountersByPace(allEnc, st.cfg.pace), enc = ls.find((e) => e.id === st.encId) || ls[0], bk = enc?.book || "MRK", src = single ? (enc?.mergedSources || (enc ? [enc] : [])) : allEnc.filter((e) => e.book === bk);
    const [chs, vChs] = await Promise.all([loadCh(lang, bk), st.cfg.diglossic ? loadCh(vehLang, bk) : null]);
    const req = (c, l) => src.map((e) => { const r = C.resolveEncounterVersesTolerant(e, c), ec = mkEcho(e, r.verses, l); return { ...e, rangeLabel: C.formatHumanRange("", e, l).trim(), echoLabel: ec.label, echoText: ec.text, verses: r.verses }; });
    st.wasmStatus = "WASM..."; await paint();
    const res = await dw({ type: "RENDER_EVANGELIOS_V2", langCode: lang, vehicularLangCode: vehLang, bookCode: bk, bookTitle: C.resolveBookLabel(bk, bNames, gDoc, lang), script: guarda.sc, editionId: st.cfg.diglossic ? 18 : 17, booklet4n: !single && st.cfg.booklet4n, letter: st.cfg.paper === "letter", largePrint13pt: st.cfg.fontPt >= 13, guarda: { stepLabel: "Paso", retell: guarda.r, shine: guarda.sh, question: guarda.q, step: guarda.st, isRtl: guarda.rtl }, encounters: req(chs, lang), vehicularEncounters: st.cfg.diglossic && vChs ? req(vChs, vehLang) : undefined });
    clr();
    const ps = res?.parts || [];
    if (ps.length && typeof URL?.createObjectURL === "function") {
      st.pdfLinks = ps.map((p, i) => ({ url: URL.createObjectURL(new Blob([p.pdfBytes], { type: "application/pdf" })), name: `ekovoz_${lang}_${bk.toLowerCase()}${single ? `_${enc?.id || "enc"}` : `_p${i + 1}`}.pdf`, label: ps.length > 1 ? `Parte ${i + 1}` : "PDF" }));
      const a = doc?.createElement?.("a");
      if (a && st.pdfLinks[0]) { a.href = st.pdfLinks[0].url; a.download = st.pdfLinks[0].name; a.click?.(); }
    }
    st.wasmStatus = ps.length ? `${ps.length} PDF (${ps.reduce((s, p) => s + (p.totalPages || 0), 0)}p)` : "Offline"; await paint();
  }

  rootEl.addEventListener?.("click", async (ev) => {
    const t = ev.target?.closest?.("[data-eva-open-enc],[data-eva-action],[data-eva-open-bible],[data-eva-chip]"), d = t?.dataset;
    if (!d) return;
    if (d.evaOpenEnc) { st.encId = d.evaOpenEnc; st.screen = "reader"; await paint(); }
    else if (d.evaChip !== undefined) { st.selectedMarks[d.evaChip] = !st.selectedMarks[d.evaChip]; await paint(); }
    else if (d.evaOpenBible) onOpenBible?.(d.evaOpenBible);
    else if (d.evaAction === "back-shelf") { st.screen = "shelf"; await paint(); }
    else if (d.evaAction === "toggle-print") { st.printOpen = !st.printOpen; await paint(); }
    else if (d.evaAction === "run-wasm-pdf" || d.evaAction === "run-wasm-single") await runExport(d.evaAction === "run-wasm-single");
  }, { signal: ac.signal });

  rootEl.addEventListener?.("change", async (ev) => {
    const t = ev.target, c = t?.dataset?.evaControl;
    if (!c) return;
    if (c === "lang" && onChangeLang) { clr(); await onChangeLang(t.value); return; }
    if (c === "encounter") st.encId = t.value;
    else if (c === "pace") st.cfg.pace = t.value === "2y" ? "2y" : "1y";
    else if (c === "fontPt") st.cfg.fontPt = +t.value >= 13 ? 13 : 11.5;
    else if (c === "diglossic") st.cfg.diglossic = t.value === "1";
    else if (c === "binding") { const v = t.value; st.cfg.booklet4n = v.startsWith("4n"); st.cfg.paper = v.endsWith("letter") ? "letter" : "a4"; }
    await paint();
  }, { signal: ac.signal });

  await paint();
  return { refresh: paint, getState: () => ({ ...st, cfg: { ...st.cfg } }) };
}
