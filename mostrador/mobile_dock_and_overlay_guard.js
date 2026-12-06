// ============================================================================
// web/mostrador/mobile_dock_and_overlay_guard.js — Dock Móvil, Menú ⋯ Más y
// Guard Top-Layer (y14e/portal: AbortController + saveAttributes/restoreAttributes)
// ============================================================================

const DEFAULT_INERT_REGIONS = Object.freeze([
  "bibleSovereignSection",
  "felicesSovereignSection",
  "evangeliosSovereignSection",
  "siteGlobalFooter",
]);

function saveAndSetInert(el, savedMap) {
  if (!el) return;
  if (!savedMap.has(el)) {
    savedMap.set(el, {
      inert: Boolean(el.inert),
      ariaHidden: typeof el.getAttribute === "function" ? el.getAttribute("aria-hidden") : null,
    });
  }
  el.inert = true;
  el.setAttribute?.("aria-hidden", "true");
}

function restoreSavedAttributes(savedMap) {
  for (const [el, prev] of savedMap.entries()) {
    if (!el) continue;
    el.inert = Boolean(prev.inert);
    if (prev.ariaHidden === null || prev.ariaHidden === undefined) {
      el.removeAttribute?.("aria-hidden");
    } else {
      el.setAttribute?.("aria-hidden", prev.ariaHidden);
    }
  }
  savedMap.clear();
}

export function bindMobileDockAndOverlayGuard({
  targetDoc = null,
  getEl = null,
  state = {},
  closeAppearancePopover = null,
  syncBodyWorkAndOverlayAttrs = null,
  regionIds = DEFAULT_INERT_REGIONS,
} = {}) {
  const doc = targetDoc || globalThis.document;
  if (!doc || typeof getEl !== "function") return () => { };
  doc._mobileDockOverlayAc?.abort?.();
  const ac = new AbortController();
  doc._mobileDockOverlayAc = ac;
  const savedAttrs = new Map();

  const moreBtn = getEl("btnMoreWorkActions", doc);
  const morePop = getEl("moreWorkActionsPopover", doc);
  const syncMoreLabel = () => {
    if (!moreBtn) return;
    const isEn = String(state.uiLocale || "es").trim().toLowerCase().startsWith("en");
    const label = isEn ? "⋯ More" : "⋯ Más";
    moreBtn.textContent = label;
    moreBtn.setAttribute?.("aria-label", isEn ? "More tools and portals" : "Más herramientas y portales");
  };
  syncMoreLabel();

  const applyBackgroundInert = (active) => {
    if (!active) {
      restoreSavedAttributes(savedAttrs);
      return;
    }
    for (const id of regionIds) {
      const el = getEl(id, doc);
      if (el && el.hidden !== true) saveAndSetInert(el, savedAttrs);
    }
  };

  const closeMorePopover = ({ restoreFocus = false } = {}) => {
    if (!morePop || morePop.hidden) return;
    morePop.hidden = true;
    moreBtn?.setAttribute?.("aria-expanded", "false");
    doc?.body?.setAttribute?.("data-more-actions-open", "false");
    applyBackgroundInert(false);
    syncBodyWorkAndOverlayAttrs?.(doc);
    if (restoreFocus && typeof moreBtn?.focus === "function") {
      try { moreBtn.focus(); } catch { }
    }
  };

  const openMorePopover = () => {
    if (!morePop) return;
    closeAppearancePopover?.();
    const corpusDrawer = getEl("bibleLanguageAndRegisterDrawer", doc);
    if (corpusDrawer) corpusDrawer.open = false;
    morePop.hidden = false;
    moreBtn?.setAttribute?.("aria-expanded", "true");
    doc?.body?.setAttribute?.("data-more-actions-open", "true");
    applyBackgroundInert(true);
    syncBodyWorkAndOverlayAttrs?.(doc);
  };

  if (moreBtn && typeof moreBtn.addEventListener === "function") {
    moreBtn.addEventListener("click", (ev) => {
      ev?.stopPropagation?.();
      if (!morePop) return;
      if (morePop.hidden) openMorePopover();
      else closeMorePopover({ restoreFocus: false });
    }, { signal: ac.signal });
  }

  if (morePop && typeof morePop.addEventListener === "function") {
    morePop.addEventListener("click", (ev) => {
      if (ev?.target?.closest?.("button, a")) {
        closeMorePopover({ restoreFocus: false });
      }
    }, { signal: ac.signal });
  }

  if (typeof doc.addEventListener === "function") {
    doc.addEventListener("keydown", (ev) => {
      if (ev?.key === "Escape" && morePop && !morePop.hidden) {
        closeMorePopover({ restoreFocus: true });
      }
    }, { signal: ac.signal });
    doc.addEventListener("click", (ev) => {
      const tgt = ev?.target;
      if (
        morePop &&
        !morePop.hidden &&
        tgt !== moreBtn &&
        !moreBtn?.contains?.(tgt) &&
        !morePop.contains?.(tgt)
      ) {
        closeMorePopover({ restoreFocus: false });
      }
    }, { signal: ac.signal });
  }

  return () => {
    closeMorePopover({ restoreFocus: false });
    restoreSavedAttributes(savedAttrs);
    ac.abort();
  };
}
