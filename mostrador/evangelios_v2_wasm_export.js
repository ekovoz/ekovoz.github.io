import * as C from "./evangelios_v2_core.js";
import { formatLocalizedNumeralWeb as F } from "./i18n.js";

export async function runEvangeliosWasmExport(x) {
 const { st, dw, single, vL, curBk, bkOf, bkLabel, loadOt, clearExport, loadBk, evs, echoOf, paint } = x;
 const lang = x.lang || st.lang, m = (k, e, d = e, n = "") => C.trEva(st, k, e, d).replace("{n}", n);
 if (!dw) { st.wasmStatus = m("noWorker", "No worker", "Sin worker"); return paint(); }
 await loadOt(); clearExport();
 const act = st.activeEncounter, bk = single && act ? act.book : curBk ? curBk() : st.printBook || st.shelf?.books?.[0]?.book || "MRK";
 const v = vL(), bkAll = bkOf(bk), c = st.cfg || {};
 const eBks = [...new Set(bkAll.flatMap((y) => [y.otRef, y.ntRef, y.synRef, y.locRef].map((r) => C.parseOsisRange(r)?.book)
  .filter(Boolean)))];
 const { mC: chs, vC, ePor, pres } = await loadBk(bk, true, eBks), pSet = pres || new Set();
 const pct = bkAll.length ? Math.round((pSet.size * 100) / bkAll.length) : 100;
 const subMap = new Map(C.assignChronologicalPairSubs(bkAll).map((e) => [e.id, e.pairSub]));
 const slots = single && act ? (act.mergedSources?.length ? act.mergedSources : [act])
  : C.filterEncountersByPace(bkAll, "2y", { isPortion: ePor, presentIds: pSet });
 const pack = async (cm, l) => (await Promise.all(slots.map(async (ec) => {
  const vs = evs(ec, cm);
  if (!vs.length) return null;
  const o = await echoOf(ec, l, vs.find((y) => y.isAnchor)?.text || "");
  const pairSub = Number(ec.pairSub) === 2 || subMap.get(ec.id) === 2 ? 2 : 1;
  return { ...ec, pairSub, rangeLabel: C.formatHumanRange("", ec, l, F), echoLabel: o.label, echoText: o.text, verses: vs };
 }))).filter(Boolean);
 st.wasmStatus = "..."; await paint();
 try {
  const g = st.guarda, por = ePor || pct < 85;
  const rng = slots[0] ? C.formatHumanRange("", { start: slots[0].start, end: slots.at(-1).end }, lang, F) : "";
  const res = await dw({
   type: "RENDER_EVANGELIOS_V2", langCode: lang, vehicularLangCode: v, bookCode: bk, bookTitle: bkLabel(bk, lang),
   rangeSubtitle: rng, isPortion: por, portionLabel: por ? `${pct}% · ${pSet.size}/${bkAll.length}` : "", script: g.sc,
   marksMode: st.lp?.marks, editionId: c.diglossic ? 18 : 17, booklet4n: !single && c.booklet4n, letter: c.paper === "letter",
   largePrint13pt: c.fontPt >= 13,
   guarda: { marks: g.marks, retell: g.r, shine: g.sh, question: g.q, step: g.st, isRtl: g.rtl, textIsRtl: g.textRtl },
   encounters: await pack(chs, lang), vehicularEncounters: vC ? await pack(vC, v) : undefined,
  }, (p) => { if (p?.totalParts) { st.wasmStatus = `${p.partIndex}/${p.totalParts}`; paint(); } });
  if (res?.type === "evangelios-v2-offline-notice") {
   st.wasmStatus = m("offlineFontNotice", "Conéctate una vez para descargar la tipografía ({script}).")
    .replace("{script}", res.detectedScript || g.sc || "Latn");
   return paint();
  }
  const ps = res?.type === "evangelios-v2-complete" && Array.isArray(res.parts) ? res.parts : res?.pdfBytes ? [res] : [];
  if (!ps.length) throw res?.error || m("wasmError", "PDF error", "Error PDF");
  st.pdfLinks = ps.map((p, i) => ({
   url: URL.createObjectURL(new Blob([p.pdfBytes], { type: "application/pdf" })),
   name: `${lang}_${bk.toLowerCase()}${single ? `_${act.id || "e"}` : `_p${i + 1}`}.pdf`,
   label: ps.length > 1 ? `PDF ${i + 1}/${ps.length}` : "PDF", totalPages: +p.totalPages || 0,
  }));
  st.wasmStatus = m("pdfCount", "{n} PDF", "{n} PDF", ps.length);
 } catch (err) { st.wasmStatus = String(err?.message || err || m("wasmError", "PDF error", "Error PDF")); }
 await paint();
}
