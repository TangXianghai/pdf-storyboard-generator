import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const serverDir = join(root, "dist", "server");
const docsDir = join(root, "docs");
mkdirSync(serverDir, { recursive: true });
mkdirSync(docsDir, { recursive: true });

const html = String.raw`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>PDF 故事分镜图片生成器</title>
  <style>
    :root { --bg:#f5f7fb; --panel:#fff; --text:#17202a; --muted:#667085; --line:#d9dee7; --accent:#13795b; --accent-dark:#0d5f48; --warn:#9a3412; }
    * { box-sizing:border-box; }
    body { margin:0; background:var(--bg); color:var(--text); font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; }
    main { max-width:1180px; margin:0 auto; padding:32px 20px 64px; }
    h1 { margin:0 0 10px; font-size:34px; }
    h2 { margin:0 0 14px; font-size:22px; }
    h3 { margin:18px 0 10px; font-size:19px; }
    p { line-height:1.65; }
    button { display:inline-flex; align-items:center; justify-content:center; border:0; border-radius:7px; padding:11px 16px; background:var(--accent); color:#fff; font-weight:700; cursor:pointer; }
    button:hover { background:var(--accent-dark); }
    button:disabled { cursor:not-allowed; opacity:.55; }
    input, textarea, select { width:100%; border:1px solid var(--line); border-radius:7px; padding:10px 12px; background:#fff; color:var(--text); font:inherit; }
    textarea { min-height:94px; }
    label { display:block; margin:14px 0 7px; font-weight:700; }
    .muted { color:var(--muted); }
    .panel { margin-top:18px; padding:20px; background:var(--panel); border:1px solid var(--line); border-radius:10px; }
    .topbar { display:flex; flex-wrap:wrap; gap:10px; align-items:center; justify-content:space-between; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(320px,1fr)); gap:18px; }
    .scene { background:#fff; border:1px solid var(--line); border-radius:10px; padding:18px; }
    .scene img { width:100%; aspect-ratio:3/2; object-fit:cover; border:1px solid var(--line); border-radius:8px; background:#eef2f6; }
    .actions { display:flex; flex-wrap:wrap; gap:10px; margin-top:14px; }
    .status { margin-top:14px; color:var(--muted); }
    .warning { border-color:#fed7aa; background:#fff7ed; color:var(--warn); }
    .error { border-color:#f2b8b5; background:#fff5f5; }
    pre { overflow-x:auto; white-space:pre-wrap; border-radius:8px; padding:12px; background:#111827; color:#f9fafb; font-size:12px; line-height:1.5; }
    .row { display:grid; grid-template-columns:1fr 1fr; gap:16px; }
    .check { display:flex; align-items:center; gap:8px; }
    .check input { width:auto; }
    .suggestion { margin:10px 0 18px; border-left:4px solid var(--accent); border-radius:4px; padding:10px 12px; background:#edf8f3; color:#155f46; font-weight:700; }
    .compact-note { margin:6px 0 14px; }
    @media (max-width:720px) { .row { grid-template-columns:1fr; } h1 { font-size:28px; } }
  </style>
</head>
<body>
  <main>
    <section class="hero">
      <h1>PDF 故事片段图片生成器</h1>
      <p class="muted">上传故事 PDF，自动拆成连续分镜，并生成清晰 PNG。扫描版 PDF 会自动尝试 OCR；文件只在当前浏览器中处理。</p>
    </section>
    <section class="panel">
      <label for="pdf">请上传PDF文件</label>
      <input id="pdf" type="file" accept="application/pdf">

      <label for="sceneCount">故事片段数量</label>
      <input id="sceneCount" type="number" min="1" max="60" placeholder="选择 PDF 后自动生成" disabled>
      <p id="reason" class="suggestion">选择 PDF 后自动分析故事内容；系统会把连续句段合并为适合单幅表现的视觉片段，建议值可以直接修改。</p>

      <label for="style">统一画风</label>
      <textarea id="style">统一绘本插画风格，清晰细腻，角色比例稳定，柔和电影感光线，高分辨率，画面干净，适合教学、课件使用，图片上可以标注简洁关键词。</textarea>

      <label for="aspectRatio">画幅比例说明</label>
      <input id="aspectRatio" value="16:9">

      <label class="check"><input type="checkbox" disabled>使用 Qwen3.6-plus 优化故事分镜</label>
      <p class="muted compact-note">ChatGPT Sites 公开版尚未连接服务端 API Key，当前使用浏览器本地规则分镜。</p>

      <label class="check"><input type="checkbox" disabled>使用图片 API 生成正式 AI 插画</label>
      <p class="muted compact-note">当前生成本地清晰分镜预览 PNG；正式 Qwen-Image 生图将在服务端密钥接入后启用。</p>

      <label for="provider">正式生图接口</label>
      <select id="provider" disabled><option>DashScope / Qwen-Image（尚未接入）</option></select>

      <label for="imageDelay">生图请求间隔秒数</label>
      <input id="imageDelay" type="number" value="30" disabled>

      <div class="actions"><button id="generate" disabled>开始生成</button></div>
    </section>
    <p id="status" class="status"></p>
    <section id="error" class="panel error" hidden></section>
    <section id="complete" class="panel" hidden>
      <div class="topbar">
        <div>
          <h2>生成完成</h2>
          <p id="completeText" class="muted"></p>
        </div>
        <div class="actions">
          <button id="toggleDetails">展示详细信息</button>
          <button id="zip">打包下载全部图片</button>
          <button id="md">下载 storyboard.md</button>
          <button id="json">下载 manifest.json</button>
        </div>
      </div>
    </section>
    <section id="grid" class="grid"></section>
  </main>
  <script type="module">
    import * as pdfjsLib from "https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.296/build/pdf.mjs";
    import { createWorker } from "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/+esm";
    import JSZip from "https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm";

    pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.296/build/pdf.worker.mjs";

    const $ = (id) => document.getElementById(id);
    const state = { fileName: "", text: "", manifest: null, markdown: "" };

    $("pdf").addEventListener("change", analyzePdf);
    $("generate").addEventListener("click", generate);
    $("zip").addEventListener("click", downloadZip);
    $("md").addEventListener("click", () => downloadBlob("storyboard.md", state.markdown, "text/markdown;charset=utf-8"));
    $("json").addEventListener("click", () => downloadBlob("manifest.json", JSON.stringify(state.manifest, null, 2), "application/json;charset=utf-8"));
    $("toggleDetails").addEventListener("click", toggleDetails);

    function setStatus(text) { $("status").textContent = text || ""; }
    function showError(text) { $("error").hidden = false; $("error").textContent = text; }
    function hideError() { $("error").hidden = true; $("error").textContent = ""; }
    function normalizeText(text) { return String(text || "").replace(/\u3000/g, " ").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim(); }

    async function analyzePdf() {
      const file = $("pdf").files?.[0];
      if (!file) return;
      hideError();
      $("sceneCount").disabled = true;
      $("generate").disabled = true;
      setStatus("正在提取 PDF 文本并建议故事片段数量...");
      try {
        const data = new Uint8Array(await file.arrayBuffer());
        const pdf = await pdfjsLib.getDocument({ data, useSystemFonts: true }).promise;
        let text = await extractPdfTextLayer(pdf);
        if (!text) {
          setStatus("未发现 PDF 文本层，正在对扫描页面做 OCR...");
          text = await ocrPdfPages(pdf);
        }
        if (!text) throw new Error("未能从 PDF 中提取文本，自动 OCR 也没有识别到足够正文。请确认 PDF 页面清晰，或上传带文本层的 PDF。");
        state.fileName = file.name;
        state.text = text;
        const suggestion = suggestSceneCount(text);
        $("sceneCount").value = suggestion.suggestedSceneCount;
        $("reason").textContent = suggestion.reason;
        $("sceneCount").disabled = false;
        $("generate").disabled = false;
        setStatus(suggestion.reason);
      } catch (error) {
        setStatus("");
        showError(error.message || String(error));
      }
    }

    async function extractPdfTextLayer(pdf) {
      const pages = [];
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        const pageText = content.items.map((item) => item.str || "").join(" ").trim();
        if (pageText) pages.push("[第 " + pageNumber + " 页]\n" + pageText);
      }
      return normalizeText(pages.join("\n\n"));
    }

    async function ocrPdfPages(pdf) {
      const pageLimit = Math.min(pdf.numPages, 20);
      let worker;
      try {
        worker = await createWorker("chi_sim+eng");
      } catch (error) {
        worker = await createWorker("eng");
      }
      const chunks = [];
      try {
        for (let pageNumber = 1; pageNumber <= pageLimit; pageNumber += 1) {
          setStatus("正在 OCR 第 " + pageNumber + " / " + pageLimit + " 页...");
          const page = await pdf.getPage(pageNumber);
          const viewport = page.getViewport({ scale: 2 });
          const canvas = document.createElement("canvas");
          const context = canvas.getContext("2d", { willReadFrequently: true });
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          await page.render({ canvasContext: context, viewport }).promise;
          const result = await worker.recognize(canvas);
          const pageText = normalizeText(result?.data?.text || "");
          if (pageText) chunks.push("[第 " + pageNumber + " 页 OCR]\n" + pageText);
        }
      } finally {
        await worker.terminate();
      }
      return normalizeText(chunks.join("\n\n"));
    }

    function splitStoryUnits(text) {
      const paragraphs = normalizeText(text).split(/\n\s*\n/).map((item) => item.trim()).filter(Boolean);
      const units = [];
      for (const paragraph of paragraphs) {
        const clean = paragraph.replace(/\[第\s*\d+\s*页\]\s*/g, "").trim();
        const sentences = clean.split(/(?<=[。！？!?.；;])\s*/).map((item) => item.trim()).filter(Boolean);
        if (sentences.length > 1 && sentences.length <= 24) { units.push(...sentences); continue; }
        let current = "";
        const parts = sentences.length > 1 ? sentences : clean.match(/.{1,220}/gu) || [];
        for (const part of parts) {
          if (current && current.length + part.length > 420) { units.push(current.trim()); current = part; }
          else current += part;
        }
        if (current.trim()) units.push(current.trim());
      }
      return units.length ? units : [normalizeText(text)].filter(Boolean);
    }

    function suggestSceneCount(text) {
      const units = splitStoryUnits(text);
      const length = normalizeText(text).length;
      const byLength = Math.ceil(length / 900);
      const byUnits = Math.ceil(units.length / 4);
      const suggested = Math.max(2, Math.min(12, Math.max(byLength, byUnits)));
      const count = Math.min(suggested, Math.max(2, units.length || suggested));
      return { suggestedSceneCount: count, reason: "识别到 " + units.length + " 个叙事单元，正文约 " + length + " 个字符，建议生成 " + count + " 个故事片段。" };
    }

    function selectSceneUnits(units, sceneCount) {
      const count = Math.max(1, Math.min(sceneCount, units.length));
      if (count === units.length) return units;
      const selected = [];
      const bucketSize = units.length / count;
      for (let i = 0; i < count; i += 1) {
        const start = Math.floor(i * bucketSize);
        const end = i === count - 1 ? units.length : Math.max(start + 1, Math.floor((i + 1) * bucketSize));
        selected.push(units.slice(start, end).join(" ").trim());
      }
      return selected;
    }

    function summarize(unit, maxLength = 120) {
      const clean = unit.replace(/\[第\s*\d+\s*页\]/g, "").trim();
      return clean.length > maxLength ? clean.slice(0, maxLength).replace(/[，。；;,\s]+$/u, "") + "..." : clean;
    }

    function buildScenes(text, sceneCount, style) {
      const units = selectSceneUnits(splitStoryUnits(text), sceneCount);
      const summaries = units.map((unit) => summarize(unit));
      return summaries.map((summary, index) => {
        const previous = index > 0 ? summaries[index - 1] : "这是故事开场，建立主角和环境。";
        const next = index + 1 < summaries.length ? summaries[index + 1] : "这是本组分镜的收束画面，保留故事余韵。";
        const title = "故事片段 " + String(index + 1).padStart(2, "0");
        const continuity = "承接上一幕：" + previous + "；为下一幕铺垫：" + next;
        const prompt = [
          "Use case: illustration-story",
          "Primary request: 根据故事内容绘制第 " + String(index + 1).padStart(2, "0") + " 个片段，画面必须清晰并与前后片段连贯。",
          "Story scene: " + summary,
          "Continuity: " + continuity,
          "Style/medium: " + style,
          "Composition/framing: 横向故事书插图构图，主体明确，背景提供剧情信息，角色动作一眼可读。",
          "Avoid: 文字、字幕、logo、水印、畸形手指、重复人物、无关现代物品。"
        ].join("\n");
        return { id: index + 1, title, summary, continuity_note: continuity, prompt, fileName: "scene-" + String(index + 1).padStart(2, "0") + ".png" };
      });
    }

    function wrapText(ctx, text, maxWidth) {
      const lines = [];
      let line = "";
      for (const char of String(text || "")) {
        const test = line + char;
        if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = char; }
        else line = test;
      }
      if (line) lines.push(line);
      return lines.slice(0, 6);
    }

    function renderScene(scene) {
      const canvas = document.createElement("canvas");
      canvas.width = 1536;
      canvas.height = 1024;
      const ctx = canvas.getContext("2d");
      const colors = ["#d7ebf7", "#f8e1c4", "#dfeedd", "#f1dce7", "#e5e3f6", "#f2efd8"];
      const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      gradient.addColorStop(0, colors[(scene.id - 1) % colors.length]);
      gradient.addColorStop(1, "#ffffff");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "rgba(255,255,255,.72)";
      ctx.strokeStyle = "#9aa7b7";
      ctx.lineWidth = 3;
      roundRect(ctx, 64, 64, canvas.width - 128, canvas.height - 128, 24);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#8fb8a0";
      ctx.globalAlpha = .72;
      ctx.beginPath();
      ctx.moveTo(120, 794);
      ctx.bezierCurveTo(360, 664, 550, 874, 760, 774);
      ctx.bezierCurveTo(930, 690, 1130, 874, 1416, 764);
      ctx.lineTo(1416, 934);
      ctx.lineTo(120, 934);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      drawCharacter(ctx, 660, 390);
      ctx.fillStyle = "#17202a";
      ctx.font = "700 50px Arial, sans-serif";
      ctx.fillText(scene.title, 96, 134);
      ctx.fillStyle = "#344054";
      ctx.font = "34px Arial, sans-serif";
      wrapText(ctx, scene.summary, 1120).forEach((line, i) => ctx.fillText(line, 96, 212 + i * 48));
      ctx.fillStyle = "#667085";
      ctx.font = "28px Arial, sans-serif";
      wrapText(ctx, scene.continuity_note, 1180).slice(0, 3).forEach((line, i) => ctx.fillText(line, 96, 814 + i * 40));
      return canvas.toDataURL("image/png");
    }

    function roundRect(ctx, x, y, width, height, radius) {
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + width, y, x + width, y + height, radius);
      ctx.arcTo(x + width, y + height, x, y + height, radius);
      ctx.arcTo(x, y + height, x, y, radius);
      ctx.arcTo(x, y, x + width, y, radius);
      ctx.closePath();
    }

    function drawCharacter(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = "#f0c7a5"; ctx.strokeStyle = "#334155"; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(110, 68, 52, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#334155"; ctx.beginPath(); ctx.moveTo(62, 50); ctx.bezierCurveTo(70, 2, 150, 2, 162, 52); ctx.bezierCurveTo(135, 28, 92, 28, 62, 50); ctx.fill();
      ctx.fillStyle = "#4f8fb8"; roundRect(ctx, 48, 124, 124, 190, 42); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 22; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(55, 170); ctx.lineTo(-15, 245); ctx.moveTo(165, 170); ctx.lineTo(240, 245); ctx.stroke();
      ctx.lineWidth = 26; ctx.beginPath(); ctx.moveTo(82, 310); ctx.lineTo(55, 420); ctx.moveTo(138, 310); ctx.lineTo(170, 420); ctx.stroke();
      ctx.restore();
    }

    async function generate() {
      hideError();
      $("generate").disabled = true;
      $("generate").textContent = "图片生成中...";
      setStatus("正在生成故事分镜和图片...");
      try {
        const count = Number($("sceneCount").value || 2);
        const style = $("style").value.trim();
        const scenes = buildScenes(state.text, count, style).map((scene) => ({ ...scene, imageDataUrl: renderScene(scene), imageProvider: "local-preview" }));
        const manifest = { title: (state.fileName || "PDF") + " 故事分镜", createdAt: new Date().toISOString(), storyProvider: "browser-local", imageProvider: "browser-local-preview", sceneCount: scenes.length, scenes };
        const markdown = makeMarkdown(manifest);
        state.manifest = manifest;
        state.markdown = markdown;
        renderResult(manifest);
        setStatus("生成完成，共 " + scenes.length + " 个故事片段。");
      } catch (error) {
        setStatus("");
        showError(error.message || String(error));
      } finally {
        $("generate").disabled = false;
        $("generate").textContent = "开始生成";
      }
    }

    function makeMarkdown(manifest) {
      const lines = ["# " + manifest.title, "", "- 片段数量：" + manifest.scenes.length, "- 分镜方式：" + manifest.storyProvider, "- 图片方式：" + manifest.imageProvider, "", "## 故事片段"];
      for (const scene of manifest.scenes) lines.push("", "### " + scene.title, "", scene.summary, "", "\`\`\`text", scene.prompt, "\`\`\`");
      return lines.join("\n");
    }

    function renderResult(manifest) {
      $("complete").hidden = false;
      $("completeText").textContent = "共生成 " + manifest.scenes.length + " 个故事片段。";
      $("grid").innerHTML = "";
      for (const scene of manifest.scenes) {
        const article = document.createElement("article");
        article.className = "scene";
        article.innerHTML = '<img alt="' + scene.title + '" src="' + scene.imageDataUrl + '"><h3>' + scene.title + '</h3><p>' + escapeHtml(scene.summary) + '</p><div class="scene-details" hidden><p class="muted">' + escapeHtml(scene.continuity_note) + '</p><details><summary>查看图片 Prompt</summary><pre>' + escapeHtml(scene.prompt) + '</pre></details></div><div class="actions"><button type="button">单独下载 PNG</button></div>';
        article.querySelector("button").addEventListener("click", () => downloadDataUrl(scene.fileName, scene.imageDataUrl));
        $("grid").append(article);
      }
    }

    function toggleDetails() {
      const shouldShow = $("toggleDetails").textContent === "展示详细信息";
      document.querySelectorAll(".scene-details").forEach((item) => { item.hidden = !shouldShow; });
      $("toggleDetails").textContent = shouldShow ? "隐藏详细信息" : "展示详细信息";
    }

    function escapeHtml(text) {
      return String(text || "").replace(/[&<>"']/g, (char) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", "\"":"&quot;", "'":"&#39;" }[char]));
    }

    function downloadBlob(fileName, content, type) {
      const blob = new Blob([content], { type });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = fileName; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
    }

    function downloadDataUrl(fileName, dataUrl) {
      const link = document.createElement("a");
      link.href = dataUrl; link.download = fileName; document.body.appendChild(link); link.click(); link.remove();
    }

    async function downloadZip() {
      if (!state.manifest) return;
      const zip = new JSZip();
      for (const scene of state.manifest.scenes) zip.file(scene.fileName, scene.imageDataUrl.split(",")[1], { base64: true });
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = "all-story-images.zip"; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
    }
  </script>
</body>
</html>`;

const worker = `const html = ${JSON.stringify(html)};

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/" || url.pathname === "/index.html") {
      return new Response(html, {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store"
        }
      });
    }
    return new Response("Not found", { status: 404 });
  }
};
`;

writeFileSync(join(serverDir, "index.js"), worker);
writeFileSync(join(docsDir, "index.html"), html);
writeFileSync(join(docsDir, ".nojekyll"), "");
console.log(join(serverDir, "index.js"));
console.log(join(docsDir, "index.html"));
