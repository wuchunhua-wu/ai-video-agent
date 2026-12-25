// tts.js：配音占位模块
// 鉴权未通时返回占位（不生成真实 mp3），预留百炼 TTS 接入点。
// 真实接入点：synthesize(text) -> 写 audio/s{N}.mp3 -> 返回时长（ffprobe）
const fs = require('fs');
const path = require('path');
const config = require('./config');

const AUDIO_DIR = path.join(config.ROOT, 'audio');

// 占位：当前不真调 TTS，只返回"无声占位"标记
// 后续鉴权解封后，改为：
//   1) POST config.TTS_ENDPOINT（Header: Authorization: bearer <KEY>）
//   2) body: { model, input:{text}, parameters:{voice, format:"mp3"} }
//   3) 拿 audio.url 下载到 audio/s{N}.mp3
//   4) 用 ffprobe 量 duration，返回给 pipeline 用于重排时间轴
async function synthesize(text, index) {
  if (!config.DASHSCOPE_KEY) {
    console.warn(`[tts] 占位：DASHSCOPE_API_KEY 未配置，跳过第 ${index} 句配音`);
    return { index, text, duration: config.SHOT_DURATION, file: null, placeholder: true };
  }
  // 当前 Key 鉴权未通，不发请求（避免 401 反复重试）
  console.warn(`[tts] 占位：TTS 鉴权未通，第 ${index} 句 "${text}" 留无声占位（${config.SHOT_DURATION}s）`);
  return { index, text, duration: config.SHOT_DURATION, file: null, placeholder: true };
}

async function synthesizeAll(script) {
  if (!fs.existsSync(AUDIO_DIR)) fs.mkdirSync(AUDIO_DIR, { recursive: true });
  const results = [];
  for (let i = 0; i < script.length; i++) {
    results.push(await synthesize(script[i].narration, i + 1));
  }
  return results;
}

module.exports = { synthesize, synthesizeAll, AUDIO_DIR };
