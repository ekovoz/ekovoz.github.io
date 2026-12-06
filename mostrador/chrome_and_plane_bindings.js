// ============================================================================
// web/mostrador/chrome_and_plane_bindings.js — Enlaces de cromo foveal,
// popover Aa·ES sin solapamiento, plano dual anti-error de modo y filtrado por obra.
// Extraído de stage_dom_bindings.js (`D1'`, `D3`, `D4'`, `D13`).
// ============================================================================

import { resolveWorkSurfaceContract } from "./projection_contract.js";
import { bindTopLayerDialogInspector } from "./roving_and_master_detail.js";
import { createNativeDialogController } from "./state_store.js";

/**
 * Formatea la insignia compacta del botón `Aa · <ISO>` indicando el idioma de menú activo (`D2-HIG15`).
 */
export function formatAppearanceTriggerBadge(uiLocale = "es") {
  const iso = String(uiLocale || "es").trim().toUpperCase() || "ES";
  return `Aa · ${iso}`;
}

export function syncAppearanceTriggerBadge(targetDoc, getEl, uiLocale = "es") {
  if (!targetDoc || typeof getEl !== "function") return null;
  const badgeText = formatAppearanceTriggerBadge(uiLocale);
  const btn = getEl("btnAppearanceMenu", targetDoc);
  const codeEl = getEl("appearanceUiLocaleCode", targetDoc);
  if (codeEl) {
    codeEl.textContent = badgeText.replace(/^Aa\s*·\s*/, "");
  } else if (btn) {
    btn.textContent = badgeText;
  }
  if (btn) {
    const isEn = String(uiLocale || "es").toLowerCase().startsWith("en");
    btn.setAttribute?.(
      "aria-label",
      isEn ? "Appearance, typography & UI language (Aa)" : "Apariencia, tipografía e idioma de menús (Aa)",
    );
  }
  return badgeText;
}

/**
 * Filtra los selectores del cajón de idioma de texto según el contrato declarativo por obra (`D9-HIG14`),
 * aislando Los Felices de pestañas, registros y exploradores exclusivos de La Biblia.
 */
export function filterCorpusLanguageDrawerByWork(activeWork = "biblia", targetDoc, getEl) {
  if (!targetDoc || typeof getEl !== "function") return "biblia";
  const contract = resolveWorkSurfaceContract(activeWork);
  const work = contract.workId;
  const isBible = work === "biblia";
  const bibleRegisterEl = getEl("bibleRegisterSelector", targetDoc);
  if (bibleRegisterEl) bibleRegisterEl.hidden = !contract.showBibleRegisterSelector;
  const corpusModeTabsEl = getEl("corpusModeTabsBar", targetDoc);
  if (corpusModeTabsEl) corpusModeTabsEl.hidden = !contract.showBibleCorpusTabs;
  const bibleOnlyIds = [
    "bibleVerifiedCorpusPills",
    "corpusVerifiedSectionTitle",
    "corpusExplorerSectionTitle",
    "quickLangFilterInput",
    "polyglotWindowCountBadge",
    "polyglotRecycledListHost",
    "corpusGeoFilterDetails",
  ];
  for (const id of bibleOnlyIds) {
    const el = getEl(id, targetDoc);
    if (el) el.hidden = !isBible;
  }
  const corpusLangBtn = getEl("sovereignCorpusLangBtn", targetDoc);
  if (corpusLangBtn) corpusLangBtn.hidden = work === "evangelios";
  const sisterBar = getEl("corpusWorkLanguagesBar", targetDoc);
  if (sisterBar) {
    sisterBar.hidden = isBible;
    for (const pill of Array.from(sisterBar.querySelectorAll?.("[data-work-scope]") || [])) {
      const sc = pill.getAttribute?.("data-work-scope");
      pill.hidden = sc !== work;
    }
  }
  const drawer = getEl("bibleLanguageAndRegisterDrawer", targetDoc);
  if (drawer) drawer.setAttribute?.("data-active-work", work);
  return work;
}

/**
 * Enlaza `#appearancePopover`, idioma de menús en `Aa · <ISO>`, toggle `Modo Pro`,
 * píldora persistente `Modo Pro · Salir` (`D1'`), CTA foveal `Imprimir / PDF` (`D2'`)
 * y el diálogo del pie `Acerca de, Guías y Verificación` (`D9`).
 */
export function bindChromeAndPlaneEvents({
  state = {},
  store = null,
  targetDoc,
  getEl,
  isEnRole = false,
  syncActiveChromeProjection,
  syncBodyWorkAndOverlayAttrs,
  transitionSheet,
  appearances = {},
  onQuickPrintOpen = null,
} = {}) {
  if (!targetDoc || typeof getEl !== "function") return () => { };

  const themeBindings = appearances.themes || [
    ["btnThemeLight", "light"],
    ["btnThemeSepia", "sepia"],
    ["btnThemeDark", "dark"],
  ];
  const fontBindings = appearances.fonts || [
    ["btnFontSerif", "serif"],
    ["btnFontSans", "sans"],
  ];
  const scaleBindings = appearances.scales || [
    ["btnScaleDown", -0.1],
    ["btnScaleUp", 0.1],
  ];

  const appearanceBtn = getEl("btnAppearanceMenu", targetDoc);
  const appearancePopover = getEl("appearancePopover", targetDoc);

  syncAppearanceTriggerBadge(targetDoc, getEl, state.uiLocale || "es");
  filterCorpusLanguageDrawerByWork(state.activeWork || "biblia", targetDoc, getEl);

  const closeAppearancePopover = () => {
    if (!appearancePopover || appearancePopover.hidden) return;
    appearancePopover.hidden = true;
    appearanceBtn?.setAttribute?.("aria-expanded", "false");
    if (state.activeModal === "appearance") state.activeModal = null;
    syncBodyWorkAndOverlayAttrs?.(targetDoc);
  };

  if (appearanceBtn && typeof appearanceBtn.addEventListener === "function") {
    appearanceBtn.addEventListener("click", () => {
      if (!appearancePopover) return;
      const nextHidden = !appearancePopover.hidden;
      if (!nextHidden) {
        const corpD = getEl("bibleLanguageAndRegisterDrawer", targetDoc);
        if (corpD) corpD.open = false;
      }
      appearancePopover.hidden = nextHidden;
      appearanceBtn.setAttribute?.("aria-expanded", nextHidden ? "false" : "true");
      state.activeModal = nextHidden ? null : "appearance";
      syncBodyWorkAndOverlayAttrs?.(targetDoc);
      if (!nextHidden && appearancePopover.style) {
        appearancePopover.style.maxHeight = "calc(100dvh - 64px)";
        appearancePopover.style.overflowY = "auto";
        const winW = Number(targetDoc?.defaultView?.innerWidth || (typeof window !== "undefined" ? window.innerWidth : 0)) || 0;
        if (winW > 0 && typeof appearancePopover.getBoundingClientRect === "function") {
          const rect = appearancePopover.getBoundingClientRect();
          if (rect.left < 8) {
            appearancePopover.style.right = "auto";
            appearancePopover.style.left = "8px";
          } else if (rect.right > winW - 8) {
            appearancePopover.style.left = "auto";
            appearancePopover.style.right = "8px";
          }
        }
      }
    });
  }

  if (typeof targetDoc.addEventListener === "function" && !targetDoc._appearanceDismissBound) {
    targetDoc._appearanceDismissBound = true;
    targetDoc.addEventListener("keydown", (ev) => {
      if (ev?.key === "Escape") closeAppearancePopover();
    });
    targetDoc.addEventListener("click", (ev) => {
      const tgt = ev?.target;
      if (
        appearancePopover &&
        !appearancePopover.hidden &&
        tgt !== appearanceBtn &&
        !appearanceBtn?.contains?.(tgt) &&
        !appearancePopover.contains?.(tgt)
      ) {
        closeAppearancePopover();
      }
    });
  }

  const applyStorePatchAndProject = (patch = {}, domain = "appearance") => {
    const targetStore = store || state.store;
    if (targetStore && typeof targetStore.setState === "function") {
      targetStore.setState(patch, domain);
    } else {
      Object.assign(state, patch);
    }
    if (typeof syncActiveChromeProjection === "function") {
      syncActiveChromeProjection(targetDoc);
    } else if (targetDoc?.documentElement?.setAttribute) {
      if (state.activeIntent) targetDoc.documentElement.setAttribute("data-intent", state.activeIntent);
      if (state.appearanceTheme) targetDoc.documentElement.setAttribute("data-theme", state.appearanceTheme);
      if (state.fontFamily) targetDoc.documentElement.setAttribute("data-font-family", state.fontFamily);
      targetDoc.documentElement.style?.setProperty?.("--bible-font-scale", String(state.fontScale || 1.0));
    }
  };

  for (const [themeBtnId, themeKey] of themeBindings) {
    const tThemeBtn = getEl(themeBtnId, targetDoc);
    if (tThemeBtn && typeof tThemeBtn.addEventListener === "function") {
      tThemeBtn.addEventListener("click", () => {
        applyStorePatchAndProject({ appearanceTheme: themeKey }, "appearance");
        for (const [id, key] of themeBindings) {
          getEl(id, targetDoc)?.setAttribute?.("aria-pressed", key === themeKey ? "true" : "false");
        }
      });
    }
  }

  for (const [fontBtnId, fontKey] of fontBindings) {
    const fBtn = getEl(fontBtnId, targetDoc);
    if (fBtn && typeof fBtn.addEventListener === "function") {
      fBtn.addEventListener("click", () => {
        applyStorePatchAndProject({ fontFamily: fontKey }, "appearance");
        getEl("btnFontSerif", targetDoc)?.setAttribute?.("aria-pressed", fontKey === "serif" ? "true" : "false");
        getEl("btnFontSans", targetDoc)?.setAttribute?.("aria-pressed", fontKey === "sans" ? "true" : "false");
      });
    }
  }

  for (const [scaleBtnId, delta] of scaleBindings) {
    const sBtn = getEl(scaleBtnId, targetDoc);
    if (sBtn && typeof sBtn.addEventListener === "function") {
      sBtn.addEventListener("click", () => {
        const cur = Number(state.fontScale) || 1.0;
        const nextScale = Number(Math.max(0.85, Math.min(1.5, cur + delta)).toFixed(2));
        applyStorePatchAndProject({ fontScale: nextScale }, "appearance");
      });
    }
  }

  const corpusLangBtn = getEl("sovereignCorpusLangBtn", targetDoc);
  const corpusDrawer = getEl("bibleLanguageAndRegisterDrawer", targetDoc);
  if (corpusLangBtn && typeof corpusLangBtn.addEventListener === "function") {
    corpusLangBtn.addEventListener("click", () => {
      closeAppearancePopover();
      if (!corpusDrawer) return;
      corpusDrawer.open = !corpusDrawer.open;
      corpusLangBtn.setAttribute("aria-expanded", corpusDrawer.open ? "true" : "false");
      filterCorpusLanguageDrawerByWork(state.activeWork || "biblia", targetDoc, getEl);
      if (corpusDrawer.open) {
        setTimeout(() => {
          try { getEl("quickLangFilterInput", targetDoc)?.focus({ preventScroll: true }); } catch { }
        }, 0);
      }
      syncBodyWorkAndOverlayAttrs?.(targetDoc);
    });
  }

  const aboutBtn = getEl("btnOpenAboutGuidesVerify", targetDoc);
  const aboutDialog = getEl("aboutGuidesVerifyDialog", targetDoc);
  const aboutCloseBtn = getEl("btnCloseAboutGuidesDialog", targetDoc);
  if (aboutDialog) {
    const aboutCtrl = createNativeDialogController(aboutDialog, {
      modalId: "support",
      openerFallback: aboutBtn,
      targetDoc,
      store,
    });
    const aboutInspector = bindTopLayerDialogInspector(aboutDialog, {
      triggerEl: aboutBtn,
      maxOpenDetails: 8,
      controller: aboutCtrl,
    });
    aboutBtn?.addEventListener?.("click", () => {
      closeAppearancePopover();
      aboutInspector.open(aboutBtn);
    });
    aboutCloseBtn?.addEventListener?.("click", () => aboutInspector.close());
  }

  const authAuditBtn = getEl("btnOpenAuthenticityAudit", targetDoc);
  const statusSealBtn = getEl("epistemicStatusSeal", targetDoc);
  const authAuditDialog = getEl("authenticityAuditDialog", targetDoc);
  const authAuditCloseBtn = getEl("btnCloseAuthenticityAuditDialog", targetDoc);
  if (authAuditDialog) {
    const authAuditCtrl = createNativeDialogController(authAuditDialog, {
      modalId: "authenticity",
      openerFallback: authAuditBtn || statusSealBtn,
      targetDoc,
      store,
    });
    const authAuditInspector = bindTopLayerDialogInspector(authAuditDialog, {
      triggerEl: authAuditBtn || statusSealBtn,
      maxOpenDetails: 8,
      controller: authAuditCtrl,
    });
    const openAuditModal = (opener) => {
      closeAppearancePopover();
      const bodyEl = getEl("authenticityAuditDialogBody", targetDoc);
      const srcStatus = getEl("editorialAuditStatusPanel", targetDoc);
      const srcProv = getEl("editorialProvenanceCardHost", targetDoc);
      const hasMeaningfulHtml = (raw) =>
        String(raw || "")
          .replace(/<!--[\s\S]*?-->/g, "")
          .replace(/<[^>]+>/g, "")
          .trim().length > 0;
      if (bodyEl) {
        const chunks = [srcStatus?.innerHTML || "", srcProv?.innerHTML || ""].filter(hasMeaningfulHtml);
        if (chunks.length > 0) {
          bodyEl.innerHTML = chunks.join("");
        } else if (!hasMeaningfulHtml(bodyEl.innerHTML)) {
          const isEn = String(state.uiLocale || "es").toLowerCase().startsWith("en");
          const packCount = Number(state.offlinePacksCatalog?.total_packs || state.hydratedPacks24?.length || 262);
          const curLang = String(state.lang || "es").toUpperCase();
          bodyEl.innerHTML = `<div class="ek-stack-sm">` +
            `<p class="ek-meta"><strong>${isEn ? "Local Sovereign Verification Active" : "Verificación Soberana Local Activa"}</strong> · ${curLang} (${packCount} ${isEn ? "editions" : "ediciones"})</p>` +
            `<p class="ek-meta">${isEn
              ? "Local Ed25519 + SHA-256 + Merkle verification runs 100% client-side with zero telemetry. Open Share -> Verify for interactive cryptographic pack receipts."
              : "La verificación local Ed25519 + SHA-256 + Merkle corre 100% en tu dispositivo sin rastreadores. Abre Compartir -> Verificar para inspeccionar recibos criptográficos."}</p>` +
            `</div>`;
        }
        bodyEl.hidden = false;
        bodyEl.removeAttribute?.("hidden");
      }
      authAuditInspector.open(opener);
    };
    authAuditBtn?.addEventListener?.("click", () => openAuditModal(authAuditBtn));
    statusSealBtn?.addEventListener?.("click", () => openAuditModal(statusSealBtn));
    authAuditCloseBtn?.addEventListener?.("click", () => authAuditInspector.close());
  }

  return closeAppearancePopover;
}
