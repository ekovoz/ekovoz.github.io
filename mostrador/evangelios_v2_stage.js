import * as C from "./evangelios_v2_core.js";
import { EV2_STYLES, renderEvangeliosReaderHtml, renderEvangeliosShelfHtml } from "./evangelios_v2_render.js";
import { formatLocalizedNumeralWeb as F } from "./i18n.js";
export { renderEvangeliosReaderHtml, renderEvangeliosShelfHtml };
const ls = (v) => { try {
 const s = globalThis.localStorage;
 return v ? s?.setItem?.("evangelios_v2_last", JSON.stringify({ v: 2, ...v }))
  : JSON.parse(s?.getItem?.("evangelios_v2_last") || "null");
} catch { return null; } };
export async function mountEvangeliosV2Stage({
 rootEl, dataLayer: dL, dispatchWorker: dw = null, lang = "es", uiLocale = "es",
 initialEncounterId: iE = "", initialWeek: iW = "", catalog = null, doc: dA = null,
 t = null, onOpenBible = null, onChangeLang = null, onRouteChange = null,
} = {}) {
 const doc = dA || rootEl?.ownerDocument || globalThis.document, q = (p) => p?.catch(() => null);
 const inj = (id, tag, p, fn) => {
  if (!p || !doc?.createElement || doc.getElementById?.(id)) return;
  const el = doc.createElement(tag); el.id = id; fn(el); p.appendChild(el);
 };
 inj("evaV2Style", "style", doc?.head, (s) => { s.textContent = EV2_STYLES; });
 const [plan, gD, lD, arch, bN, rawSvg, lCat] = await Promise.all([
  dL.loadEvangeliosV2Plan(), dL.loadEvangeliosV2Guarda(), q(dL.loadEvangeliosV2ShelfProfiles?.()),
  q(dL.loadEvangeliosV2ArchiveIndex?.()), q(dL.loadBookNames?.(lang)), q(dL.loadEvangeliosV2SymbolDefs?.()),
  catalog?.packs ? null : q(dL.loadOfflinePacksCatalog?.()),
 ]);
 const effCat = catalog?.packs ? catalog : lCat?.packs ? lCat : catalog;
 const cleanSvg = C.sanitizeInlineSymbolsSvg(rawSvg);
 if (cleanSvg) inj("evaV2Symbols", "div", doc?.body, (x) => { x.hidden = true; x.innerHTML = cleanSvg; });
 const lp = C.resolveLangProfileV2(lang, lD), all = (plan.encounters || []).map(C.expandPlanEncounter), chsMap = {};
 const loadOt = async () => (st.otDoc ??= await q(dL.loadEvangeliosV2OtTitles?.()));
 const loadChs = async (l, b) => {
  const k = `${l}:${b}`;
  if (!(k in chsMap)) chsMap[k] = (await q(dL.loadBookText?.(l, b)))?.data?.chapters || null;
  return chsMap[k];
 };
 const pm = {};
 for (const x of effCat?.packs || Object.values(effCat || {})) if (x?.lang) pm[x.lang] = x;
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
 const last = ls(), okL = !last?.lang || last.lang === lang ? findB(last?.book) : langs.some(([c]) => c === last.lang);
 const resumeItem = last?.enc && last?.book && okL && all.some((x) => x.id === last.enc) ? last : null;
 const cfg = { pace: last?.pace === "2y" ? "2y" : "1y", fontPt: +last?.fontPt >= 13 ? 13 : 11.5, paper: "a4" };
 const st = {
  lang, uiLocale, lp, otDoc: null, vehLang: lp.br || "en", bN, guarda: null, t, langFilter: "", shelf, resumeItem,
  langOptions: langs.length ? langs : [[lang, lang]], screen: enc0 ? "reader" : "shelf", activeEncounter: enc0,
  printBook: enc0?.book || defBk, optsOpen: false, marks: {}, activeTip: enc0 ? 0 : null, printOpen: false, cfg,
  wasmStatus: "", pdfLinks: [], onOpenBible: !!onOpenBible, offlineMissing: false, diglossicFallback: false, renderPrintSheet: null,
 };
 const vL = () => st.vehLang || lp.br || "en";
 const loadBk = async (bk, batch = false, extra = []) => {
  const need = [...new Set([bk, ...extra].filter((b) => b && !(`${lang}:${b}` in chsMap)))];
  if (batch && dL.loadEvangeliosManualBooksBatched && need.length) {
   const mr = await q(dL.loadEvangeliosManualBooksBatched(lang, need, 3));
   for (const b of need) {
    const row = mr instanceof Map ? mr.get(b) : mr?.[b];
    if (row?.data?.chapters) chsMap[`${lang}:${b}`] = row.data.chapters;
   }
  }
  const v = vL(), [mC, vC] = await Promise.all([loadChs(lang, bk), cfg.diglossic && v !== lang ? loadChs(v, bk) : null]);
  const bkAll = bkOf(bk), ePor = isPor(bk);
  const pres = mC ? new Set(bkAll.filter((x) => evs(x, mC).length > 0).map((x) => x.id)) : null;
  return { mC, vC, bkAll, ePor, pres };
 };
 const curBk = () => st.printBook || defBk, bkLabel = (bk, l = lang) => C.resolveBookLabel(bk, st.bN, gD, l, lD, st.otDoc);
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
 const clearExport = () => {
  st.pdfLinks.forEach((p) => p?.url?.startsWith("blob:") && URL?.revokeObjectURL?.(p.url)); st.pdfLinks = []; st.wasmStatus = "";
 };
 const goRoute = (enc = "", push = true) => onRouteChange?.({ lang, encounterId: enc, weekId: "", push });
 const saveEnc = (f) => f && ls((st.resumeItem = { lang, book: f.book, enc: f.id, pace: cfg.pace, fontPt: cfg.fontPt }));
 const openEnc = (id) => {
  const f = st.bookEncounters?.find((x) => x.id === id) || all.find((x) => x.id === id);
  if (f) { st.activeEncounter = f; st.printBook = f.book; st.screen = "reader"; st.activeTip = 0; saveEnc(f); goRoute(f.id); }
 };
 async function paint() {
  const bk = curBk();
  if (isPor(bk)) cfg.pace = "2y";
  if (st.printOpen && !st.renderPrintSheet) {
   st.renderPrintSheet = (await import("./evangelios_v2_print_sheet.js")).renderEvangeliosPrintSheetHtml;
  }
  st.guarda = C.resolveGuardaForLocale(gD, lang, uiLocale, lD, "", st.vehLang);
  if (st.screen === "reader" && st.activeEncounter) {
   await loadOt();
   const e = st.activeEncounter, { mC, vC, ePor, pres } = await loadBk(e.book);
   const slots = getSlots(cfg.pace, e.book, ePor ? pres : null);
   const matched = slots.find((x) => x.id === e.id || x.mergedIds?.includes(e.id)) || slots[0] || e;
   st.activeEncounter = matched; st.verses = evs(matched, mC); st.vehVerses = vC ? evs(matched, vC) : [];
   st.offlineMissing = !mC; st.diglossicFallback = Boolean(mC && cfg.diglossic && vL() !== lang && !vC);
   const smp = st.verses.slice(0, 4).map((v) => v.text || "").join(" ");
   if (smp) st.guarda = C.resolveGuardaForLocale(gD, lang, uiLocale, lD, smp, st.vehLang);
   st.echo = await echoOf(matched, lang, st.verses.find((x) => x.isAnchor)?.text || "");
   const idx = slots.findIndex((x) => x.id === matched.id);
   st.bookEncounters = slots; st.prevId = slots[idx - 1]?.id || ""; st.nextId = slots[idx + 1]?.id || "";
  }
  st.route = C.resolveHybridPdfRoute({ lang, bookCode: bk, archiveIndex: arch, online: globalThis.navigator?.onLine !== false, ...cfg });
  rootEl.innerHTML = st.screen === "reader" ? renderEvangeliosReaderHtml(st) : renderEvangeliosShelfHtml(st);
 }
 async function runExport(single) {
  if (!dw) { st.wasmStatus = "Sin worker"; return paint(); }
  await loadOt(); clearExport();
  const bk = curBk(), v = vL(), act = st.activeEncounter, bkAll = bkOf(bk);
  const echoBks = [...new Set(bkAll.flatMap((x) => [x.otRef, x.ntRef, x.synRef, x.locRef]
   .map((r) => C.parseOsisRange(r)?.book).filter(Boolean)))];
  const { mC: chs, vC, ePor, pres } = await loadBk(bk, true, echoBks);
  const pSet = pres || new Set(), pct = bkAll.length ? Math.round((pSet.size * 100) / bkAll.length) : 100;
  const slots = single && act ? (act.mergedSources?.length ? act.mergedSources : [act])
   : C.filterEncountersByPace(bkAll, "2y", { isPortion: ePor, presentIds: pSet });
  const pack = (cM, l) => Promise.all(slots.map(async (enc) => {
   const vs = evs(enc, cM), ec = await echoOf(enc, l, vs.find((x) => x.isAnchor)?.text || "");
   return { ...enc, rangeLabel: C.formatHumanRange("", enc, l), echoLabel: ec.label, echoText: ec.text, verses: vs };
  }));
  st.wasmStatus = "..."; await paint();
  try {
   const g = st.guarda, por = ePor || pct < 85;
   const rng = slots[0] ? C.formatHumanRange("", { start: slots[0].start, end: slots.at(-1).end }, lang) : "";
   const res = await dw({
    type: "RENDER_EVANGELIOS_V2", langCode: lang, vehicularLangCode: v, bookCode: bk, bookTitle: bkLabel(bk, lang),
    rangeSubtitle: rng, isPortion: por, portionLabel: por ? `${pct}% · ${pSet.size}/${bkAll.length}` : "",
    script: g.sc, marksMode: lp.marks, editionId: cfg.diglossic ? 18 : 17, booklet4n: !single && cfg.booklet4n,
    letter: cfg.paper === "letter", largePrint13pt: cfg.fontPt >= 13,
    guarda: { marks: g.marks, retell: g.r, shine: g.sh, question: g.q, step: g.st, isRtl: g.rtl, textIsRtl: g.textRtl },
    encounters: await pack(chs, lang), vehicularEncounters: vC ? await pack(vC, v) : undefined,
   }, (p) => { if (p?.totalParts) { st.wasmStatus = `${p.partIndex}/${p.totalParts}`; paint(); } });
   const ps = res?.type === "evangelios-v2-complete" && Array.isArray(res.parts) ? res.parts : (res?.pdfBytes ? [res] : []);
   if (!ps.length) throw res?.error || "Error WASM";
   st.pdfLinks = ps.map((p, i) => ({
    url: URL.createObjectURL(new Blob([p.pdfBytes], { type: "application/pdf" })),
    name: `${lang}_${bk.toLowerCase()}${single ? `_${act.id || "e"}` : `_p${i + 1}`}.pdf`,
    label: ps.length > 1 ? `PDF ${i + 1}/${ps.length}` : "PDF", totalPages: Number(p.totalPages || 0),
   }));
   st.wasmStatus = `${ps.length} PDF`;
  } catch (err) { st.wasmStatus = String(err?.message || err || "Error WASM"); }
  await paint();
 }
 rootEl._evaAc?.abort?.();
 const ac = new AbortController(); rootEl._evaAc = ac;
 rootEl.addEventListener("input", (ev) => {
  if (ev.target?.dataset?.evaFilter !== "lang") return;
  const q = String(ev.target.value || "").trim().toLowerCase(), sel = rootEl.querySelector?.('[data-eva-control="lang"]');
  st.langFilter = String(ev.target.value || ""); if (!sel) return;
  const esc = (x) => String(x).replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const hit = st.langOptions.filter(([c, n]) => !q || c.toLowerCase().includes(q) || n.toLowerCase().includes(q));
  sel.innerHTML = (hit.length ? hit : st.langOptions)
   .map(([c, n]) => `<option value="${esc(c)}"${c === st.lang ? " selected" : ""}>${esc(n)}</option>`).join("");
 }, { signal: ac.signal });
 rootEl.addEventListener("change", async (ev) => {
  const k = ev.target?.dataset?.evaControl, v = ev.target?.value;
  if (k === "lang") { clearExport(); return onChangeLang?.(v); }
  if (k === "vehLang" && v) { st.vehLang = v; clearExport(); }
  if (k === "encounter") openEnc(v);
  await paint();
 }, { signal: ac.signal });
 rootEl.addEventListener("click", async (ev) => {
  const d = (ev.target?.closest?.("button") || ev.target)?.dataset, a = d?.evaAction; if (!d) return;
  if (d.evaResumeLang && d.evaResumeLang !== lang && onChangeLang) {
   clearExport(); return onChangeLang(d.evaResumeLang, d.evaOpenEnc);
  }
  if (d.evaOpenEnc) openEnc(d.evaOpenEnc);
  else if (d.evaPrintBook || d.evaSetBook) {
   st.printBook = d.evaPrintBook || d.evaSetBook; clearExport(); if (d.evaPrintBook) st.printOpen = true;
  } else if (d.evaSet) {
   const [k, v] = d.evaSet.split(":"); clearExport();
   if (k === "pace") cfg.pace = v; else if (k === "fontPt") cfg.fontPt = +v >= 13 ? 13 : 11.5;
   else if (k === "diglossic") cfg.diglossic = v === "1";
   else if (k === "binding") { cfg.booklet4n = v.startsWith("4n"); cfg.paper = v.endsWith("letter") ? "letter" : "a4"; }
   if (k === "pace" || k === "fontPt") {
    st.activeEncounter ? saveEnc(st.activeEncounter) : last && ls({ ...last, pace: cfg.pace, fontPt: cfg.fontPt });
   }
  } else if (a === "retry-load" && st.activeEncounter) delete chsMap[`${lang}:${st.activeEncounter.book}`];
  else if (a === "back-shelf") { st.screen = "shelf"; st.activeEncounter = null; st.activeTip = null; goRoute(""); }
  else if (a === "toggle-print") st.printOpen = !st.printOpen; else if (a === "toggle-opts") st.optsOpen = !st.optsOpen;
  else if (a?.startsWith("run-wasm")) return runExport(a.endsWith("single"));
  else if (d.evaOpenBible && onOpenBible) onOpenBible(d.evaOpenBible);
  else if (d.evaChip != null) { const i = +d.evaChip; st.marks[i] = !st.marks[i]; st.activeTip = st.activeTip === i ? null : i; }
  await paint();
 }, { signal: ac.signal });
 await paint();
 return { getState: () => st, paint, unmount: () => { clearExport(); ac.abort(); } };
}
