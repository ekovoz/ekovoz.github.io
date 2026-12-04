import { escapeHtml as H } from "./bridge_and_chapter.js";
import * as C from "./evangelios_v2_core.js";
import { formatLocalizedNumeralWeb as F } from "./i18n.js";
import { renderImpositionDuplexSvgDiagram as dupSvg } from "./print_imposition_and_duplex_svg.js";

const tr = (st, k, en, es) => { const v = st.t?.(k, ""); return v && v !== k ? v : (st.uiLocale === "en" ? en : es); };
const btn = (cls, attr, lbl) => `<button type="button" class="e2b${cls ? ` ${cls}` : ""}" ${attr}>${lbl}</button>`;
const bkT = (st, bk) => C.resolveBookLabel(bk, st.bN, st.guarda, st.lang, st.lp, st.otDoc);
const rngL = (st, e) => C.formatHumanRange("", e, st.lang, F);

export function estimatePrintPagesAndSheets({ totalVerses: tv = 900, booklet4n = false, fontPt = 11.5, diglossic = false } = {}) {
 const vpp = fontPt >= 13 ? (diglossic ? 6.5 : 13) : diglossic ? 8.5 : 17, ceil = Math.ceil;
 const raw = Math.max(4, ceil((+tv || 600) / vpp) + 6);
 const estimatedPages = booklet4n ? Math.max(4, ceil(raw / 4) * 4) : raw + (raw % 2);
 return { estimatedPages, estimatedSheets: booklet4n ? estimatedPages / 4 : ceil(estimatedPages / 2) };
}

export function compute4nSheetPairs(totalPages = 4) {
 const n = Math.min(64, Math.max(4, Math.ceil((Number(totalPages) || 4) / 4) * 4)), out = [];
 for (let k = 1; k <= n / 4; k++) out.push({ sheet: k, front: [n - 2 * (k - 1), 2 * k - 1], back: [2 * k, n - 2 * k + 1] });
 return out;
}

export function renderEvangeliosPrintSheetHtml(st) {
 const c = st.cfg || {}, paper = c.paper === "letter" ? "letter" : "a4", pt = +c.fontPt >= 13 ? 13 : 11.5;
 const bks = st.shelf?.books || [], e = st.activeEncounter, cur = st.printBook || e?.book || bks[0]?.book || "MRK";
 const bI = bks.find((b) => b.book === cur), nf = (n) => F(n, st.lang);
 const rec = st.advice || C.computeBookletPartsRecommendation({
  totalVerses: bI?.totalVerses, booklet4n: c.booklet4n, fontPt: pt, diglossic: c.diglossic,
 });
 const estP = estimatePrintPagesAndSheets({
  totalVerses: bI?.totalVerses, booklet4n: c.booklet4n, fontPt: pt, diglossic: c.diglossic,
 });
 const fast = st.route?.mode === "fast-path", actFmt = `${c.booklet4n ? "4n" : "book"}-${paper}`;
 const fmts = [
  ["book-a4", tr(st, "evangelios.formatBookA4", "1..N A4", "1..N A4")],
  ["book-letter", tr(st, "evangelios.formatBookLetter", "1..N Letter", "1..N Carta")],
  ["4n-a4", tr(st, "evangelios.format4nA4", "4N A4", "4N A4")],
  ["4n-letter", tr(st, "evangelios.format4nLetter", "4N Letter", "4N Carta")],
 ];
 const fmtRow = `<label class="e2t">${H(tr(st, "evangelios.formatLabel", "Format", "Formato"))}`
  + `<div class="e2pl" data-eva-control="binding">${fmts.map(([v, lbl]) => btn("",
   `data-eva-set="binding:${v}" aria-pressed="${v === actFmt}"`, H(lbl))).join("")}</div></label>`;
 const bkS = bks.length ? `<label class="e2t">${H(tr(st, "evangelios.bookLabel", "Gospel", "Evangelio"))}`
  + `<div class="e2pl" data-eva-control="book">${bks.map((b) => btn("",
   `data-eva-set-book="${H(b.book)}" aria-pressed="${b.book === cur}"`, H(bkT(st, b.book)))).join("")}</div></label>` : "";
 const adv = c.booklet4n && rec.recommendLibro1N
  ? `<p class="e2t">${nf(rec.estimatedParts)}×4N — ${H(tr(st, "evangelios.recommendLibro1N", "use Book 1..N", "conviene Libro 1..N"))}</p>` : "";
 const realP = (st.pdfLinks || []).reduce((s, p) => s + (+p.totalPages || 0), 0);
 const pgCnt = realP || estP.estimatedPages;
 const shCnt = realP ? (c.booklet4n ? Math.ceil(realP / 4) : Math.ceil(realP / 2)) : estP.estimatedSheets;
 const pgU = tr(st, "evangelios.pagesUnit", "pp.", "págs."), shU = tr(st, "evangelios.sheetsUnit", "sheets", "hojas");
 const pLbl = paper === "letter" ? tr(st, "evangelios.formatBookLetter", "Letter", "Carta").replace(/^1\.\.N\s*/i, "") : "A4";
 const dgLbl = c.diglossic ? ` · ${tr(st, "evangelios.diglossicLabel", "Diglossic", "Diglósico")} (${st.vehLang || "es"})` : "";
 const rcpt = `<aside class="e2bx ev2-receipt e2t">${H(bkT(st, cur))} (${nf(bI?.encounterCount || 18)}) · `
  + `${c.booklet4n ? "4N" : "1..N"} ${H(pLbl)} · ${nf(pt)} pt${H(dgLbl)} · `
  + `${realP ? "" : "~"}${nf(pgCnt)} ${H(pgU)} · ${realP ? "" : "~"}${nf(shCnt)} ${H(shU)} · ${fast ? "Archive v2" : "WASM"}</aside>`;
 const dup = c.booklet4n ? dupSvg({ uiLocale: st.uiLocale, dir: st.guarda?.rtl ? "rtl" : "ltr", paperFormat: paper,
  orientation: "landscape", simpleCaption: true }) : "";
 const pairs = c.booklet4n ? compute4nSheetPairs(pgCnt) : [];
 const tbl = pairs.length ? `<details class="e2t"><summary>${H(tr(st, "evangelios.impositionTableTitle", "4N Sheet Imposition", "Pliegos 4N"))} (${nf(pairs.length)})</summary>`
  + `<table class="e2t"><tbody>${pairs.map((r) => `<tr><td>${nf(r.sheet)}</td><td>${nf(r.front[0])}|${nf(r.front[1])}</td><td>${nf(r.back[0])}|${nf(r.back[1])}</td></tr>`).join("")}</tbody></table></details>` : "";
 const cta = fast
  ? `<a class="e2b e2p" href="${H(st.route.url)}" target="_blank" rel="noopener">${H(tr(st, "evangelios.readyPdfBtn", "Ready PDF", "PDF · 1 clic"))}</a>`
  : btn("e2p", 'data-eva-action="run-wasm-pdf"', H(tr(st, "evangelios.compileLocalBtn", "Compile locally", "Compilar local")));
 const sEnc = e ? rngL(st, e) : "";
 const singleBtn = sEnc ? btn("", 'data-eva-action="run-wasm-single"',
  `${H(tr(st, "evangelios.singleEncBtn", "This encounter", "Solo este encuentro"))} (${H(sEnc)})`) : "";
 const vLbl = H(tr(st, "evangelios.viewPdfBtn", "View PDF", "Ver PDF"));
 const links = (st.pdfLinks || []).map((p) => `<a class="e2b" href="${H(p.url)}" download="${H(p.name)}">${H(p.label)}`
  + `${p.totalPages ? ` (${nf(p.totalPages)} ${H(pgU)})` : ""}</a>`
  + `<a class="e2b" href="${H(p.url)}" target="_blank" rel="noopener">${vLbl}</a>`).join("");
 return `<div id="evaV2PrintSheet" class="e2bx">${bkS}${fmtRow}${adv}${rcpt}${dup}${tbl}`
  + `<div class="e2h">${cta}${singleBtn}${links}${st.wasmStatus ? `<span class="e2t">${H(st.wasmStatus)}</span>` : ""}</div></div>`;
}
