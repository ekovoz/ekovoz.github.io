import { escapeHtml as H } from "./bridge_and_chapter.js";
import * as C from "./evangelios_v2_core.js";
import { formatLocalizedNumeralWeb as F } from "./i18n.js";

const DROP = /^(Latn|Cyrl|Grek)$/, RTL = /^(Arab|Aran|Hebr|Syrc|Thaa)$/, OPEN = /^[“«¡¿—"'‘]/;
const SEA = /^(Mymr|Deva|Beng|Taml|Telu|Knda|Mlym|Thai|Laoo|Khmr)$/;
export const EV2_STYLES = ".e2{--b:#F8F5F0;--s:#FFF;--f:#1C1917;--m:#3F3A36;--d:#C8C1B4;--a:#69300C;--c:#FFF;"
 + "max-width:720px;margin:auto;padding:8px;color:var(--f);background:var(--b);font:1em/1.5 sans-serif}"
 + ':root[data-theme="dark"] .e2{--b:#141210;--s:#1E1B18;--f:#F5F0E8;--m:#D6CEC3;--d:#4A423A;--a:#F0A06B;'
 + "--c:#141210;color-scheme:dark}"
 + ':root[data-theme="sepia"] .e2{--b:#F3EAD8;--s:#FAF4E8;--f:#261C12;--m:#443527;--d:#C5B398;--a:#6B2D08}'
 + ".e2lg{font-size:18px}.e2 [disabled]{opacity:.45}.e2t{font-size:13px;color:var(--m)}.e2 p{display:flow-root}.e2 .hang-punct{margin-inline-start:-.3em}"
 + ".e2b,.e2s,.e2bx{padding:8px;border:1px solid var(--d);border-radius:8px;background:var(--s)}.e2bx{margin:6px 0}"
 + ".e2b,.e2s,.e2c{min-height:48px}.e2b,.e2s{min-width:48px;color:var(--f);font:inherit}.e2k{border-radius:99px}"
 + ".e2e{border-inline-start:3px solid var(--a);padding-inline-start:8px}.e2it{font-style:italic}"
 + ".e2 :focus-visible{outline:2px solid var(--a)}"
 + ".e2p,.e2 [aria-pressed=true],.e2 [aria-checked=true]{background:var(--a);color:var(--c);border-color:var(--a)}"
 + ".e2g,.e2dg,.e2dgb{display:grid;gap:8px}.e2dgb{gap:6px;margin-bottom:8px}"
 + "@media(min-width:640px){.e2g,.e2dgb{grid-template-columns:1fr 1fr}}.e2ser{font-family:Georgia,serif}"
 + ".e2sea{line-height:1.62;overflow-wrap:break-word;line-break:normal}"
 + ".e2c{width:100%;flex-direction:column;border:0;background:0;text-align:inherit}"
 + ".e2c,.e2h,.e2pl{display:flex}.e2h,.e2pl{flex-wrap:wrap;gap:6px;align-items:center}.e2rh{flex-wrap:nowrap}.e2rh .e2s{flex:1;min-width:0}"
 + ".e2aa[hidden]{display:none}.e2h{justify-content:space-between}.e2pl *{flex:1}.ev2-compass{vertical-align:middle}"
 + ".anchor-verse{border-block:2px solid var(--a);padding:5px 2px;margin:6px 0;font-weight:600}"
 + ".e2dc,.e2cb,.verse-num{color:var(--a);margin-inline-end:4px}.e2dc{float:inline-start;font:700 2em/.82 serif}"
 + ".e2cb{padding:2px 6px;border:1px solid;font-weight:700}.verse-num{font-size:.7em;vertical-align:super;line-height:0;font-weight:600}";

const tr = C.trEva, vn = (n) => `<sup class="verse-num">${H(n)}</sup>`;
const btn = (c, a, l) => `<button type="button" class="e2b${c ? ` ${c}` : ""}" ${a}>${l}</button>`;
const ico = (id, sz) => `<svg width="${sz}" height="${sz}"><use href="#${H(id)}"/></svg>`;
const bkT = (st, bk, l = st.lang) => C.resolveBookLabel(
  bk, l === st.lang ? st.bN : null, st.guardaTable || st.guarda, l, st.profilesTable || st.lp, st.otDoc,
);
const lNm = (st, c) => st.langOptions?.find(([k]) => k === c)?.[1] || c;
const bkObj = (st, bk) => st.shelf?.books?.find((b) => b.book === bk);
const rngL = (st, e, pre = "") => C.formatHumanRange(pre, e, st.lang, F);
const printBtn = (st) => btn("e2p", 'id="evaV2PrintBtn" data-eva-action="toggle-print"', H(tr(st, "printBtn", "Imprimir")));
const selHtml = (ctrl, list, cur, lbl = "") => {
 const opts = (list?.length ? list : [[cur, cur]])
  .map(([v, t]) => `<option value="${H(v)}"${v === cur ? " selected" : ""}>${H(t)}</option>`).join("");
 return `<select class="e2s" data-eva-control="${ctrl}"${lbl ? ` aria-label="${H(lbl)}"` : ""}>${opts}</select>`;
};
const pillsHtml = (ctrl, lbl, items, active) => {
 const row = `<div class="e2pl" data-eva-control="${ctrl}">${items.map(([v, t, d, attr]) => btn("",
  `${attr || `data-eva-set="${ctrl}:${v}"`} aria-pressed="${v === active}"${d ? " disabled" : ""}`, H(t))).join("")}</div>`;
 return lbl ? `<label class="e2t">${H(lbl)}${row}</label>` : row;
};
const wrap = (st, scr, body, ex = "") => `<section class="e2${ex}" data-eva-screen="${scr}" `
 + `dir="${st.guarda?.rtl ? "rtl" : "ltr"}">${body}${st.printOpen && st.renderPrintSheet ? st.renderPrintSheet(st) : ""}</section>`;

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
   const sup = lead && v.verse === 1 ? "" : vn(num);
   const raw = String(v.text || "").trim(), lp = simple && lead && v.verse === 1 && OPEN.test(raw);
   const seg = H(lp ? raw.slice(1) : raw);
   const txt = script === "Mymr" ? seg.replace(/([^\s\u1039])(?=[\u1000-\u102A])/g, "$1<wbr>") : seg;
   return `${sup}${lp ? `<span class="hang-punct">${H(raw[0])}</span>` : ""}${txt}`;
  }).join(" ");
  return `<p${g.anchor ? ' class="anchor-verse"' : ""}>${cap}${row}</p>`;
 }).join("");
}

export function renderEvangeliosShelfHtml(st) {
 const full = st.shelf?.productMode === "full_series", excl = st.shelf?.productMode === "excluded", nf = (n) => F(n, st.lang);
 const t = (k, d) => H(tr(st, k, d));
 const h2 = full ? t("seriesTitle", "Serie (4)") : t("manualsTitle", "Evangelios");
 const cad = full ? t("cadenceFull", "52/104") : t("cadenceBook", "18/9");
 const r = st.resumeItem, rAut = r?.lang && r.lang !== st.lang ? lNm(st, r.lang) : "";
 const rAttr = r?.lang ? ` data-eva-resume-lang="${H(r.lang)}"` : "", box = (b, c = "") => `<div class="e2bx"${c}>${b}</div>`;
 const res = r?.enc ? box(btn("e2p", `data-eva-open-enc="${H(r.enc)}"${rAttr}`,
  `${t("continueLabel", "Continuar")}${rAut ? ` · ${H(rAut)}` : ""} · ${H(bkT(st, r.book || "MRK", r.lang || st.lang))}`)) : "";
 const cards = (st.shelf?.books || []).map((b) => {
  const dn = [...(st.doneSet || [])].filter((x) => x.startsWith(`${b.book.toLowerCase()}-`)).length;
  const tg = b.isPortion ? `<span class="e2t">${t("portionTag", "Porción")}${
   b.portionPct ? ` ${nf(b.portionPct)}%` : ""}</span>` : "";
  return box(btn("e2c", `data-eva-open-enc="${H(b.firstEncounterId)}" data-eva-book="${H(b.book)}"`,
   `<span class="e2h">${ico(C.EVA_BOOK_EMBLEMS[b.book] || "ico-book", 20)}`
   + `<strong>${H(bkT(st, b.book))}</strong>${tg}</span><span class="e2t">${nf(b.encounterCount)} · ${nf(b.totalVerses)} `
   + `${t("versesAbbr", "vv.")}${dn ? ` · ✓ ${nf(dn)}/${nf(b.encounterCount)}` : ""} →</span>`));
 }).join("");
 const body = excl ? box(`<p>${t("excludedNotice", "No disponible.")}</p>`, ' data-eva-empty="excluded"')
  : `<div class="e2g">${cards}</div><div class="e2h">${printBtn(st)}</div>`;
 const flt = `<input type="search" class="e2s" data-eva-filter="lang" `
  + `aria-label="${t("langFilterPlaceholder", "Idioma...")}" `
  + `placeholder="${t("langFilterPlaceholder", "Idioma...")}" value="${H(st.langFilter || "")}">`;
 const hdr = `<header class="e2h"><div><h2>${h2}</h2><p class="e2t">${cad}</p></div>`
  + `<div class="e2h">${flt}${selHtml("lang", st.langOptions, st.lang,
   tr(st, "langFilterPlaceholder", "Idioma"))}</div></header>`;
 return wrap(st, "shelf", `${hdr}${res}${body}`);
}

export function renderEvangeliosReaderHtml(st) {
 const e = st.activeEncounter, g = st.guarda || {}, c = st.cfg || {}, nf = (n) => F(n, st.lang);
 const t = (k, d) => H(tr(st, k, d)), sc = g.sc || "Latn", vL = st.vehLang || "es";
 const ic = g.marks?.icons || ["★", "?", "→"], por = !!bkObj(st, e.book)?.isPortion;
 const stN = Math.min(4, Math.max(1, +e.station || 1)), cx = (i) => 6 + i * 13;
 const dLn = `<line x1="6" y1="6" x2="45" y2="6" stroke="var(--d)" stroke-width="1.5"/>`;
 const aLn = stN > 1 ? `<line x1="6" y1="6" x2="${cx(stN - 1)}" y2="6" stroke="var(--a)" stroke-width="1.5"/>` : "";
 const cDots = [0, 1, 2, 3].map((i) => `<circle cx="${cx(i)}" cy="6" r="3.5" `
  + `fill="${i < stN ? "var(--a)" : "var(--b)"}" stroke="${i < stN ? "var(--a)" : "var(--d)"}"/>`).join("");
 const rail = `<svg class="ev2-compass" width="52" height="12" viewBox="0 0 52 12" `
  + `aria-hidden="true">${dLn}${aLn}${cDots}</svg>`;
 const pS = typeof e.pairSub === "string" ? e.pairSub : nf(e.pairSub || 1), msgs = [g.sh, g.q, g.st];
 const cmp = `${rail}<span class="e2t">`
  + `${H(`${nf(e.station || 1)} · ${nf(e.annualWeek || 1)}·${pS}`)}</span>`;
 const isD = (x) => (x?.mergedIds?.length ? x.mergedIds : [x?.id]).every((id) => st.doneSet?.has?.(id));
 const encList = (st.bookEncounters || [e]).map((x, i) => [x.id,
  `${nf(!por && c.pace === "1y" ? i + 1 : (x.encounterInBook || i + 1))} · ${rngL(st, x)}${isD(x) ? " ✓" : ""}`]);
 const paceBar = pillsHtml("pace", "", [["1y", tr(st, "pace1y", "1 año"), por],
  ["2y", tr(st, "pace2y", "2 años")]], por ? "2y" : (c.pace || "1y"));
 const pt = +c.fontPt >= 13 ? 13 : 11.5, ptBar = pillsHtml("fontPt", "", [["11.5", "11.5 pt"], ["13", "13 pt"]], String(pt));
 const digBar = pillsHtml("diglossic", tr(st, "diglossicLabel", "Diglósico"),
  [["0", tr(st, "noLabel", "No")], ["1", tr(st, "yesLabel", "Sí")]], c.diglossic ? "1" : "0");
 const vehOpts = (st.langOptions || []).filter(([k]) => k !== st.lang);
 const vehSel = c.diglossic ? `<label class="e2t">${t("bridgeLabel", "Puente")}`
  + `${selHtml("vehLang", vehOpts, st.vehLang)}</label>` : "";
 const vc = (s) => (DROP.test(s) ? " e2ser" : SEA.test(s) ? " e2sea" : "");
 const pb = (v, l, s, tag = "") => `<div class="e2v${vc(s)}" lang="${H(l)}" dir="${RTL.test(s) ? "rtl" : "ltr"}">`
  + `${tag}${renderProseBlocks(v, l, s)}</div>`;
 let vv;
 if (st.offlineMissing || !st.verses?.length) {
  vv = `<aside class="e2bx" data-eva-empty="offline"><p>${t("offlineNotice", "Offline.")}</p>`
   + `<div class="e2h">${btn("e2p", 'data-eva-action="retry-load"', t("retryBtn", "Reintentar"))}`
   + `${btn("", 'data-eva-action="back-shelf"', t("booksBack", "Manuales"))}</div></aside>`;
 } else if (c.diglossic && st.diglossicFallback) {
  vv = `<p class="e2t" data-eva-notice="diglossic-fallback">${t("diglossicFallbackNotice", "Sin puente.")}`
   + `</p>${pb(st.verses, st.lang, sc)}`;
 } else if (c.diglossic) {
  const ms = st.verses || [], vs = st.vehVerses || [], sz = ms.length <= 6 ? ms.length : 5, blks = [];
  const cv = (x) => (x ? x.chapter * 1e3 + x.verse : 0);
  for (let i = 0; i < ms.length; i += sz) {
   const mS = ms.slice(i, i + sz), min = cv(mS[0]), max = cv(mS.at(-1)) || 9e6;
   const vS = ms.length <= 6 ? vs : vs.filter((x) => cv(x) >= min && cv(x) <= max);
   blks.push(`<div class="e2dgb">${pb(mS, st.lang, sc, `<b class="e2t">${H(lNm(st, st.lang))}</b>`)}`
    + `${pb(vS, vL, g.vehSc || "Latn", `<b class="e2t">${H(lNm(st, vL))}</b>`)}</div>`);
  }
  vv = `<div class="e2dg">${blks.join("")}</div>`;
 } else vv = pb(st.verses, st.lang, sc);
 const tipI = st.activeTip ?? 0, done = isD(e);
 const chips = `<span role="radiogroup" class="e2h">${ic.map((m, i) => btn("e2k",
  `role="radio" aria-checked="${i === tipI}" tabindex="${i === tipI ? 0 : -1}" data-eva-chip="${i}"`,
  `${m} ${H(msgs[i] || "")}`)).join("")}</span>`;
 const gd = g.textRtl ? "rtl" : "ltr", arw = g.rtl ? ["›", "‹", "→"] : ["‹", "›", "←"];
 const nav = (id, ch, lb) => (id ? btn("", `data-eva-open-enc="${H(id)}" aria-label="${lb}"`, ch) : "");
 const tip = `<aside class="e2bx ph-mark-tip" data-eva-mark-tip="1" dir="${gd}"><div class="e2h"><span class="e2t">`
  + `${ico("ico-retell", 14)} 1·${H(g.r || tr(st, "retellFallback", "Recontar"))} · 2·</span>${chips}</div></aside>`;
 const doneB = btn(done ? "e2p" : "", `data-eva-action="toggle-done" aria-pressed="${done}"`,
  H((done ? "✓ " : "") + tr(st, done ? "markedDoneBtn" : "markDoneBtn", "Leído")));
 const shrB = btn("", 'data-eva-action="share-enc"', t("shareBtn", "Compartir"));
 const note = st.shareNote ? `<span class="e2t">${t("copiedLink", "Copiado")}</span>` : "";
 const bib = st.onOpenBible ? btn("", `data-eva-open-bible="${H(e.startRef)}"`, t("bibleBtn", "Biblia")) : "";
 const foot = `<div class="e2h e2f1">${nav(st.prevId, arw[0], "‹")}${doneB}`
  + `${nav(st.nextId, arw[1], "›")}</div>`
  + `<div class="e2h e2f2">${printBtn(st)}${shrB}${bib}${note}</div>`;
 const hdr = `<header class="e2h e2rh">${btn("", 'data-eva-action="back-shelf"',
  `${arw[2]} ${t("booksBack", "Manuales")}`)}${selHtml("encounter", encList, e.id, tr(st, "bookLabel", "Evangelio"))}`
  + `${btn("", `data-eva-action="toggle-opts" aria-expanded="${!!st.optsOpen}" `
   + `aria-label="${t("optsAria", "Opciones de lectura")}"`, "Aa")}</header>`;
 const eBody = st.echo?.verses?.length
  ? st.echo.verses.map((v) => `${vn(nf(v.verse))}${H(v.text)}`).join(" ")
  : H(st.echo?.text || "");
 return wrap(st, "reader", `${hdr}<div class="e2h e2aa"${st.optsOpen ? "" : " hidden"}>${paceBar}${ptBar}${digBar}${vehSel}</div>`
  + `<div class="e2h">${ico(e.symbolId, 22)}<strong>${H(rngL(st, e, bkT(st, e.book)))}</strong>${cmp}</div>`
  + `<aside class="e2bx e2e"><strong>${H(st.echo?.label || "")}</strong>`
  + `<p${DROP.test(sc) ? ' class="e2it"' : ""}>${eBody}</p></aside>`
  + `${vv}${tip}${foot}`, pt >= 13 ? " e2lg" : "");
}
