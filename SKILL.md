# video-agent 视频制作工作流 Skill

把“主题 / 自定义旁白 / 分镜素材”变成带配音、字幕和分镜画面的短视频。本文件沉淀可复用步骤、产物、验收标准和机房 Windows 环境下的排错经验。

## 两条渲染路径

1. **DDL 四镜路径（HyperFrames + GSAP + TTS）**：主题 / 自定义旁白 → 分镜 HTML（GSAP 时间线）→ 百炼 TTS 配音 → HyperFrames + 本机 Chrome 渲染 → 成片 `renders/ddl-story.mp4`。
2. **童话七镜路径（Python/Pillow 逐帧合成 + FFmpeg + 多角色 TTS）**：素材由 AI 出图或人工准备、抠图、调色后入库；素材生成脚本未包含在当前仓库。多角色 TTS 与旁白 → Python/Pillow 逐帧合成、FFmpeg 编码 → 成片 `renders/fairy-tale.mp4`。该路径**不是 HyperFrames 渲染**，而是同一套“脚本—配音—时长—字幕—渲染—验收”流程的定制实现。

## 适用素材类型

- **知识科普**：概念对比、原理讲解（早期示例：TTS 与双工语音的区别）
- **微课**：学校培训、企业内训，单条 15–60s，16:9，1280×720，30fps
- **小故事**：校园共鸣故事、微童话，分镜叙事，节奏与旁白同步
- **广告宣传**：短平快，强标题、强图形、明确行动信息

## 标准步骤（HyperFrames 流水线）

| # | 步骤 | 模块 | 产物 | 说明 |
|---|---|---|---|---|
| 1 | 素材输入 | `bin/run.js` / `src/pipeline.js` | 主题、输出名、可选旁白文件 / 数组 | CLI 第三参数为 UTF-8 旁白文件（每行一句，空行忽略，最多 4 句）或 `run(topic, outputName, narrations)` |
| 2 | 生成脚本 | `src/script.js` | 标题 + 旁白数组 | 调百炼文本模型；支持传入自定义旁白；失败时按传入旁白回退本地脚本（默认旁白保持 DDL 模板） |
| 3 | 生成分镜 | `src/storyboard.js` | `index.html`、分镜数据 | 短标题、图形 / 角色层、底部字幕、GSAP 时间线 |
| 4 | TTS 配音 | `src/tts.js` | `audio/s{N}_*.mp3` | 正常使用百炼 TTS（通用默认模型 / 音色以 `src/config.js` 为准）；缺少 Key 或失败时回退占位结果；支持音色、rate、pitch、输出目录和文件名参数 |
| 5 | 实测时长定轴 | `src/tts.js` + `src/storyboard.js` / `src/config.js` | ffprobe 时长、`SHOT_TIMINGS` | 默认 DDL 时间轴取 `src/config.js` 的 `SHOT_TIMINGS`（历史实测 ddl_s1~s4）；童话路径每镜时长由 `audio/fairy-tale/timeline.json` 逐句实测决定 |
| 6 | HyperFrames 渲染 | `src/render.js` | `renders/<name>.mp4` | 单 worker + 系统 Chrome，降低无头浏览器并发阻塞 |
| 7 | 字幕合成 | `src/storyboard.js` | 底部安全区字幕 | 画面短标题与完整旁白分工，避免信息重复 |
| 8 | 验收 | ffprobe + 抽帧 + Git 检查 | 时长 / 分辨率 / 音轨 / 抽帧 | 见“验收标准” |

## 童话扩展路径

| 环节 | 位置 | 产物 |
|---|---|---|
| 角色 / 背景 / 道具素材 | `assets/fairy-tale/` | 透明角色差分、无文字背景、道具 PNG；素材由 AI 出图或人工准备、抠图、调色后入库，素材生成脚本未包含在当前仓库 |
| 多角色 TTS | `src/fairy-tale/tts.js` | `audio/fairy-tale/s*.mp3`、`tts_meta.json`；显式使用 `cosyvoice-v2`、`longjin_v2`、`longhua_v2`，实际参数以 `tts_meta.json` 为准 |
| 音频拼接与字幕 | `src/fairy-tale/build_audio_subs.py` | `full_mix.wav`、`timeline.json`、SRT/ASS |
| 逐帧画面与编码 | `src/fairy-tale/render.py` | `renders/fairy-tale.mp4`、`renders/fairy-tale-frames/` |

童话片使用 7 个镜头、句间停顿 0.32s；每镜时长由对应配音实测时长决定。角色对话镜头以轻微呼吸、耳朵 / 尾巴运动、镜头推拉为主；铺落叶、靠近、拉远等关键动作使用素材分层动画，避免让一张静态图硬演复杂动作。`props/prop_scarf.png` 为历史道具素材，当前童话渲染未使用；`clips/` 为预留目录，当前 `src/fairy-tale/render.py` 未读取该目录。

## 每步产物

- `index.html`：HyperFrames 单文件 composition，包含 `data-composition-id`、画布尺寸、FPS 和时间线。
- `audio/**/*.mp3`、`*.wav`：逐句配音与拼接音轨；音频不入库，仅保留本地产物和元数据。
- `audio/fairy-tale/timeline.json`：童话片每镜 start/end/duration 与字幕文本。
- `audio/fairy-tale/fairy-tale.srt` / `.ass`：同步字幕。
- `renders/*.mp4`：成片；`renders/` 和 `audio/` 被 `.gitignore` 排除，GitHub 仓库不包含 MP4/WAV/MP3；作业系统必须单独上传 `renders/fairy-tale.mp4` 与 `renders/ddl-story.mp4`，或用 U 盘 / 网盘备份。
- `docs/hyperframes-evidence.md`：HyperFrames 本机真实检查记录、`.hyperframes/render-outputs.json`、ffprobe 参数与复现命令。
- `renders/frames/`、`renders/fairy-tale-frames/`：中点抽帧，用于检查字幕、构图和角色一致性。

## 验收标准

1. HyperFrames 路径：`npx hyperframes check` 无 error；craft 警告可接受。
2. ffprobe 核验：16:9、1280×720、30fps、H.264 视频 + AAC 音频；总时长与音轨 / 时间轴一致。
3. 中文字幕完整、无乱码、不被裁切，位于底部安全区且避开角色脸部。
4. 每个镜头抽帧检查：角色外形、配色、场景风格一致，无明显水印、悬浮道具或重复道具穿帮。
5. TTS 音色符合角色：少年 / 少女 / 旁白区分明确，语速和停顿符合情绪。
6. Git 工作区可解释；`.env`、`node_modules/`、`tools/`、`audio/`、`renders/`、日志和安装包不进入提交；无明文 Key、手机号、学号。

## 已验证成片记录

| 成片 | 时长 / 规格 | 路径 | 链路 |
|---|---|---|---|
| TTS 与双工语音主题 | 16.000s，1280×720，30fps，480 帧 | `renders/storyboard.mp4` | HyperFrames + TTS 迭代 |
| Git 提交主题 | 16.000s，1280×720，30fps，480 帧 | `renders/git-commit-storyboard.mp4` | 换自定义旁白验证复用性 |
| 《DDL 拖延症反转》 | 18.805s，1280×720，30fps，564 帧，H.264 + AAC | `renders/ddl-story.mp4` | HyperFrames 标准链路 + 灵心 TTS |
| 《小刺猬与暖围巾》 | 49.367s，1280×720，30fps，1481 帧，H.264 + AAC | `renders/fairy-tale.mp4` | 多角色 CosyVoice v2 TTS + Python/Pillow 逐帧合成 + FFmpeg（非 HyperFrames） |

## 可替换环节

| 环节 | 当前实现 | 替换方式 |
|---|---|---|
| 文本模型 | 百炼兼容端点 `deepseek-v4.1-flash` | 修改 `src/config.js` 或 `src/script.js` 的模型 / 端点 |
| 通用 TTS | 百炼 TTS；默认模型 / 音色以 `src/config.js` 为准（当前 `TTS_MODEL=qwen-audio-3.1-tts-plus`、`TTS_VOICE=longanlingxin_v3.1`）；正常使用百炼 TTS，缺少 Key 或失败时回退占位结果 | 修改模型、音色、rate、pitch 或 `src/tts.js` |
| 童话多角色 TTS | 显式使用 `cosyvoice-v2`、`longjin_v2`、`longhua_v2`；实际参数以 `tts_meta.json` 为准 | 修改 `src/fairy-tale/tts.js` 的角色映射 |
| HyperFrames 画面 | HTML/CSS/GSAP 分镜 | 替换 `src/storyboard.js` 模板与 `assets/characters/` |
| 童话画面 | 分层 PNG + Pillow/FFmpeg | 替换 `assets/fairy-tale/` 素材；`clips/` 是预留目录，当前 `src/fairy-tale/render.py` 未读取该目录 |
| HyperFrames 依赖 | 当前通过 `npx` 临时调用，`package.json` 未锁定 `hyperframes` 依赖 | 如需固定版本，可加入 `devDependencies` 并安装（需联网） |
| 渲染质量 | draft / 单 worker | 调整 `src/render.js`；机房环境优先稳定而非并发 |

## Windows 机房环境要点

- Node.js 使用 v22.24.0 / npm 10.9.9；依赖走 npmmirror。
- `ffmpeg-static`、`ffprobe-static` 提供二进制，不依赖系统全局 FFmpeg。
- 若 chrome-headless-shell 下载被网络拦截，使用本机系统 Chrome，并通过 `HYPERFRAMES_BROWSER_PATH` 指向 `chrome.exe`。
- 多 worker 可能导致无头 Chrome 截图互相阻塞；使用单 worker，必要时以前台 debug 输出获取真实报错。
- 项目可能位于 `E:\video-agent\video-agent` 或 `F:\video-agent\video-agent`；所有路径以 `git rev-parse --show-toplevel` 和 `src/config.js` 的 `ROOT` 为准。
- 便携 Git 位于 `tools/mingit/cmd/git.exe`；`tools/` 不入库。

## 运行方式

```bash
# 默认主题（会真实调用百炼文本模型与 TTS，并启动 HyperFrames 渲染）
node bin/run.js

# 指定主题与输出文件
node bin/run.js "校园拖延症小故事" "my-video.mp4"

# 自定义旁白文件：UTF-8 文本，每行一句，空行忽略；当前四镜模板最多 4 句
node bin/run.js "素材主题" "output.mp4" "旁白文件.txt"

# 仅校验 HyperFrames / 渲染到新文件（不会覆盖 renders/ddl-story.mp4）
npm run check:hyperframes
npm run render:hyperframes
```

在代码中传入自定义旁白（会真实调用百炼 API 与 HyperFrames 渲染）：

```js
(async () => {
  const { run } = require('./src/pipeline');
  await run('主题', 'output.mp4', [
    '第一句旁白。',
    '第二句旁白。',
    '第三句旁白。',
    '第四句旁白。',
  ]);
})().catch((e) => {
  console.error('运行失败：', e.message);
  process.exit(1);
});
```

- 不传旁白文件 / 数组时保持 DDL 默认四句；传入自定义旁白时，模型请求与本地回退都会使用这些句子，不会退回固定 DDL 文案。
- 通用路径正常使用百炼 TTS；缺少 Key 或请求失败时，`src/tts.js` 回退为占位结果。当前四镜模板的镜头时长仍取自 `src/config.js` 的 `SHOT_TIMINGS`，自定义旁白配音时长不同时需另行调整分镜模板与配置。
- HyperFrames 本机真实记录见 `docs/hyperframes-evidence.md`；当前通过 `npx` 临时调用，仓库未锁定 HyperFrames 版本。

童话七镜定制片**不是 HyperFrames 渲染**：素材在 `assets/fairy-tale/` 下（AI 出图或人工准备、抠图、调色后入库；素材生成脚本未包含在当前仓库；`prop_scarf.png` 为未使用历史道具，`clips/` 当前未被读取），音频、字幕和逐帧合成由 `src/fairy-tale/` 下 `tts.js` → `build_audio_subs.py` → `render.py` 完成。

## 智能体 / Harness 说明

本项目采用作业“方案二”：由 AI 依据沉淀后的 Skill 生成确定性工作流，通过百炼文本与 TTS API、本地 FFmpeg 和 HyperFrames 完成任务。通用 CLI 支持主题、输出名与可选旁白文件（当前四镜模板最多 4 句）；童话七镜是固定文案与固定素材的定制脚本，不具备任意图片自动生成能力。

`src/pipeline.js` 中的 `HARNESS_ADAPTER` 是渲染 / Agent Harness 替换位；方案一可将该 adapter 替换为 pi runtime、Codex、OpenCode、Claude Code 等外部运行时。当前仓库不声称已经嵌入这些外部 Harness。

## 安全约定

- `.env` 不入库，Key 只从 `DASHSCOPE_API_KEY` 读取，不打印、不写日志、不写入提交。
- 不提交学号、手机号、私人邮箱、Token、密码。
- 媒体大文件、依赖、便携工具和安装包通过 `.gitignore` 排除；可复用图片素材与源码、文档入库。
