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

      <label class="check"><input id="useQwen" type="checkbox" disabled>使用 Qwen 优化故事分镜</label>
      <p id="qwenNote" class="muted compact-note">正在检查 Sites 服务端 API 配置...</p>

      <label class="check"><input id="useImages" type="checkbox" disabled>使用图片 API 生成正式 AI 插画</label>
      <p id="imageNote" class="muted compact-note">未启用时生成本地清晰分镜预览 PNG。</p>

      <label for="provider">正式生图接口</label>
      <select id="provider" disabled><option>DashScope / Qwen-Image</option></select>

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
    const state = { fileName: "", text: "", manifest: null, markdown: "", apiEnabled: false, config: null };

    $("pdf").addEventListener("change", analyzePdf);
    $("generate").addEventListener("click", generate);
    $("zip").addEventListener("click", downloadZip);
    $("md").addEventListener("click", () => downloadBlob("storyboard.md", state.markdown, "text/markdown;charset=utf-8"));
    $("json").addEventListener("click", () => downloadBlob("manifest.json", JSON.stringify(state.manifest, null, 2), "application/json;charset=utf-8"));
    $("toggleDetails").addEventListener("click", toggleDetails);
    loadConfig();

    function setStatus(text) { $("status").textContent = text || ""; }
    function showError(text) { $("error").hidden = false; $("error").textContent = text; }
    function hideError() { $("error").hidden = true; $("error").textContent = ""; }
    function normalizeText(text) { return String(text || "").replace(/\u3000/g, " ").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim(); }

    async function loadConfig() {
      try {
        const response = await fetch("/api/config", { cache: "no-store" });
        const config = await response.json();
        state.config = config;
        state.apiEnabled = Boolean(config.hasDashScopeKey);
        $("useQwen").disabled = !state.apiEnabled;
        $("useImages").disabled = !state.apiEnabled;
        $("provider").disabled = !state.apiEnabled;
        $("imageDelay").disabled = !state.apiEnabled;
        $("useQwen").checked = state.apiEnabled;
        $("useImages").checked = state.apiEnabled;
        $("qwenNote").textContent = state.apiEnabled
          ? "已检测到 Sites 服务端 Secret，默认使用 " + config.storyModel + " 理解情节并规划连续分镜。"
          : "未检测到 Sites 服务端 DASHSCOPE_API_KEY，当前使用浏览器本地规则分镜。";
        $("imageNote").textContent = state.apiEnabled
          ? "已连接 " + config.imageModel + "；单张失败时会自动改用本地分镜预览图。"
          : "未启用时生成本地清晰分镜预览 PNG。";
      } catch (error) {
        $("qwenNote").textContent = "无法检查服务端配置，当前使用浏览器本地规则分镜。";
      }
    }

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

    async function requestJson(url, body) {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body)
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || ("请求失败：" + response.status));
      return data;
    }

    function blobToDataUrl(blob) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    }

    function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

    async function generate() {
      hideError();
      $("generate").disabled = true;
      $("generate").textContent = "图片生成中...";
      setStatus("正在生成故事分镜和图片...");
      try {
        const count = Number($("sceneCount").value || 2);
        const style = $("style").value.trim();
        const aspectRatio = $("aspectRatio").value.trim() || "16:9";
        const warnings = [];
        const startedAt = performance.now();
        let storyProvider = "browser-local";
        let scenes;

        if ($("useQwen").checked && state.apiEnabled) {
          setStatus("正在调用 Qwen 生成连续故事分镜...");
          try {
            const data = await requestJson("/api/storyboard", {
              text: state.text,
              sceneCount: count,
              style,
              aspectRatio
            });
            scenes = data.scenes;
            storyProvider = data.storyProvider || "qwen";
          } catch (error) {
            warnings.push("Qwen 分镜失败，已使用本地规则：" + (error.message || String(error)));
            scenes = buildScenes(state.text, count, style);
          }
        } else {
          scenes = buildScenes(state.text, count, style);
        }

        const useImages = $("useImages").checked && state.apiEnabled;
        const delaySeconds = Math.max(0, Math.min(300, Number($("imageDelay").value || 0)));
        const completedScenes = [];
        for (let index = 0; index < scenes.length; index += 1) {
          const scene = { ...scenes[index], fileName: scenes[index].fileName || ("scene-" + String(index + 1).padStart(2, "0") + ".png") };
          if (useImages) {
            setStatus("正在生成第 " + (index + 1) + " / " + scenes.length + " 张 AI 插画...");
            try {
              const response = await fetch("/api/image", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ prompt: scene.prompt })
              });
              if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.error || ("图片请求失败：" + response.status));
              }
              scene.imageDataUrl = await blobToDataUrl(await response.blob());
              scene.imageProvider = "dashscope";
            } catch (error) {
              warnings.push("故事片段 " + (index + 1) + " 正式生图失败，已使用本地预览：" + (error.message || String(error)));
              scene.imageDataUrl = renderScene(scene);
              scene.imageProvider = "local-preview";
            }
            if (delaySeconds && index + 1 < scenes.length) await sleep(delaySeconds * 1000);
          } else {
            scene.imageDataUrl = renderScene(scene);
            scene.imageProvider = "local-preview";
          }
          completedScenes.push(scene);
        }

        const elapsedSeconds = Math.round((performance.now() - startedAt) / 100) / 10;
        const imageProvider = useImages
          ? (completedScenes.every((scene) => scene.imageProvider === "dashscope") ? "dashscope" : "mixed")
          : "browser-local-preview";
        const manifest = { title: (state.fileName || "PDF") + " 故事分镜", createdAt: new Date().toISOString(), storyProvider, imageProvider, sceneCount: completedScenes.length, elapsedSeconds, warnings, scenes: completedScenes };
        const markdown = makeMarkdown(manifest);
        state.manifest = manifest;
        state.markdown = markdown;
        renderResult(manifest);
        setStatus("生成完成，共 " + completedScenes.length + " 个故事片段，用时 " + elapsedSeconds + " 秒。" + (warnings.length ? " 有 " + warnings.length + " 条降级提示。" : ""));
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

const workerTemplate = String.raw`const html = __HTML__;

function jsonResponse(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

function envValue(env, key, fallback) {
  const value = env && env[key];
  return typeof value === "string" && value ? value : fallback;
}

function sleep(ms) {
  return new Promise(function(resolve) { setTimeout(resolve, ms); });
}

async function fetchJsonWithRetry(url, options, attempts) {
  let lastError;
  const totalAttempts = attempts || 3;
  for (let attempt = 0; attempt < totalAttempts; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(function() { controller.abort(); }, 180000);
    try {
      const response = await fetch(url, Object.assign({}, options, { signal: controller.signal }));
      const data = await response.json().catch(function() { return {}; });
      if (response.ok) return data;
      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt + 1 >= totalAttempts) {
        throw new Error("上游 API 返回错误：" + response.status + " " + JSON.stringify(data));
      }
      lastError = new Error("上游 API 暂时不可用：" + response.status);
    } catch (error) {
      lastError = error;
      if (attempt + 1 >= totalAttempts) throw error;
    } finally {
      clearTimeout(timeout);
    }
    await sleep(Math.min(30000, 5000 * Math.pow(2, attempt)));
  }
  throw lastError || new Error("上游 API 未返回结果。");
}

function extractJsonObject(raw) {
  let cleaned = String(raw || "").trim();
  const fence = cleaned.match(/~~~(?:json)?\s*([\s\S]*?)\s*~~~/);
  if (fence) cleaned = fence[1].trim();
  if (!cleaned.startsWith("{")) {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) cleaned = cleaned.slice(start, end + 1);
  }
  return JSON.parse(cleaned);
}

function findImageUrl(payload) {
  const output = payload && payload.output;
  const choices = output && output.choices;
  if (Array.isArray(choices)) {
    for (const choice of choices) {
      const content = choice && choice.message && choice.message.content;
      if (!Array.isArray(content)) continue;
      for (const item of content) {
        if (item && (item.image || item.url)) return String(item.image || item.url);
      }
    }
  }
  const results = output && output.results;
  if (Array.isArray(results) && results[0] && (results[0].url || results[0].image)) {
    return String(results[0].url || results[0].image);
  }
  if (output && (output.url || output.image_url || output.image)) {
    return String(output.url || output.image_url || output.image);
  }
  const data = payload && payload.data;
  if (Array.isArray(data) && data[0] && (data[0].url || data[0].image)) {
    return String(data[0].url || data[0].image);
  }
  return null;
}

async function handleStoryboard(request, env) {
  const apiKey = envValue(env, "DASHSCOPE_API_KEY", "");
  if (!apiKey) return jsonResponse({ error: "Sites 尚未配置 DASHSCOPE_API_KEY。" }, 503);
  const body = await request.json();
  const text = String(body.text || "").trim();
  if (!text) return jsonResponse({ error: "缺少故事正文。" }, 400);
  const sceneCount = Math.max(1, Math.min(60, Number(body.sceneCount || 6)));
  const style = String(body.style || "统一绘本插画风格").trim();
  const aspectRatio = String(body.aspectRatio || "16:9").trim();
  const model = envValue(env, "QWEN_STORY_MODEL", "qwen3.6-plus");
  const baseUrl = envValue(env, "DASHSCOPE_BASE_URL", "https://dashscope.aliyuncs.com/compatible-mode/v1").replace(/\/$/, "");
  const userPrompt = [
    "请把下面 PDF 故事文本拆成 " + sceneCount + " 个连续故事图片片段。",
    "要求：严格保持原故事顺序；提取稳定角色设定；每个片段只表达一个主要画面；保持人物、场景、色彩和画风一致；危险、犯罪或实验内容采用教育性、非血腥、非暴力方式表现。",
    "只输出 JSON 对象，字段为 characters 和 scenes。characters 每项包含 name、visual_rule；scenes 长度尽量为 " + sceneCount + "，每项包含 title、summary、characters、setting、action、emotion、continuity_note。",
    "统一画风：" + style,
    "画幅比例：" + aspectRatio,
    "PDF 故事文本：",
    text.slice(0, 24000)
  ].join("\n");
  const payload = await fetchJsonWithRetry(baseUrl + "/chat/completions", {
    method: "POST",
    headers: { "authorization": "Bearer " + apiKey, "content-type": "application/json" },
    body: JSON.stringify({
      model: model,
      messages: [
        { role: "system", content: "你是专业儿童绘本和影视分镜策划，必须只输出合法 JSON，不要输出 Markdown。" },
        { role: "user", content: userPrompt }
      ],
      temperature: 0.3,
      response_format: { type: "json_object" }
    })
  }, 3);
  const content = payload && payload.choices && payload.choices[0] && payload.choices[0].message && payload.choices[0].message.content;
  if (!content) throw new Error("Qwen 分镜结果为空。");
  const parsed = extractJsonObject(content);
  if (!Array.isArray(parsed.scenes) || !parsed.scenes.length) throw new Error("Qwen 分镜结果缺少 scenes。");
  const characters = Array.isArray(parsed.characters) ? parsed.characters : [];
  const characterRules = characters.map(function(item) { return (item.name || "角色") + "：" + (item.visual_rule || "保持一致外观"); }).join("；");
  const scenes = parsed.scenes.slice(0, sceneCount).map(function(item, index) {
    const id = index + 1;
    const summary = String(item.summary || item.action || "").trim();
    const continuity = String(item.continuity_note || "保持故事顺序和角色一致性。");
    const prompt = [
      "Use case: illustration-story",
      "Primary request: 根据故事内容绘制第 " + String(id).padStart(2, "0") + " 个片段，画面必须清晰并与前后片段连贯。",
      "Story scene: " + summary,
      "Continuity: " + continuity,
      "Characters: " + characterRules,
      "Scene/backdrop: " + String(item.setting || "与故事文本一致的主要场景"),
      "Action: " + String(item.action || summary),
      "Emotion: " + String(item.emotion || "符合剧情的自然情绪"),
      "Style/medium: " + style,
      "Aspect ratio: " + aspectRatio,
      "Constraints: 保持主要人物、场景、色彩和画风一致；危险、犯罪或实验内容使用教育性、非血腥、非暴力方式表现；允许简短关键词，不使用长句。",
      "Avoid: 长句、字幕、logo、水印、血腥或暴力画面、畸形手指、重复人物。"
    ].join("\n");
    return {
      id: id,
      title: String(item.title || ("故事片段 " + String(id).padStart(2, "0"))),
      summary: summary,
      continuity_note: continuity,
      prompt: prompt,
      fileName: "scene-" + String(id).padStart(2, "0") + ".png"
    };
  });
  return jsonResponse({ storyProvider: model, scenes: scenes });
}

async function handleImage(request, env) {
  const apiKey = envValue(env, "DASHSCOPE_API_KEY", "");
  if (!apiKey) return jsonResponse({ error: "Sites 尚未配置 DASHSCOPE_API_KEY。" }, 503);
  const body = await request.json();
  const prompt = String(body.prompt || "").trim();
  if (!prompt) return jsonResponse({ error: "缺少图片 Prompt。" }, 400);
  const model = envValue(env, "DASHSCOPE_IMAGE_MODEL", "qwen-image-2.0-pro");
  if (!/^(qwen-image|wan|z-image)/.test(model)) return jsonResponse({ error: "DASHSCOPE_IMAGE_MODEL 不是图片模型：" + model }, 500);
  const endpoint = envValue(env, "DASHSCOPE_IMAGE_ENDPOINT", "https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation");
  const taskEndpoint = envValue(env, "DASHSCOPE_TASK_ENDPOINT", "https://dashscope.aliyuncs.com/api/v1/tasks").replace(/\/$/, "");
  const payload = await fetchJsonWithRetry(endpoint, {
    method: "POST",
    headers: { "authorization": "Bearer " + apiKey, "content-type": "application/json" },
    body: JSON.stringify({
      model: model,
      input: { messages: [{ role: "user", content: [{ text: prompt }] }] },
      parameters: {
        negative_prompt: "低分辨率，低画质，肢体畸形，手指畸形，构图混乱，文字模糊，水印，logo",
        prompt_extend: true,
        watermark: false,
        size: envValue(env, "DASHSCOPE_IMAGE_SIZE", "1536*1024")
      }
    })
  }, 3);
  let imageUrl = findImageUrl(payload);
  const taskId = payload && ((payload.output && payload.output.task_id) || payload.task_id);
  if (!imageUrl && taskId) {
    const deadline = Date.now() + 300000;
    while (Date.now() < deadline) {
      await sleep(2200);
      const taskData = await fetchJsonWithRetry(taskEndpoint + "/" + taskId, {
        headers: { "authorization": "Bearer " + apiKey }
      }, 2);
      const status = String(taskData && taskData.output && taskData.output.task_status || "").toUpperCase();
      if (status === "SUCCEEDED" || status === "SUCCESS") {
        imageUrl = findImageUrl(taskData);
        break;
      }
      if (["FAILED", "CANCELED", "UNKNOWN"].includes(status)) throw new Error("DashScope 图片任务失败：" + status);
    }
  }
  if (!imageUrl) throw new Error("DashScope 生图结果中没有图片 URL。");
  const imageResponse = await fetch(imageUrl);
  if (!imageResponse.ok) throw new Error("下载生成图片失败：" + imageResponse.status);
  return new Response(imageResponse.body, {
    headers: {
      "content-type": imageResponse.headers.get("content-type") || "image/png",
      "cache-control": "no-store"
    }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname === "/" || url.pathname === "/index.html") {
        return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
      }
      if (url.pathname === "/api/config" && request.method === "GET") {
        return jsonResponse({
          hasDashScopeKey: Boolean(envValue(env, "DASHSCOPE_API_KEY", "")),
          storyModel: envValue(env, "QWEN_STORY_MODEL", "qwen3.6-plus"),
          imageModel: envValue(env, "DASHSCOPE_IMAGE_MODEL", "qwen-image-2.0-pro")
        });
      }
      if (url.pathname === "/api/storyboard" && request.method === "POST") return await handleStoryboard(request, env);
      if (url.pathname === "/api/image" && request.method === "POST") return await handleImage(request, env);
      return new Response("Not found", { status: 404 });
    } catch (error) {
      return jsonResponse({ error: error && error.message ? error.message : String(error) }, 500);
    }
  }
};
`;

const worker = workerTemplate.replace("__HTML__", JSON.stringify(html));

writeFileSync(join(serverDir, "index.js"), worker);
writeFileSync(join(docsDir, "index.html"), html);
writeFileSync(join(docsDir, ".nojekyll"), "");
console.log(join(serverDir, "index.js"));
console.log(join(docsDir, "index.html"));
