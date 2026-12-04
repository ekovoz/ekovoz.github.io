// ============================================================================
// @ekovoz-spec[REQ-BIB-012 | D8-R37 (8A) | sister_works_controller.js]
// web/mostrador/sister_works_controller.js — Controlador de Obras Hermanas (Los Felices + Evangelios V2)
// ============================================================================

import { mountEvangeliosV2Stage } from "./evangelios_v2_stage.js";
import { parseBiblicalCoordinateReference } from "./reference.js";
import { WORK_DRAWER_ADAPTERS } from "./projection_contract.js";

/**
 * Sincroniza la visibilidad Harel XOR entre las 3 obras hermanas (`biblia`, `felices`, `evangelios`) (`D8-R37`).
 */
export function syncSisterWorksTabsDom(cleanWork = "biblia", getElFn) {
  if (typeof getElFn !== "function") return cleanWork;
  const bibSec = getElFn("bibleSovereignSection");
  const felSec = getElFn("felicesSovereignSection");
  const evaSec = getElFn("evangeliosSovereignSection");
  const drawersHost = getElFn("sovereignGlobalDrawersHost");
  const tabBib = getElFn("tabWorkBiblia");
  const tabFel = getElFn("tabWorkFelices");
  const tabEva = getElFn("tabWorkEvangelios");

  const applySec = (sec, active) => {
    if (!sec) return;
    sec.hidden = !active;
    if (typeof sec.setAttribute === "function") {
      sec.setAttribute("data-active-work", active ? "true" : "false");
    }
  };
  applySec(bibSec, cleanWork === "biblia");
  applySec(felSec, cleanWork === "felices");
  applySec(evaSec, cleanWork === "evangelios");
  const hasDrawerAdapter = Boolean(WORK_DRAWER_ADAPTERS[cleanWork]) && cleanWork !== "felices";
  const showGlobalDrawers = hasDrawerAdapter || Boolean(drawersHost?.getAttribute?.("data-inspector-open") === "true");
  applySec(drawersHost, showGlobalDrawers);

  if (tabBib) tabBib.setAttribute("aria-selected", cleanWork === "biblia" ? "true" : "false");
  if (tabFel) tabFel.setAttribute("aria-selected", cleanWork === "felices" ? "true" : "false");
  if (tabEva) tabEva.setAttribute("aria-selected", cleanWork === "evangelios" ? "true" : "false");
  return cleanWork;
}

/**
 * Enlaza la cinta de perícopas de Biblia, tarjeta socrática de Los Felices e isla Evangelios V2.
 */
export function bindSisterWorksStageEvents(ctx = {}) {
  const {
    state,
    dataLayer,
    targetDoc,
    getEl,
    navigate,
    selectVerse,
    switchWork,
    hydrateBookAndChapterSelectors,
  } = ctx;

  const pericopesRibbon = getEl("bibleChapterPericopesRibbon", targetDoc);
  if (pericopesRibbon && typeof pericopesRibbon.addEventListener === "function") {
    pericopesRibbon.addEventListener("click", async (e) => {
      const synBtn = e?.target?.closest
        ? e.target.closest("[data-synoptic-jump]")
        : e?.target?.getAttribute?.("data-synoptic-jump")
          ? e.target
          : null;
      const synRef = synBtn?.getAttribute?.("data-synoptic-jump");
      if (synRef) {
        const parsedSyn = parseBiblicalCoordinateReference(synRef);
        if (parsedSyn && parsedSyn.bookCode) {
          await navigate(
            {
              book: parsedSyn.bookCode,
              chapter: parsedSyn.chapter || 1,
              verse: parsedSyn.verse || 1,
            },
            targetDoc,
          );
          hydrateBookAndChapterSelectors(targetDoc);
        }
        return;
      }
      const vBtn = e?.target?.closest
        ? e.target.closest("[data-pericope-verse]")
        : e?.target?.getAttribute?.("data-pericope-verse")
          ? e.target
          : null;
      const vNum = Number(vBtn?.getAttribute?.("data-pericope-verse"));
      if (Number.isFinite(vNum) && vNum >= 1) {
        await selectVerse(vNum, targetDoc);
      }
    });
  }

  const wonderCard = getEl("felicesSocraticWonderCard", targetDoc);
  if (wonderCard && typeof wonderCard.addEventListener === "function") {
    wonderCard.addEventListener("click", async (e) => {
      const citeBtn = e?.target?.closest
        ? e.target.closest("[data-wonder-cite]")
        : e?.target?.getAttribute?.("data-wonder-cite")
          ? e.target
          : null;
      const citeRef = citeBtn?.getAttribute?.("data-wonder-cite");
      if (citeRef) {
        const parsedCite = parseBiblicalCoordinateReference(citeRef);
        await switchWork("biblia", targetDoc);
        if (parsedCite && parsedCite.bookCode) {
          await navigate(
            {
              book: parsedCite.bookCode,
              chapter: parsedCite.chapter || 1,
              verse: parsedCite.verse || 1,
            },
            targetDoc,
          );
          hydrateBookAndChapterSelectors(targetDoc);
        }
      }
    });
  }

  const hydrateEvangeliosSection = async (_quarterFilter = "", weekOrEnc = state.evangeliosEncounterId || state.evangeliosWeekId || "") => {
    const evSec = getEl("evangeliosSovereignSection", targetDoc);
    if (!evSec) return null;
    const hostEl = getEl("evangeliosV2Host", targetDoc) || evSec;
    const activeEvLang = String(state.lang || state.evangeliosLang || "es").trim() || "es";
    state.evangeliosLang = activeEvLang;

    const mounted = await mountEvangeliosV2Stage({
      rootEl: hostEl,
      doc: targetDoc,
      dataLayer,
      dispatchWorker: async (job) => {
        const workerMod = await import("./tanda_print_worker.js");
        return workerMod.runEvangeliosV2WorkerJob(job);
      },
      lang: activeEvLang,
      uiLocale: state.uiLocale || "es",
      initialEncounterId: state.evangeliosEncounterId || (/^(mrk|mat|luk|jhn)-/i.test(String(weekOrEnc)) ? String(weekOrEnc) : ""),
      initialWeek: String(weekOrEnc || state.evangeliosWeekId || ""),
      catalog: state.catalog || state.offlinePacksCatalog || null,
      onOpenBible: async (refStr) => {
        const parsed = parseBiblicalCoordinateReference(refStr);
        if (parsed?.bookCode) {
          await switchWork("biblia", targetDoc);
          await navigate(
            { book: parsed.bookCode, chapter: parsed.chapter || 1, verse: parsed.verse || 1 },
            targetDoc,
          );
          hydrateBookAndChapterSelectors(targetDoc);
        }
      },
    });
    return mounted;
  };

  state.hydrateEvangeliosSection = hydrateEvangeliosSection;
  return hydrateEvangeliosSection;
}

export { bindFelicesStageEvents } from "./felices_stage_controller.js";
