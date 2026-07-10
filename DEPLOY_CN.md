# 国内静态部署说明

本项目的公开静态版本在 `docs/` 目录中，入口文件是 `docs/index.html`。它不依赖服务端，不需要暴露 DashScope API Key，适合部署到国内对象存储 + CDN。

当前 GitHub Pages 地址：

```text
https://tangxianghai.github.io/pdf-storyboard-generator/
```

如果要求在中国大陆更稳定访问，推荐部署到：

- 阿里云 OSS + CDN
- 腾讯云 COS + CDN
- 七牛云 / 又拍云静态网站托管
- 国内服务器 + Nginx

## 构建静态文件

```bash
npm install
npm run build
```

构建后会生成：

```text
docs/index.html
docs/.nojekyll
```

## 阿里云 OSS

前提：

1. 安装并配置 `ossutil`。
2. 创建 OSS Bucket。
3. 开启静态网站托管，默认首页设置为 `index.html`。
4. 如需 HTTPS 和更稳定访问，给 Bucket 绑定 CDN 域名。

部署：

```bash
export ALI_OSS_BUCKET=oss://your-bucket-name
./scripts/deploy-aliyun-oss.sh
```

如果 Bucket 不是默认 endpoint，请先按阿里云文档配置 `ossutil` profile。

## 腾讯云 COS

前提：

1. 安装并配置 `coscli`。
2. 创建 COS Bucket。
3. 开启静态网站功能，索引文档设置为 `index.html`。
4. 如需 HTTPS 和更稳定访问，绑定 CDN 域名。

部署：

```bash
export TENCENT_COS_BUCKET=cos://your-bucket-name
./scripts/deploy-tencent-cos.sh
```

## 注意

- `docs/` 是可公开发布的静态产物。
- 不要把 `DASHSCOPE_API_KEY` 写入前端、`docs/` 或 GitHub 仓库。
- 如果后续要接入 Qwen-Image 正式生图，应部署一个服务端 API，并在服务端环境变量中配置 DashScope Key。
