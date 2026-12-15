import * as pdfjsLib from "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.min.mjs";

pdfjsLib.GlobalWorkerOptions.workerSrc =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs";

const i18n = {
  vi: {
    subtitle: "Dán PDF / PPTX • Xem nội dung • Tải ảnh từng trang",
    pasteBtn: "Dán file",
    openFile: "Chọn file",
    dropTitle: "Thả file PDF hoặc PowerPoint (.pptx) vào đây",
    heroTitle: "Dán (Ctrl+V) hoặc kéo thả file PDF / PowerPoint vào đây",
    heroDesc:
      "Hỗ trợ <strong>.pdf</strong> và <strong>.pptx</strong>. Xử lý 100% trên trình duyệt, bảo mật tuyệt đối — không tải file lên server.",
    chooseFromDevice: "Chọn file từ máy",
    tryDemo: "Thử với file mẫu",
    searchPlaceholder: "Tìm chữ trong trang...",
    gridView: "Lưới",
    listView: "Danh sách",
    presentBtn: "Trình chiếu",
    extractTextBtn: "Xem Text",
    selectAll: "Chọn tất cả",
    deselectAll: "Bỏ chọn",
    applyRange: "Chọn",
    downloadZip: "Tải ảnh đã chọn (.ZIP)",
    extractedTextTitle: "Nội dung văn bản",
    copyAll: "Copy tất cả",
    downloadPage: "Tải ảnh trang này",
    selectedCount: (n) => `Đã chọn: ${n}`,
    pageLabel: (n) => `Trang ${n}`,
    slideLabel: (n) => `Slide ${n}`,
    pagesUnit: (t, n) => `${n} ${t === "pdf" ? "trang" : "slide"}`,
    loadingDoc: "Đang đọc và dựng trang...",
    exportingZip: (i, total) => `Đang xuất ảnh ${i}/${total}...`,
    copiedToast: "Đã sao chép văn bản!",
    noTextToast: "Trang này không có văn bản.",
    unsupportedToast: "Chỉ hỗ trợ file .pdf hoặc .pptx (PowerPoint 2007+).",
    pasteHintToast: "Nhấn Ctrl+V (hoặc Cmd+V) để dán file PDF / PPTX từ clipboard!",
  },
  en: {
    subtitle: "Paste PDF / PPTX • View Content • Export Page Images",
    pasteBtn: "Paste file",
    openFile: "Open file",
    dropTitle: "Drop your PDF or PowerPoint (.pptx) file here",
    heroTitle: "Paste (Ctrl+V) or drag & drop PDF / PowerPoint here",
    heroDesc:
      "Supports <strong>.pdf</strong> and <strong>.pptx</strong>. 100% client-side in your browser — your files never leave your device.",
    chooseFromDevice: "Choose file",
    tryDemo: "Try sample file",
    searchPlaceholder: "Search text...",
    gridView: "Grid",
    listView: "List",
    presentBtn: "Present",
    extractTextBtn: "View Text",
    selectAll: "Select all",
    deselectAll: "Deselect",
    applyRange: "Apply",
    downloadZip: "Download selected (.ZIP)",
    extractedTextTitle: "Extracted Text",
    copyAll: "Copy all",
    downloadPage: "Download this image",
    selectedCount: (n) => `Selected: ${n}`,
    pageLabel: (n) => `Page ${n}`,
    slideLabel: (n) => `Slide ${n}`,
    pagesUnit: (t, n) => `${n} ${t === "pdf" ? "pages" : "slides"}`,
    loadingDoc: "Parsing and rendering...",
    exportingZip: (i, total) => `Exporting image ${i}/${total}...`,
    copiedToast: "Copied to clipboard!",
    noTextToast: "No text found on this page.",
    unsupportedToast: "Only .pdf and .pptx files are supported.",
    pasteHintToast: "Press Ctrl+V (or Cmd+V) to paste a PDF / PPTX file from clipboard!",
  },
};

const state = {
  lang: localStorage.getItem("docsnap_lang") || "vi",
  theme: localStorage.getItem("docsnap_theme") || "dark",
  docType: null, // 'pdf' | 'pptx'
  fileName: "",
  fileSize: 0,
  pdfDoc: null,
  pptxDoc: null,
  pages: [], // { index, text, notes?, selected, cardEl }
  lightboxIdx: 0,
};

const $ = (id) => document.getElementById(id);

function t(key, ...args) {
  const val = i18n[state.lang][key];
  return typeof val === "function" ? val(...args) : val;
}

function applyI18n() {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const k = el.dataset.i18n;
    if (i18n[state.lang][k]) el.innerHTML = i18n[state.lang][k];
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const k = el.dataset.i18nPlaceholder;
    if (i18n[state.lang][k]) el.placeholder = i18n[state.lang][k];
  });
  $("btnLang").textContent = state.lang.toUpperCase();
  updateSelectedCounter();
}

function showToast(msg) {
  const toast = $("toast");
  toast.textContent = msg;
  toast.classList.remove("hidden");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.add("hidden"), 2800);
}

function setLoading(active, text = "") {
  $("loadingText").textContent = text || t("loadingDoc");
  $("loadingOverlay").classList.toggle("hidden", !active);
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// Theme & Language
document.documentElement.setAttribute("data-theme", state.theme);
$("btnTheme").addEventListener("click", () => {
  state.theme = state.theme === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", state.theme);
  localStorage.setItem("docsnap_theme", state.theme);
});

$("btnLang").addEventListener("click", () => {
  state.lang = state.lang === "vi" ? "en" : "vi";
  localStorage.setItem("docsnap_lang", state.lang);
  applyI18n();
});

$("btnPasteHint").addEventListener("click", () => showToast(t("pasteHintToast")));

// File Input, Drag & Drop, and Ctrl+V Paste
$("fileInput").addEventListener("change", (e) => {
  if (e.target.files?.[0]) handleFile(e.target.files[0]);
  e.target.value = "";
});

window.addEventListener("paste", (e) => {
  const items = e.clipboardData?.items;
  if (!items) return;
  for (const item of items) {
    if (item.kind === "file") {
      const file = item.getAsFile();
      if (file) {
        e.preventDefault();
        handleFile(file);
        return;
      }
    }
  }
});

let dragCounter = 0;
window.addEventListener("dragenter", (e) => {
  e.preventDefault();
  dragCounter++;
  $("dropOverlay").classList.remove("hidden");
});
window.addEventListener("dragleave", () => {
  dragCounter--;
  if (dragCounter <= 0) {
    dragCounter = 0;
    $("dropOverlay").classList.add("hidden");
  }
});
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => {
  e.preventDefault();
  dragCounter = 0;
  $("dropOverlay").classList.add("hidden");
  const file = e.dataTransfer?.files?.[0];
  if (file) handleFile(file);
});

$("btnDemoPptx").addEventListener("click", async () => {
  const blob = await window.PptxEngine.createDemoPptxBlob();
  const demoFile = new File([blob], "DocSnap-Demo.pptx", {
    type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  });
  handleFile(demoFile);
});

async function handleFile(file) {
  const name = file.name.toLowerCase();
  const isPdf = name.endsWith(".pdf") || file.type === "application/pdf";
  const isPptx =
    name.endsWith(".pptx") ||
    file.type ===
      "application/vnd.openxmlformats-officedocument.presentationml.presentation";

  if (!isPdf && !isPptx) {
    showToast(t("unsupportedToast"));
    return;
  }

  // Cleanup previous document
  if (state.pptxDoc?.cleanup) state.pptxDoc.cleanup();
  state.pdfDoc = null;
  state.pptxDoc = null;
  state.pages = [];
  $("pagesContainer").innerHTML = "";

  state.docType = isPdf ? "pdf" : "pptx";
  state.fileName = file.name;
  state.fileSize = file.size;

  setLoading(true, t("loadingDoc"));
  try {
    const buffer = await file.arrayBuffer();
    if (isPdf) {
      await loadPdf(buffer);
    } else {
      await loadPptx(buffer);
    }

    $("emptyState").classList.add("hidden");
    $("workspace").classList.remove("hidden");
    $("docBadge").textContent = state.docType.toUpperCase();
    $("docName").textContent = state.fileName;
    $("docStats").textContent = `${t("pagesUnit", state.docType, state.pages.length)} • ${formatBytes(state.fileSize)}`;
    renderTextPanel();
    updateSelectedCounter();
  } catch (err) {
    console.error(err);
    showToast(`Lỗi: ${err.message}`);
  } finally {
    setLoading(false);
  }
}

async function loadPdf(buffer) {
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  state.pdfDoc = pdf;

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const text = textContent.items.map((it) => it.str).join(" ").replace(/\s+/g, " ").trim();

    const viewport = page.getViewport({ scale: 1.2 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;

    const pageObj = { index: i, text, notes: "", selected: false };
    const card = buildPageCard(pageObj, canvas);
    pageObj.cardEl = card;
    state.pages.push(pageObj);
    $("pagesContainer").appendChild(card);
  }
}

async function loadPptx(buffer) {
  const pptx = await window.PptxEngine.parsePptx(buffer);
  state.pptxDoc = pptx;

  for (const slide of pptx.slides) {
    const { wrapper } = window.PptxEngine.renderSlideToElement(slide, 360);
    const pageObj = {
      index: slide.index,
      text: slide.text,
      notes: slide.notes,
      selected: false,
      slideData: slide,
    };
    const card = buildPageCard(pageObj, wrapper);
    pageObj.cardEl = card;
    state.pages.push(pageObj);
    $("pagesContainer").appendChild(card);
  }
}

function buildPageCard(pageObj, previewEl) {
  const card = document.createElement("article");
  card.className = "page-card";
  card.dataset.index = pageObj.index;

  const thumbWrap = document.createElement("div");
  thumbWrap.className = "page-thumb-wrap";
  thumbWrap.appendChild(previewEl);

  // Selection checkbox
  const cbWrap = document.createElement("label");
  cbWrap.className = "page-checkbox-wrap";
  cbWrap.addEventListener("click", (e) => e.stopPropagation());
  const cb = document.createElement("input");
  cb.type = "checkbox";
  cb.addEventListener("change", () => {
    pageObj.selected = cb.checked;
    card.classList.toggle("selected", cb.checked);
    updateSelectedCounter();
  });
  const labelText = document.createElement("span");
  labelText.textContent =
    state.docType === "pdf" ? `#${pageObj.index}` : `S${pageObj.index}`;
  cbWrap.append(cb, labelText);
  thumbWrap.appendChild(cbWrap);

  thumbWrap.addEventListener("click", () => openLightbox(pageObj.index - 1));

  // Footer
  const footer = document.createElement("div");
  footer.className = "page-card-footer";

  const snippet = document.createElement("span");
  snippet.className = "page-snippet";
  snippet.textContent = pageObj.text || (state.docType === "pdf" ? t("pageLabel", pageObj.index) : t("slideLabel", pageObj.index));

  const actions = document.createElement("div");
  actions.className = "page-actions";

  const btnCopy = document.createElement("button");
  btnCopy.className = "btn btn-xs btn-ghost";
  btnCopy.title = "Copy text";
  btnCopy.textContent = "📋";
  btnCopy.addEventListener("click", () => {
    if (!pageObj.text) return showToast(t("noTextToast"));
    navigator.clipboard.writeText(pageObj.text);
    showToast(t("copiedToast"));
  });

  const btnDl = document.createElement("button");
  btnDl.className = "btn btn-xs btn-outline";
  btnDl.title = t("downloadPage");
  btnDl.textContent = "⬇";
  btnDl.addEventListener("click", () => downloadSinglePage(pageObj.index));

  actions.append(btnCopy, btnDl);
  footer.append(snippet, actions);
  card.append(thumbWrap, footer);
  return card;
}

// Render high-res image Blob for a given page/slide
async function renderPageToBlob(pageIndex, format = "png", scale = 2) {
  const mime = format === "jpeg" ? "image/jpeg" : format === "webp" ? "image/webp" : "image/png";
  const quality = format === "png" ? undefined : 0.92;

  if (state.docType === "pdf") {
    const page = await state.pdfDoc.getPage(pageIndex);
    const viewport = page.getViewport({ scale: scale * 1.5 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d");
    if (format === "jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    await page.render({ canvasContext: ctx, viewport }).promise;
    return await new Promise((res) => canvas.toBlob(res, mime, quality));
  } else {
    const slide = state.pptxDoc.slides[pageIndex - 1];
    const { wrapper, stage } = window.PptxEngine.renderSlideToElement(slide, slide.widthPx);
    stage.style.transform = "none";
    wrapper.style.position = "fixed";
    wrapper.style.left = "-99999px";
    wrapper.style.top = "0";
    wrapper.style.width = `${slide.widthPx}px`;
    wrapper.style.height = `${slide.heightPx}px`;
    document.body.appendChild(wrapper);
    try {
      const canvas = await window.html2canvas(stage, {
        scale,
        useCORS: true,
        backgroundColor: slide.bgColor || "#ffffff",
      });
      return await new Promise((res) => canvas.toBlob(res, mime, quality));
    } finally {
      document.body.removeChild(wrapper);
    }
  }
}

async function downloadSinglePage(pageIndex) {
  const format = $("exportFormat").value;
  const scale = parseInt($("exportScale").value, 10);
  setLoading(true, t("exportingZip", 1, 1));
  try {
    const blob = await renderPageToBlob(pageIndex, format, scale);
    const baseName = state.fileName.replace(/\.[^.]+$/, "");
    triggerDownload(blob, `${baseName}_page-${pageIndex}.${format}`);
  } finally {
    setLoading(false);
  }
}

$("btnDownloadZip").addEventListener("click", async () => {
  const selected = state.pages.filter((p) => p.selected);
  if (!selected.length) return;
  const format = $("exportFormat").value;
  const scale = parseInt($("exportScale").value, 10);
  const baseName = state.fileName.replace(/\.[^.]+$/, "");
  const zip = new JSZip();

  setLoading(true, t("exportingZip", 0, selected.length));
  try {
    for (let i = 0; i < selected.length; i++) {
      const p = selected[i];
      $("loadingText").textContent = t("exportingZip", i + 1, selected.length);
      const blob = await renderPageToBlob(p.index, format, scale);
      zip.file(`${baseName}_page-${String(p.index).padStart(3, "0")}.${format}`, blob);
    }
    const zipBlob = await zip.generateAsync({ type: "blob" });
    triggerDownload(zipBlob, `${baseName}_images.zip`);
  } finally {
    setLoading(false);
  }
});

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Selection Controls
function setAllSelected(val) {
  state.pages.forEach((p) => {
    p.selected = val;
    p.cardEl.classList.toggle("selected", val);
    p.cardEl.querySelector('input[type="checkbox"]').checked = val;
  });
  updateSelectedCounter();
}

function updateSelectedCounter() {
  const count = state.pages.filter((p) => p.selected).length;
  $("selectedCounter").textContent = t("selectedCount", count);
  $("btnDownloadZip").disabled = count === 0;
}

$("btnSelectAll").addEventListener("click", () => setAllSelected(true));
$("btnDeselectAll").addEventListener("click", () => setAllSelected(false));

$("btnApplyRange").addEventListener("click", () => {
  const raw = $("rangeInput").value.trim();
  if (!raw) return;
  const chosen = new Set();
  raw.split(",").forEach((part) => {
    const m = part.trim().match(/^(\d+)(?:-(\d+))?$/);
    if (!m) return;
    const start = parseInt(m[1], 10);
    const end = m[2] ? parseInt(m[2], 10) : start;
    for (let i = Math.min(start, end); i <= Math.max(start, end); i++) {
      chosen.add(i);
    }
  });
  state.pages.forEach((p) => {
    const sel = chosen.has(p.index);
    p.selected = sel;
    p.cardEl.classList.toggle("selected", sel);
    p.cardEl.querySelector('input[type="checkbox"]').checked = sel;
  });
  updateSelectedCounter();
});

// Search
$("searchInput").addEventListener("input", () => {
  const q = $("searchInput").value.trim().toLowerCase();
  let matches = 0;
  state.pages.forEach((p) => {
    const hit = q && (p.text.toLowerCase().includes(q) || (p.notes || "").toLowerCase().includes(q));
    p.cardEl.classList.toggle("match-highlight", Boolean(hit));
    if (hit) matches++;
  });
  $("searchCount").textContent = q ? `${matches}/${state.pages.length}` : "";
});

// Grid vs List view
$("btnGridView").addEventListener("click", () => {
  $("pagesContainer").classList.remove("list-view");
  $("btnGridView").classList.add("active");
  $("btnListView").classList.remove("active");
});
$("btnListView").addEventListener("click", () => {
  $("pagesContainer").classList.add("list-view");
  $("btnListView").classList.add("active");
  $("btnGridView").classList.remove("active");
});

// Text Extraction Panel
$("btnToggleTextPanel").addEventListener("click", () => {
  $("textPanel").classList.toggle("hidden");
});
$("btnCloseTextPanel").addEventListener("click", () => {
  $("textPanel").classList.add("hidden");
});

function renderTextPanel() {
  const container = $("textPanelContent");
  container.innerHTML = "";
  state.pages.forEach((p) => {
    const block = document.createElement("div");
    block.className = "text-block";
    const head = document.createElement("div");
    head.className = "text-block-head";
    head.innerHTML = `<span>${state.docType === "pdf" ? t("pageLabel", p.index) : t("slideLabel", p.index)}</span>`;
    const pre = document.createElement("pre");
    pre.textContent = p.text || "—";
    block.append(head, pre);
    if (p.notes) {
      const notesEl = document.createElement("pre");
      notesEl.style.marginTop = "6px";
      notesEl.style.color = "var(--accent)";
      notesEl.textContent = `Notes: ${p.notes}`;
      block.appendChild(notesEl);
    }
    container.appendChild(block);
  });
}

function buildCombinedText(asMarkdown = false) {
  return state.pages
    .map((p) => {
      const title = `${state.docType === "pdf" ? "Page" : "Slide"} ${p.index}`;
      const header = asMarkdown ? `## ${title}\n\n` : `=== ${title} ===\n`;
      const notes = p.notes ? `\n\n> Notes: ${p.notes}` : "";
      return `${header}${p.text || ""}${notes}`;
    })
    .join("\n\n");
}

$("btnCopyAllText").addEventListener("click", () => {
  navigator.clipboard.writeText(buildCombinedText(false));
  showToast(t("copiedToast"));
});
$("btnDownloadTxt").addEventListener("click", () => {
  const baseName = state.fileName.replace(/\.[^.]+$/, "");
  triggerDownload(new Blob([buildCombinedText(false)], { type: "text/plain" }), `${baseName}.txt`);
});
$("btnDownloadMd").addEventListener("click", () => {
  const baseName = state.fileName.replace(/\.[^.]+$/, "");
  triggerDownload(new Blob([buildCombinedText(true)], { type: "text/markdown" }), `${baseName}.md`);
});

// Lightbox Presentation Mode
$("btnPresent").addEventListener("click", () => {
  if (state.pages.length) openLightbox(0);
});
$("btnLightboxClose").addEventListener("click", closeLightbox);
$("btnPrevSlide").addEventListener("click", () => stepLightbox(-1));
$("btnNextSlide").addEventListener("click", () => stepLightbox(1));
$("btnLightboxDownload").addEventListener("click", () => {
  downloadSinglePage(state.lightboxIdx + 1);
});

window.addEventListener("keydown", (e) => {
  if ($("lightbox").classList.contains("hidden")) return;
  if (e.key === "Escape") closeLightbox();
  if (e.key === "ArrowLeft") stepLightbox(-1);
  if (e.key === "ArrowRight") stepLightbox(1);
});

async function openLightbox(idx) {
  state.lightboxIdx = idx;
  $("lightbox").classList.remove("hidden");
  await renderLightboxPage();
}

function closeLightbox() {
  $("lightbox").classList.add("hidden");
  $("lightboxContent").innerHTML = "";
}

async function stepLightbox(delta) {
  const next = state.lightboxIdx + delta;
  if (next < 0 || next >= state.pages.length) return;
  state.lightboxIdx = next;
  await renderLightboxPage();
}

async function renderLightboxPage() {
  const pageNum = state.lightboxIdx + 1;
  $("lightboxCounter").textContent = `${pageNum} / ${state.pages.length}`;
  const container = $("lightboxContent");
  container.innerHTML = "";

  const maxW = Math.min(window.innerWidth - 140, 1100);
  if (state.docType === "pdf") {
    const page = await state.pdfDoc.getPage(pageNum);
    const baseVp = page.getViewport({ scale: 1 });
    const scale = Math.min(maxW / baseVp.width, (window.innerHeight - 130) / baseVp.height, 2.2);
    const vp = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = vp.width;
    canvas.height = vp.height;
    await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
    container.appendChild(canvas);
  } else {
    const slide = state.pptxDoc.slides[state.lightboxIdx];
    const targetW = Math.min(maxW, (window.innerHeight - 130) * (slide.widthPx / slide.heightPx));
    const { wrapper } = window.PptxEngine.renderSlideToElement(slide, targetW);
    container.appendChild(wrapper);
  }
}

applyI18n();
