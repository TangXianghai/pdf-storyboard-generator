const html = "<!doctype html>\n<html lang=\"zh-CN\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>PDF 故事分镜图片生成器</title>\n  <style>\n    :root { --bg:#f5f7fb; --panel:#fff; --text:#17202a; --muted:#667085; --line:#d9dee7; --accent:#13795b; --accent-dark:#0d5f48; --warn:#9a3412; }\n    * { box-sizing:border-box; }\n    body { margin:0; background:var(--bg); color:var(--text); font-family:-apple-system,BlinkMacSystemFont,\"Segoe UI\",sans-serif; }\n    main { max-width:1180px; margin:0 auto; padding:32px 20px 64px; }\n    h1 { margin:0 0 10px; font-size:34px; }\n    h2 { margin:0 0 14px; font-size:22px; }\n    h3 { margin:18px 0 10px; font-size:19px; }\n    p { line-height:1.65; }\n    button { display:inline-flex; align-items:center; justify-content:center; border:0; border-radius:7px; padding:11px 16px; background:var(--accent); color:#fff; font-weight:700; cursor:pointer; }\n    button:hover { background:var(--accent-dark); }\n    button:disabled { cursor:not-allowed; opacity:.55; }\n    input, textarea, select { width:100%; border:1px solid var(--line); border-radius:7px; padding:10px 12px; background:#fff; color:var(--text); font:inherit; }\n    textarea { min-height:94px; }\n    label { display:block; margin:14px 0 7px; font-weight:700; }\n    .muted { color:var(--muted); }\n    .panel { margin-top:18px; padding:20px; background:var(--panel); border:1px solid var(--line); border-radius:10px; }\n    .topbar { display:flex; flex-wrap:wrap; gap:10px; align-items:center; justify-content:space-between; }\n    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(320px,1fr)); gap:18px; }\n    .scene { background:#fff; border:1px solid var(--line); border-radius:10px; padding:18px; }\n    .scene img { width:100%; aspect-ratio:3/2; object-fit:cover; border:1px solid var(--line); border-radius:8px; background:#eef2f6; }\n    .actions { display:flex; flex-wrap:wrap; gap:10px; margin-top:14px; }\n    .status { margin-top:14px; color:var(--muted); }\n    .warning { border-color:#fed7aa; background:#fff7ed; color:var(--warn); }\n    .error { border-color:#f2b8b5; background:#fff5f5; }\n    pre { overflow-x:auto; white-space:pre-wrap; border-radius:8px; padding:12px; background:#111827; color:#f9fafb; font-size:12px; line-height:1.5; }\n    .row { display:grid; grid-template-columns:1fr 1fr; gap:16px; }\n    .check { display:flex; align-items:center; gap:8px; }\n    .check input { width:auto; }\n    .suggestion { margin:10px 0 18px; border-left:4px solid var(--accent); border-radius:4px; padding:10px 12px; background:#edf8f3; color:#155f46; font-weight:700; }\n    .compact-note { margin:6px 0 14px; }\n    @media (max-width:720px) { .row { grid-template-columns:1fr; } h1 { font-size:28px; } }\n  </style>\n</head>\n<body>\n  <main>\n    <section class=\"hero\">\n      <h1>PDF 故事片段图片生成器</h1>\n      <p class=\"muted\">上传故事 PDF，自动拆成连续分镜，并生成清晰 PNG。扫描版 PDF 会自动尝试 OCR；文件只在当前浏览器中处理。</p>\n    </section>\n    <section class=\"panel\">\n      <label for=\"pdf\">请上传PDF文件</label>\n      <input id=\"pdf\" type=\"file\" accept=\"application/pdf\">\n\n      <label for=\"sceneCount\">故事片段数量</label>\n      <input id=\"sceneCount\" type=\"number\" min=\"1\" max=\"60\" placeholder=\"选择 PDF 后自动生成\" disabled>\n      <p id=\"reason\" class=\"suggestion\">选择 PDF 后自动分析故事内容；系统会把连续句段合并为适合单幅表现的视觉片段，建议值可以直接修改。</p>\n\n      <label for=\"style\">统一画风</label>\n      <textarea id=\"style\">统一绘本插画风格，清晰细腻，角色比例稳定，柔和电影感光线，高分辨率，画面干净，适合教学、课件使用，图片上可以标注简洁关键词。</textarea>\n\n      <label for=\"aspectRatio\">画幅比例说明</label>\n      <input id=\"aspectRatio\" value=\"16:9\">\n\n      <label class=\"check\"><input id=\"useQwen\" type=\"checkbox\" disabled>使用 Qwen 优化故事分镜</label>\n      <p id=\"qwenNote\" class=\"muted compact-note\">正在检查 Sites 服务端 API 配置...</p>\n\n      <label class=\"check\"><input id=\"useImages\" type=\"checkbox\" disabled>使用图片 API 生成正式 AI 插画</label>\n      <p id=\"imageNote\" class=\"muted compact-note\">未启用时生成本地清晰分镜预览 PNG。</p>\n\n      <label for=\"provider\">正式生图接口</label>\n      <select id=\"provider\" disabled><option>DashScope / Qwen-Image</option></select>\n\n      <label for=\"imageDelay\">生图请求间隔秒数</label>\n      <input id=\"imageDelay\" type=\"number\" value=\"30\" disabled>\n\n      <div class=\"actions\"><button id=\"generate\" disabled>开始生成</button></div>\n    </section>\n    <p id=\"status\" class=\"status\"></p>\n    <section id=\"error\" class=\"panel error\" hidden></section>\n    <section id=\"complete\" class=\"panel\" hidden>\n      <div class=\"topbar\">\n        <div>\n          <h2>生成完成</h2>\n          <p id=\"completeText\" class=\"muted\"></p>\n        </div>\n        <div class=\"actions\">\n          <button id=\"toggleDetails\">展示详细信息</button>\n          <button id=\"zip\">打包下载全部图片</button>\n          <button id=\"md\">下载 storyboard.md</button>\n          <button id=\"json\">下载 manifest.json</button>\n        </div>\n      </div>\n    </section>\n    <section id=\"grid\" class=\"grid\"></section>\n  </main>\n  <script type=\"module\">\n    import * as pdfjsLib from \"https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.296/build/pdf.mjs\";\n    import { createWorker } from \"https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/+esm\";\n    import JSZip from \"https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm\";\n\n    pdfjsLib.GlobalWorkerOptions.workerSrc = \"https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.296/build/pdf.worker.mjs\";\n\n    const $ = (id) => document.getElementById(id);\n    const state = { fileName: \"\", text: \"\", manifest: null, markdown: \"\", apiEnabled: false, config: null };\n\n    $(\"pdf\").addEventListener(\"change\", analyzePdf);\n    $(\"generate\").addEventListener(\"click\", generate);\n    $(\"zip\").addEventListener(\"click\", downloadZip);\n    $(\"md\").addEventListener(\"click\", () => downloadBlob(\"storyboard.md\", state.markdown, \"text/markdown;charset=utf-8\"));\n    $(\"json\").addEventListener(\"click\", () => downloadBlob(\"manifest.json\", JSON.stringify(state.manifest, null, 2), \"application/json;charset=utf-8\"));\n    $(\"toggleDetails\").addEventListener(\"click\", toggleDetails);\n    loadConfig();\n\n    function setStatus(text) { $(\"status\").textContent = text || \"\"; }\n    function showError(text) { $(\"error\").hidden = false; $(\"error\").textContent = text; }\n    function hideError() { $(\"error\").hidden = true; $(\"error\").textContent = \"\"; }\n    function normalizeText(text) { return String(text || \"\").replace(/\\u3000/g, \" \").replace(/[ \\t]+/g, \" \").replace(/\\n{3,}/g, \"\\n\\n\").trim(); }\n\n    async function loadConfig() {\n      try {\n        const response = await fetch(\"/api/config\", { cache: \"no-store\" });\n        const config = await response.json();\n        state.config = config;\n        state.apiEnabled = Boolean(config.hasDashScopeKey);\n        $(\"useQwen\").disabled = !state.apiEnabled;\n        $(\"useImages\").disabled = !state.apiEnabled;\n        $(\"provider\").disabled = !state.apiEnabled;\n        $(\"imageDelay\").disabled = !state.apiEnabled;\n        $(\"useQwen\").checked = state.apiEnabled;\n        $(\"useImages\").checked = state.apiEnabled;\n        $(\"qwenNote\").textContent = state.apiEnabled\n          ? \"已检测到 Sites 服务端 Secret，默认使用 \" + config.storyModel + \" 理解情节并规划连续分镜。\"\n          : \"未检测到 Sites 服务端 DASHSCOPE_API_KEY，当前使用浏览器本地规则分镜。\";\n        $(\"imageNote\").textContent = state.apiEnabled\n          ? \"已连接 \" + config.imageModel + \"；单张失败时会自动改用本地分镜预览图。\"\n          : \"未启用时生成本地清晰分镜预览 PNG。\";\n      } catch (error) {\n        $(\"qwenNote\").textContent = \"无法检查服务端配置，当前使用浏览器本地规则分镜。\";\n      }\n    }\n\n    async function analyzePdf() {\n      const file = $(\"pdf\").files?.[0];\n      if (!file) return;\n      hideError();\n      $(\"sceneCount\").disabled = true;\n      $(\"generate\").disabled = true;\n      setStatus(\"正在提取 PDF 文本并建议故事片段数量...\");\n      try {\n        const data = new Uint8Array(await file.arrayBuffer());\n        const pdf = await pdfjsLib.getDocument({ data, useSystemFonts: true }).promise;\n        let text = await extractPdfTextLayer(pdf);\n        if (!text) {\n          setStatus(\"未发现 PDF 文本层，正在对扫描页面做 OCR...\");\n          text = await ocrPdfPages(pdf);\n        }\n        if (!text) throw new Error(\"未能从 PDF 中提取文本，自动 OCR 也没有识别到足够正文。请确认 PDF 页面清晰，或上传带文本层的 PDF。\");\n        state.fileName = file.name;\n        state.text = text;\n        const suggestion = suggestSceneCount(text);\n        $(\"sceneCount\").value = suggestion.suggestedSceneCount;\n        $(\"reason\").textContent = suggestion.reason;\n        $(\"sceneCount\").disabled = false;\n        $(\"generate\").disabled = false;\n        setStatus(suggestion.reason);\n      } catch (error) {\n        setStatus(\"\");\n        showError(error.message || String(error));\n      }\n    }\n\n    async function extractPdfTextLayer(pdf) {\n      const pages = [];\n      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {\n        const page = await pdf.getPage(pageNumber);\n        const content = await page.getTextContent();\n        const pageText = content.items.map((item) => item.str || \"\").join(\" \").trim();\n        if (pageText) pages.push(\"[第 \" + pageNumber + \" 页]\\n\" + pageText);\n      }\n      return normalizeText(pages.join(\"\\n\\n\"));\n    }\n\n    async function ocrPdfPages(pdf) {\n      const pageLimit = Math.min(pdf.numPages, 20);\n      let worker;\n      try {\n        worker = await createWorker(\"chi_sim+eng\");\n      } catch (error) {\n        worker = await createWorker(\"eng\");\n      }\n      const chunks = [];\n      try {\n        for (let pageNumber = 1; pageNumber <= pageLimit; pageNumber += 1) {\n          setStatus(\"正在 OCR 第 \" + pageNumber + \" / \" + pageLimit + \" 页...\");\n          const page = await pdf.getPage(pageNumber);\n          const viewport = page.getViewport({ scale: 2 });\n          const canvas = document.createElement(\"canvas\");\n          const context = canvas.getContext(\"2d\", { willReadFrequently: true });\n          canvas.width = Math.floor(viewport.width);\n          canvas.height = Math.floor(viewport.height);\n          await page.render({ canvasContext: context, viewport }).promise;\n          const result = await worker.recognize(canvas);\n          const pageText = normalizeText(result?.data?.text || \"\");\n          if (pageText) chunks.push(\"[第 \" + pageNumber + \" 页 OCR]\\n\" + pageText);\n        }\n      } finally {\n        await worker.terminate();\n      }\n      return normalizeText(chunks.join(\"\\n\\n\"));\n    }\n\n    function splitStoryUnits(text) {\n      const paragraphs = normalizeText(text).split(/\\n\\s*\\n/).map((item) => item.trim()).filter(Boolean);\n      const units = [];\n      for (const paragraph of paragraphs) {\n        const clean = paragraph.replace(/\\[第\\s*\\d+\\s*页\\]\\s*/g, \"\").trim();\n        const sentences = clean.split(/(?<=[。！？!?.；;])\\s*/).map((item) => item.trim()).filter(Boolean);\n        if (sentences.length > 1 && sentences.length <= 24) { units.push(...sentences); continue; }\n        let current = \"\";\n        const parts = sentences.length > 1 ? sentences : clean.match(/.{1,220}/gu) || [];\n        for (const part of parts) {\n          if (current && current.length + part.length > 420) { units.push(current.trim()); current = part; }\n          else current += part;\n        }\n        if (current.trim()) units.push(current.trim());\n      }\n      return units.length ? units : [normalizeText(text)].filter(Boolean);\n    }\n\n    function suggestSceneCount(text) {\n      const units = splitStoryUnits(text);\n      const length = normalizeText(text).length;\n      const byLength = Math.ceil(length / 900);\n      const byUnits = Math.ceil(units.length / 4);\n      const suggested = Math.max(2, Math.min(12, Math.max(byLength, byUnits)));\n      const count = Math.min(suggested, Math.max(2, units.length || suggested));\n      return { suggestedSceneCount: count, reason: \"识别到 \" + units.length + \" 个叙事单元，正文约 \" + length + \" 个字符，建议生成 \" + count + \" 个故事片段。\" };\n    }\n\n    function selectSceneUnits(units, sceneCount) {\n      const count = Math.max(1, Math.min(sceneCount, units.length));\n      if (count === units.length) return units;\n      const selected = [];\n      const bucketSize = units.length / count;\n      for (let i = 0; i < count; i += 1) {\n        const start = Math.floor(i * bucketSize);\n        const end = i === count - 1 ? units.length : Math.max(start + 1, Math.floor((i + 1) * bucketSize));\n        selected.push(units.slice(start, end).join(\" \").trim());\n      }\n      return selected;\n    }\n\n    function summarize(unit, maxLength = 120) {\n      const clean = unit.replace(/\\[第\\s*\\d+\\s*页\\]/g, \"\").trim();\n      return clean.length > maxLength ? clean.slice(0, maxLength).replace(/[，。；;,\\s]+$/u, \"\") + \"...\" : clean;\n    }\n\n    function buildScenes(text, sceneCount, style) {\n      const units = selectSceneUnits(splitStoryUnits(text), sceneCount);\n      const summaries = units.map((unit) => summarize(unit));\n      return summaries.map((summary, index) => {\n        const previous = index > 0 ? summaries[index - 1] : \"这是故事开场，建立主角和环境。\";\n        const next = index + 1 < summaries.length ? summaries[index + 1] : \"这是本组分镜的收束画面，保留故事余韵。\";\n        const title = \"故事片段 \" + String(index + 1).padStart(2, \"0\");\n        const continuity = \"承接上一幕：\" + previous + \"；为下一幕铺垫：\" + next;\n        const prompt = [\n          \"Use case: illustration-story\",\n          \"Primary request: 根据故事内容绘制第 \" + String(index + 1).padStart(2, \"0\") + \" 个片段，画面必须清晰并与前后片段连贯。\",\n          \"Story scene: \" + summary,\n          \"Continuity: \" + continuity,\n          \"Style/medium: \" + style,\n          \"Composition/framing: 横向故事书插图构图，主体明确，背景提供剧情信息，角色动作一眼可读。\",\n          \"Avoid: 文字、字幕、logo、水印、畸形手指、重复人物、无关现代物品。\"\n        ].join(\"\\n\");\n        return { id: index + 1, title, summary, continuity_note: continuity, prompt, fileName: \"scene-\" + String(index + 1).padStart(2, \"0\") + \".png\" };\n      });\n    }\n\n    function wrapText(ctx, text, maxWidth) {\n      const lines = [];\n      let line = \"\";\n      for (const char of String(text || \"\")) {\n        const test = line + char;\n        if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = char; }\n        else line = test;\n      }\n      if (line) lines.push(line);\n      return lines.slice(0, 6);\n    }\n\n    function renderScene(scene) {\n      const canvas = document.createElement(\"canvas\");\n      canvas.width = 1536;\n      canvas.height = 1024;\n      const ctx = canvas.getContext(\"2d\");\n      const colors = [\"#d7ebf7\", \"#f8e1c4\", \"#dfeedd\", \"#f1dce7\", \"#e5e3f6\", \"#f2efd8\"];\n      const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);\n      gradient.addColorStop(0, colors[(scene.id - 1) % colors.length]);\n      gradient.addColorStop(1, \"#ffffff\");\n      ctx.fillStyle = gradient;\n      ctx.fillRect(0, 0, canvas.width, canvas.height);\n      ctx.fillStyle = \"rgba(255,255,255,.72)\";\n      ctx.strokeStyle = \"#9aa7b7\";\n      ctx.lineWidth = 3;\n      roundRect(ctx, 64, 64, canvas.width - 128, canvas.height - 128, 24);\n      ctx.fill();\n      ctx.stroke();\n      ctx.fillStyle = \"#8fb8a0\";\n      ctx.globalAlpha = .72;\n      ctx.beginPath();\n      ctx.moveTo(120, 794);\n      ctx.bezierCurveTo(360, 664, 550, 874, 760, 774);\n      ctx.bezierCurveTo(930, 690, 1130, 874, 1416, 764);\n      ctx.lineTo(1416, 934);\n      ctx.lineTo(120, 934);\n      ctx.closePath();\n      ctx.fill();\n      ctx.globalAlpha = 1;\n      drawCharacter(ctx, 660, 390);\n      ctx.fillStyle = \"#17202a\";\n      ctx.font = \"700 50px Arial, sans-serif\";\n      ctx.fillText(scene.title, 96, 134);\n      ctx.fillStyle = \"#344054\";\n      ctx.font = \"34px Arial, sans-serif\";\n      wrapText(ctx, scene.summary, 1120).forEach((line, i) => ctx.fillText(line, 96, 212 + i * 48));\n      ctx.fillStyle = \"#667085\";\n      ctx.font = \"28px Arial, sans-serif\";\n      wrapText(ctx, scene.continuity_note, 1180).slice(0, 3).forEach((line, i) => ctx.fillText(line, 96, 814 + i * 40));\n      return canvas.toDataURL(\"image/png\");\n    }\n\n    function roundRect(ctx, x, y, width, height, radius) {\n      ctx.beginPath();\n      ctx.moveTo(x + radius, y);\n      ctx.arcTo(x + width, y, x + width, y + height, radius);\n      ctx.arcTo(x + width, y + height, x, y + height, radius);\n      ctx.arcTo(x, y + height, x, y, radius);\n      ctx.arcTo(x, y, x + width, y, radius);\n      ctx.closePath();\n    }\n\n    function drawCharacter(ctx, x, y) {\n      ctx.save();\n      ctx.translate(x, y);\n      ctx.fillStyle = \"#f0c7a5\"; ctx.strokeStyle = \"#334155\"; ctx.lineWidth = 6;\n      ctx.beginPath(); ctx.arc(110, 68, 52, 0, Math.PI * 2); ctx.fill(); ctx.stroke();\n      ctx.fillStyle = \"#334155\"; ctx.beginPath(); ctx.moveTo(62, 50); ctx.bezierCurveTo(70, 2, 150, 2, 162, 52); ctx.bezierCurveTo(135, 28, 92, 28, 62, 50); ctx.fill();\n      ctx.fillStyle = \"#4f8fb8\"; roundRect(ctx, 48, 124, 124, 190, 42); ctx.fill(); ctx.stroke();\n      ctx.lineWidth = 22; ctx.lineCap = \"round\"; ctx.beginPath(); ctx.moveTo(55, 170); ctx.lineTo(-15, 245); ctx.moveTo(165, 170); ctx.lineTo(240, 245); ctx.stroke();\n      ctx.lineWidth = 26; ctx.beginPath(); ctx.moveTo(82, 310); ctx.lineTo(55, 420); ctx.moveTo(138, 310); ctx.lineTo(170, 420); ctx.stroke();\n      ctx.restore();\n    }\n\n    async function requestJson(url, body) {\n      const response = await fetch(url, {\n        method: \"POST\",\n        headers: { \"content-type\": \"application/json\" },\n        body: JSON.stringify(body)\n      });\n      const data = await response.json().catch(() => ({}));\n      if (!response.ok) throw new Error(data.error || (\"请求失败：\" + response.status));\n      return data;\n    }\n\n    function blobToDataUrl(blob) {\n      return new Promise((resolve, reject) => {\n        const reader = new FileReader();\n        reader.onload = () => resolve(reader.result);\n        reader.onerror = reject;\n        reader.readAsDataURL(blob);\n      });\n    }\n\n    function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }\n\n    async function generate() {\n      hideError();\n      $(\"generate\").disabled = true;\n      $(\"generate\").textContent = \"图片生成中...\";\n      setStatus(\"正在生成故事分镜和图片...\");\n      try {\n        const count = Number($(\"sceneCount\").value || 2);\n        const style = $(\"style\").value.trim();\n        const aspectRatio = $(\"aspectRatio\").value.trim() || \"16:9\";\n        const warnings = [];\n        const startedAt = performance.now();\n        let storyProvider = \"browser-local\";\n        let scenes;\n\n        if ($(\"useQwen\").checked && state.apiEnabled) {\n          setStatus(\"正在调用 Qwen 生成连续故事分镜...\");\n          try {\n            const data = await requestJson(\"/api/storyboard\", {\n              text: state.text,\n              sceneCount: count,\n              style,\n              aspectRatio\n            });\n            scenes = data.scenes;\n            storyProvider = data.storyProvider || \"qwen\";\n          } catch (error) {\n            warnings.push(\"Qwen 分镜失败，已使用本地规则：\" + (error.message || String(error)));\n            scenes = buildScenes(state.text, count, style);\n          }\n        } else {\n          scenes = buildScenes(state.text, count, style);\n        }\n\n        const useImages = $(\"useImages\").checked && state.apiEnabled;\n        const delaySeconds = Math.max(0, Math.min(300, Number($(\"imageDelay\").value || 0)));\n        const completedScenes = [];\n        for (let index = 0; index < scenes.length; index += 1) {\n          const scene = { ...scenes[index], fileName: scenes[index].fileName || (\"scene-\" + String(index + 1).padStart(2, \"0\") + \".png\") };\n          if (useImages) {\n            setStatus(\"正在生成第 \" + (index + 1) + \" / \" + scenes.length + \" 张 AI 插画...\");\n            try {\n              const response = await fetch(\"/api/image\", {\n                method: \"POST\",\n                headers: { \"content-type\": \"application/json\" },\n                body: JSON.stringify({ prompt: scene.prompt })\n              });\n              if (!response.ok) {\n                const data = await response.json().catch(() => ({}));\n                throw new Error(data.error || (\"图片请求失败：\" + response.status));\n              }\n              scene.imageDataUrl = await blobToDataUrl(await response.blob());\n              scene.imageProvider = \"dashscope\";\n            } catch (error) {\n              warnings.push(\"故事片段 \" + (index + 1) + \" 正式生图失败，已使用本地预览：\" + (error.message || String(error)));\n              scene.imageDataUrl = renderScene(scene);\n              scene.imageProvider = \"local-preview\";\n            }\n            if (delaySeconds && index + 1 < scenes.length) await sleep(delaySeconds * 1000);\n          } else {\n            scene.imageDataUrl = renderScene(scene);\n            scene.imageProvider = \"local-preview\";\n          }\n          completedScenes.push(scene);\n        }\n\n        const elapsedSeconds = Math.round((performance.now() - startedAt) / 100) / 10;\n        const imageProvider = useImages\n          ? (completedScenes.every((scene) => scene.imageProvider === \"dashscope\") ? \"dashscope\" : \"mixed\")\n          : \"browser-local-preview\";\n        const manifest = { title: (state.fileName || \"PDF\") + \" 故事分镜\", createdAt: new Date().toISOString(), storyProvider, imageProvider, sceneCount: completedScenes.length, elapsedSeconds, warnings, scenes: completedScenes };\n        const markdown = makeMarkdown(manifest);\n        state.manifest = manifest;\n        state.markdown = markdown;\n        renderResult(manifest);\n        setStatus(\"生成完成，共 \" + completedScenes.length + \" 个故事片段，用时 \" + elapsedSeconds + \" 秒。\" + (warnings.length ? \" 有 \" + warnings.length + \" 条降级提示。\" : \"\"));\n      } catch (error) {\n        setStatus(\"\");\n        showError(error.message || String(error));\n      } finally {\n        $(\"generate\").disabled = false;\n        $(\"generate\").textContent = \"开始生成\";\n      }\n    }\n\n    function makeMarkdown(manifest) {\n      const lines = [\"# \" + manifest.title, \"\", \"- 片段数量：\" + manifest.scenes.length, \"- 分镜方式：\" + manifest.storyProvider, \"- 图片方式：\" + manifest.imageProvider, \"\", \"## 故事片段\"];\n      for (const scene of manifest.scenes) lines.push(\"\", \"### \" + scene.title, \"\", scene.summary, \"\", \"\\`\\`\\`text\", scene.prompt, \"\\`\\`\\`\");\n      return lines.join(\"\\n\");\n    }\n\n    function renderResult(manifest) {\n      $(\"complete\").hidden = false;\n      $(\"completeText\").textContent = \"共生成 \" + manifest.scenes.length + \" 个故事片段。\";\n      $(\"grid\").innerHTML = \"\";\n      for (const scene of manifest.scenes) {\n        const article = document.createElement(\"article\");\n        article.className = \"scene\";\n        article.innerHTML = '<img alt=\"' + scene.title + '\" src=\"' + scene.imageDataUrl + '\"><h3>' + scene.title + '</h3><p>' + escapeHtml(scene.summary) + '</p><div class=\"scene-details\" hidden><p class=\"muted\">' + escapeHtml(scene.continuity_note) + '</p><details><summary>查看图片 Prompt</summary><pre>' + escapeHtml(scene.prompt) + '</pre></details></div><div class=\"actions\"><button type=\"button\">单独下载 PNG</button></div>';\n        article.querySelector(\"button\").addEventListener(\"click\", () => downloadDataUrl(scene.fileName, scene.imageDataUrl));\n        $(\"grid\").append(article);\n      }\n    }\n\n    function toggleDetails() {\n      const shouldShow = $(\"toggleDetails\").textContent === \"展示详细信息\";\n      document.querySelectorAll(\".scene-details\").forEach((item) => { item.hidden = !shouldShow; });\n      $(\"toggleDetails\").textContent = shouldShow ? \"隐藏详细信息\" : \"展示详细信息\";\n    }\n\n    function escapeHtml(text) {\n      return String(text || \"\").replace(/[&<>\"']/g, (char) => ({ \"&\":\"&amp;\", \"<\":\"&lt;\", \">\":\"&gt;\", \"\\\"\":\"&quot;\", \"'\":\"&#39;\" }[char]));\n    }\n\n    function downloadBlob(fileName, content, type) {\n      const blob = new Blob([content], { type });\n      const url = URL.createObjectURL(blob);\n      const link = document.createElement(\"a\");\n      link.href = url; link.download = fileName; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);\n    }\n\n    function downloadDataUrl(fileName, dataUrl) {\n      const link = document.createElement(\"a\");\n      link.href = dataUrl; link.download = fileName; document.body.appendChild(link); link.click(); link.remove();\n    }\n\n    async function downloadZip() {\n      if (!state.manifest) return;\n      const zip = new JSZip();\n      for (const scene of state.manifest.scenes) zip.file(scene.fileName, scene.imageDataUrl.split(\",\")[1], { base64: true });\n      const blob = await zip.generateAsync({ type: \"blob\" });\n      const url = URL.createObjectURL(blob);\n      const link = document.createElement(\"a\");\n      link.href = url; link.download = \"all-story-images.zip\"; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);\n    }\n  </script>\n</body>\n</html>";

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
