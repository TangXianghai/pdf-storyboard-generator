"use client";

import { useMemo, useState } from "react";
import { DEFAULT_STYLE } from "../lib/constants.js";

function downloadText(fileName, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function downloadImage(dataUrl, fileName) {
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function HomePage() {
  const [file, setFile] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [sceneCount, setSceneCount] = useState(6);
  const [style, setStyle] = useState(DEFAULT_STYLE);
  const [useQwenStory, setUseQwenStory] = useState(false);
  const [useDashScopeImages, setUseDashScopeImages] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const canGenerate = useMemo(() => Boolean(analysis?.text && !busy), [analysis, busy]);

  async function analyzePdf(event) {
    event.preventDefault();
    if (!file) return;
    setBusy(true);
    setError("");
    setResult(null);
    setStatus("正在提取 PDF 文本并建议故事片段数量...");
    try {
      const form = new FormData();
      form.append("pdf", file);
      const response = await fetch("/api/analyze", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "PDF 分析失败。");
      setAnalysis(data);
      setSceneCount(data.suggestedSceneCount);
      setStatus(data.reason);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStatus("");
    } finally {
      setBusy(false);
    }
  }

  async function generateStoryboard() {
    if (!analysis?.text) return;
    setBusy(true);
    setError("");
    setResult(null);
    setStatus("正在生成故事分镜和图片...");
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: analysis.text,
          fileName: analysis.fileName,
          sceneCount,
          style,
          aspectRatio: "16:9",
          useQwenStory,
          useDashScopeImages
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "生成失败。");
      setResult(data);
      setStatus(`生成完成，共 ${data.manifest.scenes.length} 个故事片段。`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStatus("");
    } finally {
      setBusy(false);
    }
  }

  async function downloadAllZip() {
    if (!result?.manifest) return;
    const JSZip = (await import("jszip")).default;
    const zip = new JSZip();
    zip.file("storyboard.md", result.markdown);
    zip.file("manifest.json", JSON.stringify(result.manifest, null, 2));
    for (const scene of result.manifest.scenes) {
      const base64 = scene.imageDataUrl.split(",")[1];
      zip.file(scene.fileName, base64, { base64: true });
    }
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "pdf-storyboard.zip";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <main>
      <section className="hero">
        <div>
          <h1>PDF 故事分镜图片生成器</h1>
          <p className="muted">上传 PDF 后先分析故事内容，系统会建议片段数量；你可以修改数量，再生成连续、清晰的故事图片。</p>
        </div>
      </section>

      <section className="panel">
        <form onSubmit={analyzePdf}>
          <label htmlFor="pdf">故事 PDF</label>
          <input id="pdf" type="file" accept="application/pdf" onChange={(event) => setFile(event.target.files?.[0] || null)} />
          <div className="actions">
            <button type="submit" disabled={!file || busy}>
              分析 PDF
            </button>
          </div>
        </form>
      </section>

      {analysis && (
        <section className="panel">
          <div className="topbar">
            <div>
              <h2>生成设置</h2>
              <p className="muted">{analysis.reason}</p>
            </div>
          </div>
          <div className="row">
            <div>
              <label htmlFor="sceneCount">故事片段数量</label>
              <input
                id="sceneCount"
                type="number"
                min="1"
                max="20"
                value={sceneCount}
                onChange={(event) => setSceneCount(event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="provider">图片模式</label>
              <select id="provider" value={useDashScopeImages ? "dashscope" : "preview"} onChange={(event) => setUseDashScopeImages(event.target.value === "dashscope")}>
                <option value="preview">本地清晰分镜 PNG</option>
                <option value="dashscope">DashScope / Qwen-Image 正式生图</option>
              </select>
            </div>
          </div>
          <label htmlFor="style">统一画风</label>
          <textarea id="style" value={style} onChange={(event) => setStyle(event.target.value)} />
          <label className="check">
            <input type="checkbox" checked={useQwenStory} onChange={(event) => setUseQwenStory(event.target.checked)} />
            使用 Qwen 优化故事分镜
          </label>
          <p className="muted">Qwen 分镜和 DashScope 正式生图需要部署环境配置 DASHSCOPE_API_KEY；未配置时会自动使用本地兜底，不影响生成结果。</p>
          <div className="actions">
            <button type="button" disabled={!canGenerate} onClick={generateStoryboard}>
              生成图片
            </button>
          </div>
        </section>
      )}

      {status && <p className="status">{status}</p>}
      {error && <section className="panel error">{error}</section>}

      {result && (
        <>
          {result.manifest.warnings?.length > 0 && (
            <section className="panel warning">
              <h2>生成提示</h2>
              {result.manifest.warnings.map((item) => (
                <p key={item}>{item}</p>
              ))}
            </section>
          )}
          <section className="panel">
            <div className="topbar">
              <div>
                <h2>生成完成</h2>
                <p className="muted">
                  共生成 {result.manifest.scenes.length} 个故事片段。分镜：{result.manifest.storyProvider}；图片：{result.manifest.imageProvider}。
                </p>
              </div>
              <div className="actions">
                <button type="button" onClick={downloadAllZip}>
                  下载全部 ZIP
                </button>
                <button type="button" onClick={() => downloadText("storyboard.md", result.markdown, "text/markdown;charset=utf-8")}>
                  下载 storyboard.md
                </button>
                <button type="button" onClick={() => downloadText("manifest.json", JSON.stringify(result.manifest, null, 2), "application/json;charset=utf-8")}>
                  下载 manifest.json
                </button>
              </div>
            </div>
          </section>
          <section className="grid">
            {result.manifest.scenes.map((scene) => (
              <article className="scene" key={scene.id}>
                <img src={scene.imageDataUrl} alt={scene.title} />
                <h3>{scene.title}</h3>
                <p>{scene.summary}</p>
                <p className="muted">{scene.continuity_note}</p>
                <div className="actions">
                  <button type="button" onClick={() => downloadImage(scene.imageDataUrl, scene.fileName)}>
                    下载 PNG
                  </button>
                </div>
                <details>
                  <summary>查看图片 Prompt</summary>
                  <pre>{scene.prompt}</pre>
                </details>
              </article>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
