// Client-side PPTX parser & HTML slide renderer (uses JSZip)
(function (global) {
  const EMU_PER_PX = 9525; // 914400 EMU/inch / 96 px/inch

  function emuToPx(val) {
    return (parseInt(val || "0", 10) || 0) / EMU_PER_PX;
  }

  function parseXml(xmlStr) {
    return new DOMParser().parseFromString(xmlStr, "application/xml");
  }

  function normalizeTarget(baseDir, target) {
    if (!target) return "";
    if (target.startsWith("/")) return target.slice(1);
    const parts = (baseDir ? baseDir.split("/") : []).concat(target.split("/"));
    const stack = [];
    for (const part of parts) {
      if (!part || part === ".") continue;
      if (part === "..") stack.pop();
      else stack.push(part);
    }
    return stack.join("/");
  }

  function parseRels(xmlStr) {
    const map = {};
    if (!xmlStr) return map;
    const doc = parseXml(xmlStr);
    const rels = doc.getElementsByTagName("Relationship");
    for (const rel of rels) {
      map[rel.getAttribute("Id")] = {
        type: rel.getAttribute("Type") || "",
        target: rel.getAttribute("Target") || "",
      };
    }
    return map;
  }

  function extractThemeColors(themeXmlStr) {
    const defaults = {
      dk1: "#111827",
      lt1: "#ffffff",
      dk2: "#1f2937",
      lt2: "#f3f4f6",
      accent1: "#2563eb",
      accent2: "#0891b2",
      accent3: "#7c3aed",
      accent4: "#059669",
      accent5: "#d97706",
      accent6: "#dc2626",
      tx1: "#111827",
      bg1: "#ffffff",
      tx2: "#374151",
      bg2: "#f8fafc",
    };
    if (!themeXmlStr) return defaults;
    const doc = parseXml(themeXmlStr);
    const clrScheme = doc.getElementsByTagName("a:clrScheme")[0];
    if (!clrScheme) return defaults;
    for (const child of clrScheme.children) {
      const key = child.localName;
      const srgb = child.getElementsByTagName("a:srgbClr")[0];
      const sys = child.getElementsByTagName("a:sysClr")[0];
      if (srgb) {
        defaults[key] = "#" + srgb.getAttribute("val");
      } else if (sys && sys.getAttribute("lastClr")) {
        defaults[key] = "#" + sys.getAttribute("lastClr");
      }
    }
    defaults.tx1 = defaults.dk1;
    defaults.bg1 = defaults.lt1;
    defaults.tx2 = defaults.dk2;
    defaults.bg2 = defaults.lt2;
    return defaults;
  }

  function resolveColor(node, themeColors) {
    if (!node) return null;
    const srgb = node.getElementsByTagName("a:srgbClr")[0];
    if (srgb) return "#" + srgb.getAttribute("val");
    const scheme = node.getElementsByTagName("a:schemeClr")[0];
    if (scheme) {
      const val = scheme.getAttribute("val");
      return themeColors[val] || "#111827";
    }
    return null;
  }

  function getDirectChild(parent, tagName) {
    for (const child of parent.children) {
      if (child.tagName === tagName || child.localName === tagName.split(":").pop()) {
        return child;
      }
    }
    return null;
  }

  function extractTextRuns(txBody, themeColors) {
    const paragraphs = [];
    const plainLines = [];
    if (!txBody) return { paragraphs, plainText: "" };

    const pNodes = txBody.getElementsByTagName("a:p");
    for (const pNode of pNodes) {
      const pPr = getDirectChild(pNode, "a:pPr");
      const algnMap = { ctr: "center", r: "right", just: "justify", l: "left" };
      const align = pPr ? algnMap[pPr.getAttribute("algn")] || "left" : "left";

      const runs = [];
      let lineText = "";
      for (const child of pNode.children) {
        if (child.tagName === "a:r" || child.tagName === "a:fld") {
          const rPr = getDirectChild(child, "a:rPr");
          const tNode = getDirectChild(child, "a:t");
          const text = tNode ? tNode.textContent : "";
          lineText += text;

          const szAttr = rPr ? rPr.getAttribute("sz") : null;
          const fontSizePt = szAttr ? parseInt(szAttr, 10) / 100 : 18;
          const bold = rPr && rPr.getAttribute("b") === "1";
          const italic = rPr && rPr.getAttribute("i") === "1";
          const solidFill = rPr ? getDirectChild(rPr, "a:solidFill") : null;
          const color = resolveColor(solidFill, themeColors);

          runs.push({ text, fontSizePt, bold, italic, color });
        } else if (child.tagName === "a:br") {
          runs.push({ text: "\n", fontSizePt: 18 });
          lineText += "\n";
        }
      }
      if (lineText.trim()) plainLines.push(lineText.trim());
      paragraphs.push({ align, runs });
    }

    return { paragraphs, plainText: plainLines.join("\n") };
  }

  async function parsePptx(arrayBuffer) {
    const zip = await JSZip.loadAsync(arrayBuffer);

    const presXml = await zip.file("ppt/presentation.xml")?.async("string");
    if (!presXml) throw new Error("Không tìm thấy ppt/presentation.xml trong file PPTX.");
    const presDoc = parseXml(presXml);

    const sldSz = presDoc.getElementsByTagName("p:sldSz")[0];
    const widthPx = sldSz ? emuToPx(sldSz.getAttribute("cx")) : 960;
    const heightPx = sldSz ? emuToPx(sldSz.getAttribute("cy")) : 540;

    const presRelsXml = await zip.file("ppt/_rels/presentation.xml.rels")?.async("string");
    const presRels = parseRels(presRelsXml);

    const themeXml = await zip.file("ppt/theme/theme1.xml")?.async("string");
    const themeColors = extractThemeColors(themeXml);

    // Media cache -> blob URLs
    const mediaUrls = {};
    async function getMediaUrl(zipPath) {
      if (mediaUrls[zipPath]) return mediaUrls[zipPath];
      const file = zip.file(zipPath);
      if (!file) return null;
      const blob = await file.async("blob");
      const url = URL.createObjectURL(blob);
      mediaUrls[zipPath] = url;
      return url;
    }

    // Ordered slide list
    const sldIds = presDoc.getElementsByTagName("p:sldId");
    const slidePaths = [];
    for (const sldId of sldIds) {
      const rId = sldId.getAttribute("r:id");
      const rel = presRels[rId];
      if (rel) slidePaths.push(normalizeTarget("ppt", rel.target));
    }

    const slides = [];
    for (let idx = 0; idx < slidePaths.length; idx++) {
      const slidePath = slidePaths[idx];
      const slideXml = await zip.file(slidePath)?.async("string");
      if (!slideXml) continue;

      const slideDir = slidePath.split("/").slice(0, -1).join("/");
      const slideFile = slidePath.split("/").pop();
      const relsPath = `${slideDir}/_rels/${slideFile}.rels`;
      const slideRels = parseRels(await zip.file(relsPath)?.async("string"));

      const slideDoc = parseXml(slideXml);
      const elements = [];
      const textParts = [];

      // Background
      let bgColor = "#ffffff";
      let bgImage = null;
      const bgNode = slideDoc.getElementsByTagName("p:bg")[0];
      if (bgNode) {
        const bgPr = bgNode.getElementsByTagName("p:bgPr")[0];
        if (bgPr) {
          const solidFill = getDirectChild(bgPr, "a:solidFill");
          const resolved = resolveColor(solidFill, themeColors);
          if (resolved) bgColor = resolved;
          const blip = bgPr.getElementsByTagName("a:blip")[0];
          if (blip) {
            const embedId = blip.getAttribute("r:embed");
            if (embedId && slideRels[embedId]) {
              bgImage = await getMediaUrl(normalizeTarget(slideDir, slideRels[embedId].target));
            }
          }
        }
      }

      const spTree = slideDoc.getElementsByTagName("p:spTree")[0];
      if (spTree) {
        for (const node of spTree.children) {
          if (node.tagName === "p:sp") {
            const spPr = getDirectChild(node, "p:spPr");
            const xfrm = spPr ? getDirectChild(spPr, "a:xfrm") : null;
            const off = xfrm ? getDirectChild(xfrm, "a:off") : null;
            const ext = xfrm ? getDirectChild(xfrm, "a:ext") : null;

            const x = emuToPx(off?.getAttribute("x"));
            const y = emuToPx(off?.getAttribute("y"));
            const w = emuToPx(ext?.getAttribute("cx"));
            const h = emuToPx(ext?.getAttribute("cy"));

            const solidFill = spPr ? getDirectChild(spPr, "a:solidFill") : null;
            const fill = resolveColor(solidFill, themeColors);
            const prstGeom = spPr ? getDirectChild(spPr, "a:prstGeom") : null;
            const geom = prstGeom ? prstGeom.getAttribute("prst") : "rect";

            const txBody = getDirectChild(node, "p:txBody");
            const { paragraphs, plainText } = extractTextRuns(txBody, themeColors);
            if (plainText) textParts.push(plainText);

            elements.push({ type: "shape", x, y, w, h, fill, geom, paragraphs });
          } else if (node.tagName === "p:pic") {
            const spPr = getDirectChild(node, "p:spPr");
            const xfrm = spPr ? getDirectChild(spPr, "a:xfrm") : null;
            const off = xfrm ? getDirectChild(xfrm, "a:off") : null;
            const ext = xfrm ? getDirectChild(xfrm, "a:ext") : null;

            const x = emuToPx(off?.getAttribute("x"));
            const y = emuToPx(off?.getAttribute("y"));
            const w = emuToPx(ext?.getAttribute("cx"));
            const h = emuToPx(ext?.getAttribute("cy"));

            const blip = node.getElementsByTagName("a:blip")[0];
            const embedId = blip?.getAttribute("r:embed");
            let src = null;
            if (embedId && slideRels[embedId]) {
              src = await getMediaUrl(normalizeTarget(slideDir, slideRels[embedId].target));
            }
            if (src) elements.push({ type: "image", x, y, w, h, src });
          } else if (node.tagName === "p:graphicFrame") {
            const xfrm = getDirectChild(node, "p:xfrm");
            const off = xfrm ? getDirectChild(xfrm, "a:off") : null;
            const ext = xfrm ? getDirectChild(xfrm, "a:ext") : null;
            const x = emuToPx(off?.getAttribute("x"));
            const y = emuToPx(off?.getAttribute("y"));
            const w = emuToPx(ext?.getAttribute("cx"));
            const h = emuToPx(ext?.getAttribute("cy"));

            const tbl = node.getElementsByTagName("a:tbl")[0];
            if (tbl) {
              const rows = [];
              for (const tr of tbl.getElementsByTagName("a:tr")) {
                const cells = [];
                for (const tc of tr.getElementsByTagName("a:tc")) {
                  const txBody = getDirectChild(tc, "a:txBody");
                  const { plainText } = extractTextRuns(txBody, themeColors);
                  cells.push(plainText);
                  if (plainText) textParts.push(plainText);
                }
                rows.push(cells);
              }
              elements.push({ type: "table", x, y, w, h, rows });
            }
          }
        }
      }

      // Speaker notes
      let notes = "";
      for (const rel of Object.values(slideRels)) {
        if (rel.type.includes("notesSlide")) {
          const notePath = normalizeTarget(slideDir, rel.target);
          const noteXml = await zip.file(notePath)?.async("string");
          if (noteXml) {
            const noteDoc = parseXml(noteXml);
            const tNodes = noteDoc.getElementsByTagName("a:t");
            const nParts = [];
            for (const t of tNodes) {
              if (t.textContent.trim() && !/^\d+$/.test(t.textContent.trim())) {
                nParts.push(t.textContent.trim());
              }
            }
            notes = nParts.join(" ");
          }
        }
      }

      slides.push({
        index: idx + 1,
        widthPx,
        heightPx,
        bgColor,
        bgImage,
        elements,
        text: textParts.join("\n"),
        notes,
      });
    }

    return {
      widthPx,
      heightPx,
      slides,
      cleanup: () => Object.values(mediaUrls).forEach((u) => URL.revokeObjectURL(u)),
    };
  }

  function renderSlideToElement(slide, targetWidth) {
    const scale = targetWidth / slide.widthPx;
    const stage = document.createElement("div");
    stage.className = "pptx-slide-stage";
    stage.style.width = `${slide.widthPx}px`;
    stage.style.height = `${slide.heightPx}px`;
    stage.style.backgroundColor = slide.bgColor || "#ffffff";
    if (slide.bgImage) {
      stage.style.backgroundImage = `url("${slide.bgImage}")`;
      stage.style.backgroundSize = "cover";
      stage.style.backgroundPosition = "center";
    }
    stage.style.transform = `scale(${scale})`;

    for (const el of slide.elements) {
      if (el.type === "shape") {
        const div = document.createElement("div");
        div.style.position = "absolute";
        div.style.left = `${el.x}px`;
        div.style.top = `${el.y}px`;
        div.style.width = `${el.w}px`;
        div.style.height = `${el.h}px`;
        div.style.padding = "6px 10px";
        div.style.overflow = "hidden";
        div.style.display = "flex";
        div.style.flexDirection = "column";
        div.style.justifyContent = "center";
        if (el.fill) div.style.backgroundColor = el.fill;
        if (el.geom === "ellipse") div.style.borderRadius = "50%";
        else if (el.geom === "roundRect") div.style.borderRadius = "14px";

        for (const p of el.paragraphs) {
          const pEl = document.createElement("p");
          pEl.style.margin = "0 0 4px 0";
          pEl.style.textAlign = p.align;
          pEl.style.lineHeight = "1.25";
          for (const r of p.runs) {
            const span = document.createElement("span");
            span.textContent = r.text;
            span.style.fontSize = `${Math.round(r.fontSizePt * 1.333)}px`;
            if (r.bold) span.style.fontWeight = "700";
            if (r.italic) span.style.fontStyle = "italic";
            if (r.color) span.style.color = r.color;
            pEl.appendChild(span);
          }
          div.appendChild(pEl);
        }
        stage.appendChild(div);
      } else if (el.type === "image") {
        const img = document.createElement("img");
        img.src = el.src;
        img.style.position = "absolute";
        img.style.left = `${el.x}px`;
        img.style.top = `${el.y}px`;
        img.style.width = `${el.w}px`;
        img.style.height = `${el.h}px`;
        img.style.objectFit = "contain";
        stage.appendChild(img);
      } else if (el.type === "table") {
        const table = document.createElement("table");
        table.style.position = "absolute";
        table.style.left = `${el.x}px`;
        table.style.top = `${el.y}px`;
        table.style.width = `${el.w}px`;
        table.style.borderCollapse = "collapse";
        table.style.fontSize = "14px";
        el.rows.forEach((row, rIdx) => {
          const tr = document.createElement("tr");
          row.forEach((cell) => {
            const td = document.createElement(rIdx === 0 ? "th" : "td");
            td.textContent = cell;
            td.style.border = "1px solid #cbd5e1";
            td.style.padding = "6px 8px";
            if (rIdx === 0) td.style.backgroundColor = "#e2e8f0";
            tr.appendChild(td);
          });
          table.appendChild(tr);
        });
        stage.appendChild(table);
      }
    }

    const wrapper = document.createElement("div");
    wrapper.style.width = `${slide.widthPx * scale}px`;
    wrapper.style.height = `${slide.heightPx * scale}px`;
    wrapper.style.overflow = "hidden";
    wrapper.style.position = "relative";
    wrapper.appendChild(stage);
    return { wrapper, stage };
  }

  // Generate an in-memory demo .pptx file so users can test immediately
  async function createDemoPptxBlob() {
    const zip = new JSZip();
    zip.file(
      "[Content_Types].xml",
      `<?xml version="1.0" encoding="UTF-8"?>
      <Types xmlns="http://schemas.openxmlformats.org/content-types">
        <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
        <Default Extension="xml" ContentType="application/xml"/>
        <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
        <Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
        <Override PartName="/ppt/slides/slide2.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
        <Override PartName="/ppt/slides/slide3.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
      </Types>`
    );
    zip.file(
      "_rels/.rels",
      `<?xml version="1.0" encoding="UTF-8"?>
      <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
        <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
      </Relationships>`
    );
    zip.file(
      "ppt/presentation.xml",
      `<?xml version="1.0" encoding="UTF-8"?>
      <p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
        <p:sldIdLst>
          <p:sldId id="256" r:id="rId1"/>
          <p:sldId id="257" r:id="rId2"/>
          <p:sldId id="258" r:id="rId3"/>
        </p:sldIdLst>
        <p:sldSz cx="9144000" cy="5143500"/>
      </p:presentation>`
    );
    zip.file(
      "ppt/_rels/presentation.xml.rels",
      `<?xml version="1.0" encoding="UTF-8"?>
      <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
        <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
        <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide2.xml"/>
        <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide3.xml"/>
      </Relationships>`
    );

    const makeSlide = (bg, title, body, titleClr = "FFFFFF", bodyClr = "E2E8F0") => `<?xml version="1.0" encoding="UTF-8"?>
    <p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
      <p:cSld>
        <p:bg><p:bgPr><a:solidFill><a:srgbClr val="${bg}"/></a:solidFill></p:bgPr></p:bg>
        <p:spTree>
          <p:sp>
            <p:spPr><a:xfrm><a:off x="685800" y="914400"/><a:ext cx="7772400" cy="1143000"/></a:xfrm><a:prstGeom prst="rect"/></p:spPr>
            <p:txBody><a:p><a:pPr algn="l"/><a:r><a:rPr sz="4000" b="1"><a:solidFill><a:srgbClr val="${titleClr}"/></a:solidFill></a:rPr><a:t>${title}</a:t></a:r></a:p></p:txBody>
          </p:sp>
          <p:sp>
            <p:spPr><a:xfrm><a:off x="685800" y="2286000"/><a:ext cx="7772400" cy="2000000"/></a:xfrm><a:prstGeom prst="rect"/></p:spPr>
            <p:txBody><a:p><a:pPr algn="l"/><a:r><a:rPr sz="2200"><a:solidFill><a:srgbClr val="${bodyClr}"/></a:solidFill></a:rPr><a:t>${body}</a:t></a:r></a:p></p:txBody>
          </p:sp>
        </p:spTree>
      </p:cSld>
    </p:sld>`;

    zip.file("ppt/slides/slide1.xml", makeSlide("0F172A", "Chào mừng đến với DocSnap", "Dán (Ctrl+V) hoặc kéo thả file PDF / PowerPoint để xem nội dung và tải ảnh từng trang."));
    zip.file("ppt/slides/slide2.xml", makeSlide("1E293B", "Tải ảnh từng trang tùy chọn", "Chọn 1 trang, nhiều trang hoặc cả bộ .ZIP với định dạng PNG / JPEG / WebP độ phân giải lên tới 3x."));
    zip.file("ppt/slides/slide3.xml", makeSlide("EFF6FF", "Trích xuất Text &amp; Tìm kiếm nhanh", "Hỗ trợ tìm kiếm chữ trong slide, sao chép nội dung sang .TXT / .MD và trình chiếu toàn màn hình.", "1E3A8A", "334155"));

    return await zip.generateAsync({ type: "blob" });
  }

  global.PptxEngine = {
    parsePptx,
    renderSlideToElement,
    createDemoPptxBlob,
  };
})(window);
