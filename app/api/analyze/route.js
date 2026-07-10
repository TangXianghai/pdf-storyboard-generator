import { extractPdfText, suggestSceneCount } from "../../../lib/story.js";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request) {
  try {
    const form = await request.formData();
    const file = form.get("pdf");
    if (!file || typeof file.arrayBuffer !== "function") {
      return Response.json({ error: "请上传 PDF 文件。" }, { status: 400 });
    }
    if (!String(file.name || "").toLowerCase().endsWith(".pdf")) {
      return Response.json({ error: "只支持 PDF 文件。" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const text = await extractPdfText(buffer);
    if (!text) {
      return Response.json(
        {
          error: "未能从 PDF 中提取文本。若这是扫描版 PDF，请先 OCR 后上传，或使用带文本层的 PDF。"
        },
        { status: 422 }
      );
    }

    return Response.json({
      fileName: file.name,
      text,
      ...suggestSceneCount(text)
    });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "PDF 分析失败。"
      },
      { status: 500 }
    );
  }
}
