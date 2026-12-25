# video-agent

本仓库包含两条视频生成链路，请先区分：

- **DDL 四镜版本（HyperFrames + GSAP + TTS）**：主题 / 自定义旁白 → 百炼文本模型生成四镜脚本 → `src/storyboard.js` 生成带 GSAP 时间线的 `index.html` → 百炼 TTS 配音 → `npx hyperframes check/render` 渲染，成片 `renders/ddl-story.mp4`。
- **童话七镜版本（Python/Pillow 逐帧合成 + FFmpeg + 多角色 TTS）**：《小刺猬与暖围巾》使用背景图、角色差分与道具逐帧合成，烧录字幕后经 FFmpeg 编码，**不是 HyperFrames 渲染**，成片 `renders/fairy-tale.mp4`。

## 项目定位

通用 CLI 流水线面向四镜解说型短视频（标准 HyperFrames 路径），产出 16:9 / 1280×720 / 30fps 的 MP4。已接入：

- **百炼文本模型**（`src/config.js` 默认 `deepseek-v4.1-flash`）：为每句旁白生成短标题
- **百炼 TTS 配音**：正常使用百炼 TTS；通用默认模型/音色以 `src/config.js` 为准（当前 `TTS_MODEL=qwen-audio-3.1-tts-plus`、`TTS_VOICE=longanlingxin_v3.1`），缺少 Key 或请求失败时由代码回退为占位结果
- **HyperFrames 渲染**：无头 Chrome 逐帧渲染 H.264 视频轨
- **ffmpeg 后期**：按实测音频拼音轨、合入成片

支持四类素材：**知识科普 / 学校微课 / 分镜小故事 / 广告宣传**。

童话七镜版本是《小刺猬与暖围巾》的定制实现：多角色 TTS 逐句实测时长排时间轴，Python/Pillow 逐帧合成画面（缓慢推拉/横移、角色微动作、转场），烧录底部字幕并合成 H.264/AAC 成片；素材与脚本为固定定制，不是自动读取任意图片生成视频的通用入口。

## 运行环境

- **Node.js**：>= 22.19
- **FFmpeg / FFprobe / Chrome**：通过环境变量提供（见 `src/config.js`）
- 密钥类只放 `.env`，**不入库**

## 运行命令

```bash
# 一键跑四镜版本（会真实调用百炼文本模型与 TTS，并启动 HyperFrames 渲染）
node bin/run.js "素材主题" "输出文件名.mp4"

# 自定义旁白文件：UTF-8 文本，每行一句，空行忽略；当前四镜模板最多 4 句
node bin/run.js "素材主题" "输出文件名.mp4" "旁白文件.txt"

# 仅校验 HyperFrames（不渲染、不覆盖成片）
npm run check:hyperframes

# 单独渲染到新文件（不会覆盖 renders/ddl-story.mp4）
npm run render:hyperframes
```

在代码中传入旁白（会真实调用百炼 API 与 HyperFrames 渲染）：

```js
(async () => {
  const { run } = require('./src/pipeline');
  await run('素材主题', '输出文件名.mp4', [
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

说明：

- 通用路径正常使用百炼 TTS；缺少 `DASHSCOPE_API_KEY` 或请求失败时，`src/tts.js` 回退为占位结果，`src/script.js` 回退本地四镜脚本。
- 传入自定义旁白时，`src/script.js` 的模型请求与本地回退都会使用这些句子，不会退回固定 DDL 文案；但四镜模板的镜头时长仍读取 `src/config.js` 的 `SHOT_TIMINGS`（DDL 历史实测值），新配音时长不同时需另行调整分镜模板与配置。
- HyperFrames 检查/渲染的真实记录见 `docs/hyperframes-evidence.md`。

## src 模块

| 文件 | 职责 |
|---|---|
| `src/config.js` | 共享配置：路径、模型名、画布 1280×720×30fps、实测音频时间轴 |
| `src/script.js` | 调百炼文本模型生成四镜脚本（默认 DDL 旁白或传入的自定义旁白 + 短标题），模型失败时按传入旁白回退本地脚本 |
| `src/storyboard.js` | 脚本 → index.html：四镜 composition + GSAP 时间线 + 底部字幕 |
| `src/tts.js` | 百炼 TTS 合成 MP3（通用默认模型/音色以 `src/config.js` 为准；童话路径显式 CosyVoice v2），ffprobe 取时长；缺少 Key 或失败时回退占位结果 |
| `src/render.js` | 调 hyperframes check + render |
| `src/pipeline.js` | 编排顺序：脚本 → 分镜 → 配音 → HyperFrames 校验/渲染；支持传入旁白数组 |
| `bin/run.js` | CLI 入口：`主题 [输出名] [旁白文件.txt]` |

角色立绘（`assets/characters/*.png`，透明底漫剧风半身像）作为素材**入库**；`renders/` 与 `audio/` 被 `.gitignore` 排除，GitHub 仓库不包含 MP4/WAV/MP3；成片和抽帧不入库，作业系统必须单独上传 `renders/fairy-tale.mp4` 与 `renders/ddl-story.mp4`。HyperFrames 证据见 `docs/hyperframes-evidence.md`。

## 当前成片：《小刺猬与暖围巾》

**7 镜微童话短片**（秋季森林，果果与栗栗）

- **渲染方式：Python/Pillow 逐帧合成 + FFmpeg 编码 + 多角色 TTS；不属于 HyperFrames 渲染链路。**
- 成片：`renders/fairy-tale.mp4`（不入库），时长 **49.367s**，1280×720、30fps、H.264 + AAC，共 7 个镜头
- 镜头时长与字幕按每句配音实测时长排布，句间停顿 0.32s，总时长不硬编码；画面由 `src/fairy-tale/render.py` 使用 `backgrounds/`、`characters/`、`props/` 的 PNG 素材合成（缓慢推拉横移与角色微动作）；`clips/` 为预留目录，当前 `src/fairy-tale/render.py` 未读取该目录
- 配音：`src/fairy-tale/tts.js` 显式使用 `cosyvoice-v2`、`longjin_v2`（栗栗）、`longhua_v2`（果果 / 旁白），逐句 MP3；正常使用百炼 TTS，缺少 Key 或请求失败时由代码回退为占位结果；实际参数以 `audio/fairy-tale/tts_meta.json` 为准：
  - 栗栗：`longjin_v2` 龙津（优雅温润男），rate 0.67 / 0.68，pitch 0.96（温柔轻软的少年音）
  - 果果：`longhua_v2` 龙华（元气甜美女），rate 0.75 / 0.75 / 0.70，pitch 1.0 / 1.0 / 0.98（明亮温暖的少女音）
  - 旁白：复用 `longhua_v2` 降速降调，rate 0.67 / 0.58，pitch 0.92 / 0.90
- 字幕：`audio/fairy-tale/fairy-tale.srt`、`audio/fairy-tale/fairy-tale.ass`（白字深棕描边 + 暖棕半透明底条，按句同步）
- 时间轴：`audio/fairy-tale/timeline.json`（每镜 start/end/duration 与字幕文本）；拼接音轨 `audio/fairy-tale/full_mix.wav`
- 素材目录：`assets/fairy-tale/`（`backgrounds/` 5 张无水印背景、`characters/` 4 张透明角色差分、`props/` 橡果与落叶小路；`props/prop_scarf.png` 为历史道具素材，当前童话渲染未使用；`clips/` 为预留目录，当前 `src/fairy-tale/render.py` 未读取该目录）。素材由 AI 出图或人工准备、抠图、调色后入库；素材生成脚本未包含在当前仓库
- 脚本目录：`src/fairy-tale/`
  - `tts.js`：逐句调用 CosyVoice v2 合成 MP3，ffprobe 取真实时长并写入 `tts_meta.json`
  - `build_audio_subs.py`：拼接音轨、生成 `timeline.json` 与 SRT/ASS 字幕
  - `render.py`：Pillow 逐帧合成 7 镜画面与字幕，经 FFmpeg 输出 H.264/AAC 成片，并支持 `--stills` 预览
- 仓库与提交：`renders/` 和 `audio/` 被 `.gitignore` 排除，GitHub 仓库不包含 MP4/WAV/MP3；作业系统必须单独上传 `renders/fairy-tale.mp4` 与 `renders/ddl-story.mp4`。HyperFrames 渲染证据见 `docs/hyperframes-evidence.md`。

## 早期版本：《DDL 拖延症反转》

**《DDL 拖延症反转》**（校园小故事，作为迭代过程保留）

- 渲染链路：**HyperFrames + GSAP + 百炼 TTS**（与童话片的 Python/Pillow 逐帧合成链路不同）；本机渲染记录见 `docs/hyperframes-evidence.md`
- 时长 **18.805s**（1280×720 / 30fps / h264 + aac）
- 四句旁白（灵心 longanlingxin_v3.1）：作业刚发下来 / 继续摸鱼 / 通宵赶工 / 终于提交
- 四镜：先玩会儿 → 继续摸鱼 → 通宵赶工 → 终于提交
- 成片路径：`renders/ddl-story.mp4`（不入库）

## 安全约定

- `.env` **不入库**（已被 `.gitignore` 排除），任何 Key 不出现在代码、日志、提交中
- 已跟踪文件清单可用 `git ls-files` 查看，无密钥、无缓存、无大文件
- 不写任何个人敏感信息（学号 / 手机号 / 邮箱）
