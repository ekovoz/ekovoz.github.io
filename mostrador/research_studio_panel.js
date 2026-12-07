// ============================================================================
// web/mostrador/research_studio_panel.js — Sede Única L2: Taller, Bóveda Pro,
// Censo, Arca de Noé (0-ND), Elicitación 250, CLDF / 32 packs e IDB vs Relay.
// Extraído de drawer_study.js + drawer_workshop.js (SLICE-MA-B04/B05, LCOM4=1).
// ============================================================================

import { escapeHtml } from "./bridge_and_chapter.js";
import { CANONICAL_TOTAL_VERSES } from "./canonical_versification.js";
import {
  getAll156DiachronicSubstitutionsCatalog,
  hydrateDiachronicRegister,
  renderAnalyticalThermometerHtml,
  renderChapterDiachronicAuditCardHtml,
  renderUnifiedDiachronicContextHtml,
} from "./diachronic_register.js";
import { listOrthographyProfilesForLang, renderWfstAndScriptioContinuaInspectorHtml } from "./orthography_wfst.js";
import { parseBiblicalCoordinateReference } from "./reference.js";
import { renderStudyBicanonicalAndDiachronicPanelHtml } from "./study_bicanonical_and_diachronic.js";
import { buildRosettaMultiPivotCompareHtml, summarizeAnnotationIndexTotals, summarizeDiachronicAndBlindCalibration } from "./study_verse_viewmodel.js";
import {
  renderModernizeRegisterDiffHtml,
  renderWorkshopDraftValidatorHtml,
  renderWorkshopElicitAndCldfSectionHtml,
} from "./workshop_elicit_and_cldf.js";

const TRAIL_BTN_TO_TRAIL_ID = Object.freeze({
  btnTrailConsuelo: "TRAIL_CONSUELO",
  btnTrailPaz: "TRAIL_PAZ_ANSIEDAD",
  btnTrailPerdon: "TRAIL_PERDON",
  btnTrailSabiduria: "TRAIL_SABIDURIA",
  btnTrailFamilia: "TRAIL_FAMILIA",
  btnTrailEsperanza: "TRAIL_ESPERANZA",
  btnTrailOracion: "TRAIL_JUSTICIA",
  btnTrailCreacion: "TRAIL_CAMINO_JESUS",
});

function parseLifeTrailRefString(osisRef = "") {
  const m = String(osisRef || "").trim().match(/^([1-3]?[A-Z]{2,3})\.(\d+)\.(\d+)$/i);
  if (!m) return null;
  const book = m[1].toUpperCase(), chapter = Number(m[2]) || 1, verse = Number(m[3]) || 1;
  return { book, chapter, verse, osis: `${book}.${chapter}.${verse}` };
}

export function hydrateLifeTrailsFromPericopesArtifact(artifact = null) {
  const rawTrails = Array.isArray(artifact?.life_trails) ? artifact.life_trails : [];
  const lifeTrails = rawTrails.map((t) => ({
    ...t,
    parsedAnchors: (Array.isArray(t?.anchor_refs) ? t.anchor_refs : []).map(parseLifeTrailRefString).filter(Boolean),
  }));
  const trailByButtonId = {};
  for (const [btnId, trailId] of Object.entries(TRAIL_BTN_TO_TRAIL_ID)) {
    const found = lifeTrails.find((t) => t.trail_id === trailId);
    if (found) trailByButtonId[btnId] = found;
  }
  return {
    lifeTrails,
    trailByButtonId,
    chapterPericopes: artifact?.chapter_pericopes && typeof artifact.chapter_pericopes === "object" ? artifact.chapter_pericopes : {},
    masoreticAndGospel: Array.isArray(artifact?.masoretic_and_gospel_pericopes) ? artifact.masoretic_and_gospel_pericopes : [],
    felices12Dichas: Array.isArray(artifact?.felices_12_dichas) ? artifact.felices_12_dichas : [],
    felices28Plates: Array.isArray(artifact?.felices_28_plates) ? artifact.felices_28_plates : [],
  };
}

export function bindLifeTrailsNavigation({
  state,
  dataLayer,
  targetDoc,
  getEl,
  navigate,
  hydrateBookAndChapterSelectors,
  anchors = {},
} = {}) {
  const escapeTrailTitle = (trail) => escapeHtml(trail?.title_es || trail?.trail_id || "");
  const renderStepper = (trail, stepIdx) => {
    const stepperEl = getEl("activeLifeTrailStepper", targetDoc);
    const list = Array.isArray(trail?.stepperAnchors) ? trail.stepperAnchors : trail?.parsedAnchors;
    if (!stepperEl || !Array.isArray(list) || list.length === 0) return;
    const total = list.length;
    const safeIdx = ((Number(stepIdx ?? state.activeLifeTrailStepIndex ?? 0) || 0) % total + total) % total;
    stepperEl.setAttribute?.("data-active-step-index", String(safeIdx));
    const cur = list[safeIdx];
    const nextIdx = (safeIdx + 1) % total;
    const isEn = String(state.uiLocale || "es").toLowerCase().startsWith("en");
    const chips = list.map((s, i) => `<button type="button" class="uls-chip" data-trail-step-index="${i}" aria-pressed="${i === safeIdx ? "true" : "false"}">${i + 1}. ${escapeHtml(`${s.book} ${s.chapter}:${s.verse}`)}</button>`).join(" ");
    stepperEl.hidden = false;
    stepperEl.setAttribute?.("data-active-trail-id", String(trail.trail_id || ""));
    stepperEl.setAttribute?.("data-active-trail-icon", String(trail.icon_svg_id || ""));
    stepperEl.innerHTML = `<span data-trail-step-counter="true"><strong>${escapeTrailTitle(trail)}</strong> · ${isEn ? `Step ${safeIdx + 1}/${total}` : `Paso ${safeIdx + 1}/${total}`} (${escapeHtml(`${cur.book} ${cur.chapter}:${cur.verse}`)})</span>${chips}<button type="button" id="btnLifeTrailNextStep" class="uls-chip" data-trail-step-index="${nextIdx}">${isEn ? `Next (${nextIdx + 1}/${total}) →` : `Siguiente (${nextIdx + 1}/${total}) →`}</button>`;
    if (!stepperEl._trailStepperBound && typeof stepperEl.addEventListener === "function") {
      stepperEl._trailStepperBound = true;
      stepperEl.addEventListener("click", async (ev) => {
        const idxAttr = (ev?.target?.closest ? ev.target.closest("[data-trail-step-index]") : ev?.target)?.getAttribute?.("data-trail-step-index");
        const active = state.activeLifeTrail;
        const stops = active?.stepperAnchors || active?.parsedAnchors || [];
        if (idxAttr == null || stops.length === 0) return;
        const targetIdx = Number(idxAttr) || 0;
        const stop = stops[targetIdx];
        if (!stop) return;
        state.activeLifeTrailStepIndex = targetIdx;
        await navigate({ book: stop.book, chapter: stop.chapter, verse: stop.verse }, targetDoc);
        hydrateBookAndChapterSelectors(targetDoc);
        renderStepper(active, targetIdx);
      });
    }
  };
  const TRAIL_FALLBACK_REFS = { btnTrailConsuelo: ["PSA.23.1", "PSA.46.1", "MAT.11.28", "REV.21.4"], btnTrailPaz: ["JHN.14.27", "PHP.4.6", "ISA.26.3", "PSA.4.8"], btnTrailPerdon: ["LUK.15.11", "1JN.1.9", "PSA.103.12", "ISA.1.18"], btnTrailSabiduria: ["JAS.1.5", "PRO.3.5", "PSA.119.105", "COL.3.16"], btnTrailAmor: ["1CO.13.4", "1JN.4.8", "JHN.3.16", "ROM.8.39"], btnTrailFamilia: ["1CO.13.4", "EPH.5.25", "COL.3.13", "JOS.24.15"], btnTrailEsperanza: ["ROM.8.28", "JER.29.11", "HEB.11.1", "TIT.2.13"], btnTrailOracion: ["MAT.6.9", "PHP.4.6", "1TH.5.17", "PSA.145.18"], btnTrailCreacion: ["GEN.1.1", "PSA.19.1", "JHN.1.3", "COL.1.16"] };
  for (const [trailBtnId, anchor] of Object.entries(anchors)) {
    const tBtn = getEl(trailBtnId, targetDoc);
    if (!tBtn || typeof tBtn.addEventListener !== "function") continue;
    tBtn.addEventListener("click", async () => {
      state.activeTrailId = trailBtnId;
      const fbStops = (TRAIL_FALLBACK_REFS[trailBtnId] || []).map(parseLifeTrailRefString).filter(Boolean);
      const immediateTrail = state.hydratedLifeTrails?.trailByButtonId?.[trailBtnId] || { trail_id: trailBtnId, title_es: anchor?.label || tBtn.textContent?.trim() || trailBtnId, parsedAnchors: fbStops.length > 0 ? fbStops : [{ book: anchor.book, chapter: anchor.chapter, verse: anchor.verse, osis: `${anchor.book}.${anchor.chapter}.${anchor.verse}` }] };
      if ((immediateTrail.parsedAnchors || []).length > 0) {
        state.activeLifeTrail = { ...immediateTrail, stepperAnchors: immediateTrail.parsedAnchors };
        state.activeLifeTrailStepIndex = 0;
        renderStepper(state.activeLifeTrail, 0);
      }
      if (!state.hydratedLifeTrails && typeof dataLayer?.loadPericopesAndGlosses === "function") {
        try {
          const pgData = await dataLayer.loadPericopesAndGlosses();
          if (pgData) state.hydratedLifeTrails = hydrateLifeTrailsFromPericopesArtifact(pgData);
        } catch { /* Fallback */ }
      }
      const trailObj = state.hydratedLifeTrails?.trailByButtonId?.[trailBtnId] || immediateTrail;
      if (trailObj?.icon_svg_id) tBtn.setAttribute?.("data-trail-icon", String(trailObj.icon_svg_id));
      const baseAnchors = Array.isArray(trailObj?.parsedAnchors) ? trailObj.parsedAnchors : [];
      let startIdx = baseAnchors.findIndex((a) => a.book === anchor.book && a.chapter === anchor.chapter && a.verse === anchor.verse);
      const primaryStop = { book: anchor.book, chapter: anchor.chapter, verse: anchor.verse, osis: `${anchor.book}.${anchor.chapter}.${anchor.verse}` };
      const stepperAnchors = startIdx >= 0 ? baseAnchors : [primaryStop, ...baseAnchors];
      if (startIdx < 0) startIdx = 0;
      const stop = stepperAnchors[startIdx] || anchor;
      await navigate({ book: stop.book, chapter: stop.chapter, verse: stop.verse }, targetDoc);
      hydrateBookAndChapterSelectors(targetDoc);
      if (trailObj && stepperAnchors.length > 0) {
        state.activeLifeTrail = { ...trailObj, stepperAnchors };
        state.activeLifeTrailStepIndex = startIdx;
        renderStepper(state.activeLifeTrail, startIdx);
      }
    });
  }
}

export function renderStorageAndRelayBoundaryHtml({ uiLocale = "es", empiricalRegime = "R1" } = {}) {
  const isEn = String(uiLocale || "es").trim().toLowerCase().startsWith("en");
  const isRestricted = /^R[345]$/i.test(String(empiricalRegime || "R1").trim());
  return (
    `<aside id="researchStorageBoundaryBanner" class="workshop-privacy-note ek-mt-xs" data-storage-mode="idb-local-vs-pow-relay" data-regime="${escapeHtml(empiricalRegime)}">` +
    `<strong>🔒 ${isEn ? "IDB local vs. inbox-relay + PoW" : "IDB local vs. buzón relay + PoW"}</strong> · ` +
    `<span>${isEn
      ? "Local IndexedDB drafts stay 100% on your device. Community submission uses opt-in inbox-relay + SHA-256 PoW only when you click Send."
      : "Los borradores en IndexedDB local viven 100% en tu dispositivo. El envío comunitario usa inbox-relay + PoW SHA-256 solo bajo tu clic explícito."}</span>` +
    (isRestricted
      ? ` <span class="uls-badge" data-relay-passive-probe="disabled">${isEn ? "R3–R5: zero passive /health probes" : "R3–R5: 0 sondas pasivas GET /health"}</span>`
      : "") +
    `</aside>`
  );
}

export function renderResearchStudioHubHtml({
  state = {},
  uiLocale = "es",
  includeValidator = false,
  includeElicitSection = false,
} = {}) {
  const isEn = String(uiLocale || "es").trim().toLowerCase().startsWith("en");
  const lang = String(state?.lang || "es").trim() || "es";
  const book = String(state?.book || "GEN").toUpperCase();
  const chapter = Number(state?.chapter || 1);
  const osis = `${book}.${chapter}.${Number(state?.verse || 1)}`;
  const ladderSrc = Array.isArray(state?.celfLadder250) ? state.celfLadder250 : [];
  const census = state?.masterCensusSummary || null;
  const totalLangs = Number(census?.total_languages || census?.living_languages_total || 7164);

  return (
    `<section id="researchStudioHub" class="ek-stack-sm" data-research-studio="true" data-lang="${escapeHtml(lang)}">` +
    renderStorageAndRelayBoundaryHtml({ uiLocale, empiricalRegime: state?.empiricalRegime || "R1" }) +
    `<div class="research-studio-grid">` +
    `<article class="research-studio-card" data-studio-module="noahs-ark">` +
    `<strong>🚢 ${isEn ? "Noah's Ark & Open Archive (-ND = 0)" : "Arca de Noé y Preservación (-ND = 0)"}</strong>` +
    `<p class="ek-meta ek-m-0">${isEn ? `${totalLangs.toLocaleString("en-US")} Census · 32 Field Packs · Immutable SHA-256 + Ed25519` : `Censo ${totalLangs.toLocaleString("en-US")} · 32 paquetes de campo · SHA-256 + Ed25519 inmutables`}</p>` +
    `</article>` +
    `<article class="research-studio-card" data-studio-module="boveda-pro">` +
    `<strong>🏛️ ${isEn ? "Bóveda Pro & Calibration (31,102 vv.)" : `Bóveda Pro y Calibración (${CANONICAL_TOTAL_VERSES.toLocaleString("en-US")} vv.)`}</strong>` +
    `<p class="ek-meta ek-m-0">${isEn ? "Lexical fidelity, vocabulary richness, diachronic registers & orthography." : "Fidelidad léxica, riqueza léxica, registros diacrónicos y ortografía."}</p>` +
    `</article>` +
    `</div>` +
    (includeElicitSection
      ? renderWorkshopElicitAndCldfSectionHtml({
        lang,
        book,
        chapter,
        ladderItems: ladderSrc,
        masterCensusSummary: census,
        elicitSessionIndex: state?.elicitSessionIndex || 0,
        previewWorks: state?.previewWorks || [],
        activeStrongId: state?.activeStrongId || "H0430",
        osis,
        uiLocale,
      })
      : "") +
    (includeValidator ? renderWorkshopDraftValidatorHtml(uiLocale) : "") +
    `</section>`
  );
}

export function renderStudyL2CalibratePanels({
  state,
  targetDoc,
  getEl,
  matrixChapter,
  rosettaIndex,
  mountCardIntoHostFn,
  hydrateOnomasticonAndUbsFn,
  hydrateStudyCallback,
  navigate,
  hydrateBookAndChapterSelectors,
  parseRefFn,
  onSelectStrong,
} = {}) {
  const uiLocale = state.uiLocale || "es";
  const isEn = String(uiLocale).trim().toLowerCase().startsWith("en");
  const profilesSync = listOrthographyProfilesForLang(state.lang);
  const wfstHostSync = getEl("wfstAndScriptioContinuaHost", targetDoc);
  if (wfstHostSync) {
    const syncVerseText = state.lastNavResult?.chapter?.verses?.[String(state.verse)] || "";
    wfstHostSync.innerHTML = renderWfstAndScriptioContinuaInspectorHtml({
      lang: state.lang,
      profileId: state.orthographyProfile || profilesSync[0]?.id || "INALI_PRACTICAL",
      sampleText: syncVerseText || undefined,
      uiLocale,
    });
  }
  const thermoPanelSync = getEl("bibleAnalyticalThermometerPanel", targetDoc);
  if (thermoPanelSync) {
    thermoPanelSync.innerHTML = renderAnalyticalThermometerHtml({
      verses: state.lastNavResult?.chapter?.verses || {},
      bookCode: state.book,
      osisRef: `${state.book}.${state.chapter}.${state.verse}`,
      includeInlineSubstitutionsDetails: false,
      uiLocale: uiLocale || state.lang || "es",
    });
  }
  const summarySlot = getEl("philologyRosettaSummarySlot", targetDoc);
  if (summarySlot && rosettaIndex) {
    summarySlot.innerHTML = buildRosettaMultiPivotCompareHtml({
      book: state.book,
      chapter: state.chapter,
      verse: state.verse,
      strongId: state.activeStrongId || "",
      rosettaIndex,
      uiLocale,
    });
  }
  const wfstSel = getEl("wfstInspectorProfileSelect", targetDoc);
  if (wfstSel && typeof wfstSel.addEventListener === "function" && !wfstSel._wfstBound) {
    wfstSel._wfstBound = true;
    wfstSel.addEventListener("change", async (e) => {
      const nextProf = String(e?.target?.value || wfstSel.value || "");
      if (nextProf) {
        state.orthographyProfile = nextProf;
        await hydrateStudyCallback?.();
      }
    });
  }

  const diachronicAuditPanel = getEl("diachronicRegisterAuditPanel", targetDoc);
  if (diachronicAuditPanel) {
    const chapterVerses = state.lastNavResult?.chapter?.verses || {};
    const activeV = String(state.verse || 1);
    const modernizeStudyHtml = renderModernizeRegisterDiffHtml({
      modernText: chapterVerses[activeV] || "",
      classicText: state.lastNavResult?.bridgeChapter?.verses?.[activeV] || "",
      uiLocale,
      idPrefix: "study",
    });
    const unifiedCtxHtml = renderUnifiedDiachronicContextHtml({
      verses: chapterVerses,
      bookCode: state.book,
      chapter: state.chapter,
      osisRef: `${state.book}.${state.chapter}.${state.verse}`,
      includeInlineSubstitutionsDetails: false,
    });
    const auditCardHtml = renderChapterDiachronicAuditCardHtml({
      verses: chapterVerses,
      bookCode: state.book,
      chapter: state.chapter,
      query: state.diachronicQuery || "",
      activeTier: state.diachronicTier || 0,
      uiLocale,
    });
    mountCardIntoHostFn?.(diachronicAuditPanel, auditCardHtml);
    const corpusMetricsHtml =
      `<details id="studyDeepCorpusMetricsDetails" class="r9-stratum-accordion ek-mt-xs"><summary class="ek-title-sm">📐 ${isEn ? "Research Studio: Corpus Calibration & Register Metrics" : "Modo Investigación: Totales del Corpus y Calibración"}</summary>` +
      `<div class="ek-mt-xs">` +
      summarizeAnnotationIndexTotals(state.annotationIndexReport || null, uiLocale).html +
      summarizeDiachronicAndBlindCalibration({
        corpusSummary: state.diachronicRegisterPayload?.corpus_summary || null,
        blindReport: state.blindCalibrationReport || null,
        uiLocale,
      }) +
      `</div></details>`;
    const bicanonDiaHtml = renderStudyBicanonicalAndDiachronicPanelHtml({
      book: state.book || "GEN",
      chapter: state.chapter || 1,
      verse: state.verse || 1,
      verseText: chapterVerses[activeV] || "",
      uiLocale,
    });
    diachronicAuditPanel.innerHTML = `${modernizeStudyHtml}${diachronicAuditPanel.innerHTML || ""}${bicanonDiaHtml}${unifiedCtxHtml}${corpusMetricsHtml}`;
    const diaSearchInp = getEl("diachronicSubstitutionsSearchInput", targetDoc);
    const diaTierSel = getEl("diachronicTierFilterSelect", targetDoc);
    const refreshDiachronicRulesList = () => {
      const listEl = getEl("diachronicSubstitutionsResultsList", targetDoc);
      if (!listEl) return;
      const q = String(diaSearchInp?.value ?? state.diachronicQuery ?? "").trim().toLowerCase();
      const t = Number(diaTierSel?.value ?? state.diachronicTier ?? 0);
      state.diachronicQuery = q;
      state.diachronicTier = t;
      const filtered = getAll156DiachronicSubstitutionsCatalog().filter((r) => {
        if (t >= 1 && t <= 3 && r.tier !== t) return false;
        if (q) return r.archaic.toLowerCase().includes(q) || r.modern.toLowerCase().includes(q);
        return true;
      });
      listEl.setAttribute("data-shown-rules", String(filtered.length));
      listEl.innerHTML = filtered
        .map((r) => `<span class="uls-badge diachronic-rule-chip" data-diachronic-rule-tier="${r.tier}" data-archaic="${escapeHtml(r.archaic)}" data-modern="${escapeHtml(r.modern)}">[T${r.tier}] ${escapeHtml(r.archaic)} → <strong>${escapeHtml(r.modern)}</strong></span>`)
        .join(" ");
    };
    if (diaSearchInp && typeof diaSearchInp.addEventListener === "function" && !diaSearchInp._diaBound) {
      diaSearchInp._diaBound = true;
      diaSearchInp.addEventListener("input", refreshDiachronicRulesList);
      diaSearchInp.addEventListener("change", refreshDiachronicRulesList);
    }
    if (diaTierSel && typeof diaTierSel.addEventListener === "function" && !diaTierSel._diaBound) {
      diaTierSel._diaBound = true;
      diaTierSel.addEventListener("change", refreshDiachronicRulesList);
    }
  }
  void hydrateOnomasticonAndUbsFn;
  void parseRefFn;
  void hydrateDiachronicRegister;
  void matrixChapter;
  void onSelectStrong;
  void navigate;
  void hydrateBookAndChapterSelectors;
}
