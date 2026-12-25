# video-agent 视频工作流 Skill

把"一段主题/文案"变成"无声或带配音的微课短视频"的可复用流水线。本手册定义步骤、产物、验收标准与可替换环节。

## 适用素材类型

- **知识科普**：概念对比、原理讲解（本项目示例：TTS vs 双工语音）
- **微课**：学校培训、企业内训，单条 15–60s，16:9 1280×720 30fps
- **小故事**：分镜叙事，节奏与旁白同步
- **广告**：短平快，强标题、强图形

## 标准步骤（流水线顺序）

| # | 步骤 | 模块 | 产物 | 说明 |
|---|---|---|---|---|
| 1 | 素材输入 | CLI 入口 | 主题/文案一段 | 命令行接收 |
| 2 | 生成脚本 | `src/script.js` | 口播文案（3–6 句） | 调百炼文本模型 `deepseek-v4.1-flash` |
| 3 | 生成分镜 | `src/storyboard.js` | 四镜分镜数据 + `index.html` | 每镜短标题 + 图形 + 底部字幕 |
| 4 | TTS 配音（占位） | `src/tts.js` | `audio/s1.mp3…s4.mp3` 或静默 | 鉴权未通时留占位接口 |
| 5 | 按实测时长定轴 | `src/pipeline.js` | 重排 `data-start`/`data-duration` | TTS 解封后用 ffprobe 量每句时长 |
| 6 | HyperFrames 渲染 | `src/render.js` | `renders/<name>.mp4` | `npx hyperframes render --quality draft` |
| 7 | 字幕合成 | `src/storyboard.js`（已内置） | 底部安全区字幕 | 旁白整句只在底部，画面只留短标题 |
| 8 | 验收 | ffprobe + check | 时长/分辨率/帧率核验 | 见下 |

## 每步产物

- `index.html`：单文件 composition，根元素 `data-composition-id="root"`、`data-width/height/fps`，时间线注册到 `window.__timelines`
- `audio/s{N}.mp3`：每句旁白（当前留占位，未生成）
- `renders/<name>.mp4`：最终成片
- `renders/frames/shot{N}.png`：每镜抽帧（验收用）

## 验收标准

1. `npx hyperframes check` **0 error**（craft 警告可接受）
2. ffprobe 核验：分辨率 = 1280×720、帧率 = 30fps、时长 = 各镜实测时长之和（草稿阶段为 4s×镜数）
3. 底部字幕不被裁切（安全区 `bottom:56px`）
4. 抽四镜各一帧，标题/图形/字幕三层留白清晰
5. `git status` 干净，`.env` 不被跟踪，无明文 Key 入库

## 可替换环节（配置项）

| 环节 | 当前默认 | 替换方式 |
|---|---|---|
| 文本模型 | `deepseek-v4.1-flash` | 改 `src/script.js` 的 `TEXT_MODEL` |
| TTS 模型 | `qwen-audio-3.1-tts-flash`（待接入） | 改 `src/tts.js` 的 `TTS_MODEL` |
| TTS 音色 | `longanhuan_v3.1` | 改 `src/tts.js` 的 `TTS_VOICE` |
| 画面风格 | 深色底 + 蓝绿双角色 | 改 `index.html` 的 CSS 变量 |
| 渲染质量 | `draft` | 改 `src/render.js` 的 `QUALITY` |

## 环境变量（本机已就绪）

```
HYPERFRAMES_FFMPEG_PATH=E:\video-agent\node_modules\ffmpeg-static\ffmpeg.exe
HYPERFRAMES_FFPROBE_PATH=E:\video-agent\node_modules\ffprobe-static\bin\win32\x64\ffprobe.exe
HYPERFRAMES_BROWSER_PATH=C:\Program Files\Google\Chrome\Application\chrome.exe
DASHSCOPE_API_KEY=（在 .env，不入库）
```

## 待接入点（TTS）

- `src/tts.js` 的 `synthesize()` 当前返回占位（不真调），鉴权解封后改为真实 DashScope TTS HTTP 调用
- `src/pipeline.js` 在拿到真实音频时长后，重排 `index.html` 的 `data-start`/`data-duration` 再渲染

## 复用验收

换一套素材（不同主题 + 不同四句旁白）走一遍 pipeline，验证链路不断。

### 验收素材 1：TTS 与双工语音的区别（原题）
- 旁白四句（固定）：语音合成 / 单向朗读 / 双工对话 / 角色对照
- 模型生成短标题：语音合成 / 照稿朗读 / 双工语音 / 角色对比
- 产物：`renders/storyboard.mp4`，1280×720，30fps，16.000s，480 帧

### 验收素材 2：一次 Git 提交是怎么被保存的（换素材）
- 旁白四句（自定义）：
  1. 先看见改动：你改了文件，Git 先在工作区里看见变化。
  2. 挑选并打包：先放进暂存区，再让提交拍下快照。
  3. 写进历史：每个提交都有编号、作者、时间和说明。
  4. 随时可回看：快照留在本地仓库，可以随时回看。
- 模型生成短标题：看见改动 / 挑选打包 / 写进历史 / 随时回看（均为模型返回，非模板）
- 产物：`renders/git-commit-storyboard.mp4`，1280×720，30fps，16.000s，480 帧
- 结论：**换素材后链路不断**，文本模型真实生成新短标题，无声渲染正常，原 `storyboard.mp4` 未被覆盖

### 复用方式
在 `pipeline.run(topic, outputName, narrations)` 第三参数传入新四句旁白数组即可；`src/script.js` 的 `generateScript(topic, narrations)` 已支持自定义旁白。
