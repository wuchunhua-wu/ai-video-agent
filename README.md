# video-agent

把"一段素材（主题 / 文案 / 四句旁白）"自动生成**微课 / 小故事短视频**的 Node.js 流水线：

文本模型生成分镜 → 渲染 HTML 分镜页 → TTS 配音 → 按实测音频重排时间轴 → HyperFrames 渲染出 MP4。

## 项目定位

输入素材，自动产出 16:9 / 1280×720 / 30fps 的解说型短视频。已接入：

- **百炼文本模型**（deepseek-v4.1-flash）：为每句旁白生成短标题
- **百炼 TTS 配音**（灵心 longanlingxin_v3.1）：真实合成中文旁白 MP3
- **HyperFrames 渲染**：无头 Chrome 逐帧渲染 H.264 视频轨
- **ffmpeg 后期**：按实测音频拼音轨、合入成片

支持四类素材：**知识科普 / 学校微课 / 分镜小故事 / 广告宣传**。

项目现已支持 **7 镜微童话短片流水线**：按逐句实测配音时长排时间轴，用背景图、角色立绘、表情差分与道具做逐帧合成（缓慢推拉/横移、角色微动作、转场），烧录底部字幕并合成 H.264/AAC 成片。

## 运行环境

- **Node.js**：>= 22.19
- **FFmpeg / FFprobe / Chrome**：通过环境变量提供（见 `src/config.js`）
- 密钥类只放 `.env`，**不入库**

## 运行命令

```bash
# 一键跑一条素材（主题 + 输出名）
node bin/run.js "素材主题" "输出.mp4"
```

按模块分步：

```bash
# 1. 生成四镜脚本（文本模型，失败回退内置模板）
node -e "require('./src/script').generateScript('主题')"

# 2. TTS 配音 -> audio/*.mp3
node -e "require('./src/tts')"

# 3. 脚本 + 分镜数据 -> index.html（按实测音频重排时间轴）
node -e "const s=require('./src/script'),sb=require('./src/storyboard');sb.writeIndexHtml(s.FALLBACK_SCRIPT)"

# 4. HyperFrames 校验 + 渲染
npx hyperframes check
npx hyperframes render --quality draft --workers 1 -o renders/xxx.mp4
```

## src 模块

| 文件 | 职责 |
|---|---|
| `src/config.js` | 共享配置：路径、模型名、画布 1280×720×30fps、实测音频时间轴 |
| `src/script.js` | 调百炼文本模型生成四镜脚本（固定旁白 + 短标题），失败回退模板 |
| `src/storyboard.js` | 脚本 → index.html：四镜 composition + GSAP 时间线 + 底部字幕 |
| `src/tts.js` | 百炼 CosyVoice TTS 合成 MP3，ffprobe 取时长 |
| `src/render.js` | 调 hyperframes check + render |
| `src/pipeline.js` | 编排顺序：脚本 → 分镜 → 配音 → 渲染 |
| `bin/run.js` | CLI 入口 |

角色立绘（`assets/characters/*.png`，透明底漫剧风半身像）作为素材**入库**；成片、音频、抽帧由 `.gitignore` 排除，不入库。

## 当前成片：《小刺猬与暖围巾》

**7 镜微童话短片**（秋季森林，果果与栗栗）

- 成片：`renders/fairy-tale.mp4`（不入库），时长 **49.367s**，1280×720、30fps、H.264 + AAC，共 7 个镜头
- 镜头时长与字幕按每句配音实测时长排布，句间停顿 0.32s，总时长不硬编码；`clips/` 为空时用背景图 + 角色/道具图 + 缓慢推拉横移与角色微动作合成
- 配音（`cosyvoice-v2`，逐句 MP3，参数以 `audio/fairy-tale/tts_meta.json` 为准）：
  - 栗栗：`longjin_v2` 龙津（优雅温润男），rate 0.67 / 0.68，pitch 0.96（温柔轻软的少年音）
  - 果果：`longhua_v2` 龙华（元气甜美女），rate 0.75 / 0.75 / 0.70，pitch 1.0 / 1.0 / 0.98（明亮温暖的少女音）
  - 旁白：复用 `longhua_v2` 降速降调，rate 0.67 / 0.58，pitch 0.92 / 0.90
- 字幕：`audio/fairy-tale/fairy-tale.srt`、`audio/fairy-tale/fairy-tale.ass`（白字深棕描边 + 暖棕半透明底条，按句同步）
- 时间轴：`audio/fairy-tale/timeline.json`（每镜 start/end/duration 与字幕文本）；拼接音轨 `audio/fairy-tale/full_mix.wav`
- 素材目录：`assets/fairy-tale/`（`backgrounds/` 5 张无水印背景、`characters/` 4 张透明角色差分、`props/` 橡果与落叶小路、`clips/` 预留视频片段目录）
- 脚本目录：`src/fairy-tale/`
  - `tts.js`：逐句调用 CosyVoice v2 合成 MP3，ffprobe 取真实时长并写入 `tts_meta.json`
  - `build_audio_subs.py`：拼接音轨、生成 `timeline.json` 与 SRT/ASS 字幕
  - `render.py`：Pillow 逐帧合成 7 镜画面与字幕，经 FFmpeg 输出 H.264/AAC 成片，并支持 `--stills` 预览

## 早期版本：《DDL 拖延症反转》

**《DDL 拖延症反转》**（校园小故事，作为迭代过程保留）

- 时长 **18.8s**（1280×720 / 30fps / h264 + aac）
- 四句旁白（灵心 longanlingxin_v3.1）：作业刚发下来 / 继续摸鱼 / 通宵赶工 / 终于提交
- 四镜：先玩会儿 → 继续摸鱼 → 通宵赶工 → 终于提交
- 成片路径：`renders/ddl-story.mp4`（不入库）

## 安全约定

- `.env` **不入库**（已被 `.gitignore` 排除），任何 Key 不出现在代码、日志、提交中
- 已跟踪文件清单可用 `git ls-files` 查看，无密钥、无缓存、无大文件
- 不写任何个人敏感信息（学号 / 手机号 / 邮箱）

## 我的下一步

1. **TTS 配音进阶**：继续练习多音色、语速、停顿与情绪控制，让角色对话更自然。
2. **微课制作**：把流水线用于知识类微课，完善分镜、字幕、配图和节奏控制。
3. **实时双工语音**：了解实时语音对话与普通 TTS 的区别，尝试接入可打断、可连续交流的语音交互。
