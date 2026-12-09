// ============================================================================
// web/mostrador/work_plugins.js — Contrato Polimórfico WorkPlugin (`D-OPT-04 / D-OPT-05`)
// Módulo L0 puro LCOM4 = 1 (<= 280 LOC, 0 ciclos ESM) que escala O(1) de 3 a N obras editoriales.
// ============================================================================

const REQUIRED_PLUGIN_PORTS = Object.freeze([
  "mountStage",
  "mountPrint",
  "mountStudy",
  "mountShare",
]);

function escapeAttr(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function defaultStageMount({ state, targetDoc, workId }) {
  const secId = getWorkPlugin(workId)?.sectionId || "bibleSovereignSection";
  const sec = targetDoc?.getElementById?.(secId);
  if (sec) {
    sec.hidden = false;
    sec.setAttribute?.("data-active-work", "true");
  }
  return { workId, sectionId: secId, mounted: Boolean(sec || state) };
}

function mountOrGetHostedPrintContainer(sheetEl, targetDoc, hostId) {
  if (!sheetEl || typeof targetDoc?.getElementById !== "function") return null;
  let host = targetDoc.getElementById(hostId);
  if (!host && typeof targetDoc.createElement === "function") {
    host = targetDoc.createElement("section");
    host.id = hostId;
    host.className = "ek-card-muted ek-mt-xs";
    const banner = targetDoc.getElementById("printActiveWorkBanner");
    if (banner && banner.parentNode === sheetEl) {
      banner.insertAdjacentElement?.("afterend", host);
      if (!banner.insertAdjacentElement && typeof sheetEl.insertBefore === "function") {
        sheetEl.insertBefore(host, banner.nextSibling || null);
      }
    } else if (typeof sheetEl.insertBefore === "function") {
      sheetEl.insertBefore(host, sheetEl.firstChild || null);
    }
  }
  return host;
}

function renderEvangeliosArchiveDownloadsHtml(archiveIndex, lang, uiLocale) {
  const isEn = String(uiLocale || "es").toLowerCase().startsWith("en");
  const cleanLang = String(lang || "es").trim().toLowerCase() || "es";
  const byLang = archiveIndex?.editions?.[cleanLang]
    || archiveIndex?.by_lang?.[cleanLang]
    || archiveIndex?.[cleanLang]
    || null;
  const entries = Array.isArray(byLang)
    ? byLang
    : Array.isArray(byLang?.items)
      ? byLang.items
      : byLang && typeof byLang === "object"
        ? Object.values(byLang).filter((x) => x && typeof x === "object" && (x.archive_pdf_url || x.url || x.href))
        : [];
  if (entries.length === 0) return "";
  const items = entries.slice(0, 4).map((it) => {
    const href = String(it.archive_pdf_url || it.archive_item_url || it.url || it.href || "").trim();
    const label = escapeAttr(it.label || it.title || it.book || it.id || cleanLang.toUpperCase());
    return href
      ? `<li><a class="ek-btn-link" href="${escapeAttr(href)}" target="_blank" rel="noopener">${label}</a></li>`
      : "";
  }).filter(Boolean);
  if (items.length === 0) return "";
  return (
    `<section class="ek-card ek-mt-xs" data-eva-archive-links="true">` +
    `<strong class="ek-title-sm">${isEn ? "Ready-to-download Gospel archive PDFs" : "PDFs de Evangelios listos en archivo"}</strong>` +
    `<ul class="ek-list ek-mt-xs">${items.join("")}</ul>` +
    `</section>`
  );
}

function renderHostedFallbackEvaSheetHtml(printSt = {}) {
  const isEn = String(printSt.uiLocale || "es").toLowerCase().startsWith("en");
  const cur = escapeAttr(printSt.printBook || "MRK");
  const paper = printSt.cfg?.paper === "letter" ? "letter" : "a4";
  const b4n = Boolean(printSt.cfg?.booklet4n);
  return (
    `<div id="evaV2PrintSheet" class="e2bx">` +
    `<div class="e2pl" data-eva-control="binding">` +
    `<button type="button" class="e2b" data-eva-set="binding:book-${paper}" aria-pressed="${!b4n}">1..N ${paper.toUpperCase()}</button>` +
    `<button type="button" class="e2b" data-eva-set="binding:4n-${paper}" aria-pressed="${b4n}">4N ${paper.toUpperCase()}</button>` +
    `</div>` +
    `<div class="e2h"><button type="button" class="e2b e2p" data-eva-action="run-wasm-pdf">${isEn ? `Compile ${cur} PDF` : `Compilar ${cur} PDF`}</button></div>` +
    `</div>`
  );
}

function createEvangeliosPrintPort() {
  return function mountEvangeliosPrint({
    state = {},
    targetDoc = null,
    getEl = null,
    dispatchWorker = null,
    archiveIndex = null,
    renderPrintSheet = null,
  } = {}) {
    const resolve = typeof getEl === "function" ? getEl : (id) => targetDoc?.getElementById?.(id) || null;
    const sheetEl = resolve("biblePrintEditionsSheet");
    if (!sheetEl) return { mounted: false, workId: "evangelios" };

    const showBibleAnchor = Boolean(state.showBibleAnchorPrint);
    sheetEl.setAttribute?.("data-print-work-mode", "evangelios");
    sheetEl.setAttribute?.("data-show-bible-anchor", showBibleAnchor ? "true" : "false");

    const evaSession = state.evangeliosStageSession || {};
    const liveSt = typeof evaSession.getState === "function" ? evaSession.getState() : null;
    const lang = String(state.evangeliosLang || state.lang || liveSt?.lang || "es").trim() || "es";
    const uiLocale = String(state.uiLocale || liveSt?.uiLocale || "es");
    const isEn = uiLocale.toLowerCase().startsWith("en");

    const printSt = liveSt
      ? { ...liveSt, printOpen: true, uiLocale }
      : {
          lang,
          uiLocale,
          cfg: { paper: state.paperFormat === "letter" ? "letter" : "a4", fontPt: Number(state.fontSizePt) >= 13 ? 13 : 11.5, booklet4n: false, diglossic: false },
          shelf: { books: [{ book: "MRK", encounterCount: 18 }, { book: "MAT", encounterCount: 18 }, { book: "LUK", encounterCount: 18 }, { book: "JHN", encounterCount: 18 }] },
          printBook: state.book && ["MRK", "MAT", "LUK", "JHN"].includes(state.book) ? state.book : "MRK",
          pdfLinks: [],
        };

    const host = mountOrGetHostedPrintContainer(sheetEl, targetDoc, "evangeliosHostedPrintSheetHost");
    if (host) {
      host.hidden = false;
      host.setAttribute?.("data-work-print", "evangelios");
      const sheetRenderer = typeof renderPrintSheet === "function"
        ? renderPrintSheet
        : typeof state.renderEvangeliosPrintSheetHtml === "function"
          ? state.renderEvangeliosPrintSheetHtml
          : renderHostedFallbackEvaSheetHtml;
      const sheetHtml = sheetRenderer(printSt);
      const archiveHtml = renderEvangeliosArchiveDownloadsHtml(archiveIndex || state.evangeliosArchiveIndex, lang, uiLocale);
      const anchorBtnLabel = showBibleAnchor
        ? (isEn ? "Hide anchor Bible print options" : "Ocultar impresión de Biblia ancla")
        : (isEn ? "Also print anchor Bible chapter" : "También imprimir capítulo bíblico ancla");
      host.innerHTML =
        `<div class="ek-stack-xs" data-eva-hosted-print-panel="true">` +
        `<div class="ek-row-between">` +
        `<strong>${isEn ? "Gospels Workbook Print (1..N / 4N)" : "Imprenta de Evangelios (Libro 1..N / Cuadernillo 4N)"}</strong>` +
        `<button type="button" class="uls-chip" data-work-print-toggle-bible="true" aria-expanded="${showBibleAnchor}">${anchorBtnLabel}</button>` +
        `</div>` +
        `<div data-eva-print-action="sheet">${sheetHtml}</div>` +
        archiveHtml +
        `<div id="evangeliosHostedPrintStatus" class="ek-meta" aria-live="polite"></div>` +
        `</div>`;

      if (typeof host.addEventListener === "function" && !host._evaHostedPrintBound) {
        host._evaHostedPrintBound = true;
        host.addEventListener("click", async (ev) => {
          const btnToggle = ev?.target?.closest?.("[data-work-print-toggle-bible]");
          if (btnToggle) {
            state.showBibleAnchorPrint = !state.showBibleAnchorPrint;
            sheetEl.setAttribute?.("data-show-bible-anchor", state.showBibleAnchorPrint ? "true" : "false");
            btnToggle.setAttribute?.("aria-expanded", String(Boolean(state.showBibleAnchorPrint)));
            return;
          }
          const el = ev?.target?.closest?.("[data-eva-set], [data-eva-set-book], [data-eva-action]");
          if (!el) return;
          const act = el.getAttribute?.("data-eva-action");
          const setVal = el.getAttribute?.("data-eva-set");
          const setBook = el.getAttribute?.("data-eva-set-book");
          const evaCtx = evaSession.getPrintContext?.();
          if (setBook && liveSt) {
            liveSt.printBook = setBook;
            await evaSession.paint?.();
            return mountEvangeliosPrint({ state, targetDoc, getEl, dispatchWorker, archiveIndex });
          }
          if (setVal && liveSt?.cfg) {
            const [k, v] = setVal.split(":");
            if (k === "binding") { liveSt.cfg.booklet4n = v.startsWith("4"); liveSt.cfg.paper = v.endsWith("letter") ? "letter" : "a4"; state.paperFormat = liveSt.cfg.paper; }
            else liveSt.cfg[k] = v === "1";
            await evaSession.paint?.();
            return mountEvangeliosPrint({ state, targetDoc, getEl, dispatchWorker, archiveIndex });
          }
          const effectiveDw = dispatchWorker || evaSession.dispatchWorker || state.dispatchEvangeliosWorker;
          if (act?.startsWith("run-wasm") && typeof effectiveDw === "function") {
            const statusEl = resolve("evangeliosHostedPrintStatus");
            if (evaCtx) {
              const { runEvangeliosWasmExport } = await import("./evangelios_v2_wasm_export.js");
              await runEvangeliosWasmExport({ ...evaCtx, dw: effectiveDw, single: act.endsWith("single"), pin: false, paint: async () => { await evaSession.paint?.(); mountEvangeliosPrint({ state, targetDoc, getEl, dispatchWorker: effectiveDw, archiveIndex }); } });
            } else {
              const res = await effectiveDw({ type: "evangelios-v2-build", lang, book: printSt.printBook || "MRK", paper: printSt.cfg?.paper || "a4", booklet4n: Boolean(printSt.cfg?.booklet4n) });
              if (statusEl && res?.url) statusEl.innerHTML = `<a class="ek-btn-link" href="${escapeAttr(res.url)}" target="_blank" rel="noopener">${isEn ? "Download compiled Gospel PDF" : "Descargar PDF compilado del Evangelio"}</a>`;
            }
          }
        });
      }
    }
    return { mounted: true, workId: "evangelios", hostId: "evangeliosHostedPrintSheetHost" };
  };
}

function buildWorkPlugin({
  workId,
  sectionId,
  tabButtonId,
  langCatalogKey,
  printMode,
  mountStage = null,
  mountReadingOptions = null,
  mountPrint = null,
  mountStudy = null,
  mountShare = null,
}) {
  return Object.freeze({
    workId,
    sectionId,
    tabButtonId,
    langCatalogKey,
    printMode,
    mountStage: mountStage || ((ctx = {}) => defaultStageMount({ ...ctx, workId })),
    mountReadingOptions: mountReadingOptions || (({ targetDoc, getEl }) => {
      const resolve = typeof getEl === "function" ? getEl : (id) => targetDoc?.getElementById?.(id) || null;
      const host = resolve("appearancePopover");
      return { mounted: Boolean(host), workId };
    }),
    mountPrint: mountPrint || (({ targetDoc, getEl }) => {
      const host = (typeof getEl === "function" ? getEl : (id) => targetDoc?.getElementById?.(id) || null)("evangeliosHostedPrintSheetHost");
      if (host) host.hidden = true;
      return { mounted: true, workId, printMode };
    }),
    mountStudy: mountStudy || (({ state }) => ({ mounted: true, workId, studyPriority: state?.activeWork || workId })),
    mountShare: mountShare || (({ state }) => ({ mounted: true, workId, shareTarget: state?.activeWork || workId })),
  });
}

const WORK_PLUGINS = Object.create(null);

export function registerWorkPlugin(pluginSpec = {}) {
  const workId = String(pluginSpec?.workId || "").trim().toLowerCase();
  if (!workId) throw new Error("registerWorkPlugin requires non-empty workId");
  for (const port of REQUIRED_PLUGIN_PORTS) {
    if (typeof pluginSpec[port] !== "function") {
      throw new Error(`WorkPlugin '${workId}' missing required port '${port}()'`);
    }
  }
  const readingPort = typeof pluginSpec.mountReadingOptions === "function"
    ? pluginSpec.mountReadingOptions
    : ({ targetDoc, getEl }) => ({ mounted: Boolean((getEl || ((id) => targetDoc?.getElementById?.(id)))("appearancePopover")), workId });
  const normalized = Object.freeze({ ...pluginSpec, mountReadingOptions: readingPort, workId });
  WORK_PLUGINS[workId] = normalized;
  return normalized;
}

for (const spec of [
  { workId: "biblia", sectionId: "bibleSovereignSection", tabButtonId: "tabWorkBiblia", langCatalogKey: "biblia", printMode: "biblia-3-doses" },
  { workId: "felices", sectionId: "felicesSovereignSection", tabButtonId: "tabWorkFelices", langCatalogKey: "felices", printMode: "plate-and-booklet" },
  { workId: "evangelios", sectionId: "evangeliosSovereignSection", tabButtonId: "tabWorkEvangelios", langCatalogKey: "evangelios", printMode: "booklet-4n", mountPrint: createEvangeliosPrintPort() },
]) {
  registerWorkPlugin(buildWorkPlugin(spec));
}

export function getWorkPlugin(workId = "biblia") {
  const key = String(workId || "biblia").trim().toLowerCase();
  return (Object.hasOwn(WORK_PLUGINS, key) ? WORK_PLUGINS[key] : null) || WORK_PLUGINS.biblia;
}

export function listWorkPlugins() {
  return Object.values(WORK_PLUGINS);
}

export { REQUIRED_PLUGIN_PORTS };
