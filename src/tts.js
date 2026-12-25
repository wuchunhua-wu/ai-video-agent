// tts.js：真实调百炼 TTS 合成 MP3
// 端点：旧网关（已验证 200）；模型/音色取 config；每句 ffprobe 量时长；失败最多重试一次。
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const config = require('./config');

const AUDIO_DIR = path.join(config.ROOT, 'audio');
const FFPROBE = config.ENV.HYPERFRAMES_FFPROBE_PATH;

// 真实合成一句：返回 { index, text, voice, file, duration }
async function synthesizeOnce(text, index, voice) {
  const body = {
    model: config.TTS_MODEL,
    input: { text, voice, format: 'mp3', sample_rate: 24000 },
  };

  const resp = await fetch(config.TTS_ENDPOINT, {
    method: 'POST',
    headers: { 'Authorization': 'bearer ' + config.DASHSCOPE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!resp.ok) {
    const t = await resp.text();
    throw new Error(`HTTP ${resp.status} ${resp.statusText}: ${t.slice(0, 300)}`);
  }
  const json = await resp.json();
  const audioUrl = json?.output?.audio?.url;
  if (!audioUrl) throw new Error('返回体缺 output.audio.url');

  // 下载 mp3
  const audioResp = await fetch(audioUrl);
  if (!audioResp.ok) throw new Error(`下载音频失败 HTTP ${audioResp.status}`);
  const buf = Buffer.from(await audioResp.arrayBuffer());

  const file = path.join(AUDIO_DIR, `s${index}_${voice}.mp3`);
  fs.writeFileSync(file, buf);
  return file;
}

// ffprobe 取时长（秒）
function probeDuration(file) {
  return new Promise((resolve, reject) => {
    execFile(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file],
      { shell: false }, (err, stdout) => {
        if (err) return reject(new Error(`ffprobe 失败: ${err.message}`));
        resolve(parseFloat(stdout.trim()));
      });
  });
}

// 合成一句（含最多一次重试）
async function synthesize(text, index, voice = config.TTS_VOICE) {
  if (!fs.existsSync(AUDIO_DIR)) fs.mkdirSync(AUDIO_DIR, { recursive: true });
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const file = await synthesizeOnce(text, index, voice);
      const duration = await probeDuration(file);
      console.log(`[tts] s${index} (${voice}) 合成成功 -> ${file} (${duration.toFixed(2)}s)`);
      return { index, text, voice, file, duration, placeholder: false };
    } catch (e) {
      console.warn(`[tts] s${index} 第 ${attempt} 次失败: ${e.message}`);
      if (attempt === 2) {
        console.warn(`[tts] s${index} 已重试一次仍失败，留占位 ${config.SHOT_DURATION}s`);
        return { index, text, voice, file: null, duration: config.SHOT_DURATION, placeholder: true };
      }
    }
  }
}

// 批量合成四句（支持指定音色数组，与 script 对齐）
async function synthesizeAll(script, voices) {
  const voiceList = voices || script.map(() => config.TTS_VOICE);
  const results = [];
  for (let i = 0; i < script.length; i++) {
    results.push(await synthesize(script[i].narration, i + 1, voiceList[i]));
  }
  return results;
}

module.exports = { synthesize, synthesizeAll, probeDuration, AUDIO_DIR };
