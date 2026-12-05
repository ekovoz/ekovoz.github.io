import { escapeHtml as H } from "./bridge_and_chapter.js";
import * as C from "./evangelios_v2_core.js";
import { EV2_STYLES, renderEvangeliosReaderHtml, renderEvangeliosShelfHtml } from "./evangelios_v2_render.js";
import { formatLocalizedNumeralWeb as F } from "./i18n.js";
export { renderEvangeliosReaderHtml, renderEvangeliosShelfHtml };
const ls = (k, v) => { try {
 const s = globalThis.localStorage, fk = `evangelios_v2_${k}`;
 return v !== undefined ? s?.setItem?.(fk, JSON.stringify(v)) : JSON.parse(s?.getItem?.(fk) || "null");
} catch { return null; } };
export async function mountEvangeliosV2Stage({
 rootEl, dataLayer: dL, dispatchWorker: dw = null, lang = "es", uiLocale = "es",
 initialEncounterId: iE = "", initialWeek: iW = "", catalog = null, doc: dA = null,
 t = null, onOpenBible = null, onChangeLang = null, onRouteChange = null,
} = {}) {
 const doc = dA || rootEl?.ownerDocument || globalThis.document, nav = globalThis.navigator, q = (p) => p?.catch(() => null);
 const qs = (s) => rootEl.querySelector?.(s);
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
 const cleanSvg = C.sanitizeInlineSymbolsSvg(rawSvg);
 if (cleanSvg) inj("evaV2Symbols", "div", doc?.body, (x) => { x.hidden = true; x.innerHTML = cleanSvg; });
 const lp = C.resolveLangProfileV2(lang, lD), all = (plan.encounters || []).map(C.expandPlanEncounter), chsMap = {};
 const loadOt = async () => (st.otDoc ??= await q(dL.loadEvangeliosV2OtTitles?.()));
  const loadChs = async (l, b) => {
    const k = `${l}:${b}`;
    if (Array.isArray(chsMap[k]) && chsMap[k].length) return chsMap[k];
    const ch = (await q(dL.loadBookText?.(l, b)))?.data?.chapters;
    if (Array.isArray(ch) && ch.length) chsMap[k] = ch;
    return Array.isArray(ch) && ch.length ? ch : null;
  };
 const pm = {}, effCat = catalog?.packs ? catalog : lCat?.packs ? lCat : catalog;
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
 const last = ls("last"), okL = !last?.lang || last.lang === lang ? findB(last?.book) : langs.some(([c]) => c === last.lang);
 const resumeItem = last?.enc && last?.book && okL && all.some((x) => x.id === last.enc) ? last : null;
 const cfg = { pace: last?.pace === "2y" ? "2y" : "1y", fontPt: +last?.fontPt >= 13 ? 13 : 11.5, paper: "a4" };
 const pickV = (c) => (c && c !== lang ? c : langs.find(([k]) => k !== lang)?.[0] || (lang === "es" ? "en" : "es"));
 const doneAll = ls("done") || {}, doneSet = new Set(Array.isArray(doneAll[lang]) ? doneAll[lang] : []);
  const st = {
    lang, uiLocale, lp, profilesTable: lD, guardaTable: gD, vehLang: pickV(lp.br), bN, t, shelf, resumeItem, doneSet,
    langOptions: langs.length ? langs : [[lang, lang]], screen: enc0 ? "reader" : "shelf", activeEncounter: enc0,
    printBook: enc0?.book || defBk, activeTip: 0, cfg, pdfLinks: [], onOpenBible: !!onOpenBible,
  };
 const vL = () => pickV(st.vehLang || lp.br);
 const clearExport = () => {
  st.pdfLinks.forEach((p) => p?.url?.startsWith("blob:") && URL?.revokeObjectURL?.(p.url)); st.pdfLinks = []; st.wasmStatus = "";
 };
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
  const bkLabel = (bk, l = lang) => C.resolveBookLabel(bk, l === lang ? st.bN : null, gD, l, lD, st.otDoc);
 const echoOf = async (enc, cL, anchor) => {
  const v = vL(), refs = [enc?.otRef, enc?.ntRef, enc?.synRef, enc?.locRef];
  await Promise.all([...new Set(refs.map((r) => C.parseOsisRange(r)?.book).filter(Boolean))].map((b) => loadChs(cL, b)));
  const otBk = cfg.diglossic && v !== cL ? C.parseOsisRange(enc?.otRef)?.book : null;
  if (otBk) await loadChs(v, otBk);
  const look = (l) => (r) => C.extractRangeVerseItems(r, chsMap[`${l}:${C.parseOsisRange(r)?.book}`]);
  return C.resolveEchoCascade4Level(enc, {
   lookupRangeText: look(cL), lookupVehicularRangeText: otBk ? look(v) : null,
   resolveEchoBookTitle: (r, bv) => C.formatOsisRangeLabel(r, (b) => bkLabel(b, bv ? v : cL), bv ? v : cL, F),
   guardaLocale: st.guarda, anchorText: anchor,
  });
 };
 const goRoute = (enc = "") => onRouteChange?.({ lang, encounterId: enc, weekId: "", push: true });
 const chLang = (l, e) => (clearExport(), onChangeLang?.(l, e));
 const saveEnc = (f) => {
  if (f) ls("last", (st.resumeItem = { v: 2, lang, book: f.book, enc: f.id, pace: cfg.pace, fontPt: cfg.fontPt }));
 };
 const openEnc = (id) => {
  const f = st.bookEncounters?.find((x) => x.id === id) || all.find((x) => x.id === id);
  if (f) { st.activeEncounter = f; st.printBook = f.book; st.screen = "reader"; st.shareNote = ""; saveEnc(f); goRoute(f.id); }
 };
  let paintSeq = 0;
  async function paint() {
    const seq = ++paintSeq;
    if (st.printOpen && !st.renderPrintSheet) {
      const { renderEvangeliosPrintSheetHtml } = await import("./evangelios_v2_print_sheet.js");
      st.renderPrintSheet = (s) => renderEvangeliosPrintSheetHtml(s);
    }
    if (seq !== paintSeq || ac.signal.aborted) return;
    st.guarda = C.resolveGuardaForLocale(gD, lang, uiLocale, lD, "", st.vehLang);
    if (st.screen === "reader" && st.activeEncounter) {
      await loadOt();
      if (seq !== paintSeq || ac.signal.aborted) return;
      const e = st.activeEncounter, { mC, vC, ePor, pres } = await loadBk(e.book);
      if (seq !== paintSeq || ac.signal.aborted) return;
      const slots = getSlots(ePor ? "2y" : cfg.pace, e.book, ePor ? pres : null);
      const matched = slots.find((x) => x.id === e.id || x.mergedIds?.includes(e.id)) || slots[0] || e;
      st.activeEncounter = matched;
      st.verses = evs(matched, mC);
      st.vehVerses = vC ? evs(matched, vC) : [];
      st.offlineMissing = !mC;
      st.diglossicFallback = Boolean(mC && cfg.diglossic && vL() !== lang && (!vC || !st.vehVerses.length));
      const smp = st.verses.slice(0, 4).map((v) => v.text || "").join(" ");
      if (smp) st.guarda = C.resolveGuardaForLocale(gD, lang, uiLocale, lD, smp, st.vehLang);
      st.echo = await echoOf(matched, lang, st.verses.find((x) => x.isAnchor)?.text || "");
      if (seq !== paintSeq || ac.signal.aborted) return;
      const idx = slots.findIndex((x) => x.id === matched.id);
      st.bookEncounters = slots;
      st.prevId = slots[idx - 1]?.id || "";
      st.nextId = slots[idx + 1]?.id || "";
    }
    if (st.printOpen) {
      st.route = C.resolveHybridPdfRoute({
        lang, bookCode: st.printBook || defBk, archiveIndex: arch, online: nav?.onLine !== false, ...cfg,
      });
    }
    rootEl.innerHTML = (st.screen === "reader" ? renderEvangeliosReaderHtml : renderEvangeliosShelfHtml)(st);
  }
 rootEl._evaAc?.abort?.();
 const ac = new AbortController(); rootEl._evaAc = ac;
 rootEl.addEventListener("input", (ev) => {
  if (ev.target?.dataset?.evaFilter !== "lang") return;
  const raw = String(ev.target.value || ""), q = raw.trim().toLowerCase(), sel = qs('[data-eva-control="lang"]');
  st.langFilter = raw; if (!sel) return;
  const hit = st.langOptions.filter(([c, n]) => !q || c.toLowerCase().includes(q) || n.toLowerCase().includes(q));
  st._fltHit = hit;
  const list = hit.length ? hit : st.langOptions;
  const head = hit.length && !hit.some(([c]) => c === st.lang) ? '<option value="" disabled selected>—</option>' : "";
  sel.innerHTML = head + list
   .map(([c, n]) => `<option value="${H(c)}"${c === st.lang ? " selected" : ""}>${H(n)}</option>`).join("");
 }, { signal: ac.signal });
 rootEl.addEventListener("change", async (ev) => {
  const k = ev.target?.dataset?.evaControl, v = ev.target?.value;
  if (k === "lang") return v ? chLang(v) : undefined;
  if (k === "vehLang" && v) { st.vehLang = pickV(v); clearExport(); }
  if (k === "encounter") openEnc(v);
  await paint();
 }, { signal: ac.signal });
 const onKey = async (ev) => {
  if (rootEl.isConnected === false || rootEl.hidden || rootEl.closest?.("[hidden]")) return;
  const el = ev.target, tg = el?.tagName, fwd = st.guarda?.rtl ? ev.key === "ArrowLeft" : ev.key === "ArrowRight";
  if (ev.key === "Enter" && el?.dataset?.evaFilter === "lang" && st._fltHit?.length === 1) {
   const hL = st._fltHit[0][0];
   if (hL && hL !== st.lang) { ev.preventDefault?.(); return chLang(hL); }
  }
  if (st.screen !== "reader" || !/^Arrow(Left|Right)$/.test(ev.key) || /^(INPUT|SELECT|TEXTAREA)$/.test(tg)) return;
  ev.preventDefault?.();
  if (el?.getAttribute?.("role") === "radio") {
   st.activeTip = ((st.activeTip || 0) + (fwd ? 1 : 2)) % 3;
   await paint(); qs(`[data-eva-chip="${st.activeTip}"]`)?.focus?.();
  } else if (fwd ? st.nextId : st.prevId) { openEnc(fwd ? st.nextId : st.prevId); await paint(); }
 };
 (doc?.addEventListener ? doc : rootEl).addEventListener("keydown", onKey, { signal: ac.signal });
  rootEl.addEventListener("click", async (ev) => {
    const el = ev.target?.closest?.("[data-eva-action],[data-eva-open-enc],[data-eva-set],[data-eva-set-book],[data-eva-chip],[data-eva-open-bible]");
    const d = el?.dataset || (ev.target?.closest?.("button") || ev.target)?.dataset;
    const a = d?.evaAction, ae = st.activeEncounter;
    if (!d || (!d.evaResumeLang && !d.evaOpenEnc && !d.evaSetBook && !d.evaSet && !a && !d.evaOpenBible && d.evaChip == null)) {
      return;
    }
    let handled = true;
    if (d.evaResumeLang && d.evaResumeLang !== lang && onChangeLang) return chLang(d.evaResumeLang, d.evaOpenEnc);
    if (d.evaOpenEnc) openEnc(d.evaOpenEnc);
    else if (d.evaSetBook) { st.printBook = d.evaSetBook; clearExport(); } else if (d.evaSet) {
      const [k, v] = d.evaSet.split(":"); clearExport();
      if (k === "pace") cfg.pace = v; else if (k === "fontPt") cfg.fontPt = +v >= 13 ? 13 : 11.5;
      else if (k === "diglossic") cfg.diglossic = v === "1";
      else if (k === "binding") { cfg.booklet4n = v.startsWith("4n"); cfg.paper = v.endsWith("letter") ? "letter" : "a4"; }
      if (k === "pace" || k === "fontPt") ae ? saveEnc(ae) : last && ls("last", { ...last, pace: cfg.pace, fontPt: cfg.fontPt });
    } else if (a === "toggle-done" && ae) {
      const ids = ae.mergedIds?.length ? ae.mergedIds : [ae.id], allD = ids.every((id) => st.doneSet.has(id));
      for (const id of ids) allD ? st.doneSet.delete(id) : st.doneSet.add(id);
      doneAll[lang] = [...st.doneSet]; ls("done", doneAll);
    } else if (a === "share-enc" && ae) {
      const u = globalThis.location?.href || `?work=evangelios&lang=${lang}&enc=${ae.id}`;
      let copied = false;
      try {
        if (nav?.share) { await nav.share({ url: u }); copied = true; }
        else if (nav?.clipboard?.writeText) { await nav.clipboard.writeText(u); copied = true; }
      } catch { copied = false; }
      st.shareNote = copied ? 1 : 0;
    } else if (a === "retry-load" && ae) {
      delete chsMap[`${lang}:${ae.book}`];
      delete chsMap[`${vL()}:${ae.book}`];
      for (const r of [ae.otRef, ae.ntRef, ae.synRef, ae.locRef]) {
        const eb = C.parseOsisRange(r)?.book;
        if (eb) { delete chsMap[`${lang}:${eb}`]; delete chsMap[`${vL()}:${eb}`]; }
      }
    } else if (a === "back-shelf") { st.screen = "shelf"; st.activeEncounter = null; st.shareNote = ""; goRoute(""); }
    else if (a === "toggle-print") st.printOpen = !st.printOpen;
    else if (a === "toggle-opts") st.optsOpen = !st.optsOpen;
    else if (a?.startsWith("run-wasm")) {
      const { runEvangeliosWasmExport } = await import("./evangelios_v2_wasm_export.js");
      return runEvangeliosWasmExport({
        st, dw, single: a.endsWith("single"), vL, bkOf, bkLabel, loadOt, clearExport, loadBk, evs, echoOf, paint,
      });
    } else if (d.evaOpenBible && onOpenBible) onOpenBible(d.evaOpenBible);
    else if (d.evaChip != null) st.activeTip = +d.evaChip;
    else handled = false;
    if (handled) await paint();
  }, { signal: ac.signal });
 await paint();
 return { getState: () => st, paint, unmount: () => { clearExport(); ac.abort(); } };
}
