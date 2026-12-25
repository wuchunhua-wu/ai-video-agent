# video-agent

把"一段主题/文案"自动变成"微课短视频"的 Node.js 流水线：文本模型生成分镜 → 生成 HTML → HyperFrames 渲染出 MP4。当前为**无声**草稿（TTS 配音留占位）。

## 运行环境

- **Node.js**：>= 22.19（开发机为 v22.24.0）
- **FFmpeg / FFprobe**：通过环境变量提供（不写进代码、不写进 README）
- **Chrome**：通过环境变量提供（无头渲染用）
- 环境变量名见 `src/config.js`，密钥类只放 `.env`，**不入库**

## 一键运行

```bash
node bin/run.js "素材主题" "输出.mp4"
```

示例：

```bash
node bin/run.js "TTS 与双工语音的区别" "storyboard.mp4"
```

产物落在 `renders/` 目录（已被 `.gitignore` 排除，不入库）。

## 模块结构

```
bin/run.js            CLI 入口
src/config.js         共享配置（路径、模型名、画布参数）
src/script.js         调文本模型生成四镜脚本（失败回退模板）
src/storyboard.js      脚本 → index.html
src/tts.js            配音占位（预留百炼 TTS 接入点）
src/render.js         调 hyperframes check + render
src/pipeline.js       编排顺序（脚本→分镜→配音→渲染）
index.html            当前 composition（由 pipeline 自动生成）
SKILL.md              视频工作流手册
git-notes.md          Git 验收口述口径
```

## 当前状态

| 环节 | 状态 |
|---|---|
| 文本模型（deepseek-v4.1-flash） | ✅ 已通（真实调用，HTTP 200） |
| 分镜 HTML 生成 | ✅ 已通 |
| HyperFrames 无声渲染 | ✅ 已通（1280×720 / 30fps） |
| TTS 配音 | ⏳ 待接入（鉴权未通，当前 4s/句占位） |
| 按实测音频重排时间轴 | ⏳ TTS 解封后启用 |

## 安全约定

- `.env` **不入库**（已被 `.gitignore` 排除），任何 Key 不出现在代码、日志、提交中
- 已跟踪文件清单可用 `git ls-files` 查看，无密钥、无缓存、无大文件
