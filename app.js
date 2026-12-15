import * as pdfjsLib from "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.min.mjs";

pdfjsLib.GlobalWorkerOptions.workerSrc =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs";

const i18n = {
  vi: {
    subtitle: "Dán PDF / PPTX / DOCX / XLSX / Ảnh • Tải ảnh & PDF từng trang",
    pasteBtn: "Dán file / ảnh",
    openFile: "Chọn file",
    dropTitle: "Thả file PDF, PowerPoint, Word, Excel, Markdown hoặc Ảnh vào đây",
    heroTitle: "Dán (Ctrl+V) hoặc kéo thả tài liệu & ảnh vào đây",
    heroDesc:
      "Hỗ trợ <strong>.pdf, .pptx, .docx, .xlsx, .csv, .md, .txt</strong> và <strong>ảnh chụp màn hình</strong>. Xử lý 100% trên trình duyệt, không tải file lên server.",
    chooseFromDevice: "Chọn file từ máy",
    tryDemo: "Thử với file mẫu",
    searchPlaceholder: "Tìm chữ trong trang...",
    gridView: "Lưới",
    listView: "Danh sách",
    presentBtn: "Trình chiếu",
    extractTextBtn: "Xem Text",
    selectAll: "Chọn tất cả",
    deselectAll: "Bỏ chọn",
    invertSelect: "Đảo chọn",
    applyRange: "Chọn",
    exportPdf: "Xuất .PDF",
    downloadZip: "Tải ảnh (.ZIP)",
    extractedTextTitle: "Nội dung văn bản",
    copyAll: "Copy tất cả",
    downloadPage: "Tải ảnh trang này",
    selectedCount: (n) => `Đã chọn: ${n}`,
    pageLabel: (n) => `Trang ${n}`,
    slideLabel: (n) => `Slide ${n}`,
    sheetLabel: (n) => `Sheet ${n}`,
    pagesUnit: (t, n) => {
      const unit = t === "pptx" ? "slide" : t === "xlsx" ? "sheet" : "trang";
      return `${n} ${unit}`;
    },
    loadingDoc: "Đang đọc và dựng trang...",
    exportingZip: (i, total) => `Đang xuất ảnh ${i}/${total}...`,
    exportingPdf: (i, total) => `Đang tạo PDF ${i}/${total}...`,
    copiedToast: "Đã sao chép văn bản!",
    noTextToast: "Trang này không có văn bản.",
    unsupportedToast: "Định dạng chưa hỗ trợ. Hãy dùng PDF, PPTX, DOCX, XLSX, CSV, MD, TXT hoặc Ảnh.",
    pasteHintToast: "Nhấn Ctrl+V (hoặc Cmd+V) để dán file hoặc ảnh chụp màn hình!",
  },
  en: {
    subtitle: "Paste PDF / PPTX / DOCX / XLSX / Images • Export Pages & PDF",
    pasteBtn: "Paste file / img",
    openFile: "Open file",
    dropTitle: "Drop PDF, PowerPoint, Word, Excel, Markdown or Images here",
    heroTitle: "Paste (Ctrl+V) or drag & drop documents & images here",
    heroDesc:
      "Supports <strong>.pdf, .pptx, .docx, .xlsx, .csv, .md, .txt</strong> & <strong>screenshots</strong>. 100% client-side in your browser.",
    chooseFromDevice: "Choose file",
    tryDemo: "Try sample file",
    searchPlaceholder: "Search text...",
    gridView: "Grid",
    listView: "List",
    presentBtn: "Present",
    extractTextBtn: "View Text",
    selectAll: "Select all",
    deselectAll: "Deselect",
    invertSelect: "Invert",
    applyRange: "Apply",
    exportPdf: "Export .PDF",
    downloadZip: "Download (.ZIP)",
    extractedTextTitle: "Extracted Text",
    copyAll: "Copy all",
    downloadPage: "Download this image",
    selectedCount: (n) => `Selected: ${n}`,
    pageLabel: (n) => `Page ${n}`,
    slideLabel: (n) => `Slide ${n}`,
    sheetLabel: (n) => `Sheet ${n}`,
    pagesUnit: (t, n) => {
      const unit = t === "pptx" ? "slides" : t === "xlsx" ? "sheets" : "pages";
      return `${n} ${unit}`;
    },
    loadingDoc: "Parsing and rendering...",
    exportingZip: (i, total) => `Exporting image ${i}/${total}...`,
    exportingPdf: (i, total) => `Building PDF ${i}/${total}...`,
    copiedToast: "Copied to clipboard!",
    noTextToast: "No text found on this page.",
    unsupportedToast: "Unsupported format. Use PDF, PPTX, DOCX, XLSX, CSV, MD, TXT or Images.",
    pasteHintToast: "Press Ctrl+V (or Cmd+V) to paste a file or screenshot!",
  },
};

const state = {
  lang: localStorage.getItem("docsnap_lang") || "vi",
  theme: localStorage.getItem("docsnap_theme") || "dark",
  docType: null, // 'pdf' | 'pptx' | 'docx' | 'xlsx' | 'md' | 'txt' | 'image'
  fileName: "",
  fileSize: 0,
  pdfDoc: null,
  pptxDoc: null,
  objectUrls: [],
  pages: [], // { index, text, notes?, html?, imgUrl?, selected, cardEl }
  lightboxIdx: 0,
  lightboxRotation: 0,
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
  showToast._timer = setTimeout(() => toast.classList.add("hidden"), 3000);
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

// File Input, Drag & Drop, and Ctrl+V Paste (Files & Clipboard Screenshots)
$("fileInput").addEventListener("change", (e) => {
  if (e.target.files?.length) handleFiles(Array.from(e.target.files));
  e.target.value = "";
});

window.addEventListener("paste", (e) => {
  const items = e.clipboardData?.items;
  if (!items) return;
  const files = [];
  for (const item of items) {
    if (item.kind === "file") {
      const file = item.getAsFile();
      if (file) files.push(file);
    }
  }
  if (files.length) {
    e.preventDefault();
    handleFiles(files);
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
  if (e.dataTransfer?.files?.length) {
    handleFiles(Array.from(e.dataTransfer.files));
  }
});

$("btnDemoPptx").addEventListener("click", async () => {
  const blob = await window.PptxEngine.createDemoPptxBlob();
  const demoFile = new File([blob], "DocSnap-Demo.pptx", {
    type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  });
  handleFiles([demoFile]);
});

function resetWorkspace() {
  if (state.pptxDoc?.cleanup) state.pptxDoc.cleanup();
  state.objectUrls.forEach((u) => URL.revokeObjectURL(u));
  state.objectUrls = [];
  state.pdfDoc = null;
  state.pptxDoc = null;
  state.pages = [];
  $("pagesContainer").innerHTML = "";
}

function getFileCategory(file) {
  const name = (file.name || "").toLowerCase();
  const type = (file.type || "").toLowerCase();
  if (name.endsWith(".pdf") || type === "application/pdf") return "pdf";
  if (name.endsWith(".pptx") || type.includes("presentationml")) return "pptx";
  if (name.endsWith(".docx") || type.includes("wordprocessingml")) return "docx";
  if (
    name.endsWith(".xlsx") ||
    name.endsWith(".xls") ||
    name.endsWith(".csv") ||
    type.includes("spreadsheetml")
  )
    return "xlsx";
  if (name.endsWith(".md") || name.endsWith(".markdown")) return "md";
  if (name.endsWith(".txt") || name.endsWith(".json") || name.endsWith(".log") || type.startsWith("text/"))
    return "txt";
  if (type.startsWith("image/") || /\.(png|jpe?g|webp|gif|svg|bmp)$/i.test(name))
    return "image";
  return null;
}

async function handleFiles(files) {
  if (!files.length) return;
  const allImages = files.every((f) => getFileCategory(f) === "image");
  const primary = files[0];
  const cat = allImages ? "image" : getFileCategory(primary);

  if (!cat) {
    showToast(t("unsupportedToast"));
    return;
  }

  resetWorkspace();
  state.docType = cat;
  state.fileName =
    allImages && files.length > 1
      ? `${files.length}_images`
      : primary.name || `pasted-${Date.now()}.png`;
  state.fileSize = files.reduce((sum, f) => sum + (f.size || 0), 0);

  setLoading(true, t("loadingDoc"));
  try {
    if (cat === "pdf") {
      await loadPdf(await primary.arrayBuffer());
    } else if (cat === "pptx") {
      await loadPptx(await primary.arrayBuffer());
    } else if (cat === "docx") {
      await loadDocx(await primary.arrayBuffer());
    } else if (cat === "xlsx") {
      await loadSpreadsheet(await primary.arrayBuffer());
    } else if (cat === "md" || cat === "txt") {
      await loadTextOrMarkdown(await primary.text(), cat === "md");
    } else if (cat === "image") {
      await loadImages(files);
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

function renderHtmlSheetToElement(htmlContent, targetWidth) {
  const baseWidth = 794;
  const scale = targetWidth / baseWidth;
  const sheet = document.createElement("div");
  sheet.className = "doc-page-sheet";
  sheet.innerHTML = htmlContent;
  sheet.style.transform = `scale(${scale})`;

  const wrapper = document.createElement("div");
  wrapper.style.width = `${targetWidth}px`;
  wrapper.style.height = `${Math.round(560 * scale)}px`;
  wrapper.style.overflow = "hidden";
  wrapper.style.position = "relative";
  wrapper.appendChild(sheet);
  return { wrapper, sheet };
}

function chunkHtmlElements(containerEl, maxCharsPerPage = 1800) {
  const chunks = [];
  let currentHtml = "";
  let currentText = "";

  for (const child of containerEl.children) {
    const html = child.outerHTML;
    const txt = child.textContent || "";
    if (currentText.length + txt.length > maxCharsPerPage && currentHtml) {
      chunks.push({ html: currentHtml, text: currentText.trim() });
      currentHtml = html;
      currentText = txt + "\n";
    } else {
      currentHtml += html;
      currentText += txt + "\n";
    }
  }
  if (currentHtml || !chunks.length) {
    chunks.push({ html: currentHtml || "<p>(Trống)</p>", text: currentText.trim() });
  }
  return chunks;
}

async function loadDocx(buffer) {
  const result = await window.mammoth.convertToHtml({ arrayBuffer: buffer });
  const temp = document.createElement("div");
  temp.innerHTML = result.value;
  const chunks = chunkHtmlElements(temp, 1800);

  chunks.forEach((chunk, idx) => {
    const { wrapper } = renderHtmlSheetToElement(chunk.html, 340);
    const pageObj = {
      index: idx + 1,
      text: chunk.text,
      html: chunk.html,
      notes: "",
      selected: false,
    };
    const card = buildPageCard(pageObj, wrapper);
    pageObj.cardEl = card;
    state.pages.push(pageObj);
    $("pagesContainer").appendChild(card);
  });
}

async function loadSpreadsheet(buffer) {
  const wb = window.XLSX.read(buffer, { type: "array" });
  wb.SheetNames.forEach((sheetName, idx) => {
    const ws = wb.Sheets[sheetName];
    const tableHtml = window.XLSX.utils.sheet_to_html(ws);
    const csvText = window.XLSX.utils.sheet_to_csv(ws).trim();
    const html = `<h3>${sheetName}</h3>${tableHtml}`;
    const { wrapper } = renderHtmlSheetToElement(html, 340);
    const pageObj = {
      index: idx + 1,
      text: `[${sheetName}]\n${csvText}`,
      html,
      notes: "",
      selected: false,
    };
    const card = buildPageCard(pageObj, wrapper);
    pageObj.cardEl = card;
    state.pages.push(pageObj);
    $("pagesContainer").appendChild(card);
  });
}

async function loadTextOrMarkdown(text, isMarkdown) {
  const temp = document.createElement("div");
  if (isMarkdown) {
    temp.innerHTML = window.marked.parse(text);
  } else {
    const lines = text.split(/\r?\n/);
    const linesPerPage = 35;
    for (let i = 0; i < lines.length; i += linesPerPage) {
      const slice = lines.slice(i, i + linesPerPage).join("\n");
      const pre = document.createElement("pre");
      pre.textContent = slice;
      temp.appendChild(pre);
    }
  }
  const chunks = chunkHtmlElements(temp, 1800);
  chunks.forEach((chunk, idx) => {
    const { wrapper } = renderHtmlSheetToElement(chunk.html, 340);
    const pageObj = {
      index: idx + 1,
      text: chunk.text,
      html: chunk.html,
      notes: "",
      selected: false,
    };
    const card = buildPageCard(pageObj, wrapper);
    pageObj.cardEl = card;
    state.pages.push(pageObj);
    $("pagesContainer").appendChild(card);
  });
}

async function loadImages(files) {
  files.forEach((file, idx) => {
    const url = URL.createObjectURL(file);
    state.objectUrls.push(url);
    const img = document.createElement("img");
    img.src = url;
    img.className = "page-img-preview";

    const pageObj = {
      index: idx + 1,
      text: file.name || `Image ${idx + 1}`,
      imgUrl: url,
      notes: "",
      selected: false,
    };
    const card = buildPageCard(pageObj, img);
    pageObj.cardEl = card;
    state.pages.push(pageObj);
    $("pagesContainer").appendChild(card);
  });
}

function buildPageCard(pageObj, previewEl) {
  const card = document.createElement("article");
  card.className = "page-card";
  card.dataset.index = pageObj.index;

  const thumbWrap = document.createElement("div");
  thumbWrap.className = "page-thumb-wrap";
  thumbWrap.appendChild(previewEl);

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
    state.docType === "pptx" ? `S${pageObj.index}` : `#${pageObj.index}`;
  cbWrap.append(cb, labelText);
  thumbWrap.appendChild(cbWrap);

  thumbWrap.addEventListener("click", () => openLightbox(pageObj.index - 1));

  const footer = document.createElement("div");
  footer.className = "page-card-footer";

  const snippet = document.createElement("span");
  snippet.className = "page-snippet";
  snippet.textContent =
    pageObj.text ||
    (state.docType === "pptx" ? t("slideLabel", pageObj.index) : t("pageLabel", pageObj.index));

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

// Render high-res image Blob for any page type
async function renderPageToBlob(pageIndex, format = "png", scale = 2) {
  const mime = format === "jpeg" ? "image/jpeg" : format === "webp" ? "image/webp" : "image/png";
  const quality = format === "png" ? undefined : 0.92;
  const pageObj = state.pages[pageIndex - 1];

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
  }

  if (state.docType === "image") {
    const img = new Image();
    img.src = pageObj.imgUrl;
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = rej;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth * (scale > 1 ? 1 : 1);
    canvas.height = img.naturalHeight * (scale > 1 ? 1 : 1);
    const ctx = canvas.getContext("2d");
    if (format === "jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((res) => canvas.toBlob(res, mime, quality));
  }

  if (state.docType === "pptx") {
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

  // DOCX / XLSX / MD / TXT rendered sheet
  const sheet = document.createElement("div");
  sheet.className = "doc-page-sheet";
  sheet.innerHTML = pageObj.html;
  sheet.style.position = "fixed";
  sheet.style.left = "-99999px";
  sheet.style.top = "0";
  document.body.appendChild(sheet);
  try {
    const canvas = await window.html2canvas(sheet, {
      scale,
      useCORS: true,
      backgroundColor: "#ffffff",
    });
    return await new Promise((res) => canvas.toBlob(res, mime, quality));
  } finally {
    document.body.removeChild(sheet);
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

// Export Selected Pages to a New PDF
$("btnExportPdf").addEventListener("click", async () => {
  const selected = state.pages.filter((p) => p.selected);
  if (!selected.length) return;
  const scale = parseInt($("exportScale").value, 10);
  const baseName = state.fileName.replace(/\.[^.]+$/, "");
  const { jsPDF } = window.jspdf;

  setLoading(true, t("exportingPdf", 0, selected.length));
  try {
    let pdf = null;
    for (let i = 0; i < selected.length; i++) {
      const p = selected[i];
      $("loadingText").textContent = t("exportingPdf", i + 1, selected.length);
      const blob = await renderPageToBlob(p.index, "jpeg", scale);
      const dataUrl = await blobToDataUrl(blob);
      const dims = await getImageDimensions(dataUrl);
      const orientation = dims.width > dims.height ? "l" : "p";

      if (!pdf) {
        pdf = new jsPDF({ orientation, unit: "px", format: [dims.width, dims.height] });
      } else {
        pdf.addPage([dims.width, dims.height], orientation);
      }
      pdf.addImage(dataUrl, "JPEG", 0, 0, dims.width, dims.height);
    }
    pdf.save(`${baseName}_selected.pdf`);
  } finally {
    setLoading(false);
  }
});

function blobToDataUrl(blob) {
  return new Promise((res) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.readAsDataURL(blob);
  });
}

function getImageDimensions(src) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => res({ width: img.naturalWidth, height: img.naturalHeight });
    img.src = src;
  });
}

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
  $("btnExportPdf").disabled = count === 0;
}

$("btnSelectAll").addEventListener("click", () => setAllSelected(true));
$("btnDeselectAll").addEventListener("click", () => setAllSelected(false));
$("btnInvertSelect").addEventListener("click", () => {
  state.pages.forEach((p) => {
    p.selected = !p.selected;
    p.cardEl.classList.toggle("selected", p.selected);
    p.cardEl.querySelector('input[type="checkbox"]').checked = p.selected;
  });
  updateSelectedCounter();
});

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
    head.innerHTML = `<span>${state.docType === "pptx" ? t("slideLabel", p.index) : t("pageLabel", p.index)}</span>`;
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
      const title = `${state.docType === "pptx" ? "Slide" : "Page"} ${p.index}`;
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
$("btnLightboxRotate").addEventListener("click", () => {
  state.lightboxRotation = (state.lightboxRotation + 90) % 360;
  $("lightboxContent").style.transform = `rotate(${state.lightboxRotation}deg)`;
});

window.addEventListener("keydown", (e) => {
  if ($("lightbox").classList.contains("hidden")) return;
  if (e.key === "Escape") closeLightbox();
  if (e.key === "ArrowLeft") stepLightbox(-1);
  if (e.key === "ArrowRight") stepLightbox(1);
});

async function openLightbox(idx) {
  state.lightboxIdx = idx;
  state.lightboxRotation = 0;
  $("lightboxContent").style.transform = "none";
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
  state.lightboxRotation = 0;
  $("lightboxContent").style.transform = "none";
  await renderLightboxPage();
}

async function renderLightboxPage() {
  const pageNum = state.lightboxIdx + 1;
  $("lightboxCounter").textContent = `${pageNum} / ${state.pages.length}`;
  const container = $("lightboxContent");
  container.innerHTML = "";

  const maxW = Math.min(window.innerWidth - 140, 1100);
  const pageObj = state.pages[state.lightboxIdx];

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
  } else if (state.docType === "pptx") {
    const slide = state.pptxDoc.slides[state.lightboxIdx];
    const targetW = Math.min(maxW, (window.innerHeight - 130) * (slide.widthPx / slide.heightPx));
    const { wrapper } = window.PptxEngine.renderSlideToElement(slide, targetW);
    container.appendChild(wrapper);
  } else if (state.docType === "image") {
    const img = document.createElement("img");
    img.src = pageObj.imgUrl;
    img.style.maxWidth = "90vw";
    img.style.maxHeight = "82vh";
    img.style.objectFit = "contain";
    container.appendChild(img);
  } else {
    const sheet = document.createElement("div");
    sheet.className = "doc-page-sheet";
    sheet.innerHTML = pageObj.html;
    sheet.style.maxHeight = "82vh";
    sheet.style.overflowY = "auto";
    container.appendChild(sheet);
  }
}

applyI18n();
