// 共享配置：路径、模型名、环境变量
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
require('dotenv').config({ path: path.join(ROOT, '.env') });

const FFMPEG = path.join(ROOT, 'node_modules', 'ffmpeg-static', 'ffmpeg.exe');
const FFPROBE = path.join(ROOT, 'node_modules', 'ffprobe-static', 'bin', 'win32', 'x64', 'ffprobe.exe');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

module.exports = {
  ROOT,
  ENV: {
    HYPERFRAMES_FFMPEG_PATH: FFMPEG,
    HYPERFRAMES_FFPROBE_PATH: FFPROBE,
    HYPERFRAMES_BROWSER_PATH: CHROME,
  },
  // 模型配置（可替换环节）
  TEXT_MODEL: 'deepseek-v4.1-flash',
  // TTS 配置：存在 DASHSCOPE_API_KEY 时真实调用；无 Key 或失败时由模块返回占位结果
  TTS_MODEL: 'qwen-audio-3.1-tts-plus',           // 默认 TTS 模型（手册参考）
  TTS_VOICE: 'longanlingxin_v3.1',                // 默认音色：龙安灵心
  TTS_VOICE_ALT: 'longanhuan_v3.1',              // 备用音色常量：龙安欢，供后续切换
  TTS_ENDPOINT: 'https://dashscope.aliyuncs.com/api/v1/services/audio/tts/SpeechSynthesizer',
  // 画布
  WIDTH: 1280,
  HEIGHT: 720,
  FPS: 30,
  // 无实测音频时长时使用的兜底每镜时长
  SHOT_DURATION: 4,
  // 《DDL 拖延症反转》实测音频时长（ddl_s1~s4.mp3）与句间停顿 0.3s：总长 18.804s
  SHOT_TIMINGS: [4.296, 4.704, 4.848, 4.056],
  SHOT_GAP: 0.3,
  DASHSCOPE_KEY: process.env.DASHSCOPE_API_KEY || '',
};
