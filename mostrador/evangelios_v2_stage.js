// Decoupled UI island for Evangelios V2 (2 screens, 1 bottom button, 4 live controls, <= 25 KB w/ core).
import { escapeHtml } from "./bridge_and_chapter.js";
import {
  EVA_V2_BOOKS,
  computeBookletPartsRecommendation,
  expandPlanEncounter,
  filterEncountersByPace,
  resolveEchoCascade4Level,
  resolveEncounterVersesTolerant,
  resolveGuardaForLocale,
  resolveHybridPdfRoute,
  sanitizeInlineSymbolsSvg,
  summarizeEvangeliosShelf,
} from "./evangelios_v2_core.js";
import { resolveLanguageCapabilities, resolveVehicularBridge3Step } from "./language_capability_core.js";

const BOOK_LABELS_ES = { MRK: "Marcos", MAT: "Mateo", LUK: "Lucas", JHN: "Juan" };
const BOOK_LABELS_EN = { MRK: "Mark", MAT: "Matthew", LUK: "Luke", JHN: "John" };

const EVA_V2_CSS = `.eva2{background:#F8F5F0;color:#1C1917;font-family:system-ui,-apple-system,sans-serif;max-width:48rem;margin:0 auto;padding:1rem}.eva2-hd{display:flex;justify-content:space-between;align-items:center;gap:.5rem;margin-bottom:.75rem}.eva2-btn,.eva2-card,.eva2-sel{min-height:48px;min-width:48px;border:1px solid #D6CEC2;background:#FFF;color:#1C1917;border-radius:10px;padding:.55rem .9rem;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:.45rem;text-decoration:none;box-sizing:border-box}.eva2-pri{background:#69300C;color:#FFF;border-color:#69300C}.eva2-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(12.5rem,1fr));gap:.65rem;margin:.75rem 0}.eva2-card{flex-direction:column;align-items:flex-start;text-align:left;width:100%}.eva2-row{display:flex;align-items:center;gap:.4rem}.eva2-badge{font-size:.78rem;padding:.15rem .5rem;border-radius:999px;background:#F3ECE2;color:#1C1917;border:1px solid #D6CEC2}.eva2-compass{display:flex;gap:.35rem;align-items:center;margin:.4rem 0}.eva2-dot{width:11px;height:11px;border-radius:999px;border:1.5px solid #69300C;display:inline-block}.eva2-dot.on{background:#69300C}.eva2-echo{border-left:3px solid #69300C;background:#FFF;padding:.65rem .8rem;border-radius:8px;margin:.6rem 0}.eva2-echo p{margin:.25rem 0 0}.eva2-vv{background:#FFF;border:1px solid #D6CEC2;border-radius:10px;padding:.85rem;line-height:1.65;margin:.6rem 0}.eva2-vv sup{color:#69300C;font-weight:700;margin-right:.2rem}.eva2-vanc{font-weight:700;background:#F8F5F0;padding:.08rem .2rem;border-radius:4px}.eva2-marks{display:flex;justify-content:space-around;background:#FFF;border:1px solid #D6CEC2;border-radius:10px;padding:.55rem;margin:.65rem 0;font-weight:700}.eva2-bar{position:sticky;bottom:.5rem;display:flex;gap:.5rem;padding-top:.4rem}.eva2-sheet{background:#FFF;border:2px solid #69300C;border-radius:12px;padding:.9rem;margin-top:.65rem}.eva2-ctrls{display:grid;grid-template-columns:repeat(auto-fit,minmax(11rem,1fr));gap:.5rem;margin:.6rem 0}.eva2-act{display:flex;gap:.5rem;flex-wrap:wrap}.eva2-warn{background:#FFF;border:1px solid #69300C;color:#1C1917;padding:.55rem .75rem;border-radius:8px;font-size:.88rem;margin:.5rem 0}`;

export function renderEvangeliosShelfHtml(st) {
  const isEn = String(st.uiLocale || "es").startsWith("en");
  const labels = isEn ? BOOK_LABELS_EN : BOOK_LABELS_ES;
  const prodTitle = st.shelf.productMode === "full_series"
    ? (isEn ? "Complete Series (4 Manuals)" : "Serie Completa (4 Manuales Continuos)")
    : st.shelf.productMode === "individual_manuals"
      ? (isEn ? "Individual Manuals" : "Manuales Individuales")
      : (isEn ? "Not available in this language" : "Sin Evangelios en esta lengua");
  const cards = st.shelf.books.map((bk) => {
    const por = bk.isPortion ? `<span class="eva2-badge">${isEn ? "Portion < 85%" : "Porción < 85%"}</span>` : "";
    return `<button type="button" class="eva2-card" data-eva-open-enc="${escapeHtml(bk.firstEncounterId)}" data-eva-book="${escapeHtml(bk.book)}">` +
      `<span class="eva2-row"><svg width="20" height="20" aria-hidden="true"><use href="#ico-book"></use></svg><strong>${escapeHtml(labels[bk.book] || bk.book)}</strong>${por}</span>` +
      `<span>${bk.encounterCount} ${isEn ? "encounters" : "encuentros"} · ${bk.totalVerses} vv.</span></button>`;
  }).join("");
  return `<section class="eva2" data-eva-screen="shelf" dir="${st.guarda.rtl ? "rtl" : "ltr"}">` +
    `<header class="eva2-hd"><h2>${escapeHtml(prodTitle)}</h2><span class="eva2-badge">${escapeHtml(st.lang)}</span></header>` +
    `<div class="eva2-grid">${cards}</div>` +
    `<div class="eva2-bar"><button type="button" id="evaV2PrintBtn" class="eva2-btn eva2-pri" data-eva-action="toggle-print">${isEn ? "Print / Configure" : "Imprimir / Configurar"}</button></div>` +
    `${st.printOpen ? renderEvangeliosPrintSheetHtml(st) : ""}</section>`;
}

export function renderEvangeliosReaderHtml(st) {
  const isEn = String(st.uiLocale || "es").startsWith("en");
  const enc = st.activeEncounter;
  const labels = isEn ? BOOK_LABELS_EN : BOOK_LABELS_ES;
  const compass = [1, 2, 3, 4].map((n) => `<span class="eva2-dot${n === enc.station ? " on" : ""}" title="Estación ${n}"></span>`).join("");
  const versesHtml = st.verses.length > 0
    ? st.verses.map((v) => `<span class="${v.isAnchor ? "eva2-vanc" : ""}"><sup>${v.verse}</sup>${escapeHtml(v.text)} </span>`).join("")
    : `<p>${escapeHtml(st.fallbackNotice || (isEn ? "Portion offline or not translated." : "Porción pendiente de texto completo."))}</p>`;
  const marks = st.guarda.marks.icons;
  const mrkTexts = [st.guarda.sh, st.guarda.q, st.guarda.st];
  return `<section class="eva2" data-eva-screen="reader" dir="${st.guarda.rtl ? "rtl" : "ltr"}">` +
    `<header class="eva2-hd"><button type="button" class="eva2-btn" data-eva-action="back-shelf">← ${isEn ? "Books" : "Manuales"}</button>` +
    `<strong>${escapeHtml(labels[enc.book] || enc.book)} · ${escapeHtml(enc.startRef)}–${escapeHtml(enc.endRef)}</strong>` +
    `<span class="eva2-badge">${escapeHtml(enc.id)}</span></header>` +
    `<div class="eva2-compass"><svg width="22" height="22" aria-hidden="true"><use href="#${escapeHtml(enc.symbolId)}"></use></svg>${compass}</div>` +
    `<aside class="eva2-echo"><strong>${escapeHtml(st.echo.label)}</strong><p>${escapeHtml(st.echo.text)}</p></aside>` +
    `<article class="eva2-vv" lang="${escapeHtml(st.lang)}">${versesHtml}</article>` +
    `<div class="eva2-marks">${marks.map((m, i) => `<span>${m} ${escapeHtml(mrkTexts[i] || "")}</span>`).join("")}</div>` +
    `<div class="eva2-bar">` +
    `${st.prevId ? `<button type="button" class="eva2-btn" data-eva-open-enc="${escapeHtml(st.prevId)}">‹</button>` : ""}` +
    `<button type="button" id="evaV2PrintBtn" class="eva2-btn eva2-pri" data-eva-action="toggle-print">${isEn ? "Print / Configure" : "Imprimir / Configurar"}</button>` +
    `${st.nextId ? `<button type="button" class="eva2-btn" data-eva-open-enc="${escapeHtml(st.nextId)}">›</button>` : ""}` +
    `${st.onOpenBible ? `<button type="button" class="eva2-btn" data-eva-open-bible="${escapeHtml(enc.startRef)}">${isEn ? "Bible" : "Biblia"}</button>` : ""}` +
    `</div>${st.printOpen ? renderEvangeliosPrintSheetHtml(st) : ""}</section>`;
}

export function renderEvangeliosPrintSheetHtml(st) {
  const isEn = String(st.uiLocale || "es").startsWith("en");
  const adv = st.advice?.recommendLibro1N
    ? `<div class="eva2-warn">${isEn ? `Booklet split into ${st.advice.estimatedParts} parts; Book 1..N is lighter to bind.` : `Cuadernillo requiere ${st.advice.estimatedParts} partes; conviene Libro 1..N.`}</div>`
    : "";
  const route = st.route;
  const cta = route.mode === "fast-path"
    ? `<a class="eva2-btn eva2-pri" href="${escapeHtml(route.url)}" target="_blank" rel="noopener">${isEn ? "Download Direct PDF" : "Descargar PDF directo"}</a>`
    : `<button type="button" class="eva2-btn eva2-pri" data-eva-action="run-wasm-pdf">${isEn ? "Generate PDF Offline (WASM)" : "Generar PDF en este dispositivo"}</button>`;
  return `<div id="evaV2PrintSheet" class="eva2-sheet" role="region" aria-label="${isEn ? "Print Options" : "Opciones de impresión"}">` +
    `<div class="eva2-ctrls">` +
    `<label>${isEn ? "Pace" : "Ritmo"}<select class="eva2-sel" data-eva-control="pace"><option value="1y"${st.cfg.pace === "1y" ? " selected" : ""}>1 ${isEn ? "year" : "año"}</option><option value="2y"${st.cfg.pace === "2y" ? " selected" : ""}>2 ${isEn ? "years" : "años"}</option></select></label>` +
    `<label>${isEn ? "Font" : "Letra"}<select class="eva2-sel" data-eva-control="fontPt"><option value="11.5"${st.cfg.fontPt === 11.5 ? " selected" : ""}>11.5 pt</option><option value="13"${st.cfg.fontPt === 13 ? " selected" : ""}>13.0 pt</option></select></label>` +
    `<label>${isEn ? "Diglossic" : "Diglósico"}<select class="eva2-sel" data-eva-control="diglossic"><option value="0"${!st.cfg.diglossic ? " selected" : ""}>${isEn ? "No" : "No"}</option><option value="1"${st.cfg.diglossic ? " selected" : ""}>${isEn ? "Yes" : "Sí"}</option></select></label>` +
    `<label>${isEn ? "Binding" : "Encuadernación"}<select class="eva2-sel" data-eva-control="binding"><option value="book-a4"${!st.cfg.booklet4n && st.cfg.paper === "a4" ? " selected" : ""}>Libro 1..N (A4)</option><option value="book-letter"${!st.cfg.booklet4n && st.cfg.paper === "letter" ? " selected" : ""}>Libro 1..N (Carta)</option><option value="4n-a4"${st.cfg.booklet4n && st.cfg.paper === "a4" ? " selected" : ""}>Cuadernillo 4N (A4)</option><option value="4n-letter"${st.cfg.booklet4n && st.cfg.paper === "letter" ? " selected" : ""}>Cuadernillo 4N (Carta)</option></select></label>` +
    `</div>${adv}<div class="eva2-act">${cta}${st.wasmStatus ? `<span class="eva2-badge">${escapeHtml(st.wasmStatus)}</span>` : ""}</div></div>`;
}

export async function mountEvangeliosV2Stage({
  rootEl,
  dataLayer,
  dispatchWorker = null,
  lang = "es",
  uiLocale = "es",
  initialEncounterId = "",
  initialWeek = "",
  catalog = null,
  doc: explicitDoc = null,
  onOpenBible = null,
} = {}) {
  if (!rootEl || !dataLayer) return null;
  const doc = explicitDoc || rootEl.ownerDocument || (typeof document !== "undefined" ? document : null);
  if (doc && typeof doc.createElement === "function" && !doc.getElementById?.("evaV2Style")) {
    const stEl = doc.createElement("style");
    stEl.id = "evaV2Style";
    stEl.textContent = EVA_V2_CSS;
    doc.head?.appendChild?.(stEl);
  }
  const [planDoc, guardaDoc, rawSvg, archiveIndex] = await Promise.all([
    dataLayer.loadEvangeliosV2Plan(),
    dataLayer.loadEvangeliosV2Guarda(),
    dataLayer.loadEvangeliosV2SymbolDefs(),
    dataLayer.loadEvangeliosV2ArchiveIndex().catch(() => null),
  ]);
  const svgClean = sanitizeInlineSymbolsSvg(rawSvg);
  if (doc && svgClean && typeof doc.createElement === "function" && !doc.getElementById?.("evaV2SvgSprite")) {
    const box = doc.createElement("div");
    box.id = "evaV2SvgSprite";
    box.innerHTML = svgClean;
    doc.body?.prepend?.(box);
  }
  const allEnc = (planDoc?.encounters || []).map(expandPlanEncounter);
  const evaCaps = resolveLanguageCapabilities(lang, { catalog }).evangelios;
  const guarda = resolveGuardaForLocale(guardaDoc, lang, uiLocale);
  const shelf = summarizeEvangeliosShelf(allEnc, evaCaps, archiveIndex, lang);
  const local = {
    screen: initialEncounterId || initialWeek ? "reader" : "shelf",
    encId: initialEncounterId || (initialWeek ? (allEnc.find((e) => e.annualWeek === Number(String(initialWeek).replace(/\D/g, "")))?.id || "mrk-01") : "mrk-01"),
    printOpen: false,
    cfg: { pace: "1y", fontPt: 11.5, diglossic: false, booklet4n: false, paper: "a4" },
    verses: [],
    echo: { level: 4, label: "Guarda", text: guarda.sh || "" },
    wasmStatus: "",
  };

  async function hydrateAndPaint() {
    const activeList = filterEncountersByPace(allEnc, local.cfg.pace);
    const enc = activeList.find((e) => e.id === local.encId) || allEnc.find((e) => e.id === local.encId) || activeList[0] || allEnc[0];
    if (local.screen === "reader" && enc) {
      const bookDoc = await dataLayer.loadBookText(lang, enc.book).catch(() => null);
      const res = resolveEncounterVersesTolerant(enc, bookDoc?.data?.chapters || bookDoc?.chapters || null);
      local.verses = res.verses;
      local.echo = resolveEchoCascade4Level(enc, { guardaLocale: guarda, anchorText: res.verses.find((v) => v.isAnchor)?.text || res.verses[0]?.text || "" });
    }
    const idx = activeList.findIndex((e) => e.id === enc?.id);
    const bk = enc?.book || shelf.books[0]?.book || "MRK";
    const viewModel = {
      lang, uiLocale, guarda, shelf, activeEncounter: enc, verses: local.verses, echo: local.echo,
      printOpen: local.printOpen, cfg: local.cfg, wasmStatus: local.wasmStatus, onOpenBible,
      prevId: idx > 0 ? activeList[idx - 1].id : "",
      nextId: idx >= 0 && idx + 1 < activeList.length ? activeList[idx + 1].id : "",
      advice: computeBookletPartsRecommendation({ totalVerses: (enc?.verseCount || 35) * 24, ...local.cfg }),
      route: resolveHybridPdfRoute({ lang, bookCode: bk, archiveIndex, online: typeof navigator === "undefined" ? true : navigator.onLine !== false, ...local.cfg }),
    };
    rootEl.innerHTML = local.screen === "reader" ? renderEvangeliosReaderHtml(viewModel) : renderEvangeliosShelfHtml(viewModel);
  }

  if (typeof rootEl.addEventListener === "function") rootEl.addEventListener("click", async (ev) => {
    const t = ev.target?.closest?.("[data-eva-open-enc],[data-eva-action],[data-eva-open-bible]");
    if (!t) return;
    if (t.dataset.evaOpenEnc) { local.encId = t.dataset.evaOpenEnc; local.screen = "reader"; await hydrateAndPaint(); return; }
    if (t.dataset.evaOpenBible && typeof onOpenBible === "function") { onOpenBible(t.dataset.evaOpenBible); return; }
    if (t.dataset.evaAction === "back-shelf") { local.screen = "shelf"; await hydrateAndPaint(); return; }
    if (t.dataset.evaAction === "toggle-print") { local.printOpen = !local.printOpen; await hydrateAndPaint(); return; }
    if (t.dataset.evaAction === "run-wasm-pdf" && typeof dispatchWorker === "function") {
      const bk = (allEnc.find((e) => e.id === local.encId)?.book) || "MRK";
      const bkEncs = allEnc.filter((e) => e.book === bk);
      const bookDoc = await dataLayer.loadBookText(lang, bk).catch(() => null);
      const chapters = bookDoc?.data?.chapters || bookDoc?.chapters || null;
      const vehLang = resolveVehicularBridge3Step(lang, null, { catalog });
      const vehDoc = local.cfg.diglossic ? await dataLayer.loadBookText(vehLang, bk).catch(() => null) : null;
      const vehChapters = vehDoc?.data?.chapters || vehDoc?.chapters || null;
      const toReqEncs = (chs) => bkEncs.map((e) => ({ ...e, verses: resolveEncounterVersesTolerant(e, chs).verses }));
      local.wasmStatus = "WASM...";
      await hydrateAndPaint();
      const res = await dispatchWorker({
        type: "RENDER_EVANGELIOS_V2", langCode: lang, bookCode: bk, bookTitle: `${bk} (${lang})`,
        script: guarda.sc, editionId: local.cfg.diglossic ? 18 : 17,
        booklet4n: local.cfg.booklet4n, letter: local.cfg.paper === "letter",
        largePrint13pt: local.cfg.fontPt >= 13, twoYearPlan: local.cfg.pace === "2y",
        guarda: { stepLabel: "Paso", retell: guarda.r, shine: guarda.sh, question: guarda.q, step: guarda.st, isRtl: guarda.rtl },
        encounters: toReqEncs(chapters),
        vehicularEncounters: local.cfg.diglossic && vehChapters ? toReqEncs(vehChapters) : undefined,
      });
      local.wasmStatus = res?.parts?.length ? `${res.parts.length} PDF(s)` : "Offline";
      await hydrateAndPaint();
    }
  });

  if (typeof rootEl.addEventListener === "function") rootEl.addEventListener("change", async (ev) => {
    const ctrl = ev.target?.dataset?.evaControl;
    if (!ctrl) return;
    if (ctrl === "pace") local.cfg.pace = ev.target.value === "2y" ? "2y" : "1y";
    else if (ctrl === "fontPt") local.cfg.fontPt = Number(ev.target.value) >= 13 ? 13 : 11.5;
    else if (ctrl === "diglossic") local.cfg.diglossic = ev.target.value === "1";
    else if (ctrl === "binding") {
      const v = ev.target.value;
      local.cfg.booklet4n = v.startsWith("4n");
      local.cfg.paper = v.endsWith("letter") ? "letter" : "a4";
    }
    await hydrateAndPaint();
  });

  await hydrateAndPaint();
  return { refresh: hydrateAndPaint, getState: () => ({ ...local, cfg: { ...local.cfg } }) };
}
