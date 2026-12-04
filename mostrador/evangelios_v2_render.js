// Pure view renderer for Evangelios V2 (0 side effects, 360px 1-col, AAA >= 7:1).
import { escapeHtml as H } from "./bridge_and_chapter.js";
import * as C from "./evangelios_v2_core.js";
import { formatLocalizedNumeralWeb as F } from "./i18n.js";
import { renderImpositionDuplexSvgDiagram } from "./print_imposition_and_duplex_svg.js";

const DROP = new Set(["Latn", "Cyrl", "Grek"]), OPEN = new Set(["“", "«", "¡", "¿", "—", '"']);
export const EV2_STYLES = ".e2{max-width:720px;margin:auto;padding:8px;color:#1C1917;background:#F8F5F0;font:16px/1.5 sans-serif}.e2lg{font-size:18px}[disabled]{opacity:.45}.e2b,.e2s{min-height:48px;min-width:48px;padding:8px;border:1px solid #C8C1B4;border-radius:8px;background:#FFF;color:#1C1917;font:inherit}.e2p,.e2k.on,[aria-pressed=true],.ev2-compass i.on{background:#69300C;color:#FFF;border-color:#69300C}.e2g,.e2dg{display:grid;grid-template-columns:1fr;gap:8px}@media(min-width:640px){.e2g,.e2dg{grid-template-columns:1fr 1fr}}.e2cbx,.e2e,.e2sh,.ph-mark-tip,.ev2-receipt{padding:8px;border:1px solid #D6CFC2;border-radius:8px;background:#FFF;margin:6px 0}.e2c{width:100%;display:flex;flex-direction:column;border:0;background:0;color:inherit;text-align:inherit;min-height:48px}.e2h,.e2bar,.e2a,.e2r,.e2pl{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between}.e2pl{justify-content:flex-start}.e2pl *{flex:1}.anchor-verse{border-top:1px solid #69300C;border-bottom:1px solid #69300C;padding:5px 0;margin:6px 0}.e2dc,.e2cb,.verse-num{color:#69300C}.e2dc{float:inline-start;font:700 2em/.82 serif;margin-inline-end:6px}.e2cb{padding:2px 6px;border:1px solid #69300C;font-weight:700;margin-inline-end:4px}.hang-punct{margin-inline-start:-.35em}.e2e{border-inline-start:3px solid #69300C}.ev2-compass{display:inline-flex;gap:4px}.ev2-compass i{width:8px;height:8px;border-radius:50%;background:#D6CFC2}.verse-num{font-size:.72em;vertical-align:super;line-height:0;font-weight:600;margin-inline-end:3px}.e2t{font-size:13px;color:#3F3A36}";

const tr = (st, en, es) => (st.uiLocale === "en" ? en : es);
const btn = (cls, attr, lbl) => `<button type="button" class="e2b${cls ? ` ${cls}` : ""}" ${attr}>${lbl}</button>`;
const ico = (id, sz) => `<svg width="${sz}" height="${sz}"><use href="#${H(id)}"/></svg>`;
const bkT = (st, bk) => C.resolveBookLabel(bk, st.bN, st.guarda, st.lang, st.lp, st.otDoc);
const printBtn = (st) => btn("e2p", 'id="evaV2PrintBtn" data-eva-action="toggle-print"', tr(st, "Print / Configure", "Imprimir / Configurar"));
const wrap = (st, scr, body, ex = "") => `<section class="e2${ex}" data-eva-screen="${scr}" dir="${st.guarda?.rtl ? "rtl" : "ltr"}">${body}${st.printOpen ? renderEvangeliosPrintSheetHtml(st) : ""}</section>`;

function renderProseBlocks(verses = [], lang = "es", script = "Latn") {
  const groups = [], simple = DROP.has(script || "Latn");
  for (const v of verses || []) {
    const p = groups[groups.length - 1], cs = v.verse === 1 && (!p || p.ch !== v.chapter);
    if (!p || cs || v.isAnchor || p.anchor || p.items.length >= 6 || p.ch !== v.chapter) groups.push({ ch: v.chapter, anchor: !!v.isAnchor, cs, items: [v] });
    else p.items.push(v);
  }
  return groups.map((g) => `<p${g.anchor ? ' class="anchor-verse"' : ""}>${g.cs ? `<span class="${simple ? "e2dc" : "e2cb"}">${H(F(lang, g.ch))}</span>` : ""}${g.items.map((v, i) => {
    const lead = g.cs && i === 0, sup = lead && v.verse === 1 ? "" : `<sup class="verse-num">${H(F(lang, v.verse))}</sup>`;
    const raw = String(v.text || "").trim(), lp = lead && v.verse === 1 && raw && OPEN.has(raw[0]);
    const seg = H(lp ? raw.slice(1) : raw), txt = script === "Mymr" ? seg.replace(/([\u1000-\u1021])(?![\u1039\u103A])/g, "<wbr>$1") : seg;
    return `${sup}${lp ? `<span class="hang-punct">${H(raw[0])}</span>` : ""}${txt}`;
  }).join(" ")}</p>`).join("");
}

export function renderEvangeliosShelfHtml(st) {
  const h2 = st.shelf?.productMode === "full_series" ? tr(st, "Complete Series (4 Manuals)", "Serie Completa (4 Manuales)") : tr(st, "Gospel Manuals", "Manuales");
  const lo = (st.langOptions?.length ? st.langOptions : [[st.lang, st.lang]]).map(([v, t]) => `<option value="${H(v)}"${v === st.lang ? " selected" : ""}>${H(t)}</option>`).join("");
  const cards = (st.shelf?.books || []).map((b) => `<div class="e2cbx"><button type="button" class="e2c" data-eva-open-enc="${H(b.firstEncounterId)}" data-eva-book="${H(b.book)}"><span class="e2r">${ico(C.EVA_BOOK_EMBLEMS[b.book] || "ico-book", 20)}<strong>${H(bkT(st, b.book))}</strong>${b.isPortion ? `<span class="e2t">${tr(st, "Portion", "Porción")}</span>` : ""}</span><span class="e2t">${F(st.lang, b.encounterCount)} · ${F(st.lang, b.totalVerses)} vv.</span></button>${btn("", `data-eva-print-book="${H(b.book)}"`, tr(st, "Print", "Imprimir"))}</div>`).join("");
  return wrap(st, "shelf", `<header class="e2h"><h2>${H(h2)}</h2><select class="e2s" data-eva-control="lang">${lo}</select></header><div class="e2g">${cards}</div><div class="e2bar">${printBtn(st)}</div>`);
}

export function renderEvangeliosReaderHtml(st) {
  const e = st.activeEncounter, g = st.guarda || {}, sc = g.sc || "Latn", nf = (n) => F(st.lang, n), ic = g.marks?.icons || ["★", "?", "→"];
  const cmp = `<span class="ev2-compass">${[1, 2, 3, 4].map((n) => `<i${n <= (e.station || 1) ? ' class="on"' : ""}></i>`).join("")}</span><span class="e2t">${H(`${nf(e.station || 1)} · ${nf(e.annualWeek || 1)}·${nf(e.pairSub || 1)}`)}</span>`;
  const opts = (st.bookEncounters || [e]).map((x) => `<option value="${H(x.id)}"${x.id === e.id ? " selected" : ""}>${H(`${nf(x.encounterInBook || 1)} · ${C.formatHumanRange("", x, st.lang, nf)}`)}</option>`).join("");
  const body = `<div class="e2v">${renderProseBlocks(st.verses, st.lang, sc)}</div>`;
  const vv = st.cfg?.diglossic ? `<div class="e2dg">${body}<div class="e2v">${renderProseBlocks(st.vehVerses || [], st.vehLang || "es", g.vehSc || "Latn")}</div></div>` : body;
  const chips = ic.map((m, i) => btn(`e2k${st.marks?.[i] ? " on" : ""}`, `data-eva-chip="${i}" aria-pressed="${!!st.marks?.[i]}"`, `${m} ${H([g.sh, g.q, g.st][i] || "")}`)).join("");
  const tip = st.activeTip != null ? `<aside class="ph-mark-tip" data-eva-mark-tip="1">${H([`1 · ${g.r || "Recontar"} — ${g.sh || ""}`, `${ic[1]} ${g.q || ""}`, `${ic[2]} ${g.st || ""}`][st.activeTip] || "")}</aside>` : "";
  return wrap(st, "reader", `<header class="e2h">${btn("", 'data-eva-action="back-shelf"', `← ${tr(st, "Books", "Manuales")}`)}<strong>${H(C.formatHumanRange(bkT(st, e.book), e, st.lang, nf))}</strong><select class="e2s" data-eva-control="encounter">${opts}</select></header><div class="e2r">${ico(e.symbolId, 22)}${cmp}<span class="e2t">${H(g.r || "Recontar")}</span></div><aside class="e2e"><strong>${H(st.echo?.label || "")}</strong><p>${H(st.echo?.text || "")}</p></aside>${vv}<div class="e2h">${chips}</div>${tip}<div class="e2bar">${st.prevId ? btn("", `data-eva-open-enc="${H(st.prevId)}"`, "‹") : ""}${printBtn(st)}${st.nextId ? btn("", `data-eva-open-enc="${H(st.nextId)}"`, "›") : ""}${st.onOpenBible ? btn("", `data-eva-open-bible="${H(e.startRef)}"`, tr(st, "Bible", "Biblia")) : ""}</div>`, +st.cfg?.fontPt >= 13 ? " e2lg" : "");
}

export function renderEvangeliosPrintSheetHtml(st) {
  const c = st.cfg || { pace: "1y", fontPt: 11.5, diglossic: false, booklet4n: false, paper: "a4" }, bks = st.shelf?.books || [], cur = st.printBook || st.activeEncounter?.book || bks[0]?.book || "MRK", bI = bks.find((b) => b.book === cur), por = !!bI?.isPortion;
  const rec = st.advice || C.computeBookletPartsRecommendation({ totalVerses: bI?.totalVerses || 900, booklet4n: c.booklet4n, fontPt: c.fontPt, diglossic: c.diglossic });
  const ctrls = [
    ["pace", tr(st, "Pace", "Ritmo"), [["1y", `1 ${tr(st, "yr", "año")}`, por], ["2y", `2 ${tr(st, "yrs", "años")}`]], por ? "2y" : c.pace],
    ["fontPt", tr(st, "Font", "Letra"), [["11.5", "11.5 pt"], ["13", "13.0 pt"]], +c.fontPt >= 13 ? "13" : "11.5"],
    ["diglossic", tr(st, "Diglossic", "Diglósico"), [["0", "No"], ["1", tr(st, "Yes", "Sí")]], c.diglossic ? "1" : "0"],
    ["binding", tr(st, "Format", "Formato"), [["book-a4", "1..N A4"], ["book-letter", "1..N Carta"], ["4n-a4", "4N A4"], ["4n-letter", "4N Carta"]], `${c.booklet4n ? "4n" : "book"}-${c.paper}`],
  ].map(([k, l, o, u]) => `<label class="e2t">${l}<div class="e2pl" data-eva-control="${k}">${o.map(([v, t, d]) => btn("", `data-eva-set="${k}:${v}" aria-pressed="${v === u}"${d ? " disabled" : ""}`, H(t))).join("")}</div></label>`).join("");
  const bkS = bks.length ? `<label class="e2t">${tr(st, "Gospel", "Evangelio")}<div class="e2pl" data-eva-book-selector="1">${bks.map((b) => btn("", `data-eva-set-book="${H(b.book)}" aria-pressed="${b.book === cur}"`, H(bkT(st, b.book)))).join("")}</div></label>` : "";
  const adv = c.booklet4n && rec.recommendLibro1N ? `<p class="e2t">${rec.estimatedParts}×4N — ${tr(st, "Libro 1..N", "conviene Libro 1..N")}</p>` : "";
  const dup = c.booklet4n ? renderImpositionDuplexSvgDiagram({ uiLocale: st.uiLocale, dir: st.guarda?.rtl ? "rtl" : "ltr", paperFormat: c.paper === "letter" ? "letter" : "a4", orientation: "landscape", simpleCaption: true }) : "";
  const rcpt = `<aside class="ev2-receipt e2t">${H(bkT(st, cur))} · ${c.booklet4n ? "4N" : "1..N"} ${c.paper === "letter" ? "Carta" : "A4"} · ${c.fontPt} pt · ${st.route?.mode === "fast-path" ? "Archive v2" : "WASM"}</aside>`;
  const cta = st.route?.mode === "fast-path" ? `<a class="e2b e2p" href="${H(st.route.url)}" target="_blank" rel="noopener">${tr(st, "Ready PDF", "PDF · 1 clic")}</a>` : btn("e2p", 'data-eva-action="run-wasm-pdf"', tr(st, "Compile locally", "Compilar local"));
  return `<div id="evaV2PrintSheet" class="e2sh">${bkS}${ctrls}${adv}${rcpt}${dup}<div class="e2a">${cta}${btn("", 'data-eva-action="run-wasm-single"', tr(st, "This encounter only (2–4 pp.)", "Solo este encuentro (2–4 págs.)"))}${(st.pdfLinks || []).map((p) => `<a class="e2b" href="${H(p.url)}" download="${H(p.name)}">${H(p.label)}</a>`).join("")}${st.wasmStatus ? `<span class="e2t">${H(st.wasmStatus)}</span>` : ""}</div></div>`;
}
