import "./styles.css";

export const metadata = {
  title: "PDF 故事分镜图片生成器",
  description: "上传 PDF，自动建议故事片段数量，并生成连续故事图片。"
};

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
