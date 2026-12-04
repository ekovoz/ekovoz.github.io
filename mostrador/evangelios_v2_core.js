// Pure L0 kernel for Evangelios V2 (0 DOM, 0 cultural_glosses, 0 se_bridge_core).
import { canonicalOrdinalOf } from "./canonical_versification.js";

const EVA_V2_BOOKS = Object.freeze(["MRK", "MAT", "LUK", "JHN"]);
export const EVA_BOOK_EMBLEMS = Object.freeze({ MRK: "sym-boat-net", MAT: "sym-mount-wheat", LUK: "sym-lamp-road", JHN: "sym-water-vine" });

const chRow = (chs, ch) => (Array.isArray(chs?.[ch - 1]) ? chs[ch - 1] : Array.isArray(chs?.[String(ch)]) ? chs[String(ch)] : null);
const vTxt = (it) => String(typeof it === "string" ? it : it?.[2] ?? it?.text ?? "").trim();
const up = (s, d = "") => String(s || d).toUpperCase(), trim = (s) => String(s || "").trim();

function parseOsisCoord(ref = "") {
  const m = trim(ref).match(/^([1-3]?[A-Z]{2,3})\.(\d+)\.(\d+)$/i);
  return m ? { book: up(m[1]), chapter: +m[2] || 1, verse: +m[3] || 1 } : null;
}

export function parseOsisRange(raw = "") {
  const [a, b] = trim(raw).split("-"), s = parseOsisCoord(a);
  return s ? { book: s.book, start: s, end: (b && parseOsisCoord(b)) || s } : null;
}

export function extractRangeVerses(rangeStr, chs) {
  const r = parseOsisRange(rangeStr);
  if (!r || !chs) return "";
  const out = [];
  for (let ch = r.start.chapter; ch <= r.end.chapter; ch += 1) { const row = chRow(chs, ch); if (!row) continue; for (let v = ch === r.start.chapter ? Math.max(1, r.start.verse) : 1; v <= (ch === r.end.chapter ? Math.min(row.length, r.end.verse) : row.length); v += 1) { const t = vTxt(row[v - 1]); if (t) out.push(t); } }
  return out.join(" ");
}

export function expandPlanEncounter(r = {}) {
  const s = parseOsisCoord(r.s) || { book: up(r.b, "MRK"), chapter: 1, verse: 1 }, e = parseOsisCoord(r.e) || s;
  return {
    id: String(r.id || ""), book: up(r.b, s.book), encounterInBook: +r.n || 1, station: +r.st || 1,
    annualWeek: +r.w || 1, annualPrimary: r.ap !== false, startRef: String(r.s || ""), endRef: String(r.e || ""),
    start: s, end: e, verseCount: +r.vc || 1, symbolId: String(r.sym || "sym-lamp-road"),
    anchorRef: String(r.anc || r.s || ""), otRef: String(r.ot || ""), synRef: String(r.syn || ""),
    ntRef: String(r.nt || ""), locRef: String(r.loc || ""),
  };
}

export function resolveEncounterVersesTolerant(enc, chs = null, _vt = "eng") {
  if (Array.isArray(enc?.mergedSources) && enc.mergedSources.length > 1) {
    const verses = enc.mergedSources.flatMap((sub) => resolveEncounterVersesTolerant(sub, chs, _vt).verses);
    const ratio = Math.min(1, verses.length / Math.max(1, +enc?.verseCount || 1));
    return { verses, coverageRatio: ratio, isPortion: ratio < 0.85 };
  }
  const s = enc?.start || parseOsisCoord(enc?.startRef), e = enc?.end || parseOsisCoord(enc?.endRef) || s;
  if (!s || !chs) return { verses: [], coverageRatio: 0, isPortion: true };
  const minO = canonicalOrdinalOf(s.book, s.chapter, s.verse), maxO = canonicalOrdinalOf(e.book, e.chapter, e.verse), verses = [];
  for (let ch = s.chapter; ch <= e.chapter; ch += 1) {
    const row = chRow(chs, ch); if (!row) continue;
    for (let v = ch === s.chapter ? Math.max(1, s.verse) : 1; v <= (ch === e.chapter ? Math.min(row.length, e.verse) : row.length); v += 1) {
      const ord = canonicalOrdinalOf(s.book, ch, v), text = (!minO || !maxO || (ord >= minO - 2 && ord <= maxO + 2)) ? vTxt(row[v - 1]) : "";
      if (text) verses.push({ chapter: ch, verse: v, text, isAnchor: `${s.book}.${ch}.${v}` === enc.anchorRef });
    }
  }
  const ratio = Math.min(1, verses.length / Math.max(1, +enc?.verseCount || 1));
  return { verses, coverageRatio: ratio, isPortion: ratio < 0.85 };
}

export function resolveEchoCascade4Level(enc, { lookupRangeText = null, lookupVehicularRangeText = null, resolveEchoBookTitle = null, guardaLocale = null, anchorText = "" } = {}) {
  const look = (fn, r) => (r && typeof fn === "function" ? trim(fn(r)) : "");
  const fmt = (r, forVeh = false) => (typeof resolveEchoBookTitle === "function" ? resolveEchoBookTitle(r, forVeh) : r);
  for (const [level, ref] of [[1, enc?.otRef], [2, enc?.synRef], [2, enc?.ntRef]]) { const text = look(lookupRangeText, ref); if (text) return { level, label: fmt(ref, false), text }; }
  const vehOt = look(lookupVehicularRangeText, enc?.otRef);
  if (vehOt) return { level: 3, label: fmt(enc?.otRef, true), text: vehOt };
  const loc = look(lookupRangeText, enc?.locRef) || trim(anchorText);
  if (loc) return { level: 4, label: fmt(enc?.locRef || enc?.anchorRef || enc?.startRef || "", false), text: loc };
  return { level: 4, label: fmt(String(enc?.otRef || enc?.synRef || enc?.anchorRef || "Guarda"), false), text: [guardaLocale?.sh, guardaLocale?.q].filter(Boolean).join(" · ") || "Recontar y caminar la Palabra." };
}

export function filterEncountersByPace(encounters = [], pace = "1y", { isPortion = false, presentIds = null } = {}) {
  let list = (Array.isArray(encounters) ? encounters : []).map((e) => (e.start ? e : expandPlanEncounter(e)));
  if (presentIds instanceof Set) list = list.filter((e) => presentIds.has(e.id));
  if (isPortion || String(pace) !== "1y") return list;
  const byWk = new Map();
  for (const e of list) byWk.set(e.annualWeek, [...(byWk.get(e.annualWeek) || []), e]);
  return [...byWk.keys()].sort((a, b) => a - b).map((wk) => {
    const p = byWk.get(wk).slice().sort((a, b) => a.encounterInBook - b.encounterInBook), pri = p.find((x) => x.annualPrimary) || p[0];
    return { ...pri, start: p[0].start, end: p[p.length - 1].end, startRef: p[0].startRef, endRef: p[p.length - 1].endRef, verseCount: p.reduce((a, x) => a + x.verseCount, 0), mergedIds: p.map((x) => x.id), mergedSources: p };
  });
}

export function resolveLangProfileV2(lang = "es", lp = null, sampleText = "") {
  const clean = trim(lang), p = lp?.profiles?.[clean] || lp?.profiles?.[clean.toLowerCase()] || null;
  if (p) return { sc: p.sc || "Latn", rtl: Boolean(p.rtl), marks: p.m || ["★", "?", "→"], br: p.br || (clean === "es" ? "en" : "es"), por: Boolean(p.por), av: p.av || [], bk: p.bk || {} };
  const s = String(sampleText || "");
  const sc = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(s) ? "Arab" : /[\u0590-\u05FF]/.test(s) ? "Hebr" : /[\u1000-\u109F]/.test(s) ? "Mymr" : /[\u0900-\u097F]/.test(s) ? "Deva" : /[\u0E00-\u0E7F]/.test(s) ? "Thai" : "Latn";
  const cm = resolveClosureMarksForScript(sc);
  return { sc, rtl: cm.rtl, marks: cm.icons, br: clean === "es" ? "en" : "es", por: false, av: [], bk: {} };
}

export function resolveBookLabel(bookCode, bn = null, gd = null, lang = "es", lp = null) {
  const bk = up(bookCode, "MRK"), p = lp?.profiles?.[lang];
  if (p?.bk?.[bk] && up(p.bk[bk]) !== bk) return p.bk[bk];
  const hit = (bn?.books || []).find((b) => up(b?.code) === bk)?.name;
  if (hit && up(hit) !== bk) return hit;
  const pos = (gd?.book_order || []).indexOf(bk), row = gd?.book_titles?.[gd?.book_title_aliases?.[lang] || lang] || gd?.book_titles?.[lang];
  if (pos >= 0 && row?.[pos]) return row[pos];
  return lp?.ot_titles?.[lang]?.[bk] || (p?.br && (lp?.profiles?.[p.br]?.bk?.[bk] || lp?.ot_titles?.[p.br]?.[bk])) || bk;
}

export function formatHumanRange(bookLabel, enc, lang = "es", fmt = (n) => String(n)) {
  const s = enc?.start || parseOsisCoord(enc?.startRef), e = enc?.end || parseOsisCoord(enc?.endRef) || s;
  if (!s) return bookLabel;
  const c1 = fmt(s.chapter, lang), v1 = fmt(s.verse, lang), c2 = fmt(e.chapter, lang), v2 = fmt(e.verse, lang);
  return `${bookLabel} ${c1}:${v1}–${s.chapter === e.chapter ? v2 : `${c2}:${v2}`}`;
}

export function resolveClosureMarksForScript(script = "Latn") {
  const sc = String(script || "Latn");
  if (sc === "Arab" || sc === "Aran") return { icons: ["★", "؟", "←"], rtl: true };
  if (sc === "Hebr" || sc === "Syrc" || sc === "Thaa") return { icons: ["★", "?", "←"], rtl: true };
  return { icons: ["★", "?", "→"], rtl: false };
}

export function resolveGuardaForLocale(gd = null, langCode = "es", uiLocale = "es", lp = null, sampleText = "") {
  const prof = resolveLangProfileV2(langCode, lp, sampleText);
  const locs = gd?.locales || {}, al = gd?.locale_aliases || {}, l = trim(langCode), u = trim(uiLocale) || "es";
  const k = [l, al[l], prof.br, u, al[u], "es", "en"].find((x) => x && locs[x]);
  const e = (k && locs[k]) || { sc: "Latn", rtl: false, r: "Recontar", sh: "Brilla", q: "Pregunta", st: "Paso" };
  const sc = prof.sc !== "Latn" || lp?.profiles?.[l] ? prof.sc : e.sc;
  return { ...e, sc, rtl: resolveClosureMarksForScript(sc).rtl, marks: resolveClosureMarksForScript(sc) };
}

export function computeBookletPartsRecommendation({ totalVerses = 900, booklet4n = false, fontPt = 11.5, diglossic = false } = {}) {
  const vpp = fontPt >= 13 ? (diglossic ? 6.5 : 13) : diglossic ? 8.5 : 17;
  const estimatedParts = booklet4n ? Math.max(1, Math.ceil(Math.max(12, Math.ceil((+totalVerses || 600) / vpp) + 6) / 60)) : 1;
  return { estimatedParts, recommendLibro1N: Boolean(booklet4n && estimatedParts > 3) };
}

export function resolveHybridPdfRoute({ lang = "es", bookCode = "MRK", archiveIndex = null, online = true, paper = "a4", fontPt = 11.5, diglossic = false, booklet4n = false } = {}) {
  const entry = archiveIndex?.languages?.[trim(lang) || "es"]?.[up(bookCode, "MRK")] || null;
  const def = paper === "a4" && +fontPt <= 11.5 && !diglossic && !booklet4n;
  return online && def && entry?.archive_pdf_url ? { mode: "fast-path", url: entry.archive_pdf_url, entry } : { mode: "wasm-custom", reason: !online ? "offline" : !def ? "custom-layout" : "no-archive-entry" };
}

export function sanitizeInlineSymbolsSvg(rawSvg = "") {
  const s = trim(rawSvg);
  return s && !/<script|foreignObject|on\w+=/i.test(s) && s.startsWith("<svg") && s.includes("<defs>") && s.includes("</svg>") ? s : "";
}

export function summarizeEvangeliosShelf(encounters = [], evaCaps = null, archiveIndex = null, lang = "es") {
  const list = (Array.isArray(encounters) ? encounters : []).map((e) => (e.start ? e : expandPlanEncounter(e)));
  const avail = new Set(evaCaps?.availableBooks?.length ? evaCaps.availableBooks : EVA_V2_BOOKS);
  const books = EVA_V2_BOOKS.filter((b) => avail.has(b)).map((b) => {
    const items = list.filter((e) => e.book === b), arch = archiveIndex?.languages?.[lang]?.[b] || null;
    return {
      book: b, encounterCount: items.length, firstEncounterId: items[0]?.id || `${b.toLowerCase()}-01`,
      totalVerses: items.reduce((a, e) => a + e.verseCount, 0),
      isPortion: typeof arch?.is_portion === "boolean" ? arch.is_portion : Boolean(evaCaps?.isPortionByBook?.[b]),
      fastPathUrl: arch?.archive_pdf_url || "",
    };
  });
  return { productMode: evaCaps?.productMode || (books.length === 4 ? "full_series" : books.length ? "individual_manuals" : "excluded"), books, totalEncounters: books.reduce((a, b) => a + b.encounterCount, 0) };
}
