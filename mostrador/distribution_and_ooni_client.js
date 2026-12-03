// ============================================================================
// web/mostrador/distribution_and_ooni_client.js — Cargador L0 Perezoso (0 KB Cold Boot)
// Carga bajo demanda `data/distribution_mirrors.json` (7 ZIPs diáspora + 24 PDFs Simplex)
// y `data/ooni_reachability_snapshot.json` (estado empírico OONI) sin usar Node.
// ============================================================================

const memCache = new Map();

async function fetchJsonLazy(relPath, { baseUrl = "", fetchImpl = globalThis.fetch, force = false } = {}) {
  const key = `${baseUrl}::${relPath}`;
  if (!force && memCache.has(key)) return memCache.get(key);
  if (typeof fetchImpl !== "function") return null;
  const p = (async () => {
    try {
      const resp = await fetchImpl(`${baseUrl}${relPath}`, { cache: "no-store" });
      if (!resp || !resp.ok) return null;
      return await resp.json();
    } catch {
      return null;
    }
  })();
  memCache.set(key, p);
  const resolved = await p;
  if (!resolved) memCache.delete(key);
  return resolved;
}

export function loadDistributionMirrors(opts = {}) {
  return fetchJsonLazy("data/distribution_mirrors.json", opts);
}

export function loadOoniReachabilitySnapshot(opts = {}) {
  return fetchJsonLazy("data/ooni_reachability_snapshot.json", opts);
}

export function findDirectSimplexForLang(mirrorsDoc = null, langCode = "es") {
  const clean = String(langCode || "es").trim().toLowerCase();
  const base = clean.split(/[-_]/)[0];
  const list = Array.isArray(mirrorsDoc?.direct_simplex_pdfs) ? mirrorsDoc.direct_simplex_pdfs : [];
  return (
    list.find((item) => String(item?.lang || "").trim().toLowerCase() === clean) ||
    list.find((item) => String(item?.lang || "").trim().toLowerCase() === base) ||
    null
  );
}

export function listRegionalDiasporaZips(mirrorsDoc = null) {
  return Array.isArray(mirrorsDoc?.regional_zips) ? mirrorsDoc.regional_zips : [];
}

export function hydrateOoniStateFromSnapshot(state = {}, snapshotDoc = null, countryCode = "") {
  if (!state || typeof state !== "object" || !snapshotDoc || typeof snapshotDoc !== "object") {
    return { regime: state?.empiricalRegime || "R1", ooniSeStatus: state?.ooniSeStatus || "ok" };
  }
  const iso2 = String(countryCode || state.countryIso2 || "").trim().toUpperCase().slice(0, 2);
  const countries = snapshotDoc.countries && typeof snapshotDoc.countries === "object" ? snapshotDoc.countries : {};
  const countryEntry = iso2 ? countries[iso2] || null : null;
  const blockedList = Array.isArray(snapshotDoc.blocked_countries)
    ? snapshotDoc.blocked_countries.map((c) => String(c || "").toUpperCase())
    : [];
  const regime = String(countryEntry?.regime || snapshotDoc.default_regime || state.empiricalRegime || "R1");
  const seStatus = countryEntry?.se_status
    ? String(countryEntry.se_status)
    : iso2 && blockedList.includes(iso2)
      ? "blocked"
      : String(snapshotDoc.default_se_status || state.ooniSeStatus || "ok");
  state.empiricalRegime = regime;
  state.ooniSeStatus = seStatus;
  state.ooniReachabilitySnapshot = snapshotDoc;
  return { regime, ooniSeStatus: seStatus };
}
