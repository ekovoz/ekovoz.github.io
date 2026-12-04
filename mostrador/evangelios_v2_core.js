// Pure L0 kernel for Evangelios V2 (0 DOM, 0 cultural_glosses, 0 se_bridge_core).
import { canonicalOrdinalOf } from "./canonical_versification.js";

const BOOKS = ["MRK", "MAT", "LUK", "JHN"];
export const EVA_BOOK_EMBLEMS = { MRK: "sym-boat-net", MAT: "sym-mount-wheat", LUK: "sym-lamp-road", JHN: "sym-water-vine" };
const vTxt = (it) => String(typeof it === "string" ? it : it?.[2] ?? it?.text ?? "").trim();
const up = (s, d = "") => String(s || d).toUpperCase(), trim = (s) => String(s || "").trim();
const coord = (ref = "") => { const m = trim(ref).match(/^([1-3]?[A-Z]{2,3})\.(\d+)\.(\d+)$/i); return m ? { book: up(m[1]), chapter: +m[2] || 1, verse: +m[3] || 1 } : null; };

export function parseOsisRange(raw = "") {
  const [a, b] = trim(raw).split("-"), s = coord(a);
  return s ? { book: s.book, start: s, end: (b && coord(b)) || s } : null;
}

export function formatHumanRange(bookLabel, enc, lang = "es", fmt = String) {
  const s = enc?.start || coord(enc?.startRef), e = enc?.end || coord(enc?.endRef) || s;
  if (!s) return bookLabel;
  const rng = `${fmt(s.chapter, lang)}:${fmt(s.verse, lang)}${s.chapter === e.chapter && s.verse === e.verse ? "" : `–${s.chapter === e.chapter ? fmt(e.verse, lang) : `${fmt(e.chapter, lang)}:${fmt(e.verse, lang)}`}`}`;
  return bookLabel ? `${bookLabel} ${rng}` : rng;
}

export const formatOsisRangeLabel = (raw = "", res = null, lang = "es", fmt = String) => {
  const r = parseOsisRange(raw);
  return r ? formatHumanRange(res ? res(r.book) : r.book, r, lang, fmt) : trim(raw);
};

function scanRange(chs, s, e, checkOrd = false) {
  const minO = checkOrd ? canonicalOrdinalOf(s.book, s.chapter, s.verse) : 0, maxO = checkOrd ? canonicalOrdinalOf(e.book, e.chapter, e.verse) : 0, out = [];
  for (let ch = s.chapter; ch <= e.chapter; ch += 1) {
    const row = Array.isArray(chs?.[ch - 1]) ? chs[ch - 1] : chs?.[ch];
    if (!row) continue;
    for (let v = ch === s.chapter ? Math.max(1, s.verse) : 1, end = ch === e.chapter ? Math.min(row.length, e.verse) : row.length; v <= end; v += 1) {
      const ord = minO && maxO ? canonicalOrdinalOf(s.book, ch, v) : 0, t = !minO || !maxO || (ord >= minO - 2 && ord <= maxO + 2) ? vTxt(row[v - 1]) : "";
      if (t) out.push({ chapter: ch, verse: v, text: t });
    }
  }
  return out;
}

export const extractRangeVerses = (range, chs) => { const r = parseOsisRange(range); return r && chs ? scanRange(chs, r.start, r.end).map((x) => x.text).join(" ") : ""; };

export function expandPlanEncounter(r = {}) {
  const s = coord(r.s) || { book: up(r.b, "MRK"), chapter: 1, verse: 1 }, e = coord(r.e) || s;
  return { id: r.id || "", book: up(r.b, s.book), encounterInBook: +r.n || 1, station: +r.st || 1, annualWeek: +r.w || 1, annualPrimary: r.ap !== false, startRef: r.s || "", endRef: r.e || "", start: s, end: e, verseCount: +r.vc || 1, symbolId: r.sym || "sym-lamp-road", anchorRef: r.anc || r.s || "", otRef: r.ot || "", synRef: r.syn || "", ntRef: r.nt || "", locRef: r.loc || "" };
}

export function resolveEncounterVersesTolerant(enc, chs = null, vt = "eng") {
  if (enc?.mergedSources?.length > 1) {
    const verses = enc.mergedSources.flatMap((sub) => resolveEncounterVersesTolerant(sub, chs, vt).verses), ratio = Math.min(1, verses.length / Math.max(1, +enc?.verseCount || 1));
    return { verses, coverageRatio: ratio, isPortion: ratio < 0.85 };
  }
  const s = enc?.start || coord(enc?.startRef), e = enc?.end || coord(enc?.endRef) || s;
  if (!s || !chs) return { verses: [], coverageRatio: 0, isPortion: true };
  const verses = scanRange(chs, s, e, true).map((v) => ({ ...v, isAnchor: `${s.book}.${v.chapter}.${v.verse}` === enc.anchorRef })), ratio = Math.min(1, verses.length / Math.max(1, +enc?.verseCount || 1));
  return { verses, coverageRatio: ratio, isPortion: ratio < 0.85 };
}

export function resolveEchoCascade4Level(enc, { lookupRangeText: lr, lookupVehicularRangeText: lv, resolveEchoBookTitle: rt, guardaLocale: gd, anchorText = "" } = {}) {
  const look = (fn, r) => (r && fn ? trim(fn(r)) : ""), fmt = (r, v = false) => (rt ? rt(r, v) : r);
  for (const [lvl, ref] of [[1, enc?.otRef], [2, enc?.ntRef], [2, enc?.synRef]]) { const t = look(lr, ref); if (t) return { level: lvl, label: fmt(ref), text: t }; }
  const veh = look(lv, enc?.otRef), loc = !veh && (look(lr, enc?.locRef) || trim(anchorText));
  if (veh) return { level: 3, label: fmt(enc?.otRef, true), text: veh };
  if (loc) return { level: 4, label: fmt(enc?.locRef || enc?.anchorRef || enc?.startRef || ""), text: loc };
  return { level: 4, label: fmt(String(enc?.otRef || enc?.synRef || enc?.anchorRef || "Guarda")), text: [gd?.sh, gd?.q].filter(Boolean).join(" · ") || "Recontar y caminar la Palabra." };
}

export function filterEncountersByPace(encs = [], pace = "1y", { isPortion = false, presentIds = null } = {}) {
  let list = (encs || []).map((e) => (e.start ? e : expandPlanEncounter(e)));
  if (presentIds instanceof Set) list = list.filter((e) => presentIds.has(e.id));
  if (isPortion || String(pace) !== "1y") return list;
  const byWk = new Map();
  for (const e of list) byWk.set(e.annualWeek, [...(byWk.get(e.annualWeek) || []), e]);
  return [...byWk.keys()].sort((a, b) => a - b).map((wk) => {
    const p = byWk.get(wk).sort((a, b) => a.encounterInBook - b.encounterInBook), pri = p.find((x) => x.annualPrimary) || p[0];
    return { ...pri, start: p[0].start, end: p[p.length - 1].end, startRef: p[0].startRef, endRef: p[p.length - 1].endRef, verseCount: p.reduce((a, x) => a + x.verseCount, 0), mergedIds: p.map((x) => x.id), mergedSources: p };
  });
}

export const resolveClosureMarksForScript = (sc = "Latn") =>
  sc === "Arab" || sc === "Aran" ? { icons: ["★", "؟", "←"], rtl: true } : sc === "Hebr" || sc === "Syrc" || sc === "Thaa" ? { icons: ["★", "?", "←"], rtl: true } : { icons: ["★", "?", "→"], rtl: false };

export function decodeShelfProfileTuple(raw, ot = {}) {
  if (!raw) return null;
  const arr = Array.isArray(raw), sc = String((arr ? raw[0] : raw.sc) || "Latn"), cm = resolveClosureMarksForScript(sc);
  if (!arr) return { sc, rtl: !!raw.rtl, m: raw.m || cm.icons, br: raw.br || "en", por: !!raw.por, av: raw.av || [], bk: raw.bk || {}, ot };
  const bk = {};
  BOOKS.forEach((c, i) => { if (raw[5 + i]) bk[c] = raw[5 + i]; });
  return { sc, rtl: !!raw[1], m: cm.icons, br: raw[2] || "en", por: !!raw[3], av: BOOKS.filter((_, i) => raw[4] & (1 << i)), bk, ot };
}

export function resolveLangProfileV2(lang = "es", lp = null, sample = "", otDoc = null) {
  const c = trim(lang), raw = lp?.p?.[c] || lp?.p?.[c.toLowerCase()] || lp?.profiles?.[c] || lp?.profiles?.[c.toLowerCase()], ot = otDoc?.ot?.[c] || lp?.ot_titles?.[c] || {};
  if (raw) { const d = decodeShelfProfileTuple(raw, ot); return { ...d, marks: d.m }; }
  const s = String(sample || ""), sc = /[\u0600-\u06FF]/.test(s) ? "Arab" : /[\u0590-\u05FF]/.test(s) ? "Hebr" : /[\u1000-\u109F]/.test(s) ? "Mymr" : /[\u0900-\u097F]/.test(s) ? "Deva" : /[\u0E00-\u0E7F]/.test(s) ? "Thai" : "Latn", cm = resolveClosureMarksForScript(sc);
  return { sc, rtl: cm.rtl, marks: cm.icons, br: c === "es" ? "en" : "es", por: false, av: [], bk: {}, ot };
}

export function resolveBookLabel(bookCode, bn = null, gd = null, lang = "es", lp = null, otDoc = null) {
  const bk = up(bookCode, "MRK"), prof = lp ? resolveLangProfileV2(lang, lp, "", otDoc) : null, otMap = (l) => otDoc?.ot?.[l]?.[bk] || lp?.ot_titles?.[l]?.[bk];
  if (prof?.bk?.[bk] && up(prof.bk[bk]) !== bk) return prof.bk[bk];
  const hit = bn?.books?.find((b) => up(b?.code) === bk)?.name;
  if (hit && up(hit) !== bk) return hit;
  const pos = gd?.book_order?.indexOf(bk) ?? -1, row = gd?.book_titles?.[gd?.book_title_aliases?.[lang] || lang] || gd?.book_titles?.[lang];
  if (pos >= 0 && row?.[pos]) return row[pos];
  return otMap(lang) || (prof?.br && (resolveLangProfileV2(prof.br, lp, "", otDoc)?.bk?.[bk] || otMap(prof.br))) || bk;
}

export function resolveGuardaForLocale(gd = null, lang = "es", uiLocale = "es", lp = null, sample = "") {
  const prof = resolveLangProfileV2(lang, lp, sample), locs = gd?.locales || {}, al = gd?.locale_aliases || {}, l = trim(lang), u = trim(uiLocale) || "es";
  const e = locs[[l, al[l], prof.br, u, al[u], "es", "en"].find((x) => x && locs[x])] || { sc: "Latn", rtl: false, r: "Recontar", sh: "Brilla", q: "Pregunta", st: "Paso" };
  const sc = prof.sc !== "Latn" || lp?.p?.[l] || lp?.profiles?.[l] ? prof.sc : e.sc, marks = resolveClosureMarksForScript(sc);
  return { ...e, sc, rtl: marks.rtl, marks };
}

export function computeBookletPartsRecommendation({ totalVerses = 900, booklet4n = false, fontPt = 11.5, diglossic = false } = {}) {
  const vpp = fontPt >= 13 ? (diglossic ? 6.5 : 13) : diglossic ? 8.5 : 17, est = booklet4n ? Math.max(1, Math.ceil(Math.max(12, Math.ceil((+totalVerses || 600) / vpp) + 6) / 60)) : 1;
  return { estimatedParts: est, recommendLibro1N: !!(booklet4n && est > 3) };
}

export function resolveHybridPdfRoute({ lang = "es", bookCode = "MRK", archiveIndex = null, online = true, paper = "a4", fontPt = 11.5, diglossic = false, booklet4n = false } = {}) {
  const raw = archiveIndex?.languages?.[trim(lang) || "es"]?.[up(bookCode, "MRK")] || null, entry = raw && Number(raw.engine_rev || 1) >= 2 ? raw : null, def = paper === "a4" && +fontPt <= 11.5 && !diglossic && !booklet4n;
  return online && def && entry?.archive_pdf_url ? { mode: "fast-path", url: entry.archive_pdf_url, entry } : { mode: "wasm-custom", reason: !online ? "offline" : !def ? "custom-layout" : raw ? "engine-rev-outdated" : "no-archive-entry" };
}

export const sanitizeInlineSymbolsSvg = (raw = "") => { const s = trim(raw); return s && !/<script|foreignObject|on\w+=/i.test(s) && s.startsWith("<svg") && s.includes("<defs>") && s.includes("</svg>") ? s : ""; };

export function summarizeEvangeliosShelf(encs = [], evaCaps = null, archiveIndex = null, lang = "es", lp = null) {
  const list = (encs || []).map((e) => (e.start ? e : expandPlanEncounter(e))), prof = lp ? resolveLangProfileV2(lang, lp) : null;
  const avail = new Set(evaCaps?.availableBooks !== undefined ? evaCaps.availableBooks : (prof ? prof.av : BOOKS));
  const books = BOOKS.filter((b) => avail.has(b)).map((b) => {
    const items = list.filter((e) => e.book === b), arch = archiveIndex?.languages?.[lang]?.[b] || null, v2 = arch && Number(arch.engine_rev || 1) >= 2;
    return { book: b, encounterCount: items.length, firstEncounterId: items[0]?.id || `${b.toLowerCase()}-01`, totalVerses: items.reduce((a, e) => a + e.verseCount, 0), isPortion: v2 && typeof arch?.is_portion === "boolean" ? arch.is_portion : !!(evaCaps?.isPortionByBook?.[b] ?? prof?.por), fastPathUrl: v2 ? (arch?.archive_pdf_url || "") : "" };
  });
  return { productMode: evaCaps?.productMode || (books.length === 4 ? "full_series" : books.length ? "individual_manuals" : "excluded"), books, totalEncounters: books.reduce((a, b) => a + b.encounterCount, 0) };
}
