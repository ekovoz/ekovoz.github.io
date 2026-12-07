// ============================================================================
// web/mostrador/studio_layer_controller.js — Modo Taller & Investigación L2
// Additive, non-occlusive mount in situ (SLICE-MA-A13, LCOM4 = 1).
// Lazy-loads ./mostrador/studio_layer.css only when Modo Investigación opens.
// ============================================================================

const STUDIO_TABS = Object.freeze([
  { id: "exegesis", labelEs: "📐 Exégesis y Ortografía", labelEn: "📐 Exegesis & Orthography", sheet: "study", subtab: "calibrate" },
  { id: "workshop", labelEs: "🌱 Taller y Bóveda", labelEn: "🌱 Workshop & Vault", sheet: "field", subtab: "patch" },
  { id: "observatory", labelEs: "🛡️ Observatorio y Cripto", labelEn: "🛡️ Observatory & Crypto", sheet: "share", subtab: "main" },
]);

function ensureStudioLayerStylesheet(doc) {
  if (!doc || typeof doc.querySelector !== "function" || typeof doc.createElement !== "function") {
    return false;
  }
  const existing = doc.querySelector('link[data-studio-layer-css="true"]');
  if (existing) return true;
  const link = doc.createElement("link");
  link.rel = "stylesheet";
  link.href = "./mostrador/studio_layer.css";
  link.setAttribute?.("data-studio-layer-css", "true");
  doc.head?.appendChild?.(link);
  return true;
}

export function normalizeStudioTab(rawTab = "exegesis") {
  const clean = String(rawTab || "exegesis").trim().toLowerCase();
  if (clean === "taller" || clean === "validate" || clean === "workshop") return "workshop";
  if (clean === "observatorio" || clean === "observatory" || clean === "share") return "observatory";
  return "exegesis";
}

function renderStudioLayerHostHtml({
  activeTab = "exegesis",
  activeWork = "biblia",
  lang = "es",
  uiLocale = "es",
} = {}) {
  const norm = normalizeStudioTab(activeTab);
  const isEn = String(uiLocale || "es").trim().toLowerCase().startsWith("en");
  const tabBtns = STUDIO_TABS.map((t) => {
    const sel = t.id === norm;
    return (
      `<button type="button" class="uls-chip studio-tab-btn" role="tab" ` +
      `data-studio-tab="${t.id}" aria-selected="${sel ? "true" : "false"}">` +
      `${isEn ? t.labelEn : t.labelEs}</button>`
    );
  }).join("");

  const activeSpec = STUDIO_TABS.find((t) => t.id === norm) || STUDIO_TABS[0];
  const bodyNote =
    norm === "observatory"
      ? isEn
        ? "Ed25519 verification, SHA-256 catalog manifest, and audit metrics live in this workspace without blocking reading."
        : "Verificación criptográfica Ed25519, manifiesto SHA-256 y métricas del corpus en este panel sin bloquear la lectura."
      : norm === "workshop"
        ? isEn
          ? "Local drafts (IndexedDB), 8-point translator validation, Bóveda Pro, and relay inbox (opt-in PoW)."
          : "Borradores locales (IndexedDB), validador de 8 controles, Bóveda Pro y buzón remoto (opt-in PoW)."
        : isEn
          ? "15-column interlinear morphology, WFST orthography calibration, and diachronic registers."
          : "Morfología interlineal de 15 columnas, calibración WFST y registro diacrónico del pasaje activo.";

  const openPanelLabel =
    norm === "observatory"
      ? isEn ? "Open Integrity & Export Panel" : "Abrir panel de Verificación y Compartir"
      : norm === "workshop"
        ? isEn ? "Open Workshop Workbench" : "Abrir mesa de Taller"
        : isEn ? "Open Exegesis & Calibration" : "Abrir Exégesis y Calibración";

  return (
    `<div class="studio-layer-bar ek-row-between" data-studio-work="${String(activeWork || "biblia")}" data-studio-lang="${String(lang || "es")}">` +
    `<div class="ek-row-wrap" role="tablist" aria-label="${isEn ? "Research Studio Modes" : "Modos de Investigación"}">${tabBtns}</div>` +
    `<button type="button" class="uls-chip" data-studio-action="close">${isEn ? "✕ Exit Studio" : "✕ Salir de Investigación"}</button>` +
    `</div>` +
    `<div class="studio-layer-body ek-mt-xs" role="tabpanel" data-active-studio-tab="${norm}">` +
    `<p class="ek-meta">${bodyNote}</p>` +
    `<div class="ek-row-wrap ek-mt-xs">` +
    `<button type="button" class="ek-btn-secondary" data-studio-open-sheet="${activeSpec.sheet}" data-studio-subtab="${activeSpec.subtab}">${openPanelLabel}</button>` +
    `</div>` +
    `<div id="studioLayerResearchHubSlot" class="ek-mt-xs"></div>` +
    `</div>`
  );
}

export function closeStudioLayerInSitu({ doc, state, store } = {}) {
  const host = doc?.getElementById?.("studioLayerHost");
  if (host) {
    host.hidden = true;
    host.setAttribute?.("data-studio-open", "false");
  }
  const toggleBtn = doc?.getElementById?.("btnOpenStudioModeToggle");
  toggleBtn?.setAttribute?.("aria-pressed", "false");
  if (store && typeof store.setState === "function") {
    store.setState({ surfacePlane: "editorial", activeLayer: "read" }, "surface");
  } else if (state) {
    state.surfacePlane = "editorial";
    state.activeLayer = "read";
  }
  return false;
}

export function mountStudioLayerInSitu({
  doc = null,
  state = {},
  store = null,
  activeTab = "exegesis",
  transitionSheet = null,
} = {}) {
  const normTab = normalizeStudioTab(activeTab);
  if (store && typeof store.setState === "function") {
    store.setState(
      { surfacePlane: "technical", activeLayer: "studio", activeStudioTab: normTab },
      "surface",
    );
  } else if (state) {
    state.surfacePlane = "technical";
    state.activeLayer = "studio";
    state.activeStudioTab = normTab;
  }

  ensureStudioLayerStylesheet(doc);
  const host = doc?.getElementById?.("studioLayerHost");
  const toggleBtn = doc?.getElementById?.("btnOpenStudioModeToggle");
  toggleBtn?.setAttribute?.("aria-pressed", "true");

  if (!host) {
    return { open: true, activeTab: normTab, nonOcclusive: true };
  }

  host.hidden = false;
  host.setAttribute?.("data-studio-open", "true");
  host.setAttribute?.("data-active-studio-tab", normTab);
  host.innerHTML = renderStudioLayerHostHtml({
    activeTab: normTab,
    activeWork: state?.activeWork || "biblia",
    lang: state?.lang || "es",
    uiLocale: state?.uiLocale || "es",
  });
  if (typeof doc?.getElementById === "function") {
    import("./research_studio_panel.js")
      .then(({ renderResearchStudioHubHtml }) => {
        const hubSlot = doc.getElementById("studioLayerResearchHubSlot");
        if (hubSlot && host.getAttribute?.("data-studio-open") === "true") {
          hubSlot.innerHTML = renderResearchStudioHubHtml({ state, uiLocale: state?.uiLocale || "es" });
        }
      })
      .catch(() => { /* Lazy non-fatal L2 enrichment */ });
  }

  if (typeof host.addEventListener === "function" && !host._studioBound) {
    host._studioBound = true;
    host.addEventListener("click", async (ev) => {
      const target = ev?.target;
      const tabBtn = target?.closest?.("[data-studio-tab]");
      if (tabBtn) {
        const nextTab = tabBtn.getAttribute?.("data-studio-tab") || "exegesis";
        mountStudioLayerInSitu({ doc, state, store, activeTab: nextTab, transitionSheet });
        return;
      }
      if (target?.closest?.('[data-studio-action="close"]')) {
        closeStudioLayerInSitu({ doc, state, store });
        return;
      }
      const openBtn = target?.closest?.("[data-studio-open-sheet]");
      if (openBtn && typeof transitionSheet === "function") {
        const targetSheet = openBtn.getAttribute?.("data-studio-open-sheet");
        const targetSubtab = openBtn.getAttribute?.("data-studio-subtab");
        if (targetSheet === "study" && targetSubtab) {
          if (store && typeof store.setState === "function") {
            const cur = store.getState()?.activeSubtabBySheet || {};
            store.setState({ activeSubtabBySheet: Object.freeze({ ...cur, study: targetSubtab }) }, "sheet");
          } else if (state) {
            state.activeSubtabBySheet = { ...(state.activeSubtabBySheet || {}), study: targetSubtab };
          }
        }
        await transitionSheet(targetSheet, doc, { mode: "open", source: "studio-panel" });
      }
    });
  }

  return { open: true, activeTab: normTab, nonOcclusive: true };
}
