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

## 当前成片

**《DDL 拖延症反转》**（校园小故事）

- 时长 **18.8s**（1280×720 / 30fps / h264 + aac）
- 四句旁白（灵心 longanlingxin_v3.1）：作业刚发下来 / 继续摸鱼 / 通宵赶工 / 终于提交
- 四镜：先玩会儿 → 继续摸鱼 → 通宵赶工 → 终于提交
- 成片路径：`renders/ddl-story.mp4`（不入库）

## 安全约定

- `.env` **不入库**（已被 `.gitignore` 排除），任何 Key 不出现在代码、日志、提交中
- 已跟踪文件清单可用 `git ls-files` 查看，无密钥、无缓存、无大文件
- 不写任何个人敏感信息（学号 / 手机号 / 邮箱）
