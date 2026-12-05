import { canonicalOrdinalOf } from "./canonical_versification.js";
import { detectScriptUax24Js } from "./uax24_script_core.js";

const BKS = ["MRK", "MAT", "LUK", "JHN"];
export const EVA_BOOK_EMBLEMS = { MRK: "sym-boat-net", MAT: "sym-mount-wheat", LUK: "sym-lamp-road", JHN: "sym-water-vine" };
const ST_D = {
 "PSA.30.1-PSA.30.5": "PSA.30.2-PSA.30.6", "PSA.22.1-PSA.22.8": "PSA.22.2-PSA.22.9",
 "PSA.41.7-PSA.41.10": "PSA.41.8-PSA.41.11", "PSA.22.14-PSA.22.18": "PSA.22.15-PSA.22.19",
 "MIC.5.2-MIC.5.4": "MIC.5.1-MIC.5.3", "PSA.89.8-PSA.89.11": "PSA.89.9-PSA.89.12",
 "EXO.8.18-EXO.8.19": "EXO.8.14-EXO.8.15", "PSA.51.15-PSA.51.17": "PSA.51.17-PSA.51.19",
 "JOL.2.28-JOL.2.32": "JOL.3.1-JOL.3.5", "PSA.42.5-PSA.42.8": "PSA.42.6-PSA.42.9",
 "PSA.41.7-PSA.41.9": "PSA.41.8-PSA.41.10", "PSA.80.8-PSA.80.15": "PSA.80.9-PSA.80.16",
};
export { ST_D as EVA_OT_ENG_TO_ORG_DELTAS };

const trim = (s) => String(s || "").trim(), up = (s, d = "") => String(s || d).toUpperCase();
const vTxt = (it) => trim(typeof it === "string" ? it : it?.[2] ?? it?.text);
const coord = (r = "") => {
 const m = trim(r).match(/^([1-3]?[A-Z]{2,3})\.(\d+)\.(\d+)$/i);
 return m ? { book: up(m[1]), chapter: +m[2] || 1, verse: +m[3] || 1 } : null;
};

export const parseOsisRange = (raw = "") => {
 const [a, b] = trim(raw).split("-"), s = coord(a);
 return s ? { book: s.book, start: s, end: (b && coord(b)) || s } : null;
};

export function formatHumanRange(lbl, enc, lang = "es", fmt = String) {
 const s = enc?.start || coord(enc?.startRef), e = enc?.end || coord(enc?.endRef) || s;
 if (!s) return lbl;
 const sc = s.chapter === e.chapter, sv = sc && s.verse === e.verse, fn = (n) => fmt(n, lang);
 const tl = sv ? "" : `–${sc ? fn(e.verse) : `${fn(e.chapter)}:${fn(e.verse)}`}`, rng = `${fn(s.chapter)}:${fn(s.verse)}${tl}`;
 return lbl ? `${lbl} ${rng}` : rng;
}

export const formatOsisRangeLabel = (raw = "", res = null, lang = "es", fmt = String) => {
 const r = parseOsisRange(raw);
 return r ? formatHumanRange(res ? res(r.book) : r.book, r, lang, fmt) : trim(raw);
};

function scanRange(chs, s, e, chk = false) {
 const ord = (c, v) => (chk ? canonicalOrdinalOf(s.book, c, v) : 0);
 const minO = ord(s.chapter, s.verse), maxO = ord(e.chapter, e.verse), out = [];
 for (let ch = s.chapter; ch <= e.chapter; ch += 1) {
  const row = Array.isArray(chs?.[ch - 1]) ? chs[ch - 1] : chs?.[ch];
  if (!row) continue;
  const v1 = ch === s.chapter ? Math.max(1, s.verse) : 1;
  const v2 = ch === e.chapter ? Math.min(row.length, e.verse) : row.length;
  for (let v = v1; v <= v2; v += 1) {
   const o = minO && maxO ? ord(ch, v) : 0;
   const t = !minO || !maxO || (o >= minO - 2 && o <= maxO + 2) ? vTxt(row[v - 1]) : "";
   if (t) out.push({ chapter: ch, verse: v, text: t });
  }
 }
 return out;
}

export const extractRangeVerseItems = (r, c) => { const p = parseOsisRange(r); return p && c ? scanRange(c, p.start, p.end) : []; };

export function expandPlanEncounter(raw = {}) {
  const startCoord = coord(raw.s) || { book: up(raw.b, "MRK"), chapter: 1, verse: 1 };
  const endCoord = coord(raw.e) || startCoord;
  return {
    id: raw.id || "",
    book: up(raw.b, startCoord.book),
    encounterInBook: +raw.n || 1,
    station: +raw.st || 1,
    annualWeek: +raw.w || 1,
    annualPrimary: (raw.annualPrimary ?? raw.ap) === true,
    startRef: raw.s || "",
    endRef: raw.e || "",
    start: startCoord,
    end: endCoord,
    verseCount: +raw.vc || 1,
    symbolId: raw.sym || "sym-lamp-road",
    anchorRef: raw.anc || raw.s || "",
    otRef: raw.ot || "",
    synRef: raw.syn || "",
    ntRef: raw.nt || "",
    locRef: raw.loc || "",
  };
}

export function resolveEncounterVersesTolerant(enc, chs = null, _skipFallback = false) {
  let verses = [];
  if (enc?.mergedSources?.length > 1) {
    const primaryAnchorRef = enc.anchorRef || enc.mergedSources[0]?.anchorRef || "";
    verses = enc.mergedSources.flatMap((sub) =>
      resolveEncounterVersesTolerant({ ...sub, anchorRef: primaryAnchorRef }, chs, true).verses,
    );
  } else {
    const s = enc?.start || coord(enc?.startRef), e = enc?.end || coord(enc?.endRef) || s;
    if (!s || !chs) return { verses: [], coverageRatio: 0, isPortion: true };
    verses = scanRange(chs, s, e, true).map((v) => ({
      ...v,
      isAnchor: `${s.book}.${v.chapter}.${v.verse}` === enc.anchorRef,
    }));
  }
  if (!_skipFallback && verses.length > 0 && !verses.some((v) => v.isAnchor)) {
    verses[0].isAnchor = true;
  }
  const ratio = Math.min(1, verses.length / Math.max(1, +enc?.verseCount || 1));
  return { verses, coverageRatio: ratio, isPortion: ratio < 0.85 };
}

export function resolveEchoCascade4Level(
 enc,
 { lookupRangeText: lr, lookupVehicularRangeText: lv, resolveEchoBookTitle: rt, guardaLocale: gd, anchorText = "" } = {},
) {
 const fmt = (r, v = false) => (rt ? rt(r, v) : r);
 const hit = (w) => Array.isArray(w) && w.length ? { text: w.map((x) => x.text).join(" "), verses: w }
  : (w = trim(typeof w === "string" ? w : "")) ? { text: w } : null;
 const look = (fn, r) => { const c = r && fn ? trim(r) : ""; return (c && hit(fn(c))) || (ST_D[c] ? hit(fn(ST_D[c])) : null); };
 for (const [lvl, fn, r, v] of [[1, lr, enc?.otRef], [2, lr, enc?.ntRef], [2, lr, enc?.synRef], [3, lv, enc?.otRef, true]]) {
  const h = look(fn, r);
  if (h) return { level: lvl, label: fmt(r, v), ...h };
 }
 const loc = look(lr, enc?.locRef), txt = loc?.text || trim(anchorText);
 const fRef = txt ? enc?.locRef || enc?.anchorRef || enc?.startRef || "" : String(enc?.otRef || enc?.synRef || enc?.anchorRef || "Guarda");
 return {
  level: 4, label: fmt(fRef), text: txt || [gd?.sh, gd?.q].filter(Boolean).join(" · ") || "Recontar.",
  ...(loc?.verses ? { verses: loc.verses } : {}),
 };
}

export function assignChronologicalPairSubs(encs = []) {
 const seen = new Map();
 return (encs || []).map((e) => {
  if (e?.mergedSources?.length > 1) return { ...e, pairSub: "1+2" };
  const n = (seen.get(e.annualWeek) || 0) + 1;
  seen.set(e.annualWeek, n);
  return { ...e, pairSub: n >= 2 ? 2 : 1 };
 });
}

export function filterEncountersByPace(encs = [], pace = "1y", { isPortion = false, presentIds = null } = {}) {
 let list = (encs || []).map((e) => (e.start ? e : expandPlanEncounter(e)));
 if (presentIds instanceof Set) list = list.filter((e) => presentIds.has(e.id));
 if (isPortion || String(pace) !== "1y") return assignChronologicalPairSubs(list);
 const byWk = new Map();
 for (const e of list) { const w = byWk.get(e.annualWeek) || []; w.push(e); byWk.set(e.annualWeek, w); }
 return [...byWk.keys()].sort((a, b) => a - b).map((wk) => {
  const p = byWk.get(wk).sort((a, b) => a.encounterInBook - b.encounterInBook);
  const pri = p.find((x) => x.annualPrimary) || p[0], a = p[0], b = p.at(-1);
  return {
   ...pri, pairSub: p.length > 1 ? "1+2" : 1, start: a.start, end: b.end, startRef: a.startRef,
   endRef: b.endRef, verseCount: p.reduce((s, x) => s + x.verseCount, 0), mergedIds: p.map((x) => x.id), mergedSources: p,
  };
 });
}

export const resolveClosureMarksForScript = (sc = "Latn") =>
 sc === "Arab" || sc === "Aran" ? { icons: ["★", "؟", "←"], rtl: true }
  : sc === "Hebr" || sc === "Syrc" || sc === "Thaa" ? { icons: ["★", "?", "←"], rtl: true }
  : { icons: ["★", "?", "→"], rtl: false };

export function decodeShelfProfileTuple(raw, ot = {}) {
 if (!Array.isArray(raw)) return null;
 const sc = String(raw[0] || "Latn"), cm = resolveClosureMarksForScript(sc), pm = +raw[3] || 0;
 const bk = Object.fromEntries(BKS.map((k, i) => [k, raw[5 + i]]).filter(([, v]) => v));
 return { sc, rtl: !!raw[1], marks: cm.icons, br: raw[2] || "en", por: pm !== 0, porMask: pm,
  av: BKS.filter((_, i) => raw[4] & (1 << i)), bk, ot };
}

const pMap = (lp) => lp?.p || {};
export function resolveLangProfileV2(lang = "es", lp = null, sample = "", otDoc = null) {
  const code = trim(lang), pm = pMap(lp), raw = pm[code] || pm[code.toLowerCase()], ot = otDoc?.ot?.[code] || {};
  const sampleText = trim(sample);
  if (raw) {
    const decoded = decodeShelfProfileTuple(raw, ot);
    if (sampleText) {
      const detectedScript = detectScriptUax24Js(sampleText);
      const closure = resolveClosureMarksForScript(detectedScript);
      return { ...decoded, sc: detectedScript, rtl: closure.rtl, marks: closure.icons };
    }
    return decoded;
  }
  const sc = sampleText ? detectScriptUax24Js(sampleText) : "Latn", cm = resolveClosureMarksForScript(sc);
  return { sc, rtl: cm.rtl, marks: cm.icons, br: code === "es" ? "en" : "es", por: false, porMask: 0, av: [], bk: {}, ot };
}

export function resolveBookLabel(bookCode, bn = null, gd = null, lang = "es", lp = null, otDoc = null) {
  const bk = up(bookCode, "MRK"), ok = (s) => s && up(s) !== bk;
  const prof = lp?.p ? resolveLangProfileV2(lang, lp, "", otDoc) : lp?.bk ? lp : null;
  const brP = prof?.br && lp?.p ? resolveLangProfileV2(prof.br, lp, "", otDoc) : null;
  const hit = bn?.books?.find((b) => up(b?.code) === bk)?.name;
  const gTab = gd?.book_titles ? gd : null;
  const pos = gTab?.book_order?.indexOf(bk) ?? -1;
  const row = gTab?.book_titles?.[gTab?.book_title_aliases?.[lang] || lang] || gTab?.book_titles?.[lang];
  const ot = prof?.ot?.[bk] || otDoc?.ot?.[lang]?.[bk];
  return [prof?.bk?.[bk], hit, pos >= 0 && row?.[pos], ot, brP?.bk?.[bk], brP?.ot?.[bk]].find(ok) || bk;
}

export function resolveGuardaForLocale(gd = null, lang = "es", uiLocale = "es", lp = null, sample = "", vehOvr = "") {
 const prof = resolveLangProfileV2(lang, lp, sample), locs = gd?.locales || {}, al = gd?.locale_aliases || {};
 const l = trim(lang), u = trim(uiLocale) || "es";
 const e = locs[[l, al[l], prof.br, u, al[u], "es", "en"].find((x) => x && locs[x])]
  || { sc: "Latn", r: "Recontar", sh: "Brilla", q: "Pregunta", st: "Paso" };
 const sc = prof.sc !== "Latn" || pMap(lp)[l] ? prof.sc : e.sc;
 const marks = resolveClosureMarksForScript(sc), vehSc = lp ? resolveLangProfileV2(trim(vehOvr || prof.br || "en"), lp).sc : "Latn";
 return { ...e, sc, rtl: marks.rtl, textRtl: !!e.rtl, marks, vehSc };
}

export function computeBookletPartsRecommendation({ totalVerses: tv = 900, booklet4n = false, fontPt = 11.5, diglossic = false } = {}) {
 const v = fontPt >= 13 ? 13 : 17, vpp = diglossic ? v / 2 : v, c = Math.ceil;
 const est = booklet4n ? Math.max(1, c(Math.max(12, c((+tv || 600) / vpp) + 6) / 60)) : 1;
 return { estimatedParts: est, recommendLibro1N: !!(booklet4n && est > 3) };
}

export function resolveHybridPdfRoute({
 lang = "es", bookCode = "MRK", archiveIndex = null, online = true, paper = "a4", fontPt = 11.5, diglossic = false, booklet4n = false,
} = {}) {
 const raw = archiveIndex?.languages?.[trim(lang) || "es"]?.[up(bookCode, "MRK")] || null;
 const entry = raw && Number(raw.engine_rev || 1) >= 2 ? raw : null;
 const def = paper === "a4" && +fontPt <= 11.5 && !diglossic && !booklet4n;
 return online && def && entry?.archive_pdf_url ? { mode: "fast-path", url: entry.archive_pdf_url, entry } : { mode: "wasm-custom" };
}

export const sanitizeInlineSymbolsSvg = (raw = "") => {
 const s = trim(raw);
 return s && !/<script|foreignObject|on\w+=/i.test(s) && s.startsWith("<svg") && s.includes("<defs>") && s.includes("</svg>") ? s : "";
};

export const trEva = (s, k, d, d2) => {
 const p = `evangelios.${k}`, v = s?.t?.(p, "");
 return v && v !== p ? v : d2 ?? d;
};

export const resolveEvangeliosRehydrateTarget = (s = {}) => {
 const w = trim(s.evangeliosWeekId);
 return [trim(s.evangeliosQuarter) || "T1", trim(s.evangeliosEncounterId) || (w !== "work" ? w : "")];
};

export function summarizeEvangeliosShelf(encs = [], evaCaps = null, archiveIndex = null, lang = "es", lp = null) {
 const list = (encs || []).map((e) => (e.start ? e : expandPlanEncounter(e))), prof = lp ? resolveLangProfileV2(lang, lp) : null;
 const avail = new Set(evaCaps?.availableBooks ?? (prof ? prof.av : BKS));
 const books = BKS.filter((b) => avail.has(b)).map((b) => {
  const items = list.filter((e) => e.book === b), arch = archiveIndex?.languages?.[lang]?.[b], v2 = +arch?.engine_rev >= 2;
  const pc = lp?.pc?.[lang]?.[b], porLp = lp?.cols?.[3] === "pm" ? (prof?.porMask || 0) & (1 << BKS.indexOf(b)) : prof?.por;
  const isPortion = Boolean((v2 ? arch?.is_portion : null) ?? evaCaps?.isPortionByBook?.[b] ?? porLp);
  return {
   book: b, encounterCount: pc ? pc[1] : items.length, firstEncounterId: items[0]?.id || `${b.toLowerCase()}-01`,
   totalVerses: items.reduce((a, e) => a + e.verseCount, 0), isPortion, portionPct: pc ? pc[0] : (isPortion ? 0 : 100),
   fastPathUrl: v2 ? (arch?.archive_pdf_url || "") : "",
  };
 });
 return {
  productMode: evaCaps?.productMode || (books.length === 4 ? "full_series" : books.length ? "individual_manuals" : "excluded"),
  books, totalEncounters: books.reduce((a, b) => a + b.encounterCount, 0),
 };
}
