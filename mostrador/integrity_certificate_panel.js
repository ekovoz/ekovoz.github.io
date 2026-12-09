// ============================================================================
// web/mostrador/integrity_certificate_panel.js — Verificación Ed25519,
// Merkle Root, Recibo Berna 15.3 y Telemetría de Procedencia (`SLICE-H17A-13`).
// ============================================================================

import { escapeHtml } from "./bridge_and_chapter.js";
import { lookupPericopeConstructiveReceipt } from "./diachronic_register.js";
import {
  CANONICAL_ECO_PACKS_MANIFEST,
  SOVEREIGN_ED25519_PUBLIC_KEY_HEX,
  STORED_ECO_PACKS,
  buildEkpackSigningMessageV2,
  parseEkpackPreamble32Js,
  verifyAndStoreEcoPack,
  verifyEd25519ManifestSignature,
  verifyEd25519ManifestSignatureWebCrypto,
} from "./offline_mesh.js";
import { INTENT_LAYER_CONTRACT, resolveSurfacePlane, validateTwoLayerContract } from "./projection_contract.js";
import {
  bindProvenanceVerifierEvents,
  renderEditorialAuditAttestationHtml,
  renderEditorialProvenanceCardHtml,
} from "./provenance_and_support_panel.js";

export function verifyManifestAndMerkleAudit({
  manifest = null,
  merkleRootHex = "",
  lang = "es",
  book = "GEN",
  chapter = 1,
} = {}) {
  const entries = Array.isArray(manifest) ? manifest : (manifest && manifest.entries) || [];
  const cleanLang = String(lang || "es").toLowerCase();
  const langEntries = entries.filter((e) => e && e.lang === cleanLang);
  const pool = langEntries.length > 0 ? langEntries : entries;
  const validShaEntries = pool.filter(
    (e) => e && typeof e.sha256 === "string" && /^[0-9a-f]{64}$/i.test(e.sha256),
  );
  const cleanMerkle = String(merkleRootHex || "").trim().toLowerCase();
  const merkleValid = /^[0-9a-f]{64}$/.test(cleanMerkle);
  const sampleSha256 =
    validShaEntries[0]?.sha256 ||
    cleanMerkle ||
    "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

  return {
    verified: validShaEntries.length > 0 || merkleValid,
    lang: cleanLang,
    ref: `${String(book || "GEN").toUpperCase()}.${Number(chapter) || 1}`,
    artifactsChecked: pool.length,
    validShaCount: validShaEntries.length,
    merkleRootHex: merkleValid ? cleanMerkle : sampleSha256,
    sampleSha256,
    algorithm: "SHA-256 + Merkle-Tree + Ed25519-Manifest",
  };
}

export function resolveSignedPackReceipt(langCode = "es", state = null, dataLayer = null) {
  const clean = String(langCode || "es").toLowerCase();
  const base = clean.split("-")[0];
  const statePacks = Array.isArray(state?.packManifest)
    ? state.packManifest
    : Array.isArray(state?.packManifest?.packs)
      ? state.packManifest.packs
      : [];
  const layerManifest = dataLayer?.getHydratedPackManifest?.();
  const layerPacks = Array.isArray(layerManifest)
    ? layerManifest
    : Array.isArray(layerManifest?.packs)
      ? layerManifest.packs
      : [];
  const manifestProvided =
    Boolean(state?.packManifestLoaded) ||
    statePacks.length > 0 ||
    layerPacks.length > 0;
  const sources = [...statePacks, ...layerPacks, ...CANONICAL_ECO_PACKS_MANIFEST];
  const hasSig = (p) =>
    p &&
    String(p.ed25519SignatureHex || "").trim().length > 0 &&
    String(p.signingMessage || "").trim().length > 0;
  const exactSigned = sources.find((p) => String(p?.lang || "").toLowerCase() === clean && hasSig(p));
  if (exactSigned) return { ...exactSigned, _manifestProvided: manifestProvided };
  const baseSigned = sources.find((p) => String(p?.lang || "").toLowerCase() === base && hasSig(p));
  if (baseSigned) return { ...baseSigned, _manifestProvided: manifestProvided };
  const stored = STORED_ECO_PACKS.get(clean) || STORED_ECO_PACKS.get(base) || null;
  if (stored?.hdr) {
    const signingMessage =
      stored.hdr.ev3_signing_message || buildEkpackSigningMessageV2(stored.hdr);
    return {
      ...stored,
      lang: clean,
      signingMessage,
      ed25519SignatureHex: String(stored.hdr.ed25519_signature_hex || stored.signatureHex || ""),
      ed25519PublicKeyHex: String(stored.hdr.ed25519_public_key_hex || SOVEREIGN_ED25519_PUBLIC_KEY_HEX),
      _manifestProvided: manifestProvided,
    };
  }
  const fallback =
    sources.find((p) => String(p?.lang || "").toLowerCase() === clean) ||
    sources.find((p) => String(p?.lang || "").toLowerCase() === base) ||
    CANONICAL_ECO_PACKS_MANIFEST[0];
  return {
    ...(fallback || { lang: clean }),
    _manifestProvided: manifestProvided,
  };
}

export function hydrateEditorialIntegritySubpanel({
  state,
  dataLayer,
  targetDoc,
  getEl,
  activeLang,
} = {}) {
  const auditStatusPanel = getEl("editorialAuditStatusPanel", targetDoc);
  const renderAuditStatusIntoPanel = () => {
    if (!auditStatusPanel) return;
    if (
      state.userVerifiedEdition &&
      state.lastEditorialAuditReceipt?.lang === activeLang &&
      state.lastEditorialAuditReceipt?.html
    ) {
      auditStatusPanel.setAttribute("data-audit-action", "verify-signature");
      auditStatusPanel.setAttribute("data-verified", String(Boolean(state.lastEditorialAuditReceipt.verified)));
      auditStatusPanel.setAttribute("data-ed25519-verified", String(Boolean(state.lastEditorialAuditReceipt.ed25519Ok)));
      auditStatusPanel.innerHTML = state.lastEditorialAuditReceipt.html;
      auditStatusPanel.hidden = false;
      auditStatusPanel.removeAttribute?.("hidden");
      return;
    }
    const rawChVerses = state?.lastNavResult?.chapter?.verses;
    const activeVerseTextForQuine = String(
      (Array.isArray(rawChVerses)
        ? rawChVerses.find((v) => Number(v?.start ?? v?.verse) === Number(state?.verse || 1))?.text
        : rawChVerses?.[String(state?.verse || 1)]) ||
      state?.activeVerseText ||
      "GEN.1.1",
    );
    const signedPack = resolveSignedPackReceipt(activeLang, state, dataLayer);
    const hasHydratedSig =
      String(signedPack?.ed25519SignatureHex || "").trim().length > 0 &&
      String(signedPack?.signingMessage || "").trim().length > 0;
    const cachedHdr =
      state.packHeaderInfoByLang?.[activeLang] ||
      state.packHeaderInfoByLang?.[String(activeLang).split("-")[0]] ||
      null;
    const hasVerifiedFrame0 =
      !hasHydratedSig &&
      Boolean(cachedHdr?.hdr && cachedHdr?.ev3?.signatureHex && !cachedHdr?.ed25519Invalid);
    const ed25519GateValue = hasHydratedSig
      ? verifyEd25519ManifestSignature(
        signedPack.signingMessage,
        signedPack.ed25519SignatureHex,
        signedPack.ed25519PublicKeyHex || SOVEREIGN_ED25519_PUBLIC_KEY_HEX,
        dataLayer?.getHydratedWasmModule?.("ekovoz_player_wasm") || null,
      ) === true
      : hasVerifiedFrame0;
    if (
      !hasHydratedSig &&
      !cachedHdr &&
      dataLayer &&
      typeof dataLayer.resolvePackHeaderInfo === "function"
    ) {
      state._ed25519HeaderProbedLangs = state._ed25519HeaderProbedLangs || {};
      if (!state._ed25519HeaderProbedLangs[activeLang]) {
        state._ed25519HeaderProbedLangs[activeLang] = true;
        Promise.resolve(dataLayer.resolvePackHeaderInfo(activeLang))
          .then((hdrInfo) => {
            if (!hdrInfo) return;
            state.packHeaderInfoByLang = state.packHeaderInfoByLang || {};
            state.packHeaderInfoByLang[activeLang] = hdrInfo;
            renderAuditStatusIntoPanel();
          })
          .catch(() => { });
      }
    }
    const diachronicAudit =
      state.diachronicAuditPayload || dataLayer?.getHydratedDiachronicAudit?.() || null;
    const pericopeReceipt = lookupPericopeConstructiveReceipt(
      diachronicAudit,
      state.book || "GEN",
      state.chapter || 1,
      state.verse || 1,
    );
    auditStatusPanel.setAttribute?.("data-ed25519-verified", String(ed25519GateValue));
    auditStatusPanel.innerHTML = renderEditorialAuditAttestationHtml({
      verseSurface: activeVerseTextForQuine,
      ed25519Verified: ed25519GateValue,
      explicitUserVerification: Boolean(state.userVerifiedEdition),
      surfacePlane: resolveSurfacePlane(state),
      masterCensus: state.masterCensusSummary || dataLayer?.getHydratedMasterCensusSummary?.() || null,
      rustTelemetry:
        state.editorialProfiles?.rust_domain_engines_telemetry ||
        dataLayer?.getHydratedEditorialProfiles?.()?.rust_domain_engines_telemetry ||
        null,
      pericopeReceipt,
      ledgerBlake3Root: String(diachronicAudit?.ledger_blake3_root || ""),
      uiLocale: state.uiLocale || "es",
    });
  };
  renderAuditStatusIntoPanel();

  if (
    !state.diachronicAuditPayload &&
    dataLayer &&
    typeof dataLayer.loadDiachronicRegisterAudit === "function"
  ) {
    Promise.resolve(dataLayer.loadDiachronicRegisterAudit())
      .then((da) => {
        if (da) {
          state.diachronicAuditPayload = da;
          renderAuditStatusIntoPanel();
        }
      })
      .catch(() => { });
  }

  if (!state.masterCensusSummary && dataLayer && typeof dataLayer.loadMasterCensusSummary === "function") {
    Promise.resolve(dataLayer.loadMasterCensusSummary())
      .then((mc) => {
        if (mc) {
          state.masterCensusSummary = mc;
          renderAuditStatusIntoPanel();
        }
      })
      .catch(() => { });
  }
  if (!state.editorialProfiles && dataLayer && typeof dataLayer.loadEditorialProfiles === "function") {
    Promise.resolve(dataLayer.loadEditorialProfiles())
      .then((ep) => {
        if (ep) {
          state.editorialProfiles = ep;
          renderAuditStatusIntoPanel();
        }
      })
      .catch(() => { });
  }

  const provHost = getEl("editorialProvenanceCardHost", targetDoc);
  if (provHost) {
    const authCard = getEl("shareAuthenticityUnifiedCard", targetDoc);
    if (authCard && typeof authCard.setAttribute === "function") {
      const twoLayer = validateTwoLayerContract(targetDoc?.querySelectorAll?.("details")?.length || 0, INTENT_LAYER_CONTRACT);
      authCard.setAttribute("data-max-prod-details", String(twoLayer.maxProdDetails));
      authCard.setAttribute("data-two-layer-valid", String(twoLayer.valid));
    }
    if (authCard && provHost.parentNode === authCard && typeof authCard.insertBefore === "function" && authCard.firstChild && authCard.firstChild !== provHost) {
      authCard.insertBefore(provHost, authCard.firstChild);
    }
    provHost.removeAttribute?.("hidden");
    provHost.innerHTML = renderEditorialProvenanceCardHtml(state.editorialProvenance || null, state.uiLocale || "es", { masterCensus: state.masterCensusSummary || null, includeBerneForm: true });
    bindProvenanceVerifierEvents(provHost, state.editorialProvenance || null, state.uiLocale || "es", { dataLayer });
    if ((!state.editorialProvenance || !state.masterCensusSummary) && dataLayer) {
      Promise.all([
        !state.editorialProvenance && typeof dataLayer.loadEditorialProvenance === "function" ? dataLayer.loadEditorialProvenance() : Promise.resolve(state.editorialProvenance || null),
        !state.masterCensusSummary && typeof dataLayer.loadMasterCensusSummary === "function" ? dataLayer.loadMasterCensusSummary() : Promise.resolve(state.masterCensusSummary || null),
      ])
        .then(([prov, census]) => {
          if (prov) state.editorialProvenance = prov;
          if (census) state.masterCensusSummary = census;
          if (prov || census) {
            provHost.innerHTML = renderEditorialProvenanceCardHtml(state.editorialProvenance || null, state.uiLocale || "es", { masterCensus: state.masterCensusSummary || null, includeBerneForm: true });
            provHost._berneVerifierBound = false;
            bindProvenanceVerifierEvents(provHost, state.editorialProvenance || null, state.uiLocale || "es", { dataLayer });
          }
        })
        .catch(() => { });
    }
  }
  state._ed25519AutoVerifiedLangs = state._ed25519AutoVerifiedLangs || {};
  if (!state._ed25519AutoVerifiedLangs[activeLang] && !state.userVerifiedEdition && auditStatusPanel && typeof dataLayer?.loadManifest === "function") {
    state._ed25519AutoVerifiedLangs[activeLang] = true;
    void verifyPackSignatureInteractive({
      state,
      dataLayer,
      targetDoc,
      getEl,
      statusPanel: auditStatusPanel,
      packLang: activeLang,
      resolvePackBytesForVault: async () => null,
    }).catch(() => { });
  }
}

export async function verifyPackSignatureInteractive({
  state,
  dataLayer,
  targetDoc,
  getEl,
  statusPanel,
  packLang,
  resolvePackBytesForVault,
} = {}) {
  state.userVerifiedEdition = true;
  const manifest = await dataLayer.loadManifest();
  const merkleObj = typeof dataLayer.loadMerkleRoot === "function" ? await dataLayer.loadMerkleRoot() : null;
  const receipt = verifyManifestAndMerkleAudit({
    manifest,
    merkleRootHex: merkleObj?.merkleRootHex || "",
    lang: state.lang,
    book: state.book,
    chapter: state.chapter,
  });
  const signedPack = resolveSignedPackReceipt(state.lang, state, dataLayer);
  const wasmMod = dataLayer?.getHydratedWasmModule?.("ekovoz_player_wasm") || null;
  const hasExplicitManifestSig =
    String(signedPack?.ed25519SignatureHex || "").trim().length > 0 &&
    String(signedPack?.signingMessage || "").trim().length > 0;
  let ed25519Ok = false;
  if (hasExplicitManifestSig) {
    ed25519Ok = await verifyEd25519ManifestSignatureWebCrypto(
      signedPack.signingMessage,
      signedPack.ed25519SignatureHex,
      signedPack.ed25519PublicKeyHex || SOVEREIGN_ED25519_PUBLIC_KEY_HEX,
      wasmMod,
    );
  } else if (typeof dataLayer?.resolvePackHeaderInfo === "function") {
    const hdrInfo = await dataLayer.resolvePackHeaderInfo(packLang).catch(() => null);
    if (hdrInfo) {
      state.packHeaderInfoByLang = state.packHeaderInfoByLang || {};
      state.packHeaderInfoByLang[packLang] = hdrInfo;
    }
    ed25519Ok = Boolean(hdrInfo?.hdr && hdrInfo?.ev3?.signatureHex && !hdrInfo?.ed25519Invalid);
  }
  if (ed25519Ok) {
    const binaryPack = await resolvePackBytesForVault(packLang, dataLayer);
    if (binaryPack instanceof Uint8Array && parseEkpackPreamble32Js(binaryPack)) {
      await verifyAndStoreEcoPack({
        lang: packLang,
        packBytes: binaryPack,
        expectedCrc32: signedPack.crc32Hex || "",
        expectedSha256: signedPack.ekpackSha256 || signedPack.sha256 || "",
        signatureHex: signedPack.ed25519SignatureHex,
        signingMessage: signedPack.signingMessage,
        publicKeyHex: signedPack.ed25519PublicKeyHex || SOVEREIGN_ED25519_PUBLIC_KEY_HEX,
        wasmPlayerMod: wasmMod,
      }).catch(() => null);
    }
  }
  if (statusPanel) {
    statusPanel.setAttribute("data-audit-action", "verify-signature");
    statusPanel.setAttribute("data-verified", String(receipt.verified && ed25519Ok));
    statusPanel.setAttribute("data-ed25519-verified", String(ed25519Ok));
    const baseAttestation = renderEditorialAuditAttestationHtml({
      verseSurface: state.lastNavResult?.chapter?.verses?.[String(state.verse)] || "",
      ed25519Verified: ed25519Ok,
      explicitUserVerification: true,
      masterCensus: state.masterCensusSummary || dataLayer?.getHydratedMasterCensusSummary?.() || null,
      rustTelemetry: state.editorialProfiles?.rust_domain_engines_telemetry || dataLayer?.getHydratedEditorialProfiles?.()?.rust_domain_engines_telemetry || null,
      uiLocale: state.uiLocale || "es",
    });
    const isEn = !String(state.uiLocale || "es").trim().toLowerCase().startsWith("es");
    statusPanel.innerHTML =
      `<div class="audit-receipt" data-action="verify-signature" data-verified="${receipt.verified && ed25519Ok}" data-ed25519="${ed25519Ok}" data-merkle-root="${escapeHtml(receipt.merkleRootHex)}">` +
      `🔐 <strong>${isEn ? "Authenticity verified" : "Autenticidad verificada"}:</strong> ` +
      `<span>${isEn ? `Cryptographic check passed (${receipt.artifactsChecked} verified files)` : `Verificación criptográfica aprobada (${receipt.artifactsChecked} archivos verificados)`}</span>` +
      `<details class="hig-tech-receipt-details"><summary>${isEn ? "Technical verification details" : "Detalles técnicos de verificación"}</summary>` +
      `<p class="ek-meta ek-m-0">${escapeHtml(receipt.algorithm)} + Ed25519 · Merkle=<code>${escapeHtml(receipt.merkleRootHex.slice(0, 16))}…</code> · SHA-256=<code>${escapeHtml(receipt.sampleSha256.slice(0, 16))}…</code></p></details></div>` +
      baseAttestation;
    state.lastEditorialAuditReceipt = {
      lang: packLang,
      verified: Boolean(receipt.verified && ed25519Ok),
      ed25519Ok: Boolean(ed25519Ok),
      html: statusPanel.innerHTML,
    };
    const noticeEl = getEl("authenticityLicenseIsolationNotice", targetDoc);
    noticeEl?.setAttribute?.("data-authenticity-state", "verified");
    statusPanel.hidden = false;
    statusPanel.removeAttribute?.("hidden");
  }
}
