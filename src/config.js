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
  TTS_MODEL: 'qwen-audio-3.1-tts-flash',
  TTS_VOICE: 'longanhuan_v3.1',
  TTS_ENDPOINT: 'https://dashscope.aliyuncs.com/api/v1/services/audio/tts/SpeechSynthesizer',
  // 画布
  WIDTH: 1280,
  HEIGHT: 720,
  FPS: 30,
  // 草稿每镜时长（TTS 解封后按实测替换）
  SHOT_DURATION: 4,
  DASHSCOPE_KEY: process.env.DASHSCOPE_API_KEY || '',
};
