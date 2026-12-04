// Pure L0 kernel for Evangelios V2 (0 DOM, 0 cultural_glosses, 0 se_bridge_core).
import { canonicalOrdinalOf } from "./canonical_versification.js";

export const EVA_V2_BOOKS = Object.freeze(["MRK", "MAT", "LUK", "JHN"]);
export const EVA_V2_SVG_NS = "http://www.w3.org/2000/svg";

export function parseOsisCoord(ref = "") {
  const m = String(ref || "").trim().match(/^([1-3]?[A-Z]{2,3})\.(\d+)\.(\d+)$/i);
  if (!m) return null;
  return { book: m[1].toUpperCase(), chapter: Number(m[2]) || 1, verse: Number(m[3]) || 1 };
}

export function expandPlanEncounter(raw = {}) {
  const s = parseOsisCoord(raw.s) || { book: String(raw.b || "MRK").toUpperCase(), chapter: 1, verse: 1 };
  const e = parseOsisCoord(raw.e) || s;
  return {
    id: String(raw.id || ""),
    book: String(raw.b || s.book).toUpperCase(),
    encounterInBook: Number(raw.n) || 1,
    station: Number(raw.st) || 1,
    annualWeek: Number(raw.w) || 1,
    annualPrimary: raw.ap !== false,
    startRef: String(raw.s || ""),
    endRef: String(raw.e || ""),
    start: s,
    end: e,
    verseCount: Number(raw.vc) || 1,
    symbolId: String(raw.sym || "sym-lamp-road"),
    anchorRef: String(raw.anc || raw.s || ""),
    otRef: String(raw.ot || ""),
    synRef: String(raw.syn || ""),
    ntRef: String(raw.nt || ""),
    locRef: String(raw.loc || ""),
  };
}

export function resolveEncounterVersesTolerant(enc, bookChapters = null, _versificationTradition = "eng") {
  const start = enc?.start || parseOsisCoord(enc?.startRef);
  const end = enc?.end || parseOsisCoord(enc?.endRef) || start;
  if (!start || !bookChapters) return { verses: [], coverageRatio: 0, isPortion: true };
  const chMap = bookChapters;
  const minOrd = canonicalOrdinalOf(start.book, start.chapter, start.verse);
  const maxOrd = canonicalOrdinalOf(end.book, end.chapter, end.verse);
  const verses = [];
  for (let ch = start.chapter; ch <= end.chapter; ch += 1) {
    const row = Array.isArray(chMap?.[ch - 1]) ? chMap[ch - 1] : Array.isArray(chMap?.[String(ch)]) ? chMap[String(ch)] : null;
    if (!row) continue;
    const vStart = ch === start.chapter ? Math.max(1, start.verse) : 1;
    const vMax = row.length;
    const vEnd = ch === end.chapter ? Math.min(vMax, end.verse) : vMax;
    for (let v = vStart; v <= vEnd; v += 1) {
      const ord = canonicalOrdinalOf(start.book, ch, v);
      if (minOrd && maxOrd && (ord < minOrd - 2 || ord > maxOrd + 2)) continue;
      const item = row[v - 1];
      const text = typeof item === "string" ? item : item?.[2] ?? item?.text ?? "";
      if (String(text).trim()) {
        verses.push({
          chapter: ch,
          verse: v,
          text: String(text).trim(),
          isAnchor: `${start.book}.${ch}.${v}` === enc.anchorRef,
        });
      }
    }
  }
  const expected = Math.max(1, Number(enc?.verseCount) || 1);
  const coverageRatio = Math.min(1, verses.length / expected);
  return { verses, coverageRatio, isPortion: coverageRatio < 0.85 };
}

export function resolveEchoCascade4Level(enc, { lookupRangeText = null, guardaLocale = null, anchorText = "" } = {}) {
  const tryLookup = (rangeStr) => {
    if (!rangeStr || typeof lookupRangeText !== "function") return "";
    return String(lookupRangeText(rangeStr) || "").trim();
  };
  const ot = tryLookup(enc?.otRef);
  if (ot) return { level: 1, label: enc.otRef, text: ot };
  const syn = tryLookup(enc?.synRef);
  if (syn) return { level: 2, label: enc.synRef, text: syn };
  const nt = tryLookup(enc?.ntRef);
  if (nt) return { level: 2, label: enc.ntRef, text: nt };
  const loc = tryLookup(enc?.locRef) || String(anchorText || "").trim();
  if (loc) return { level: 3, label: enc?.locRef || enc?.anchorRef || enc?.startRef || "", text: loc };
  const fallbackLabel = enc?.otRef || enc?.synRef || enc?.anchorRef || "Guarda";
  const reflection = [guardaLocale?.sh, guardaLocale?.q].filter(Boolean).join(" · ") || "Recontar y caminar la Palabra.";
  return { level: 4, label: String(fallbackLabel), text: reflection };
}

export function filterEncountersByPace(encounters = [], pace = "1y") {
  const list = (Array.isArray(encounters) ? encounters : []).map((e) => (e.start ? e : expandPlanEncounter(e)));
  if (String(pace) !== "1y") return list;
  const byWeek = new Map();
  for (const enc of list) {
    const cur = byWeek.get(enc.annualWeek) || [];
    cur.push(enc);
    byWeek.set(enc.annualWeek, cur);
  }
  const out = [];
  for (const wk of [...byWeek.keys()].sort((a, b) => a - b)) {
    const pair = byWeek.get(wk);
    const primary = pair.find((x) => x.annualPrimary) || pair[0];
    const mate = pair.find((x) => x !== primary);
    out.push({ ...primary, companionId: mate?.id || "", companionRef: mate?.startRef || "" });
  }
  return out;
}

export function resolveClosureMarksForScript(script = "Latn") {
  const sc = String(script || "Latn");
  if (sc === "Arab" || sc === "Aran") return { icons: ["★", "؟", "←"], rtl: true };
  if (sc === "Hebr" || sc === "Syrc" || sc === "Thaa") return { icons: ["★", "?", "←"], rtl: true };
  return { icons: ["★", "?", "→"], rtl: false };
}

export function resolveGuardaForLocale(guardaDoc = null, langCode = "es", uiLocale = "es") {
  const locs = guardaDoc?.locales || {};
  const aliases = guardaDoc?.locale_aliases || {};
  const normLang = String(langCode || "").trim();
  const normUi = String(uiLocale || "es").trim();
  const pickKey = [normLang, aliases[normLang], normUi, aliases[normUi], "es", "en"].find((k) => k && locs[k]);
  const entry = (pickKey && locs[pickKey]) || { sc: "Latn", rtl: false, r: "Recontar", sh: "Brilla", q: "Pregunta", st: "Paso" };
  return { ...entry, marks: resolveClosureMarksForScript(entry.sc) };
}

export function computeBookletPartsRecommendation({ totalVerses = 900, booklet4n = false, fontPt = 11.5, diglossic = false } = {}) {
  const versesPerPage = fontPt >= 13 ? (diglossic ? 6.5 : 13) : diglossic ? 8.5 : 17;
  const estLogicalPages = Math.max(12, Math.ceil((Number(totalVerses) || 600) / versesPerPage) + 6);
  const estimatedParts = booklet4n ? Math.max(1, Math.ceil(estLogicalPages / 60)) : 1;
  return {
    estimatedParts,
    recommendLibro1N: Boolean(booklet4n && estimatedParts > 3),
  };
}

export function resolveHybridPdfRoute({
  lang = "es",
  bookCode = "MRK",
  archiveIndex = null,
  online = true,
  paper = "a4",
  fontPt = 11.5,
  diglossic = false,
  booklet4n = false,
} = {}) {
  const bk = String(bookCode || "MRK").toUpperCase();
  const lg = String(lang || "es").trim();
  const entry = archiveIndex?.items?.[lg]?.manuals?.[bk] || null;
  const isDefaultPrint = paper === "a4" && Number(fontPt) <= 11.5 && !diglossic && !booklet4n;
  if (online && isDefaultPrint && entry?.archive_pdf_url) {
    return { mode: "fast-path", url: entry.archive_pdf_url, entry };
  }
  return { mode: "wasm-custom", reason: !online ? "offline" : !isDefaultPrint ? "custom-layout" : "no-archive-entry" };
}

export function sanitizeInlineSymbolsSvg(rawSvg = "") {
  const s = String(rawSvg || "").trim();
  if (!s || /<script|foreignObject|on\w+=/i.test(s)) return "";
  if (s.startsWith("<svg") && s.includes("<defs>") && s.includes("</svg>")) return s;
  return "";
}

export function summarizeEvangeliosShelf(encounters = [], evaCaps = null, archiveIndex = null, lang = "es") {
  const list = (Array.isArray(encounters) ? encounters : []).map((e) => (e.start ? e : expandPlanEncounter(e)));
  const avail = new Set(Array.isArray(evaCaps?.availableBooks) && evaCaps.availableBooks.length > 0 ? evaCaps.availableBooks : EVA_V2_BOOKS);
  const books = EVA_V2_BOOKS.filter((b) => avail.has(b)).map((b) => {
    const items = list.filter((e) => e.book === b);
    const totalVerses = items.reduce((acc, e) => acc + e.verseCount, 0);
    return {
      book: b,
      encounterCount: items.length,
      firstEncounterId: items[0]?.id || `${b.toLowerCase()}-01`,
      totalVerses,
      isPortion: Boolean(evaCaps?.isPortionByBook?.[b]),
      fastPathUrl: archiveIndex?.items?.[lang]?.manuals?.[b]?.archive_pdf_url || "",
    };
  });
  const productMode = evaCaps?.productMode || (books.length === 4 ? "full_series" : books.length > 0 ? "individual_manuals" : "excluded");
  return { productMode, books, totalEncounters: books.reduce((a, b) => a + b.encounterCount, 0) };
}
