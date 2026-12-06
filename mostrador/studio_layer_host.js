// ============================================================================
// web/mostrador/studio_layer_host.js — Capa Aditiva L2 Perezosa (`?layer=studio`)
// Cero bytes en arranque L1; injecta `./studio_layer.css` bajo demanda,
// aplica `inert` sobre L1 y restaura foco al cerrar con Escape o botón (`B01`).
// ============================================================================

import { escapeHtml } from "./bridge_and_chapter.js";
import { resolveRegisterCopy } from "./human_labels.js";
import { normalizeStudioTab, resolveStudioTabFromSearch } from "./projection_contract.js";
import { renderEditorialProvenanceCardHtml } from "./provenance_and_support_panel.js";

const L1_INERT_IDS = Object.freeze([
  "sovereignTopBar",
  "bibleSovereignSection",
  "felicesSovereignSection",
  "evangeliosSovereignSection",
  "siteGlobalFooter",
]);

const STUDIO_LAYER_TABS = Object.freeze([
  Object.freeze({ id: "exegesis", sheet: "study", es: "🔬 Exégesis", en: "🔬 Exegesis" }),
  Object.freeze({ id: "print", sheet: "print", es: "🖨️ Imprenta Avanzada", en: "🖨️ Advanced Print" }),
  Object.freeze({ id: "workshop", sheet: "field", es: "🌱 Taller 8 Candados", en: "🌱 Workshop 8 Locks" }),
  Object.freeze({ id: "observatory", sheet: "share", es: "🛡️ Observatorio 7K", en: "🛡️ 7K Observatory" }),
]);

function ensureStudioLayerStylesheet(targetDoc = null) {
  const doc = targetDoc || globalThis.document;
  if (!doc || !doc.createElement) return false;
  if (doc.getElementById?.("studioLayerStylesheet")) return true;
  const link = doc.createElement("link");
  link.id = "studioLayerStylesheet";
  link.rel = "stylesheet";
  link.href = "./studio_layer.css";
  (doc.head || doc.body)?.appendChild?.(link);
  return true;
}

function setL1BackgroundInert(doc, getEl, isInert) {
  const resolve = typeof getEl === "function" ? getEl : (id) => doc?.getElementById?.(id) || null;
  for (const id of L1_INERT_IDS) {
    const el = resolve(id, doc);
    if (!el) continue;
    el.inert = Boolean(isInert);
    if (isInert) {
      el.setAttribute?.("aria-hidden", "true");
    } else {
      el.removeAttribute?.("aria-hidden");
    }
  }
}

export async function mountStudioLayer({
  state = {},
  store = null,
  dataLayer = null,
  targetDoc = null,
  getEl = null,
  transitionSheet = null,
  activeTab = "",
} = {}) {
  const doc = targetDoc || globalThis.document;
  if (!doc) return null;
  const resolve = typeof getEl === "function" ? getEl : (id) => doc.getElementById?.(id) || null;
  ensureStudioLayerStylesheet(doc);

  const initialTab = normalizeStudioTab(
    activeTab || state.activeStudioTab || resolveStudioTabFromSearch(doc?.location?.search || ""),
  );
  const isEn = String(state.uiLocale || "es").trim().toLowerCase().startsWith("en");
  const prevFocus = doc.activeElement || resolve("btnOpenStudioLayer", doc);

  if (store && typeof store.setState === "function") {
    store.setState({ activeLayer: "studio", studioLayerOpen: true, activeStudioTab: initialTab }, "surface");
  } else {
    state.activeLayer = "studio";
    state.studioLayerOpen = true;
    state.activeStudioTab = initialTab;
  }

  let dialog = resolve("ekovozStudioLayerDialog", doc);
  if (!dialog && doc.createElement && doc.body?.appendChild) {
    dialog = doc.createElement("div");
    dialog.id = "ekovozStudioLayerDialog";
    dialog.className = "studio-layer-backdrop";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", isEn ? "Ekovoz Studio Workspace (L2)" : "Espacio Estudio Ekovoz (L2)");
    doc.body.appendChild(dialog);
  }
  if (!dialog) return null;

  const renderTabBodyHtml = (tabId) => {
    const normTab = normalizeStudioTab(tabId);
    const activeTabSpec = STUDIO_LAYER_TABS.find((t) => t.id === normTab) || STUDIO_LAYER_TABS[0];
    const workLabel = `${String(state.activeWork || "biblia").toUpperCase()} · ${String(state.lang || "es").toUpperCase()} · ${state.book || "JHN"} ${state.chapter || 1}:${state.verse || 1}`;
    const censusPacks = Number(state.offlinePacksCatalog?.total_packs || state.hydratedPacks24?.length || 262);
    if (normTab === "observatory") {
      const provHtml = renderEditorialProvenanceCardHtml(state.editorialProvenance || null, state.uiLocale || "es", {
        masterCensus: state.masterCensus || null,
        includeBerneForm: false,
        idSuffix: "Studio",
      });
      return (
        `<section class="ek-stack-sm" data-studio-panel="observatory">` +
        `<p class="ek-meta">${isEn ? "7,164 Living Languages, Master Census & Cryptographic Provenance" : "7,164 Lenguas Vivas, Censo Maestro y Autenticidad Criptográfica"} · <strong>${censusPacks} ${isEn ? "editions" : "ediciones"}</strong></p>` +
        provHtml +
        `</section>`
      );
    }
    const ctaLabel = isEn
      ? `Open integrated ${activeTabSpec.en} workspace`
      : `Abrir panel completo de ${activeTabSpec.es}`;
    return (
      `<section class="ek-stack-sm" data-studio-panel="${escapeHtml(normTab)}">` +
      `<p class="ek-meta"><strong>${escapeHtml(workLabel)}</strong></p>` +
      `<p class="ek-meta">${escapeHtml(resolveRegisterCopy({
        register: "scientific",
        human: isEn ? "Additional study workspace." : "Espacio adicional de estudio.",
        scientific: isEn
          ? "Additive Studio Layer (L2 · scientific register) runs with 0 B cold-boot cost and preserves L1 reading state."
          : "Capa Aditiva Estudio (L2 · registro científico) carga bajo demanda (0 B en inicio L1) preservando tu lectura.",
      }))}</p>` +
      `<div class="ek-row-wrap">` +
      `<button type="button" class="ek-btn-primary" id="btnStudioJumpSheet" data-studio-target-sheet="${escapeHtml(activeTabSpec.sheet)}">${escapeHtml(ctaLabel)}</button>` +
      `</div></section>`
    );
  };

  const paintStudio = (tabId) => {
    const norm = normalizeStudioTab(tabId);
    state.activeStudioTab = norm;
    const tabsHtml = STUDIO_LAYER_TABS.map((t) => {
      const active = t.id === norm;
      return (
        `<button type="button" class="uls-chip" role="tab" data-studio-tab="${t.id}" ` +
        `aria-selected="${active ? "true" : "false"}">${escapeHtml(isEn ? t.en : t.es)}</button>`
      );
    }).join("");
    dialog.innerHTML =
      `<div class="studio-layer-shell">` +
      `<header class="studio-layer-header">` +
      `<strong>${isEn ? "🔬 Ekovoz Studio (L2)" : "🔬 Laboratorio Ekovoz (L2)"}</strong>` +
      `<button type="button" id="btnCloseStudioLayer" class="modal-close" aria-label="${isEn ? "Close Studio" : "Cerrar Estudio"}">✕</button>` +
      `</header>` +
      `<nav class="studio-layer-tabs" role="tablist">${tabsHtml}</nav>` +
      `<div id="studioLayerBody" class="studio-layer-body">${renderTabBodyHtml(norm)}</div>` +
      `</div>`;
  };

  const closeStudio = () => {
    dialog.hidden = true;
    dialog.setAttribute?.("hidden", "");
    state.studioLayerOpen = false;
    state.activeLayer = null;
    if (store && typeof store.setState === "function") {
      store.setState({ studioLayerOpen: false, activeLayer: null }, "surface");
    }
    setL1BackgroundInert(doc, resolve, false);
    if (doc._studioEscListener && typeof doc.removeEventListener === "function") {
      doc.removeEventListener("keydown", doc._studioEscListener);
      doc._studioEscListener = null;
    }
    const btnTrig = resolve("btnOpenStudioLayer", doc);
    btnTrig?.setAttribute?.("aria-expanded", "false");
    btnTrig?.setAttribute?.("aria-pressed", "false");
    (prevFocus && typeof prevFocus.focus === "function" ? prevFocus : btnTrig)?.focus?.();
  };

  dialog.hidden = false;
  dialog.removeAttribute?.("hidden");
  setL1BackgroundInert(doc, resolve, true);
  paintStudio(initialTab);
  resolve("btnOpenStudioLayer", doc)?.setAttribute?.("aria-expanded", "true");
  resolve("btnOpenStudioLayer", doc)?.setAttribute?.("aria-pressed", "true");

  if (!dialog._studioBound && typeof dialog.addEventListener === "function") {
    dialog._studioBound = true;
    dialog.addEventListener("click", async (ev) => {
      if (ev.target === dialog || ev.target?.id === "btnCloseStudioLayer") {
        closeStudio();
        return;
      }
      const tabBtn = ev.target?.closest?.("[data-studio-tab]");
      if (tabBtn) {
        paintStudio(tabBtn.getAttribute("data-studio-tab"));
        return;
      }
      const jumpBtn = ev.target?.closest?.("[data-studio-target-sheet]");
      if (jumpBtn) {
        const sheet = jumpBtn.getAttribute("data-studio-target-sheet");
        closeStudio();
        if (typeof transitionSheet === "function") {
          await transitionSheet(sheet, doc, { fromUser: true, mode: "open" });
        } else if (typeof state.transitionSheet === "function") {
          await state.transitionSheet(sheet, doc, { fromUser: true, mode: "open" });
        }
      }
    });
  }

  if (typeof doc.addEventListener === "function") {
    if (doc._studioEscListener) doc.removeEventListener?.("keydown", doc._studioEscListener);
    doc._studioEscListener = (ev) => {
      if (ev?.key === "Escape") closeStudio();
    };
    doc.addEventListener("keydown", doc._studioEscListener);
  }
  resolve("btnCloseStudioLayer", doc)?.focus?.();
  return { closeStudio, paintStudio, dialog };
}
