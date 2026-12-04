import * as C from "./evangelios_v2_core.js";
import {
 EV2_STYLES, renderEvangeliosPrintSheetHtml, renderEvangeliosReaderHtml, renderEvangeliosShelfHtml,
} from "./evangelios_v2_render.js";
import { formatLocalizedNumeralWeb as F } from "./i18n.js";
export { renderEvangeliosPrintSheetHtml, renderEvangeliosReaderHtml, renderEvangeliosShelfHtml };

export async function mountEvangeliosV2Stage({
 rootEl, dataLayer: dL, dispatchWorker: dw = null, lang = "es", uiLocale = "es",
 initialEncounterId: iE = "", initialWeek: iW = "", catalog = null, doc: dA = null,
 onOpenBible = null, onChangeLang = null,
} = {}) {
 const doc = dA || rootEl?.ownerDocument || globalThis.document;
 const q = (p) => p?.catch(() => null);
 const inj = (id, tag, p, fn) => {
  if (!p || !doc?.createElement || doc.getElementById?.(id)) return;
  const el = doc.createElement(tag); el.id = id; fn(el); p.appendChild(el);
 };
 inj("evaV2Style", "style", doc?.head, (s) => { s.textContent = EV2_STYLES; });

 const [plan, gD, lD, arch, bN, rawSvg] = await Promise.all([
  dL.loadEvangeliosV2Plan(), dL.loadEvangeliosV2Guarda(), q(dL.loadEvangeliosV2ShelfProfiles?.()),
  q(dL.loadEvangeliosV2ArchiveIndex?.()), q(dL.loadBookNames?.(lang)), q(dL.loadEvangeliosV2SymbolDefs?.()),
 ]);
 const cleanSvg = C.sanitizeInlineSymbolsSvg(rawSvg);
 if (cleanSvg) inj("evaV2Symbols", "div", doc?.body, (x) => { x.hidden = true; x.innerHTML = cleanSvg; });

 const lp = C.resolveLangProfileV2(lang, lD);
 const all = (plan.encounters || []).map(C.expandPlanEncounter), chsMap = {};
 const loadOt = async () => (st.otDoc ??= await q(dL.loadEvangeliosV2OtTitles?.()));
 const loadChs = async (l, b) => {
  const k = `${l}:${b}`;
  if (!(k in chsMap)) chsMap[k] = (await q(dL.loadBookText?.(l, b)))?.data?.chapters || null;
  return chsMap[k];
 };
 const pm = {};
 for (const x of catalog?.packs || Object.values(catalog || {})) if (x?.lang) pm[x.lang] = x;
 const langs = Object.keys(lD?.p || {})
  .filter((k) => C.resolveLangProfileV2(k, lD).av.length > 0).map((k) => [k, pm[k]?.autonym || pm[k]?.name || k]);
 const shelf = C.summarizeEvangeliosShelf(all, lp.av.length ? null : { productMode: "excluded", availableBooks: [] }, arch, lang, lD);
 const findB = (bk) => shelf.books.find((b) => b.book === bk), isPor = (bk) => !!findB(bk)?.isPortion;
 const evs = (e, c) => C.resolveEncounterVersesTolerant(e, c).verses, bkOf = (bk) => all.filter((x) => x.book === bk);
 const getSlots = (p = "1y", bk = "MRK", pres = null) =>
  C.filterEncountersByPace(bkOf(bk), p, { isPortion: isPor(bk), presentIds: pres });
 const wkN = +(iW?.match?.(/(\d{1,2})/)?.[1] || 0), defBk = shelf.books[0]?.book || "MRK";
 const wkS = wkN ? C.filterEncountersByPace(all.filter((x) => findB(x.book)), "1y") : [];
 const enc0 = all.find((x) => x.id === iE && findB(x.book)) || wkS.find((x) => x.annualWeek === Math.min(52, wkN)) || wkS[0] || null;
 const cfg = { pace: "1y", fontPt: 11.5, diglossic: false, booklet4n: false, paper: "a4" };
 const st = {
  lang, uiLocale, lp, otDoc: null, vehLang: lp.br || "en", bN, guarda: null,
  langOptions: langs.length ? langs : [[lang, lang]], shelf,
  screen: enc0 ? "reader" : "shelf", activeEncounter: enc0, printBook: enc0?.book || defBk,
  marks: {}, activeTip: null, printOpen: false, cfg, wasmStatus: "", pdfLinks: [], onOpenBible: !!onOpenBible,
 };
 const vL = () => st.vehLang || lp.br || "en";
 const loadBk = async (bk, batch = false) => {
  const k = `${lang}:${bk}`;
  if (batch && dL.loadEvangeliosManualBooksBatched && !(k in chsMap)) {
   const mr = await q(dL.loadEvangeliosManualBooksBatched(lang, [bk], { concurrency: 1 }));
   if (mr instanceof Map && mr.get(bk)?.data?.chapters) chsMap[k] = mr.get(bk).data.chapters;
  }
  const v = vL(), [mC, vC] = await Promise.all([loadChs(lang, bk), cfg.diglossic && v !== lang ? loadChs(v, bk) : null]);
  const bkAll = bkOf(bk), ePor = isPor(bk);
  const pres = mC ? new Set(bkAll.filter((x) => evs(x, mC).length > 0).map((x) => x.id)) : null;
  return { mC, vC, bkAll, ePor, pres };
 };
 const curBk = () => st.printBook || defBk;
 const bkLabel = (bk, l = lang) => C.resolveBookLabel(bk, st.bN, gD, l, lD, st.otDoc);
 const echoOf = async (enc, cL, anchor) => {
  const v = vL(), refs = [enc?.otRef, enc?.ntRef, enc?.synRef, enc?.locRef];
  await Promise.all([...new Set(refs.map((r) => C.parseOsisRange(r)?.book).filter(Boolean))].map((b) => loadChs(cL, b)));
  const otBk = cfg.diglossic && v !== cL ? C.parseOsisRange(enc?.otRef)?.book : null;
  if (otBk) await loadChs(v, otBk);
  const look = (l) => (r) => C.extractRangeVerses(r, chsMap[`${l}:${C.parseOsisRange(r)?.book}`]);
  return C.resolveEchoCascade4Level(enc, {
   lookupRangeText: look(cL), lookupVehicularRangeText: otBk ? look(v) : null,
   resolveEchoBookTitle: (r, bv) => C.formatOsisRangeLabel(r, (b) => bkLabel(b, bv ? v : cL), bv ? v : cL, F),
   guardaLocale: st.guarda, anchorText: anchor,
  });
 };
 const revoke = () => { st.pdfLinks.forEach((p) => p?.url?.startsWith("blob:") && URL?.revokeObjectURL?.(p.url)); st.pdfLinks = []; };
 const openEnc = (id) => {
  const f = st.bookEncounters?.find((x) => x.id === id) || all.find((x) => x.id === id);
  if (f) { st.activeEncounter = f; st.printBook = f.book; st.screen = "reader"; st.activeTip = null; }
 };

 async function paint() {
  const bk = curBk();
  if (isPor(bk)) cfg.pace = "2y";
  st.guarda = C.resolveGuardaForLocale(gD, lang, uiLocale, lD, "", st.vehLang);
  if (st.screen === "reader" && st.activeEncounter) {
   await loadOt();
   const e = st.activeEncounter, { mC, vC, ePor, pres } = await loadBk(e.book);
   const slots = getSlots(cfg.pace, e.book, ePor ? pres : null);
   const matched = slots.find((x) => x.id === e.id || x.mergedIds?.includes(e.id)) || slots[0] || e;
   st.activeEncounter = matched; st.verses = evs(matched, mC); st.vehVerses = vC ? evs(matched, vC) : [];
   st.echo = await echoOf(matched, lang, st.verses.find((x) => x.isAnchor)?.text || "");
   const idx = slots.findIndex((x) => x.id === matched.id);
   st.bookEncounters = slots; st.prevId = slots[idx - 1]?.id || ""; st.nextId = slots[idx + 1]?.id || "";
  }
  st.route = C.resolveHybridPdfRoute({ lang, bookCode: bk, archiveIndex: arch, online: globalThis.navigator?.onLine !== false, ...cfg });
  rootEl.innerHTML = st.screen === "reader" ? renderEvangeliosReaderHtml(st) : renderEvangeliosShelfHtml(st);
 }

 async function runExport(single) {
  if (!dw) { st.wasmStatus = "Sin worker"; return paint(); }
  await loadOt(); revoke();
  const bk = curBk(), v = vL(), { mC: chs, vC, bkAll, ePor, pres } = await loadBk(bk, true), act = st.activeEncounter;
  const pSet = pres || new Set(), pct = bkAll.length ? Math.round((pSet.size * 100) / bkAll.length) : 100;
  const slots = single && act
   ? (act.mergedSources?.length ? act.mergedSources : [act])
   : C.filterEncountersByPace(bkAll, "2y", { isPortion: ePor, presentIds: pSet });
  const pack = (cM, l) => Promise.all(slots.map(async (enc) => {
   const vs = evs(enc, cM), ec = await echoOf(enc, l, vs.find((x) => x.isAnchor)?.text || "");
   return { ...enc, rangeLabel: C.formatHumanRange("", enc, l), echoLabel: ec.label, echoText: ec.text, verses: vs };
  }));
  st.wasmStatus = "..."; await paint();
  try {
   const g = st.guarda, isPor = ePor || pct < 85;
   const rng = slots[0] ? C.formatHumanRange("", { start: slots[0].start, end: slots.at(-1).end }, lang) : "";
   const res = await dw({
    type: "RENDER_EVANGELIOS_V2", langCode: lang, vehicularLangCode: v, bookCode: bk, bookTitle: bkLabel(bk, lang),
    rangeSubtitle: rng, isPortion: isPor, portionLabel: isPor ? `${pct}% · ${pSet.size}/${bkAll.length}` : "",
    script: g.sc, marksMode: lp.marks, editionId: cfg.diglossic ? 18 : 17, booklet4n: !single && cfg.booklet4n,
    letter: cfg.paper === "letter", largePrint13pt: cfg.fontPt >= 13,
    guarda: { marks: g.marks, retell: g.r, shine: g.sh, question: g.q, step: g.st, isRtl: g.rtl, textIsRtl: g.textRtl },
    encounters: await pack(chs, lang), vehicularEncounters: vC ? await pack(vC, v) : undefined,
   });
   const ps = res?.type === "evangelios-v2-complete" && Array.isArray(res.parts) ? res.parts : (res?.pdfBytes ? [res] : []);
   if (!ps.length) throw res?.error || "Error WASM";
   st.pdfLinks = ps.map((p, i) => ({
    url: URL.createObjectURL(new Blob([p.pdfBytes], { type: "application/pdf" })),
    name: `${lang}_${bk.toLowerCase()}${single ? `_${act.id || "e"}` : `_p${i + 1}`}.pdf`,
    label: ps.length > 1 ? `PDF ${i + 1}/${ps.length}` : "PDF",
   }));
   st.wasmStatus = `${ps.length} PDF`;
  } catch (err) { st.wasmStatus = String(err?.message || err || "Error WASM"); }
  await paint();
 }

 rootEl._evaAc?.abort?.();
 const ac = new AbortController(); rootEl._evaAc = ac;
 rootEl.addEventListener("change", async (ev) => {
  const k = ev.target?.dataset?.evaControl, v = ev.target?.value;
  if (k === "lang") { revoke(); return onChangeLang?.(v); }
  if (k === "vehLang" && v) { st.vehLang = v; revoke(); }
  if (k === "encounter") openEnc(v);
  await paint();
 }, { signal: ac.signal });
 rootEl.addEventListener("click", async (ev) => {
  const d = (ev.target?.closest?.("button") || ev.target)?.dataset, a = d?.evaAction;
  if (!d) return;
  if (d.evaOpenEnc) openEnc(d.evaOpenEnc);
  else if (d.evaPrintBook || d.evaSetBook) {
   st.printBook = d.evaPrintBook || d.evaSetBook; revoke(); if (d.evaPrintBook) st.printOpen = true;
  } else if (d.evaSet) {
   const [k, v] = d.evaSet.split(":");
   if (k === "pace") cfg.pace = v;
   else if (k === "fontPt") cfg.fontPt = +v >= 13 ? 13 : 11.5;
   else if (k === "diglossic") cfg.diglossic = v === "1";
   else if (k === "binding") { cfg.booklet4n = v.startsWith("4n"); cfg.paper = v.endsWith("letter") ? "letter" : "a4"; }
  } else if (a === "back-shelf") { st.screen = "shelf"; st.activeEncounter = null; st.activeTip = null; }
  else if (a === "toggle-print") st.printOpen = !st.printOpen;
  else if (a?.startsWith("run-wasm")) return runExport(a.endsWith("single"));
  else if (d.evaOpenBible && onOpenBible) onOpenBible(d.evaOpenBible);
  else if (d.evaChip != null) { const i = +d.evaChip; st.marks[i] = !st.marks[i]; st.activeTip = st.activeTip === i ? null : i; }
  await paint();
 }, { signal: ac.signal });

 await paint();
 return { getState: () => st, paint, unmount: () => { revoke(); ac.abort(); } };
}
