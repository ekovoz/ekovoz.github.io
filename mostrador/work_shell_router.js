// ============================================================================
// web/mostrador/work_shell_router.js — Unified 3-Work Shell & Action Router
// Single declarative routing across biblia | felices | evangelios (`SLICE-HIG4-A09`).
// ============================================================================

import {
  WORK_REGISTRY,
  resolvePublicOrPreviewWork,
  resolveWorkSurfaceContract,
} from "./projection_contract.js";

/**
 * Resolves work descriptor safely from WORK_REGISTRY without branching across modules.
 */
export function resolveWorkShellDescriptor(workId = "biblia", state = {}) {
  const safeWork = resolvePublicOrPreviewWork(workId, state);
  return WORK_REGISTRY[safeWork] || WORK_REGISTRY.biblia;
}

/**
 * Projects unified header toolbar & work tab states into the DOM.
 */
export function projectUnifiedHeaderActions(state = {}, targetDoc = null, getEl = null) {
  const rootDoc = targetDoc || globalThis.document || null;
  if (!rootDoc && typeof getEl !== "function") return "biblia";
  const resolve = typeof getEl === "function" ? getEl : (id) => rootDoc?.getElementById?.(id) || null;
  const descriptor = resolveWorkShellDescriptor(state.activeWork, state);
  const workId = descriptor.workId;
  const contract = descriptor.surface || resolveWorkSurfaceContract(workId);

  for (const [idKey, entry] of Object.entries(WORK_REGISTRY)) {
    const tabBtn = resolve(entry.tabButtonId);
    const secEl = resolve(entry.sectionId);
    const isActive = idKey === workId;
    if (tabBtn) {
      tabBtn.setAttribute?.("aria-selected", isActive ? "true" : "false");
    }
    if (secEl) {
      secEl.hidden = !isActive;
      secEl.setAttribute?.("data-active-work", isActive ? "true" : "false");
    }
  }

  const workActionsBar = resolve("sovereignWorkActions") || resolve("bibleProgressiveSheetDoors");
  if (workActionsBar) {
    const allowedDoors = new Set(contract.availableDoors || []);
    workActionsBar.hidden = allowedDoors.size === 0;
    workActionsBar.setAttribute?.("data-active-work", workId);
  }

  const studioBtn = resolve("btnOpenStudioLayer");
  if (studioBtn) {
    const isStudioOpen = state.activeLayer === "studio" || state.studioLayerOpen === true;
    studioBtn.setAttribute?.("aria-expanded", isStudioOpen ? "true" : "false");
    studioBtn.setAttribute?.("aria-pressed", isStudioOpen ? "true" : "false");
  }
  return workId;
}

/**
 * Handles work switching, unified Print routing (without cross-work Bible leaks),
 * and lazy Studio L2 modal invocation across all 3 works.
 */
export function resolveWorkShellRoute({
  state = {},
  targetDoc = null,
  getEl = null,
  switchWork = null,
  transitionSheet = null,
  openStudioLayer = null,
} = {}) {
  const rootDoc = targetDoc || globalThis.document;
  const resolve = typeof getEl === "function"
    ? getEl
    : (id) => rootDoc?.getElementById?.(id) || null;

  const dispatchWorkTab = async (rawWork) => {
    const desc = resolveWorkShellDescriptor(rawWork, state);
    if (typeof switchWork === "function") {
      await switchWork(desc.workId, rootDoc);
    }
    projectUnifiedHeaderActions({ ...state, activeWork: desc.workId }, rootDoc, resolve);
    return desc.workId;
  };

  const dispatchPrimaryPrint = async () => {
    const desc = resolveWorkShellDescriptor(state.activeWork, state);
    if (desc.workId === "evangelios") {
      const evToggle = rootDoc?.querySelector?.('#evangeliosV2Host [data-eva-action="toggle-print"]');
      if (evToggle && typeof evToggle.click === "function") {
        evToggle.click();
        return "evangelios-inline-print";
      }
    }
    if (desc.workId === "felices") {
      const pdfGroup = rootDoc?.querySelector?.('#felicesSovereignSection .felices-pdf-download-group');
      const linkBooklet = resolve("linkBooklet");
      pdfGroup?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
      if (linkBooklet && typeof linkBooklet.focus === "function") {
        linkBooklet.focus();
      } else {
        resolve("btnPrintPlate")?.click?.();
      }
      return "felices-print-panel";
    }
    if (typeof transitionSheet === "function") {
      await transitionSheet("print", rootDoc);
      return `${desc.workId}-print-sheet`;
    }
    return "noop";
  };

  const dispatchStudioOpen = async (tab = "exegesis") => {
    if (typeof openStudioLayer === "function") {
      return openStudioLayer({ activeTab: tab });
    }
    if (typeof transitionSheet === "function") {
      await transitionSheet("study", rootDoc);
      return "fallback-study-sheet";
    }
    return null;
  };

  return Object.freeze({
    resolveWorkShellDescriptor: (workId) => resolveWorkShellDescriptor(workId, state),
    dispatchWorkTab,
    dispatchPrimaryPrint,
    dispatchStudioOpen,
    projectHeader: () => projectUnifiedHeaderActions(state, rootDoc, resolve),
  });
}

export function createLazyStudioOpener({ state, store, dataLayer, doc, transitionSheet }) {
  return async ({ activeTab = state?.activeStudioTab || "exegesis" } = {}) => {
    const mod = await import("./studio_layer_host.js").catch(() => null);
    if (mod && typeof mod.mountStudioLayer === "function") {
      return mod.mountStudioLayer({
        state,
        store,
        dataLayer,
        targetDoc: doc,
        getEl: (id, d) => (d || doc)?.getElementById?.(id) || null,
        activeTab,
      });
    }
    const fb = activeTab === "workshop" ? "field" : activeTab === "share" || activeTab === "observatory" ? "share" : activeTab === "print" ? "print" : "study";
    return transitionSheet(fb, doc, { mode: "open", source: "studio-fallback" });
  };
}

export function bindUnifiedHeaderSheetButtons({ targetDoc, getEl, sheetMap, transitionSheet, shellRouter, state }) {
  for (const [sheetKey, cfg] of Object.entries(sheetMap)) {
    const btn = getEl(cfg.buttonId, targetDoc);
    if (!btn || typeof btn.addEventListener !== "function") continue;
    btn.addEventListener("click", () => (sheetKey === "print" ? shellRouter.dispatchPrimaryPrint() : transitionSheet(sheetKey, targetDoc, { fromUser: true })));
  }
  const btnOpenStudio = getEl("btnOpenStudioLayer", targetDoc);
  btnOpenStudio?.addEventListener?.("click", () => shellRouter.dispatchStudioOpen(state.activeStudioTab || "exegesis"));
}
