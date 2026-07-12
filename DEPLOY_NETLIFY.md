# Netlify 部署与 API Key 配置

## 必需变量

在 Netlify 项目中配置：

```text
DASHSCOPE_API_KEY=你的阿里云百炼 API Key
```

该变量只应保存在 Netlify 环境变量中，不要写入源码、`.env.example` 或提交到 GitHub。

## Netlify 控制台配置

1. 打开 Netlify 项目。
2. 进入 **Project configuration > Environment variables**。
3. 选择 **Add a variable**，变量名填写 `DASHSCOPE_API_KEY`，值填写百炼 API Key。
4. 变量作用域至少包含 **Functions**，部署上下文选择 **Production**；需要预览环境时再加入 **Deploy previews**。
5. 保存后执行一次新的生产部署，使新变量进入服务端函数运行环境。

## 可选变量

```text
QWEN_STORY_MODEL=qwen3.6-plus
DASHSCOPE_IMAGE_MODEL=qwen-image-2.0-pro
DASHSCOPE_IMAGE_SIZE=1536*1024
```

若不配置可选变量，应用会使用代码中的默认值。不要把文本模型或 OCR 模型填入 `DASHSCOPE_IMAGE_MODEL`。

## CLI 配置方式

项目已经与 Netlify 关联后，也可以运行：

```bash
netlify env:set DASHSCOPE_API_KEY "你的百炼 API Key" --scope functions --context production
netlify deploy --prod
```

更新环境变量后必须重新部署。
