import sharp from "sharp";
import { DEFAULT_STYLE } from "./constants.js";

export { DEFAULT_STYLE };

const DASHSCOPE_BASE_URL =
  process.env.DASHSCOPE_BASE_URL || "https://dashscope.aliyuncs.com/compatible-mode/v1";
const DASHSCOPE_IMAGE_ENDPOINT =
  process.env.DASHSCOPE_IMAGE_ENDPOINT ||
  "https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation";
const DASHSCOPE_TASK_ENDPOINT =
  process.env.DASHSCOPE_TASK_ENDPOINT || "https://dashscope.aliyuncs.com/api/v1/tasks";

export function normalizeText(text) {
  return String(text || "")
    .replace(/\u3000/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function extractPdfText(buffer) {
  const errors = [];
  try {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const document = await pdfjs.getDocument({
      data: new Uint8Array(buffer),
      disableWorker: true,
      useSystemFonts: true
    }).promise;
    const pages = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const pageText = content.items.map((item) => item.str || "").join(" ");
      if (pageText.trim()) pages.push(`[第 ${pageNumber} 页]\n${pageText.trim()}`);
    }
    const text = normalizeText(pages.join("\n\n"));
    if (text) return text;
  } catch (error) {
    errors.push(error instanceof Error ? error.message : String(error));
  }

  try {
    const pdfParse = (await import("pdf-parse")).default;
    const data = await pdfParse(buffer);
    const text = normalizeText(data.text || "");
    if (text) return text;
  } catch (error) {
    errors.push(error instanceof Error ? error.message : String(error));
  }

  throw new Error(`未能从 PDF 中提取文本。${errors.length ? `解析错误：${errors.join("；")}` : "可能是扫描版 PDF。"}`);
}

export function splitStoryUnits(text) {
  const paragraphs = normalizeText(text)
    .split(/\n\s*\n/)
    .map((item) => item.trim())
    .filter(Boolean);
  const units = [];

  for (const paragraph of paragraphs) {
    const clean = paragraph.replace(/\[第\s*\d+\s*页\]\s*/g, "").trim();
    const sentences = clean.split(/(?<=[。！？!?.；;])\s*/).map((item) => item.trim()).filter(Boolean);

    if (sentences.length > 1 && sentences.length <= 24) {
      units.push(...sentences);
      continue;
    }

    let current = "";
    const parts = sentences.length > 1 ? sentences : clean.split(/(?<=.{220})/u);
    for (const part of parts) {
      if (!part) continue;
      if (current && current.length + part.length > 420) {
        units.push(current.trim());
        current = part;
      } else {
        current += part;
      }
    }
    if (current.trim()) units.push(current.trim());
  }

  return units.length ? units : [normalizeText(text)].filter(Boolean);
}

export function suggestSceneCount(text) {
  const units = splitStoryUnits(text);
  const length = normalizeText(text).length;
  const byLength = Math.ceil(length / 900);
  const byUnits = Math.ceil(units.length / 4);
  const suggested = Math.max(2, Math.min(12, Math.max(byLength, byUnits)));
  return {
    suggestedSceneCount: Math.min(suggested, Math.max(2, units.length || suggested)),
    reason: `识别到 ${units.length} 个叙事单元，正文约 ${length} 个字符，建议生成 ${Math.min(
      suggested,
      Math.max(2, units.length || suggested)
    )} 个故事片段。`,
    unitCount: units.length,
    textLength: length
  };
}

function selectSceneUnits(units, sceneCount) {
  if (!units.length) return [];
  const count = Math.max(1, Math.min(sceneCount, units.length));
  if (count === units.length) return units;
  const bucketSize = units.length / count;
  const selected = [];
  for (let index = 0; index < count; index += 1) {
    const start = Math.floor(index * bucketSize);
    const end = index === count - 1 ? units.length : Math.max(start + 1, Math.floor((index + 1) * bucketSize));
    selected.push(units.slice(start, end).join(" ").trim());
  }
  return selected;
}

function summarize(unit, maxLength = 110) {
  const clean = unit.replace(/\[第\s*\d+\s*页\]/g, "").trim();
  return clean.length > maxLength ? `${clean.slice(0, maxLength).replace(/[，。；;,\s]+$/u, "")}...` : clean;
}

function extractCandidateNames(text) {
  const names = [];
  const patterns = [/主人公[叫名为是]*([一-龥A-Za-z][一-龥A-Za-z0-9]{1,8})/g, /小([一-龥])/g, /\b([A-Z][a-z]{2,12})\b/g];
  const stop = new Set(["The", "She", "He", "They", "This", "That", "When", "With"]);
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      let name = match[1] || "";
      if (name.length === 1) name = `小${name}`;
      if (!name || stop.has(name) || /第|页|故事|一个/u.test(name)) continue;
      if (!names.includes(name)) names.push(name);
    }
  }
  return names.slice(0, 6);
}

function inferSetting(unit) {
  const keywords = ["森林", "村庄", "学校", "家", "城堡", "海边", "山", "河", "街道", "夜晚", "清晨", "花园", "房间", "商店", "窗户"];
  const hits = keywords.filter((word) => unit.includes(word)).slice(0, 3);
  return hits.length ? hits.join("、") : "与故事文本一致的主要场景";
}

function inferEmotion(unit) {
  const rules = [
    ["害怕", "紧张、害怕"],
    ["哭", "伤心、无助"],
    ["笑", "开心、放松"],
    ["高兴", "开心、期待"],
    ["惊讶", "惊讶、好奇"],
    ["勇敢", "坚定、勇敢"],
    ["生气", "愤怒、冲突"],
    ["希望", "温暖、有希望"]
  ];
  const hit = rules.find(([key]) => unit.includes(key));
  return hit ? hit[1] : "符合剧情的自然情绪";
}

function buildContinuityBible(text, style, aspectRatio) {
  const names = extractCandidateNames(text);
  const characters = (names.length ? names : ["主角"]).map((name) => ({
    name,
    visual_rule: `${name} 在所有画面中保持相同年龄、发型、服装主色和标志性道具；不要随意改变体型、脸型或服饰。`
  }));
  return {
    style,
    aspect_ratio: aspectRatio,
    characters,
    global_negative: "不要出现文字、字幕、logo、水印、畸形手指、重复人物、无关现代物品。"
  };
}

function buildPrompt(sceneId, unit, bible, previousSummary, nextSummary) {
  const summary = summarize(unit);
  const setting = inferSetting(unit);
  const emotion = inferEmotion(unit);
  const previous = previousSummary || "这是故事开场，建立主角和环境。";
  const next = nextSummary || "这是本组分镜的收束画面，保留故事余韵。";
  const continuityNote = `承接上一幕：${previous}；为下一幕铺垫：${next}`;
  const characterNames = bible.characters.map((item) => item.name);
  const characterRules = bible.characters.map((item) => item.visual_rule).join(" ");
  const prompt = [
    "Use case: illustration-story",
    "Asset type: coherent story scene illustration",
    `Primary request: 根据故事内容绘制第 ${String(sceneId).padStart(2, "0")} 个片段，画面必须清晰并与前后片段连贯。`,
    `Story scene: ${summary}`,
    `Continuity: ${continuityNote}`,
    `Characters: ${characterNames.join(", ")}。${characterRules}`,
    `Scene/backdrop: ${setting}`,
    `Action: ${summary}`,
    `Emotion: ${emotion}`,
    `Style/medium: ${bible.style}`,
    "Composition/framing: 横向故事书插图构图，主体明确，背景提供剧情信息，角色动作一眼可读。",
    "Lighting/mood: 柔和、干净、适合叙事，情绪与剧情一致。",
    `Aspect ratio: ${bible.aspect_ratio}`,
    "Constraints: 保持角色一致性；不要加入原文没有暗示的关键角色；不要改变故事顺序。",
    `Avoid: ${bible.global_negative}`
  ].join("\n");

  return {
    id: sceneId,
    title: `故事片段 ${String(sceneId).padStart(2, "0")}`,
    summary,
    characters: characterNames,
    setting,
    action: summary,
    emotion,
    continuity_note: continuityNote,
    prompt
  };
}

export function makeLocalStoryboard(text, sceneCount, style = DEFAULT_STYLE, aspectRatio = "16:9") {
  const units = splitStoryUnits(text);
  const selected = selectSceneUnits(units, sceneCount);
  const bible = buildContinuityBible(text, style, aspectRatio);
  const summaries = selected.map((unit) => summarize(unit));
  const scenes = selected.map((unit, index) =>
    buildPrompt(index + 1, unit, bible, index > 0 ? summaries[index - 1] : null, index + 1 < summaries.length ? summaries[index + 1] : null)
  );
  return { bible, scenes };
}

function extractJsonObject(raw) {
  let cleaned = String(raw || "").trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (fence) cleaned = fence[1].trim();
  if (!cleaned.startsWith("{")) {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) cleaned = cleaned.slice(start, end + 1);
  }
  return JSON.parse(cleaned);
}

export async function makeQwenStoryboard(text, sceneCount, style, aspectRatio) {
  if (!process.env.DASHSCOPE_API_KEY) {
    throw new Error("缺少 DASHSCOPE_API_KEY，无法调用 Qwen 分镜模型。");
  }
  const model = process.env.QWEN_STORY_MODEL || "qwen-plus";
  const response = await fetch(`${DASHSCOPE_BASE_URL.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.DASHSCOPE_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: "你是专业儿童绘本和影视分镜策划，必须只输出合法 JSON，不要输出 Markdown。" },
        {
          role: "user",
          content: `请把下面 PDF 故事文本拆成 ${sceneCount} 个连续故事图片片段，用于生成清晰、连贯的故事插图。

要求：
- 严格保持原故事顺序，不改写核心情节。
- 提取稳定角色设定，后续每张图都要保持角色外观一致。
- 每个片段只表达一个主要画面。
- 输出 JSON 对象，字段必须是 characters 和 scenes；scenes 长度尽量为 ${sceneCount}，每项包含 title, summary, characters, setting, action, emotion, continuity_note。
- 不要输出 Markdown，不要解释。

统一画风：${style}
画幅比例：${aspectRatio}

PDF 故事文本：
${text.slice(0, 24000)}`
        }
      ],
      temperature: 0.3,
      response_format: { type: "json_object" }
    })
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`Qwen 分镜 API 返回错误：${response.status} ${JSON.stringify(payload)}`);
  }
  const content = payload?.choices?.[0]?.message?.content;
  const data = extractJsonObject(content);
  if (!Array.isArray(data.scenes) || !data.scenes.length) {
    throw new Error("Qwen 分镜结果缺少 scenes 数组。");
  }

  const local = makeLocalStoryboard(text, sceneCount, style, aspectRatio);
  const characters = Array.isArray(data.characters) && data.characters.length ? data.characters : local.bible.characters;
  const bible = {
    style,
    aspect_ratio: aspectRatio,
    characters,
    global_negative: local.bible.global_negative,
    story_provider: "qwen",
    story_model: model
  };

  const scenes = data.scenes.slice(0, sceneCount).map((item, index) => {
    const summary = String(item.summary || item.action || "").trim();
    const characterNames = Array.isArray(item.characters) && item.characters.length ? item.characters.map(String) : characters.map((c) => c.name);
    const characterRules = characters.map((c) => c.visual_rule || `${c.name} 保持一致外观。`).join(" ");
    const prompt = [
      "Use case: illustration-story",
      "Asset type: coherent story scene illustration",
      `Primary request: 根据故事内容绘制第 ${String(index + 1).padStart(2, "0")} 个片段，画面必须清晰并与前后片段连贯。`,
      `Story scene: ${summary}`,
      `Continuity: ${item.continuity_note || "保持故事顺序和角色一致性。"}`,
      `Characters: ${characterNames.join(", ")}。${characterRules}`,
      `Scene/backdrop: ${item.setting || "与故事文本一致的主要场景"}`,
      `Action: ${item.action || summary}`,
      `Emotion: ${item.emotion || "符合剧情的自然情绪"}`,
      `Style/medium: ${style}`,
      "Composition/framing: 横向故事书插图构图，主体明确，背景提供剧情信息，角色动作一眼可读。",
      `Aspect ratio: ${aspectRatio}`,
      `Avoid: ${bible.global_negative}`
    ].join("\n");
    return {
      id: index + 1,
      title: String(item.title || `故事片段 ${String(index + 1).padStart(2, "0")}`),
      summary,
      characters: characterNames,
      setting: String(item.setting || ""),
      action: String(item.action || summary),
      emotion: String(item.emotion || ""),
      continuity_note: String(item.continuity_note || ""),
      prompt
    };
  });

  return { bible, scenes };
}

function escapeXml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapText(text, maxChars) {
  const lines = [];
  let current = "";
  for (const char of String(text || "")) {
    if (current.length >= maxChars && /[\s，。；,.!?！？]/u.test(char)) {
      lines.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  if (current.trim()) lines.push(current.trim());
  return lines.slice(0, 6);
}

export async function renderPreviewImage(scene, options = {}) {
  const width = options.width || 1536;
  const height = options.height || 1024;
  const colors = ["#d7ebf7", "#f8e1c4", "#dfeedd", "#f1dce7", "#e5e3f6", "#f2efd8"];
  const color = colors[(scene.id - 1) % colors.length];
  const lines = wrapText(scene.summary, 36);
  const notes = wrapText(scene.continuity_note, 42).slice(0, 3);
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${color}"/>
      <stop offset="1" stop-color="#ffffff"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#sky)"/>
  <rect x="64" y="64" width="${width - 128}" height="${height - 128}" rx="24" fill="rgba(255,255,255,0.72)" stroke="#9aa7b7" stroke-width="3"/>
  <circle cx="${width - 210}" cy="180" r="78" fill="#ffffff" opacity="0.78"/>
  <path d="M120 ${height - 230} C360 ${height - 360}, 550 ${height - 150}, 760 ${height - 250} S1130 ${height - 150}, ${width - 120} ${height - 260} L${width - 120} ${height - 90} L120 ${height - 90} Z" fill="#8fb8a0" opacity="0.72"/>
  <g transform="translate(${width / 2 - 110} ${height / 2 - 120})">
    <circle cx="110" cy="68" r="52" fill="#f0c7a5" stroke="#334155" stroke-width="6"/>
    <path d="M62 50 C70 2, 150 2, 162 52 C135 28, 92 28, 62 50 Z" fill="#334155"/>
    <rect x="48" y="124" width="124" height="190" rx="42" fill="#4f8fb8" stroke="#334155" stroke-width="6"/>
    <path d="M55 170 L-15 245" stroke="#334155" stroke-width="22" stroke-linecap="round"/>
    <path d="M165 170 L240 245" stroke="#334155" stroke-width="22" stroke-linecap="round"/>
    <path d="M82 310 L55 420" stroke="#334155" stroke-width="26" stroke-linecap="round"/>
    <path d="M138 310 L170 420" stroke="#334155" stroke-width="26" stroke-linecap="round"/>
  </g>
  <text x="96" y="134" fill="#17202a" font-size="50" font-weight="700" font-family="Arial, sans-serif">${escapeXml(scene.title)}</text>
  <text x="96" y="212" fill="#344054" font-size="34" font-family="Arial, sans-serif">
    ${lines.map((line, index) => `<tspan x="96" dy="${index === 0 ? 0 : 48}">${escapeXml(line)}</tspan>`).join("")}
  </text>
  <text x="96" y="${height - 210}" fill="#667085" font-size="28" font-family="Arial, sans-serif">
    ${notes.map((line, index) => `<tspan x="96" dy="${index === 0 ? 0 : 40}">${escapeXml(line)}</tspan>`).join("")}
  </text>
</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

function findDashScopeImageUrl(payload) {
  const output = payload?.output;
  const candidates = [
    output?.results?.[0]?.url,
    output?.results?.[0]?.image,
    output?.url,
    output?.image_url,
    output?.image,
    payload?.data?.[0]?.url,
    payload?.data?.[0]?.image
  ];
  return candidates.find(Boolean) || null;
}

async function sleep(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchImageAsBuffer(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`图片下载失败：${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

export async function generateDashScopeImage(prompt) {
  if (!process.env.DASHSCOPE_API_KEY) {
    throw new Error("缺少 DASHSCOPE_API_KEY，无法调用 DashScope 生图接口。");
  }
  const model = process.env.DASHSCOPE_IMAGE_MODEL || "qwen-image-plus";
  if (!/^(qwen-image|wan|z-image)/.test(model)) {
    throw new Error(`DashScope 生图模型配置错误：${model}。请使用 qwen-image-plus、qwen-image-2.0-pro 或 wan 系列图片模型。`);
  }
  const payload = {
    model,
    input: { messages: [{ role: "user", content: [{ text: prompt }] }] },
    parameters: {
      negative_prompt: "低分辨率，低画质，肢体畸形，手指畸形，构图混乱，文字模糊，水印，logo",
      prompt_extend: true,
      watermark: false,
      size: process.env.DASHSCOPE_IMAGE_SIZE || "1536*1024"
    }
  };

  const response = await fetch(DASHSCOPE_IMAGE_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.DASHSCOPE_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`DashScope 生图 API 返回错误：${response.status} ${JSON.stringify(data)}`);
  }

  const syncUrl = findDashScopeImageUrl(data);
  if (syncUrl) return fetchImageAsBuffer(syncUrl);

  const taskId = data?.output?.task_id || data?.task_id;
  if (!taskId) throw new Error(`DashScope 生图 API 返回中没有图片 URL 或 task_id：${JSON.stringify(data)}`);

  const deadline = Date.now() + 300000;
  while (Date.now() < deadline) {
    await sleep(2200);
    const taskResponse = await fetch(`${DASHSCOPE_TASK_ENDPOINT.replace(/\/$/, "")}/${taskId}`, {
      headers: { Authorization: `Bearer ${process.env.DASHSCOPE_API_KEY}` }
    });
    const taskData = await taskResponse.json().catch(() => ({}));
    if (!taskResponse.ok) {
      throw new Error(`DashScope 任务查询返回错误：${taskResponse.status} ${JSON.stringify(taskData)}`);
    }
    const status = String(taskData?.output?.task_status || "").toUpperCase();
    if (status === "SUCCEEDED" || status === "SUCCESS") {
      const url = findDashScopeImageUrl(taskData);
      if (!url) throw new Error(`DashScope 生图结果中没有图片 URL：${JSON.stringify(taskData)}`);
      return fetchImageAsBuffer(url);
    }
    if (["FAILED", "CANCELED", "UNKNOWN"].includes(status)) {
      throw new Error(`DashScope 生图任务失败：${JSON.stringify(taskData)}`);
    }
  }
  throw new Error(`DashScope 生图任务超时：task_id=${taskId}`);
}

export function bufferToDataUrl(buffer, mime = "image/png") {
  return `data:${mime};base64,${Buffer.from(buffer).toString("base64")}`;
}

export function makeStoryboardMarkdown(manifest) {
  const lines = [
    `# ${manifest.title || "PDF 故事分镜"}`,
    "",
    `- 片段数量：${manifest.scenes.length}`,
    `- 分镜方式：${manifest.storyProvider}`,
    `- 图片方式：${manifest.imageProvider}`,
    "",
    "## 故事片段"
  ];
  for (const scene of manifest.scenes) {
    lines.push("", `### ${scene.title}`, "", scene.summary || "", "", "```text", scene.prompt || "", "```");
  }
  return lines.join("\n");
}
