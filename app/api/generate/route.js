import {
  DEFAULT_STYLE,
  bufferToDataUrl,
  generateDashScopeImage,
  makeLocalStoryboard,
  makeQwenStoryboard,
  makeStoryboardMarkdown,
  normalizeText,
  renderPreviewImage
} from "../../../lib/story.js";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request) {
  try {
    const body = await request.json();
    const text = normalizeText(body.text);
    if (!text) {
      return Response.json({ error: "缺少 PDF 正文内容，请先上传并分析 PDF。" }, { status: 400 });
    }

    const sceneCount = Math.max(1, Math.min(20, Number(body.sceneCount || 6)));
    const style = String(body.style || DEFAULT_STYLE).trim() || DEFAULT_STYLE;
    const aspectRatio = String(body.aspectRatio || "16:9").trim() || "16:9";
    const useQwenStory = Boolean(body.useQwenStory);
    const useDashScopeImages = Boolean(body.useDashScopeImages);
    const warnings = [];

    let storyboard;
    let storyProvider = "local";
    if (useQwenStory) {
      try {
        storyboard = await makeQwenStoryboard(text, sceneCount, style, aspectRatio);
        storyProvider = "qwen";
      } catch (error) {
        warnings.push(`Qwen 分镜不可用，已切换为本地规则分镜：${error instanceof Error ? error.message : String(error)}`);
        storyboard = makeLocalStoryboard(text, sceneCount, style, aspectRatio);
      }
    } else {
      storyboard = makeLocalStoryboard(text, sceneCount, style, aspectRatio);
    }

    const scenes = [];
    let imageProvider = useDashScopeImages ? "dashscope" : "local-preview";
    for (const scene of storyboard.scenes) {
      let imageBuffer;
      let usedProvider = imageProvider;
      if (useDashScopeImages) {
        try {
          imageBuffer = await generateDashScopeImage(scene.prompt);
        } catch (error) {
          warnings.push(`第 ${scene.id} 张正式生图失败，已用本地预览图兜底：${error instanceof Error ? error.message : String(error)}`);
          imageBuffer = await renderPreviewImage(scene);
          usedProvider = "local-preview";
        }
      } else {
        imageBuffer = await renderPreviewImage(scene);
      }
      scenes.push({
        ...scene,
        imageDataUrl: bufferToDataUrl(imageBuffer),
        fileName: `scene-${String(scene.id).padStart(2, "0")}.png`,
        imageProvider: usedProvider
      });
    }

    const manifest = {
      title: body.fileName ? `${body.fileName} 故事分镜` : "PDF 故事分镜",
      createdAt: new Date().toISOString(),
      sceneCount: scenes.length,
      storyProvider,
      imageProvider,
      bible: storyboard.bible,
      warnings,
      scenes
    };

    return Response.json({
      manifest,
      markdown: makeStoryboardMarkdown(manifest)
    });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "生成失败。"
      },
      { status: 500 }
    );
  }
}
