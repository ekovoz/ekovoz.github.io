// ============================================================================
// web/mostrador/language_capability_core.js — Núcleo L0 Puro de Capacidad (D2-LC..D6-LC)
// Sin dependencias DOM ni Node fs. Fuente única en memoria derivada de manifiestos reales.
// ============================================================================

import { CORE_WEB_BOOK_NAMES_LANGS } from "./pack_route_resolver.js";

export const SUPPORTED_I18N_LOCALES = Object.freeze(new Set([
  "ar", "bn", "bn-BD", "bn-IN", "en", "es", "fa", "fr", "hau", "hi", "id",
  "it", "ja", "ko", "lao", "mya", "npi", "pt", "ru", "sw", "tr", "ur", "vie", "zh-Hans",
]));

const SUPPORTED_FELICES_LOCALES = new Set([
  "ar", "bn", "bn-BD", "bn-IN", "en", "es", "fa", "fr", "hi", "id",
  "it", "ja", "ko", "pt", "ru", "tr", "ur", "zh-Hans",
]);

const SEED_HOSTED_ISO_SET = new Set([
  "es", "spa", "es-1909", "en", "eng", "pt", "por", "fr", "fra", "de", "deu",
  "it", "ita", "he", "heb", "hbo", "grc", "ell", "ar", "arb", "fa", "fas", "pes",
  "ur", "urd", "hi", "hin", "bn", "ben", "bn-bd", "bn-in", "id", "ind", "sw", "swh",
  "tr", "tur", "ru", "rus", "zh-hans", "zh", "cmn", "zho", "ja", "jpn", "ko", "kor",
  "stp", "arp", "bre", "cha", "hau", "lao", "mya", "npi", "vie",
]);

const HORN_OF_AFRICA_EN_ISOS = new Set(["amh", "tir", "orm", "som"]);

/**
 * Resuelve un código solicitado contra un conjunto finito de activos disponibles
 * (patrón `locale-matcher`) antes de emitir peticiones HTTP.
 */
export function pickSupportedAssetLocale(requestedLocale, supportedSet = SUPPORTED_I18N_LOCALES) {
  const raw = String(requestedLocale || "").trim();
  if (!raw || !supportedSet || typeof supportedSet.has !== "function") return null;
  if (supportedSet.has(raw)) return raw;
  const lower = raw.toLowerCase();
  for (const cand of supportedSet) {
    if (String(cand).toLowerCase() === lower) return cand;
  }
  const base = lower.includes("-") ? lower.split("-")[0] : "";
  if (base) {
    for (const cand of supportedSet) {
      if (String(cand).toLowerCase() === base) return cand;
    }
  }
  return null;
}

/**
 * Cargador single-flight determinista (patrón `mustard-mh/node-singleflight`):
 * fusiona llamadas concurrentes por identidad de promesa y evita congelar fallos de red.
 */
export function createSingleFlightLoader(fetcher) {
  const buckets = new WeakMap();
  const fallbackBucket = new Map();

  const getBucket = (scopeKey) => {
    if (scopeKey && (typeof scopeKey === "function" || typeof scopeKey === "object")) {
      let b = buckets.get(scopeKey);
      if (!b) {
        b = new Map();
        buckets.set(scopeKey, b);
      }
      return b;
    }
    return fallbackBucket;
  };

  return async function loadOnce(key = "default", scopeKey = null, ...args) {
    const bucket = getBucket(scopeKey);
    let rec = bucket.get(key);
    if (!rec) {
      rec = { cached: null, hasValue: false, inFlight: null };
      bucket.set(key, rec);
    }
    if (rec.hasValue) return rec.cached;
    if (rec.inFlight) return rec.inFlight;

    const flight = Promise.resolve()
      .then(() => fetcher(key, scopeKey, ...args))
      .then((value) => {
        if (value !== null && value !== undefined) {
          rec.cached = value;
          rec.hasValue = true;
        }
        return value;
      })
      .finally(() => {
        if (rec.inFlight === flight) rec.inFlight = null;
      });

    rec.inFlight = flight;
    return flight;
  };
}

const seBridgeSingleFlight = createSingleFlightLoader(async (url, fetchImpl) => {
  if (typeof fetchImpl !== "function") return null;
  try {
    const res = await fetchImpl(url);
    if (!res || !res.ok) return null;
    const doc = await res.json();
    return doc && typeof doc === "object" && doc.items ? doc : null;
  } catch {
    return null;
  }
});

/**
 * Descarga `data/se_bridge_index.json` una sola vez en vuelo por instancia de `fetch`.
 */
export async function loadSeBridgeIndexSingleFlight(
  fetchImpl = globalThis.fetch,
  url = "data/se_bridge_index.json",
) {
  const doc = await seBridgeSingleFlight(url, typeof fetchImpl === "function" ? fetchImpl : null);
  return doc || { schema: "se-bridge-v1", items: {} };
}

function collectHostedCodesFromSources({ catalog = null, offlinePacksCatalog = null, hydratedPacks = null, availablePackLangs = null } = {}) {
  const set = new Set();
  for (const c of Array.isArray(availablePackLangs) ? availablePackLangs : []) {
    if (c) set.add(String(c).trim().toLowerCase());
  }
  const addPacks = (list) => {
    for (const p of Array.isArray(list) ? list : []) {
      for (const k of [p?.lang, p?.code, p?.iso639_3, p?.slug]) {
        if (k) set.add(String(k).trim().toLowerCase());
      }
    }
  };
  addPacks(hydratedPacks);
  addPacks(offlinePacksCatalog?.packs);
  addPacks(catalog?.languages);
  if (Array.isArray(offlinePacksCatalog?.available_pack_langs)) {
    for (const c of offlinePacksCatalog.available_pack_langs) {
      if (c) set.add(String(c).trim().toLowerCase());
    }
  }
  return set;
}

export function isHostedCorpusLanguage(code, sources = {}) {
  const norm = String(code || "").trim().toLowerCase();
  if (!norm) return false;
  const dynamicSet = collectHostedCodesFromSources(sources || {});
  if (dynamicSet.size > 0) return dynamicSet.has(norm);
  return SEED_HOSTED_ISO_SET.has(norm);
}

export function getHostedCorpusCount(sources = {}, fallbackCount = 263) {
  const packsLen = Array.isArray(sources?.hydratedPacks) && sources.hydratedPacks.length > 0
    ? sources.hydratedPacks.length
    : Array.isArray(sources?.availablePackLangs) && sources.availablePackLangs.length > 0
      ? sources.availablePackLangs.length
      : Array.isArray(sources?.offlinePacksCatalog?.packs) && sources.offlinePacksCatalog.packs.length > 0
        ? sources.offlinePacksCatalog.packs.length
        : Array.isArray(sources?.catalog?.languages) && sources.catalog.languages.length > 0
          ? sources.catalog.languages.length
          : 0;
  return packsLen > 0 ? packsLen : fallbackCount;
}

export function resolveHornOfAfricaOrRegionalBridge(isoKey, ssotEntry = null) {
  const clean = String(isoKey || "").trim().toLowerCase();
  if (HORN_OF_AFRICA_EN_ISOS.has(clean)) {
    return { code: "en", label: "English 21st Century (Contemporary Bridge)" };
  }
  const ssotMacro = Number(ssotEntry?.macro_region_id || 0);
  if (ssotMacro >= 1 && ssotMacro <= 15) {
    return { macroRegionId: ssotMacro };
  }
  return null;
}

const localeAssetInFlight = new WeakMap();

async function fetchSupportedLocaleOnce(cache, key, assetPath, fetchImpl) {
  if (!key || !cache || cache.has(key)) return;
  let pending = localeAssetInFlight.get(cache);
  if (!pending) {
    pending = new Map();
    localeAssetInFlight.set(cache, pending);
  }
  if (pending.has(key)) {
    await pending.get(key);
    return;
  }
  const job = (async () => {
    try {
      const res = await fetchImpl(assetPath);
      if (res?.ok) cache.set(key, await res.json());
    } catch { /* Non-fatal; never cache failure */ } finally {
      if (pending.get(key) === job) pending.delete(key);
    }
  })();
  pending.set(key, job);
  await job;
}

export async function ensureSupportedLocaleAssetsLoaded({
  loc = "",
  uiCache = null,
  felicesCache = null,
  fetchImpl = typeof fetch === "function" ? fetch : null,
} = {}) {
  if (typeof fetchImpl !== "function") return;
  const raw = String(loc || "").trim();
  const base = raw.includes("-") ? raw.split("-")[0] : "";
  const tasks = [];
  for (const cand of new Set(["en", raw, base])) {
    if (!cand) continue;
    const uiKey = pickSupportedAssetLocale(cand, SUPPORTED_I18N_LOCALES);
    if (uiKey && uiCache) tasks.push(fetchSupportedLocaleOnce(uiCache, uiKey, `i18n/${uiKey}.json`, fetchImpl));
    const felKey = pickSupportedAssetLocale(cand, SUPPORTED_FELICES_LOCALES);
    if (felKey && felicesCache) tasks.push(fetchSupportedLocaleOnce(felicesCache, felKey, `data/felices/${felKey}.json`, fetchImpl));
  }
  await Promise.all(tasks);
}

export function resolveLanguageCapabilities(iso, sources = {}) {
  const norm = String(iso || "").trim().toLowerCase();
  const isHosted = isHostedCorpusLanguage(norm, sources);
  const i18nLocale = pickSupportedAssetLocale(iso, SUPPORTED_I18N_LOCALES);
  const felicesLocale = pickSupportedAssetLocale(iso, SUPPORTED_FELICES_LOCALES);
  const bookNamesLocale = pickSupportedAssetLocale(iso, CORE_WEB_BOOK_NAMES_LANGS);
  return {
    iso: norm,
    isHosted,
    i18nLocale,
    felicesLocale,
    bookNamesLocale,
    hasI18n: Boolean(i18nLocale),
    hasFelices: Boolean(felicesLocale),
    hasDataBookNames: Boolean(bookNamesLocale),
    hostedCorpusCount: getHostedCorpusCount(sources),
  };
}
