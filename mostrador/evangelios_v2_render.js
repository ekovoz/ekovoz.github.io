import { escapeHtml as H } from "./bridge_and_chapter.js";
import * as C from "./evangelios_v2_core.js";
import { formatLocalizedNumeralWeb as F } from "./i18n.js";
import { renderImpositionDuplexSvgDiagram as dupSvg } from "./print_imposition_and_duplex_svg.js";

const DROP = /^(Latn|Cyrl|Grek)$/, RTL = /^(Arab|Aran|Hebr|Syrc|Thaa)$/, OPEN = /^[“«¡¿—"]/;
const SEA = /^(Mymr|Deva|Beng|Taml|Telu|Knda|Mlym|Thai|Laoo|Khmr)$/;
export const EV2_STYLES = [
 ".e2{max-width:720px;margin:auto;padding:8px;color:#1C1917;background:#F8F5F0;font:1em/1.5 sans-serif}",
 ".e2lg{font-size:18px}.e2 [disabled]{opacity:.45}.e2t{font-size:13px;color:#3F3A36}.e2 .hang-punct{margin-inline-start:-.3em}",
 ".e2b,.e2s,.e2bx{padding:8px;border:1px solid #C8C1B4;border-radius:8px;background:#FFF}.e2bx{margin:6px 0}",
 ".e2b,.e2s,.e2c{min-height:48px}.e2b,.e2s{min-width:48px;color:#1C1917;font:inherit}.e2k,.ev2-compass i{border-radius:999px}",
 ".e2e{border-inline-start:3px solid #69300C}.ev2-compass i{width:8px;height:8px;background:#C8C1B4}",
 ".e2p,.e2 [aria-pressed=true],.ev2-compass i.on{background:#69300C;color:#FFF;border-color:#69300C}",
 ".e2g,.e2dg{display:grid;gap:8px}@media(min-width:640px){.e2g,.e2dg{grid-template-columns:1fr 1fr}}",
 ".e2 .e2dgb{display:grid;gap:6px;margin-bottom:8px}@media(min-width:640px){.e2 .e2dgb{grid-template-columns:1fr 1fr}}",
 ".e2 .e2ser{font-family:Georgia,serif}.e2 .e2sea{line-height:1.62}.e2 .e2aa[hidden]{display:none}",
 ".e2c{width:100%;flex-direction:column;border:0;background:0;text-align:inherit}",
 ".e2c,.e2h,.e2pl{display:flex}.e2h,.e2pl{flex-wrap:wrap;gap:6px;align-items:center}",
 ".e2h{justify-content:space-between}.e2pl *{flex:1}.ev2-compass{display:inline-flex;gap:4px}",
 ".anchor-verse{border-block:1px solid #69300C;padding:4px 0;margin:6px 0}",
 ".e2dc,.e2cb,.verse-num{color:#69300C;margin-inline-end:4px}.e2dc{float:inline-start;font:700 2em/.82 serif}",
 ".e2cb{padding:2px 6px;border:1px solid;font-weight:700}.verse-num{font-size:.7em;vertical-align:super;line-height:0;font-weight:600}",
].join("");

const btn = (cls, attr, lbl) => `<button type="button" class="e2b${cls ? ` ${cls}` : ""}" ${attr}>${lbl}</button>`;
const ico = (id, sz) => `<svg width="${sz}" height="${sz}"><use href="#${H(id)}"/></svg>`;
const bkT = (st, bk) => C.resolveBookLabel(bk, st.bN, st.guarda, st.lang, st.lp, st.otDoc);
const bkObj = (st, bk) => st.shelf?.books?.find((b) => b.book === bk);
const rngL = (st, e, pre = "") => C.formatHumanRange(pre, e, st.lang, F);
const tr = (st, k, en, es) => { const v = st.t?.(k, ""); return v && v !== k ? v : (st.uiLocale === "en" ? en : es); };
const printBtn = (st) => btn("e2p", 'id="evaV2PrintBtn" data-eva-action="toggle-print"',
 H(tr(st, "evangelios.printBtn", "Print", "Imprimir")));
const selHtml = (ctrl, list, cur) => {
 const opts = (list?.length ? list : [[cur, cur]])
  .map(([v, t]) => `<option value="${H(v)}"${v === cur ? " selected" : ""}>${H(t)}</option>`).join("");
 return `<select class="e2s" data-eva-control="${ctrl}">${opts}</select>`;
};
const pillsHtml = (ctrl, lbl, items, active) => {
 const row = `<div class="e2pl" data-eva-control="${ctrl}">${items.map(([v, t, d, attr]) => btn("",
  `${attr || `data-eva-set="${ctrl}:${v}"`} aria-pressed="${v === active}"${d ? " disabled" : ""}`, H(t))).join("")}</div>`;
 return lbl ? `<label class="e2t">${H(lbl)}${row}</label>` : row;
};
const wrap = (st, scr, body, ex = "") => `<section class="e2${ex}" data-eva-screen="${scr}" `
 + `dir="${st.guarda?.rtl ? "rtl" : "ltr"}">${body}${st.printOpen ? renderEvangeliosPrintSheetHtml(st) : ""}</section>`;

function renderProseBlocks(verses = [], lang = "es", script = "Latn") {
 const groups = [], simple = DROP.test(script);
 for (const v of verses || []) {
  const p = groups.at(-1), cs = v.verse === 1 && p?.ch !== v.chapter;
  if (!p || cs || v.isAnchor || p.anchor || p.items.length >= 6 || p.ch !== v.chapter) {
   groups.push({ ch: v.chapter, anchor: !!v.isAnchor, cs, items: [v] });
  } else p.items.push(v);
 }
 let prevCh = null;
 return groups.map((g) => {
  const cap = g.cs ? `<span class="${simple ? "e2dc" : "e2cb"}">${H(F(g.ch, lang))}</span>` : "";
  const row = g.items.map((v, i) => {
   const lead = g.cs && i === 0, same = prevCh === null || v.chapter === prevCh || lead;
   const num = same ? F(v.verse, lang) : `${F(v.chapter, lang)}:${F(v.verse, lang)}`;
   prevCh = v.chapter;
   const sup = lead && v.verse === 1 ? "" : `<sup class="verse-num">${H(num)}</sup>`;
   const raw = String(v.text || "").trim(), lp = lead && v.verse === 1 && OPEN.test(raw);
   const seg = H(lp ? raw.slice(1) : raw);
   const txt = script === "Mymr" ? seg.replace(/([\u1000-\u1021])(?![\u1039\u103A])/g, "<wbr>$1") : seg;
   return `${sup}${lp ? `<span class="hang-punct">${H(raw[0])}</span>` : ""}${txt}`;
  }).join(" ");
  return `<p${g.anchor ? ' class="anchor-verse"' : ""}>${cap}${row}</p>`;
 }).join("");
}

export function renderEvangeliosShelfHtml(st) {
 const full = st.shelf?.productMode === "full_series", nf = (n) => F(n, st.lang);
 const h2 = full ? tr(st, "evangelios.seriesTitle", "Complete Series (4 Manuals)", "Serie Completa (4 Manuales)")
  : tr(st, "evangelios.manualsTitle", "Gospel Manuals", "Manuales de los Evangelios");
 const cad = full ? tr(st, "evangelios.cadenceFull", "52 / 104 Sundays", "52 / 104 domingos")
  : tr(st, "evangelios.cadenceBook", "18 / 9 Sundays", "18 / 9 domingos");
 const res = st.resumeItem?.enc ? `<div class="e2bx">${btn("e2p", `data-eva-open-enc="${H(st.resumeItem.enc)}"`,
  `${H(tr(st, "evangelios.continueLabel", "Continue", "Continuar"))} · ${H(bkT(st, st.resumeItem.book || "MRK"))}`)}</div>` : "";
 const cards = (st.shelf?.books || []).map((b) => {
  const t = b.isPortion ? `<span class="e2t">${H(tr(st, "evangelios.portionTag", "Portion", "Porción"))}`
   + `${b.portionPct ? ` ${nf(b.portionPct)}%` : ""}</span>` : "";
  const meta = `<span class="e2t">${nf(b.encounterCount)} · ${nf(b.totalVerses)} vv. →</span>`;
  return `<div class="e2bx">${btn("e2c", `data-eva-open-enc="${H(b.firstEncounterId)}" data-eva-book="${H(b.book)}"`,
   `<span class="e2h">${ico(C.EVA_BOOK_EMBLEMS[b.book] || "ico-book", 20)}`
   + `<strong>${H(bkT(st, b.book))}</strong>${t}</span>${meta}`)}</div>`;
 }).join("");
 const flt = `<input type="search" class="e2s" data-eva-filter="lang" placeholder="`
  + `${H(tr(st, "evangelios.langFilterPlaceholder", "Filter language...", "Buscar idioma..."))}" value="${H(st.langFilter || "")}">`;
 const hdr = `<header class="e2h"><div><h2>${H(h2)}</h2><p class="e2t">${H(cad)}</p></div>`
  + `<div class="e2h">${flt}${selHtml("lang", st.langOptions, st.lang)}</div></header>`;
 return wrap(st, "shelf", `${hdr}${res}<div class="e2g">${cards}</div><div class="e2h">${printBtn(st)}</div>`);
}

export function renderEvangeliosReaderHtml(st) {
 const e = st.activeEncounter, g = st.guarda || {}, c = st.cfg || {}, nf = (n) => F(n, st.lang), u = st.uiLocale === "en";
 const ic = g.marks?.icons || ["★", "?", "→"], por = !!bkObj(st, e.book)?.isPortion;
 const dots = [1, 2, 3, 4].map((n) => `<i${n <= (e.station || 1) ? ' class="on"' : ""}></i>`).join("");
 const pS = typeof e.pairSub === "string" ? e.pairSub : nf(e.pairSub || 1), msgs = [g.sh, g.q, g.st];
 const cmp = `<span class="ev2-compass">${dots}</span><span class="e2t">`
  + `${H(`${nf(e.station || 1)} · ${nf(e.annualWeek || 1)}·${pS}`)}</span>`;
 const encList = (st.bookEncounters || [e]).map((x, i) => [x.id,
  `${nf(c.pace === "1y" ? i + 1 : (x.encounterInBook || i + 1))} · ${rngL(st, x)}`]);
 const paceBar = pillsHtml("pace", "", [["1y", u ? "1 yr" : "1 año", por],
  ["2y", u ? "2 yrs" : "2 años"]], por ? "2y" : (c.pace || "1y"));
 const pt = +c.fontPt >= 13 ? 13 : 11.5, ptBar = pillsHtml("fontPt", "", [["11.5", "11.5 pt"], ["13", "13 pt"]], String(pt));
 const vc = (sc) => (DROP.test(sc) ? " e2ser" : SEA.test(sc) ? " e2sea" : "");
 const pb = (v, l, sc, tag = "") => `<div class="e2v${vc(sc)}" lang="${H(l)}" dir="${RTL.test(sc) ? "rtl" : "ltr"}">`
  + `${tag}${renderProseBlocks(v, l, sc)}</div>`;
 let vv;
 if (c.diglossic) {
  const ms = st.verses || [], vs = st.vehVerses || [], sz = ms.length <= 6 ? ms.length : 5, blks = [];
  for (let i = 0; i < Math.max(1, ms.length); i += Math.max(1, sz)) {
   const mS = ms.slice(i, i + sz), min = mS[0] ? mS[0].chapter * 1e3 + mS[0].verse : 0;
   const last = mS.at(-1), max = last ? last.chapter * 1e3 + last.verse : 9e6;
   const vS = ms.length <= 6 ? vs : vs.filter((x) => x.chapter * 1e3 + x.verse >= min && x.chapter * 1e3 + x.verse <= max);
   blks.push(`<div class="e2dgb">${pb(mS, st.lang, g.sc || "Latn", `<b class="e2t">${H(st.lang)}</b>`)}`
    + `${pb(vS, st.vehLang || "es", g.vehSc || "Latn", `<b class="e2t">${H(st.vehLang || "es")}</b>`)}</div>`);
  }
  vv = `<div class="e2dg">${blks.join("")}</div>`;
 } else vv = pb(st.verses, st.lang, g.sc || "Latn");
 const chips = ic.map((m, i) => btn("e2k",
  `data-eva-chip="${i}" aria-pressed="${!!st.marks?.[i]}" aria-label="${H(msgs[i] || m)}"`, m)).join("");
 const gd = g.textRtl ? "rtl" : "ltr", nav = (id, ch) => (id ? btn("", `data-eva-open-enc="${H(id)}"`, ch) : "");
 const gLine = `<p class="e2t" dir="${gd}">${ico("ico-retell", 14)} 1·${H(g.r || "Recontar")} · 2·${H(ic.join(" "))}</p>`;
 const tip = st.activeTip != null ? `<aside class="e2bx ph-mark-tip" data-eva-mark-tip="1" dir="${gd}">`
  + `${ico("ico-retell", 14)} ${H(msgs[st.activeTip] || "")}</aside>` : "";
 const foot = `${nav(st.prevId, "‹")}${printBtn(st)}${nav(st.nextId, "›")}`
  + `${st.onOpenBible ? btn("", `data-eva-open-bible="${H(e.startRef)}"`, u ? "Bible" : "Biblia") : ""}`;
 const hdr = `<header class="e2h">${btn("", 'data-eva-action="back-shelf"',
  `← ${H(tr(st, "evangelios.booksBack", "Books", "Manuales"))}`)}<strong>${H(rngL(st, e, bkT(st, e.book)))}</strong>`
  + `${selHtml("encounter", encList, e.id)}${btn("", `data-eva-action="toggle-opts" aria-expanded="${!!st.optsOpen}"`, "Aa")}</header>`;
 return wrap(st, "reader", `${hdr}<div class="e2h e2aa"${st.optsOpen ? "" : " hidden"}>${paceBar}${ptBar}</div>`
  + `<div class="e2h">${ico(e.symbolId, 22)}${cmp}</div><aside class="e2bx e2e"><strong>${H(st.echo?.label || "")}</strong>`
  + `<p>${H(st.echo?.text || "")}</p></aside>${vv}<div class="e2h">${chips}${gLine}</div>${tip}<div class="e2h">${foot}</div>`,
  pt >= 13 ? " e2lg" : "");
}

export function renderEvangeliosPrintSheetHtml(st) {
 const c = st.cfg || {}, paper = c.paper === "letter" ? "letter" : "a4", pt = c.fontPt || 11.5, u = st.uiLocale === "en";
 const bks = st.shelf?.books || [], e = st.activeEncounter, cur = st.printBook || e?.book || bks[0]?.book || "MRK";
 const bI = bkObj(st, cur), rec = st.advice || C.computeBookletPartsRecommendation({
  totalVerses: bI?.totalVerses, booklet4n: c.booklet4n, fontPt: pt, diglossic: c.diglossic,
 });
 const fast = st.route?.mode === "fast-path";
 const ctrls = pillsHtml("binding", tr(st, "evangelios.formatLabel", "Format", "Formato"),
  [["book-a4", "1..N A4"], ["book-letter", "1..N Carta"], ["4n-a4", "4N A4"], ["4n-letter", "4N Carta"]],
  `${c.booklet4n ? "4n" : "book"}-${paper}`)
  + pillsHtml("diglossic", tr(st, "evangelios.diglossicLabel", "Diglossic", "Diglósico"),
   [["0", "No"], ["1", u ? "Yes" : "Sí"]], c.diglossic ? "1" : "0");
 const vehSel = c.diglossic ? `<label class="e2t">${H(tr(st, "evangelios.bridgeLabel", "Bridge", "Puente"))}`
  + `${selHtml("vehLang", st.langOptions, st.vehLang)}</label>` : "";
 const bkS = bks.length ? pillsHtml("book", u ? "Gospel" : "Evangelio",
  bks.map((b) => [b.book, bkT(st, b.book), false, `data-eva-set-book="${H(b.book)}"`]), cur) : "";
 const adv = c.booklet4n && rec.recommendLibro1N
  ? `<p class="e2t">${rec.estimatedParts}×4N — ${u ? "Libro 1..N" : "conviene Libro 1..N"}</p>` : "";
 const dup = c.booklet4n ? dupSvg({ uiLocale: st.uiLocale, dir: st.guarda?.rtl ? "rtl" : "ltr", paperFormat: paper,
  orientation: "landscape", simpleCaption: true }) : "";
 const rcpt = `<aside class="e2bx ev2-receipt e2t">${H(bkT(st, cur))} (${bI?.encounterCount || 18} enc.) · `
  + `${c.booklet4n ? "4N" : "1..N"} ${paper === "letter" ? "Carta" : "A4"} · ${pt} pt · ${fast ? "Archive v2" : "WASM"}</aside>`;
 const cta = fast
  ? `<a class="e2b e2p" href="${H(st.route.url)}" target="_blank" rel="noopener">${u ? "Ready PDF" : "PDF · 1 clic"}</a>`
  : btn("e2p", 'data-eva-action="run-wasm-pdf"', u ? "Compile locally" : "Compilar local");
 const sEnc = e ? rngL(st, e) : "";
 const singleBtn = sEnc ? btn("", 'data-eva-action="run-wasm-single"',
  `${H(tr(st, "evangelios.singleEncBtn", "This encounter", "Solo este encuentro"))} (${H(sEnc)})`) : "";
 const vLbl = H(tr(st, "evangelios.viewPdfBtn", "View PDF", "Ver PDF"));
 const links = (st.pdfLinks || []).map((p) => `<a class="e2b" href="${H(p.url)}" download="${H(p.name)}">${H(p.label)}</a>`
  + `<a class="e2b" href="${H(p.url)}" target="_blank" rel="noopener">${vLbl}</a>`).join("");
 return `<div id="evaV2PrintSheet" class="e2bx">${bkS}${ctrls}${vehSel}${adv}${rcpt}${dup}`
  + `<div class="e2h">${cta}${singleBtn}${links}${st.wasmStatus ? `<span class="e2t">${H(st.wasmStatus)}</span>` : ""}</div></div>`;
}
