// Legible controller for Evangelios V2 (< 95 LOC, Zero-Fetch shelf, lazy assets, unified 1y/2y slots).
import * as C from "./evangelios_v2_core.js";
import { EV2_STYLES, renderEvangeliosPrintSheetHtml, renderEvangeliosReaderHtml, renderEvangeliosShelfHtml } from "./evangelios_v2_render.js";
import { formatLocalizedNumeralWeb as F } from "./i18n.js";

export { renderEvangeliosPrintSheetHtml, renderEvangeliosReaderHtml, renderEvangeliosShelfHtml };

export async function mountEvangeliosV2Stage({ rootEl, dataLayer: dL, dispatchWorker: dw = null, lang = "es", uiLocale = "es", initialEncounterId: iE = "", initialWeek: iW = "", catalog = null, doc: dA = null, onOpenBible = null, onChangeLang = null } = {}) {
  const doc = dA || rootEl?.ownerDocument || globalThis.document, q = (p) => p?.catch(() => null);
  const inj = (id, tag, p, fn) => { if (p && doc?.createElement && !doc.getElementById?.(id)) { const el = doc.createElement(tag); el.id = id; fn(el); p.appendChild(el); } };
  inj("evaV2Style", "style", doc?.head, (s) => { s.textContent = EV2_STYLES; });

  const [plan, gD, lD, arch, bN] = await Promise.all([
    dL.loadEvangeliosV2Plan(), dL.loadEvangeliosV2Guarda(), q(dL.loadEvangeliosV2ShelfProfiles?.()), q(dL.loadEvangeliosV2ArchiveIndex?.()), q(dL.loadBookNames?.(lang)),
  ]);
  const lp = C.resolveLangProfileV2(lang, lD), vL = lp.br || "en", all = (plan.encounters || []).map(C.expandPlanEncounter), chsMap = new Map();
  let otDoc = null, svgDone = false;

  const ensureLazy = () => Promise.all([
    otDoc ? null : q(dL.loadEvangeliosV2OtTitles?.()).then((d) => { if (d) otDoc = d; }),
    svgDone ? null : q(dL.loadEvangeliosV2SymbolDefs?.()).then((s) => { svgDone = true; const d = C.sanitizeInlineSymbolsSvg(s || ""); if (d) inj("evaV2Symbols", "div", doc?.body, (x) => { x.hidden = true; x.innerHTML = d; }); }),
  ]);
  const loadChs = async (l, b) => { const k = `${l}:${b}`; if (!chsMap.has(k)) chsMap.set(k, (await q(dL.loadBookText?.(l, b)))?.data?.chapters || null); return chsMap.get(k); };
  const packMeta = new Map((catalog?.packs || Object.values(catalog || {})).filter((x) => x?.lang).map((x) => [x.lang, x]));
  const langOptions = Object.keys(lD?.p || lD?.profiles || {}).filter((k) => C.resolveLangProfileV2(k, lD).av.length > 0).map((k) => [k, packMeta.get(k)?.autonym || packMeta.get(k)?.name || k]);
  const shelf = C.summarizeEvangeliosShelf(all, lp.av.length ? null : { productMode: "excluded", availableBooks: [] }, arch, lang, lD);
  const getSlots = (pace = "1y", bk = "MRK", pres = null) => {
    const por = !!shelf.books.find((b) => b.book === bk)?.isPortion;
    return C.filterEncountersByPace(pace === "1y" && !por ? all : all.filter((x) => x.book === bk), pace, { isPortion: por, presentIds: pres });
  };
  const wkNum = +(String(iW || "").match(/(\d{1,2})/)?.[1] || 0), wkSlots = wkNum ? getSlots("1y", shelf.books[0]?.book || "MRK") : [];
  const enc0 = all.find((x) => x.id === iE) || (wkNum ? (wkSlots.find((x) => x.annualWeek === Math.min(52, wkNum)) || wkSlots[0] || null) : null);

  const st = { lang, uiLocale, lp, otDoc: null, vehLang: vL, bN, guarda: C.resolveGuardaForLocale(gD, lang, uiLocale, lD), langOptions: langOptions.length ? langOptions : [[lang, lang]], shelf, screen: enc0 ? "reader" : "shelf", activeEncounter: enc0, printBook: enc0?.book || shelf.books[0]?.book || "MRK", marks: {}, activeTip: null, printOpen: false, cfg: { pace: "1y", fontPt: 11.5, diglossic: false, booklet4n: false, paper: "a4" }, wasmStatus: "", pdfLinks: [], onOpenBible: !!onOpenBible };
  const curBk = () => st.printBook || st.activeEncounter?.book || shelf.books[0]?.book || "MRK";
  const bkLabel = (bk, l = lang) => C.resolveBookLabel(bk, st.bN, gD, l, lD, st.otDoc);
  const resolveEchoAsync = async (enc, cL, anchor) => {
    const books = [...new Set([enc?.otRef, enc?.ntRef, enc?.synRef, enc?.locRef].map((r) => C.parseOsisRange(r)?.book).filter(Boolean))];
    await Promise.all(books.map((b) => loadChs(cL, b)));
    if (st.cfg.diglossic && vL !== cL && enc?.otRef) { const b = C.parseOsisRange(enc.otRef)?.book; if (b) await loadChs(vL, b); }
    const look = (l) => (r) => C.extractRangeVerses(r, chsMap.get(`${l}:${C.parseOsisRange(r)?.book}`));
    return C.resolveEchoCascade4Level(enc, { lookupRangeText: look(cL), lookupVehicularRangeText: st.cfg.diglossic && vL !== cL ? look(vL) : null, resolveEchoBookTitle: (r, v) => C.formatOsisRangeLabel(r, (b) => bkLabel(b, v ? vL : cL), v ? vL : cL, F), guardaLocale: st.guarda, anchorText: anchor });
  };
  const revoke = () => { st.pdfLinks.forEach((p) => p?.url?.startsWith("blob:") && URL?.revokeObjectURL?.(p.url)); st.pdfLinks = []; };
  const openEnc = (id) => { const f = st.bookEncounters?.find((x) => x.id === id) || all.find((x) => x.id === id); if (f) { st.activeEncounter = f; st.printBook = f.book; st.screen = "reader"; st.activeTip = null; } };

  async function paint() {
    const e = st.activeEncounter, bk = curBk();
    if (shelf.books.find((x) => x.book === bk)?.isPortion) st.cfg.pace = "2y";
    if (st.screen === "reader" && e) {
      await ensureLazy(); st.otDoc = otDoc;
      const [mC, vC] = await Promise.all([loadChs(lang, e.book), st.cfg.diglossic && vL !== lang ? loadChs(vL, e.book) : null]);
      st.verses = C.resolveEncounterVersesTolerant(e, mC).verses;
      st.vehVerses = vC ? C.resolveEncounterVersesTolerant(e, vC).verses : [];
      st.echo = await resolveEchoAsync(e, lang, st.verses.find((x) => x.isAnchor)?.text || "");
      const slots = getSlots(st.cfg.pace, e.book), idx = slots.findIndex((x) => x.id === e.id);
      st.bookEncounters = slots; st.prevId = idx > 0 ? slots[idx - 1].id : ""; st.nextId = idx >= 0 && idx < slots.length - 1 ? slots[idx + 1].id : "";
    }
    st.route = C.resolveHybridPdfRoute({ lang, bookCode: bk, archiveIndex: arch, online: globalThis.navigator?.onLine !== false, ...st.cfg });
    rootEl.innerHTML = st.screen === "reader" ? renderEvangeliosReaderHtml(st) : renderEvangeliosShelfHtml(st);
  }

  async function runExport(single) {
    if (!dw) { st.wasmStatus = "Worker no disponible"; return paint(); }
    await ensureLazy(); st.otDoc = otDoc; revoke();
    const bk = curBk(), sB = shelf.books.find((b) => b.book === bk), chs = await loadChs(lang, bk), bkAll = all.filter((x) => x.book === bk);
    const pres = new Set(bkAll.filter((e) => C.resolveEncounterVersesTolerant(e, chs).verses.length > 0).map((e) => e.id));
    const slots = single && st.activeEncounter ? [st.activeEncounter] : C.filterEncountersByPace(bkAll, st.cfg.pace, { isPortion: !!sB?.isPortion, presentIds: pres });
    const vC = st.cfg.diglossic && vL !== lang ? await loadChs(vL, bk) : null, pct = bkAll.length ? Math.round((pres.size * 100) / bkAll.length) : 100, isPor = !!sB?.isPortion || pct < 85;
    const pack = (cM, l) => Promise.all(slots.map(async (enc) => { const r = C.resolveEncounterVersesTolerant(enc, cM), ec = await resolveEchoAsync(enc, l, r.verses.find((v) => v.isAnchor)?.text || ""); return { ...enc, rangeLabel: C.formatHumanRange("", enc, l), echoLabel: ec.label, echoText: ec.text, verses: r.verses }; }));
    st.wasmStatus = "..."; await paint();
    try {
      const res = await dw({ type: "RENDER_EVANGELIOS_V2", langCode: lang, vehicularLangCode: vL, bookCode: bk, bookTitle: bkLabel(bk, lang), rangeSubtitle: slots[0] ? C.formatHumanRange("", { start: slots[0].start, end: slots[slots.length - 1].end }, lang) : "", isPortion: isPor, portionLabel: isPor ? `${pct}% · ${pres.size}/${bkAll.length}` : "", script: st.guarda.sc, marksMode: lp.marks, editionId: st.cfg.diglossic ? 18 : 17, booklet4n: !single && st.cfg.booklet4n, letter: st.cfg.paper === "letter", largePrint13pt: st.cfg.fontPt >= 13, guarda: { marks: st.guarda.marks, retell: st.guarda.r, shine: st.guarda.sh, question: st.guarda.q, step: st.guarda.st, isRtl: st.guarda.rtl }, encounters: await pack(chs, lang), vehicularEncounters: vC ? await pack(vC, vL) : undefined });
      const ps = res?.type === "evangelios-v2-complete" && Array.isArray(res.parts) ? res.parts : (res?.pdfBytes ? [res] : []);
      st.pdfLinks = ps.map((p, i) => ({ url: URL.createObjectURL(new Blob([p.pdfBytes], { type: "application/pdf" })), name: `${lang}_${bk.toLowerCase()}${single ? `_${st.activeEncounter?.id || "e"}` : `_p${i + 1}`}.pdf`, label: ps.length > 1 ? `PDF ${i + 1}/${ps.length}` : "PDF" }));
      st.wasmStatus = ps.length ? `${ps.length} PDF` : (res?.error || "Error WASM");
    } catch (err) { st.wasmStatus = String(err?.message || err || "Error WASM"); }
    await paint();
  }

  rootEl._evaAc?.abort?.();
  const ac = new AbortController(); rootEl._evaAc = ac;
  rootEl.addEventListener("change", async (ev) => { const k = ev.target?.dataset?.evaControl, v = ev.target?.value; if (k === "lang") { revoke(); return onChangeLang?.(v); } if (k === "encounter") openEnc(v); await paint(); }, { signal: ac.signal });
  rootEl.addEventListener("click", async (ev) => {
    const d = ev.target?.closest?.("[data-eva-open-enc],[data-eva-print-book],[data-eva-set-book],[data-eva-set],[data-eva-action],[data-eva-open-bible],[data-eva-chip]")?.dataset;
    if (!d) return;
    if (d.evaOpenEnc) openEnc(d.evaOpenEnc);
    else if (d.evaPrintBook || d.evaSetBook) { st.printBook = d.evaPrintBook || d.evaSetBook; revoke(); if (d.evaPrintBook) st.printOpen = true; }
    else if (d.evaSet) { const [k, v] = d.evaSet.split(":"); if (k === "pace") st.cfg.pace = v; else if (k === "fontPt") st.cfg.fontPt = +v >= 13 ? 13 : 11.5; else if (k === "diglossic") st.cfg.diglossic = v === "1"; else if (k === "binding") { st.cfg.booklet4n = v.startsWith("4n"); st.cfg.paper = v.endsWith("letter") ? "letter" : "a4"; } }
    else if (d.evaAction === "back-shelf") { st.screen = "shelf"; st.activeTip = null; }
    else if (d.evaAction === "toggle-print") st.printOpen = !st.printOpen;
    else if (d.evaAction?.startsWith("run-wasm")) return runExport(d.evaAction.endsWith("single"));
    else if (d.evaOpenBible && onOpenBible) onOpenBible(d.evaOpenBible);
    else if (d.evaChip != null) { st.marks[d.evaChip] = !st.marks[d.evaChip]; st.activeTip = st.activeTip === +d.evaChip ? null : +d.evaChip; }
    await paint();
  }, { signal: ac.signal });

  await paint();
  return { getState: () => st, paint, unmount: () => { revoke(); ac.abort(); } };
}
