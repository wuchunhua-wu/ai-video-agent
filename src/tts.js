// tts.js：真实调用百炼 TTS 合成 MP3（默认模型/音色以 src/config.js 为准；童话路径显式传 cosyvoice-v2）
// 端点：旧网关 /api/v1/services/audio/tts/SpeechSynthesizer（已验证 200）
// 正常使用百炼 TTS；缺少 Key 或请求失败时由代码回退为占位结果。
// 每句 ffprobe 取时长；失败最多重试一次；Key 只放 header，不回显。
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const config = require('./config');

const AUDIO_DIR = path.join(config.ROOT, 'audio');

function redact(message) {
  const text = String(message || '');
  return config.DASHSCOPE_KEY ? text.split(config.DASHSCOPE_KEY).join('[REDACTED]') : text;
}

function ffprobeDuration(file) {
  return new Promise((resolve) => {
    execFile(config.ENV.HYPERFRAMES_FFPROBE_PATH,
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file],
      (err, stdout) => resolve(err ? NaN : parseFloat(stdout.trim())));
  });
}

// 合成一句：text -> 写 mp3 -> 返回 {file, duration}
// voice 可选：默认 config.TTS_VOICE；切换音色传 config.TTS_VOICE_ALT
// options 可选：{ model, audioDir, fileStem, rate, pitch, volume }，不传时保持原有行为
async function synthesize(text, index, voice = config.TTS_VOICE, options = {}) {
  if (!config.DASHSCOPE_KEY) {
    console.warn(`[tts] 第 ${index} 句：DASHSCOPE_API_KEY 为空，跳过`);
    return { index, text, duration: NaN, file: null, placeholder: true };
  }

  const model = options.model || config.TTS_MODEL;
  const audioDir = options.audioDir || AUDIO_DIR;
  const fileStem = options.fileStem || `s${index}_${voice}`;
  const input = { text, voice, format: 'mp3', sample_rate: 24000 };
  for (const key of ['rate', 'pitch', 'volume']) {
    if (options[key] !== undefined && options[key] !== null) input[key] = options[key];
  }

  const body = {
    model,
    input,
  };

  // 最多尝试两次（首次 + 一次重试）
  let lastErr = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      console.log(`[tts] 第 ${index} 句（模型=${model}，音色=${voice}，尝试 ${attempt}/2）...`);
      const resp = await fetch(config.TTS_ENDPOINT, {
        method: 'POST',
        headers: {
          'Authorization': 'bearer ' + config.DASHSCOPE_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      if (!resp.ok) {
        const t = await resp.text();
        throw new Error(`HTTP ${resp.status}: ${t.slice(0, 200)}`);
      }
      const json = await resp.json();
      const url = json?.output?.audio?.url;
      if (!url) throw new Error('返回缺 output.audio.url');

      // 下载音频到本地
      if (!fs.existsSync(audioDir)) fs.mkdirSync(audioDir, { recursive: true });
      const file = path.join(audioDir, `${fileStem}.mp3`);
      const audioResp = await fetch(url);
      if (!audioResp.ok) throw new Error(`下载音频 HTTP ${audioResp.status}`);
      const buf = Buffer.from(await audioResp.arrayBuffer());
      fs.writeFileSync(file, buf);

      const duration = await ffprobeDuration(file);
      console.log(`[tts] 第 ${index} 句完成：${file} (${(duration || 0).toFixed(2)}s, ${buf.length} bytes)`);
      return { index, text, duration, file, voice, placeholder: false };
    } catch (e) {
      lastErr = e;
      console.warn(`[tts] 第 ${index} 句尝试 ${attempt} 失败：${redact(e.message)}`);
    }
  }
  console.error(`[tts] 第 ${index} 句最终失败（已重试一次）：${redact(lastErr.message)}`);
  return { index, text, duration: NaN, file: null, voice, placeholder: true, error: redact(lastErr.message) };
}

async function synthesizeAll(script, voice = config.TTS_VOICE) {
  const results = [];
  for (let i = 0; i < script.length; i++) {
    results.push(await synthesize(script[i].narration, i + 1, voice));
  }
  return results;
}

module.exports = { synthesize, synthesizeAll, AUDIO_DIR, ffprobeDuration };
