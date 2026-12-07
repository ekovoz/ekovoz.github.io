// ============================================================================
// web/mostrador/work_shell_router.js — Unified 3-Work Shell & Action Router
// Single declarative routing across biblia | felices | evangelios (`SLICE-HIG4-A09`).
// ============================================================================

import {
  WORK_REGISTRY,
  resolvePublicOrPreviewWork,
  resolveWorkSurfaceContract,
} from "./projection_contract.js";
import {
  closeStudioLayerInSitu,
  mountStudioLayerInSitu,
  normalizeStudioTab,
} from "./studio_layer_controller.js";

/**
 * Resolves work descriptor safely from WORK_REGISTRY without branching across modules.
 */
export function resolveWorkShellDescriptor(workId = "biblia", state = {}) {
  const safeWork = resolvePublicOrPreviewWork(workId, state);
  return WORK_REGISTRY[safeWork] || WORK_REGISTRY.biblia;
}

function listRegisteredWorks() {
  return Object.values(WORK_REGISTRY);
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
  const workTabsEl = resolve("sovereignWorkTabs");
  workTabsEl?.setAttribute?.("data-works-count", String(listRegisteredWorks().length));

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

export function createLazyStudioOpener({ state, store, dataLayer: _dataLayer, doc, transitionSheet }) {
  return async ({ activeTab = state?.activeStudioTab || "exegesis", toggle = false } = {}) => {
    const normTab = normalizeStudioTab(activeTab);
    if (toggle && state?.activeLayer === "studio") {
      return closeStudioLayerInSitu({ doc, state, store });
    }
    return mountStudioLayerInSitu({
      doc,
      state,
      store,
      activeTab: normTab,
      transitionSheet,
    });
  };
}

export function bindUnifiedHeaderSheetButtons({ targetDoc, getEl, sheetMap, transitionSheet, shellRouter, state }) {
  for (const [sheetKey, cfg] of Object.entries(sheetMap)) {
    const btn = getEl(cfg.buttonId, targetDoc);
    if (!btn || typeof btn.addEventListener !== "function") continue;
    btn.addEventListener("click", () => (sheetKey === "print" ? shellRouter.dispatchPrimaryPrint() : transitionSheet(sheetKey, targetDoc, { fromUser: true })));
  }
  const studioBtn = getEl("btnOpenStudioModeToggle", targetDoc);
  if (studioBtn && typeof studioBtn.addEventListener === "function" && !studioBtn._studioToggleBound) {
    studioBtn._studioToggleBound = true;
    studioBtn.addEventListener("click", () => {
      if (typeof state?.openStudioLayer === "function") {
        return state.openStudioLayer({ activeTab: state?.activeStudioTab || "exegesis", toggle: true });
      }
      return shellRouter.dispatchStudioOpen(state?.activeStudioTab || "exegesis");
    });
  }
}
