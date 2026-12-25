# HyperFrames 渲染证据（本机只读核对）

本文档只记录当前仓库与本机真实存在的文件、命令和 ffprobe 结果，不填写未记录在文件中的版本号、渲染次数、SHA 或时间。

## 1. 调用入口与命令形式

- **代码入口**：`src/render.js`
  - `runHyperFrames(args)` 通过 `execFile('npx.cmd', ['hyperframes', ...args])` 调用，工作目录为 `src/config.js` 的 `ROOT`，并注入 `HYPERFRAMES_FFMPEG_PATH`、`HYPERFRAMES_FFPROBE_PATH`、`HYPERFRAMES_BROWSER_PATH`（指向本机 Chrome）。
  - `check()`：`npx hyperframes check`
  - `render(outputName)`：`npx hyperframes render --quality draft --workers 1 -o renders/<outputName>`
- **CLI 入口**：`bin/run.js` → `src/pipeline.js`，第 4 步调用 `src/render.js` 的 `check()` 与 `render()`。
- **npm scripts**（`package.json`）：
  - `npm run check:hyperframes` → `npx hyperframes check`
  - `npm run render:hyperframes` → `npx hyperframes render --quality draft --workers 1 -o renders/hyperframes-check.mp4`（输出到新文件，不会覆盖 `renders/ddl-story.mp4`）
- **版本说明**：`package.json` 与 `package-lock.json` 中均没有 `hyperframes` 依赖，当前通过 `npx` 临时调用，仓库未锁定 HyperFrames 版本；本机检查记录中也未保存版本号，因此本文档不写具体版本号。

## 2. `.hyperframes/render-outputs.json` 记录

文件路径：`.hyperframes/render-outputs.json`（本机文件修改时间：2026-12-25 20:10:58，158 字节）。完整内容：

```json
{"version":1,"paths":["renders/baseline.mp4","renders/ddl-story.mp4","renders/git-commit-storyboard.mp4","renders/silent_base.mp4","renders/storyboard.mp4"]}
```

说明：该文件只保存输出路径列表，包含 `renders/ddl-story.mp4`；内部没有渲染时间、版本、命令或 SHA 字段。

## 3. `.hyperframes/artifacts/checks/` 检查记录

目录下共 5 个 JSON 文件（均为本机真实文件）。JSON 内未记录生成时间或目标视频文件名，下表时间取自文件系统 `LastWriteTime`；5 个文件内容均引用 `index.html`，`snapshots.enabled` 均为 `false`。

| 文件 | 本机文件时间（LastWriteTime） | `ok` | `strict` | `browserSkipped` | 关键计数 |
|---|---|---:|---:|---:|---|
| `60794705-53ab-483a-86d3-82f9c869b3a3.json` | 2026-12-25 20:08:20 | true | false | false | lint 0 error / 5 warning；layout 0 error / 4 warning；contrast 0 error / 8 warning（passed 15）；craft 0 error / 2 warning；runtime/motion/audio 均 0 error / 0 warning |
| `02d65905-96b9-46a3-b95b-b5929d4296fd.json` | 2026-12-25 20:09:26 | true | false | false | lint 0 error / 4 warning；layout 0 error / 4 warning；contrast 0 error / 8 warning（passed 15）；craft 0 error / 2 warning；runtime/motion/audio 均 0 error / 0 warning |
| `b3a54bf9-9080-44de-aa00-1abcbbad17b7.json` | 2026-12-25 20:10:55 | true | false | false | lint 0 error / 4 warning；layout 0 error / 4 warning；contrast 0 error / 8 warning（passed 15）；craft 0 error / 2 warning；runtime/motion/audio 均 0 error / 0 warning |
| `d63bddd0-0e9e-4185-8399-e7486911bf17.json` | 2026-12-25 18:00:42 | true | false | false | lint 0 error / 4 warning；layout 0 error / 0 warning；contrast 0 error / 0 warning（passed 20）；craft 0 error / 3 warning；runtime/motion/audio 均 0 error / 0 warning |
| `96bc27ec-594e-453f-8416-6b29d85380fb.json` | 2026-12-25 16:11:28 | false | false | false | lint 1 error / 2 warning（error code `gsap_css_transform_conflict`，selector `#title`；warning 含 `studio_missing_editable_id`）；layout/contrast/craft 均 0 error（contrast passed 5）；runtime/motion/audio 均 0 error / 0 warning |

说明：4 份 `ok=true`、1 份 `ok=false` 是历史检查记录；`render-outputs.json` 的修改时间（20:10:58）与 `b3a54bf9...json`（20:10:55）接近，但 JSON 中没有直接写明目标文件名，故不能仅凭这些 JSON 断言某一份 check 一定对应 `ddl-story.mp4`。

## 4. `renders/ddl-story.mp4` 只读 ffprobe 结果

文件：`renders/ddl-story.mp4`，大小 2,372,753 字节，本机文件修改时间 2026-12-25 20:12:05。

| 项目 | 实测值 |
|---|---|
| 容器时长 | 18.805000 s |
| 总码率 | 1,009,413 bps |
| 视频 | H.264 / yuv420p，1280×720，`r_frame_rate=30/1`，`avg_frame_rate=30/1`，564 帧，850,740 bps |
| 音频 | AAC，44,100 Hz，双声道，151,333 bps，811 帧 |

复现 ffprobe 命令（项目内便携 ffprobe，只读）：

```powershell
.\node_modules\ffprobe-static\bin\win32\x64\ffprobe.exe -v error -show_entries format=duration,size,bit_rate:stream=index,codec_type,codec_name,width,height,r_frame_rate,avg_frame_rate,nb_frames,pix_fmt,sample_rate,channels,bit_rate -of default=nw=1 renders\ddl-story.mp4
```

## 5. 老师复现检查的命令

在仓库根目录执行（需 Node.js 22+、项目依赖与本机 Chrome；`npx` 首次使用需联网获取 HyperFrames）：

```powershell
# 1) HyperFrames 静态检查（不覆盖任何成片）
npm run check:hyperframes

# 2) 单独渲染到新文件，验证 HyperFrames 渲染链路（不覆盖 renders/ddl-story.mp4）
npm run render:hyperframes
# 等价于：npx hyperframes render --quality draft --workers 1 -o renders/hyperframes-check.mp4

# 3) 完整四镜 DDL 链路（会真实调用百炼文本模型与 TTS，并渲染新成片）
node bin/run.js "素材主题" "hyperframes-check.mp4"

# 4) 只读核验现有 DDL 成片参数
.\node_modules\ffprobe-static\bin\win32\x64\ffprobe.exe -v error -show_entries format=duration,size,bit_rate:stream=index,codec_type,codec_name,width,height,r_frame_rate,avg_frame_rate,nb_frames,pix_fmt,sample_rate,channels,bit_rate -of default=nw=1 renders\ddl-story.mp4
```

注意：

- 本机 `src/render.js` 会自动注入 `config.ENV`；如果直接执行原始 `npx hyperframes ...` 且机房 Chrome 未加入默认路径，需要先设置 `HYPERFRAMES_BROWSER_PATH` 指向 `chrome.exe`。
- `.env`、`audio/`、`renders/` 被 `.gitignore` 排除：GitHub 仓库不包含 MP4/WAV/MP3，也不包含 `.hyperframes/` 检查缓存；`renders/ddl-story.mp4` 与 `renders/fairy-tale.mp4` 需要随作业系统单独提交。
- 本文档不包含任何 API Key、Token、Cookie 或 `.env` 内容。
