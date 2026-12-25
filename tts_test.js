/**
 * 最小 TTS 测试脚本：阿里云百炼（DashScope）非实时语音合成
 *
 * - 从 .env 读取 DASHSCOPE_API_KEY（全程不输出明文 Key）
 * - 合成文本 -> MP3 -> 保存到 audio/ 目录
 * - 错误分类：鉴权 / 模型·音色不存在 / 余额不足 / 网络问题
 * - 仅对网络瞬态或 5xx 错误重试 1 次，不无限重试
 *
 * 文档依据（2026-12 更新）：
 *   模型: qwen-audio-3.1-tts-flash
 *   音色: longanhuan_v3.1（龙安欢，女声，系统音色）
 *   format 可选: mp3 / pcm / wav / opus（默认 mp3）
 *   非流式响应: output.finish_reason === "stop" 表示成功，音频在 output.audio.url
 */
'use strict';

const path = require('path');
const fs = require('fs');

// 1) 加载 .env（不打印 Key 本身）
require('dotenv').config();

const API_KEY = process.env.DASHSCOPE_API_KEY;
if (!API_KEY) {
  console.error('[ERROR] 未在 .env 中找到 DASHSCOPE_API_KEY，请先配置。');
  process.exit(1);
}
// 脱敏：仅保留前 6 位与后 4 位，便于日志排查又不泄露明文
const maskedKey = API_KEY.length > 12
  ? `${API_KEY.slice(0, 6)}...${API_KEY.slice(-4)}`
  : '***';
console.log(`[INFO] 已加载 DASHSCOPE_API_KEY（掩码: ${maskedKey}）`);

// 2) 合成参数（按官方文档）
const MODEL = 'qwen-audio-3.1-tts-flash';
const VOICE = 'longanhuan_v3.1'; // 龙安欢 v3.1，女声系统音色
const TEXT = '许愿可以开始，验收才能交付。';
const FORMAT = 'mp3';
const SAMPLE_RATE = 24000;

// 旧网关（兼容未迁移 WorkspaceId 的 Key）；若 404 再考虑新域名
const ENDPOINT = 'https://dashscope.aliyuncs.com/api/v1/services/audio/tts/SpeechSynthesizer';

const OUT_DIR = path.join(__dirname, 'audio');
fs.mkdirSync(OUT_DIR, { recursive: true });
const OUT_FILE = path.join(OUT_DIR, 'xuyuan_tiyan.mp3');

// 3) 错误分类
function classifyError({ status, code, message }) {
  const msg = (message || '').toLowerCase();
  if (status === 401 || status === 403 || /invalid.*api.?key|authentication|unauthorized|forbidden/.test(msg)) {
    return '鉴权失败（401/403）：API Key 无效、过期或无该模型权限。';
  }
  if (status === 404 || /model.*not.*exist|invalid.?parameter|voice.*not|not.*found|model.*not.*open|unknown.*model/i.test(msg)) {
    return `模型/音色不存在或不匹配：status=${status} code=${code} msg=${message}`;
  }
  if (status === 429 || /quota|insufficient.?balance|throttl|rate.?limit|余额|欠费/i.test(msg)) {
    return '余额不足或触发限流（429/Quota/InsufficientBalance）。';
  }
  if (status >= 500) {
    return `服务端错误（${status}）：可能是临时故障。`;
  }
  return `未知错误：status=${status} code=${code} msg=${message}`;
}

// 4) 单次合成
async function synthesizeOnce() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        input: {
          text: TEXT,
          voice: VOICE,
          format: FORMAT,
          sample_rate: SAMPLE_RATE,
        },
      }),
      signal: controller.signal,
    });

    const raw = await res.text();
    let data;
    try { data = JSON.parse(raw); } catch { data = { raw }; }

    if (!res.ok) {
      // DashScope 错误结构通常为 { code, message, request_id }
      const errMsg = data.message || data.raw || `HTTP ${res.status}`;
      const errCode = data.code || '';
      const err = new Error(errMsg);
      err.status = res.status;
      err.code = errCode;
      err.classified = classifyError({ status: res.status, code: errCode, message: errMsg });
      throw err;
    }

    const output = data.output || {};
    if (output.finish_reason !== 'stop') {
      const err = new Error(`合成未正常结束，finish_reason=${output.finish_reason}`);
      err.status = res.status;
      err.classified = classifyError({ status: res.status, code: 'FinishReason', message: err.message });
      throw err;
    }

    const audioUrl = output.audio && output.audio.url;
    if (!audioUrl) {
      const err = new Error('响应中缺少 output.audio.url');
      err.status = res.status;
      err.classified = classifyError({ status: res.status, code: 'MissingAudioUrl', message: err.message });
      throw err;
    }

    // 下载音频到本地
    const audioRes = await fetch(audioUrl, { signal: controller.signal });
    if (!audioRes.ok) {
      const err = new Error(`音频下载失败 HTTP ${audioRes.status}`);
      err.status = audioRes.status;
      err.classified = classifyError({ status: audioRes.status, code: 'AudioDownload', message: err.message });
      throw err;
    }
    const buf = Buffer.from(await audioRes.arrayBuffer());
    fs.writeFileSync(OUT_FILE, buf);

    return {
      size: buf.length,
      usage: data.usage || {},
      requestId: data.request_id || '',
    };
  } finally {
    clearTimeout(timer);
  }
}

// 5) 估算 MP3 时长（扫描首帧头拿 bitrate + sample_rate，按文件大小估算总时长）
function estimateMp3Duration(filePath) {
  const buf = fs.readFileSync(filePath);
  // 找 MPEG 音频同步字（0xFFE 或 0xFFF）
  let offset = 0;
  for (let i = 0; i < Math.min(buf.length - 4, 4096); i++) {
    if (buf[i] === 0xff && (buf[i + 1] & 0xe0) === 0xe0) { offset = i; break; }
  }
  if (offset === 0) return null;

  const b1 = buf[offset + 1], b2 = buf[offset + 2];
  // MPEG Audio version id: bits (b1 >> 3) & 0x3
  const verId = (b1 >> 3) & 0x3;
  // Layer: bits (b1 >> 1) & 0x3
  const layerId = (b1 >> 1) & 0x3;
  // Bitrate index: bits (b2 >> 4) & 0xF
  const brIdx = (b2 >> 4) & 0xF;
  // Sample rate index: bits (b2 >> 2) & 0x3
  const srIdx = (b2 >> 2) & 0x3;

  // 表（简化）：MPEG1 Layer3 最常见
  const bitrates = {
    // verId=3 (MPEG1), layerId=1 (Layer3)
    '3-1': [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0],
  };
  const sampleRates = {
    '3': [44100, 48000, 32000, 0],
  };
  const brTable = bitrates[`${verId}-${layerId}`] || bitrates['3-1'];
  const srTable = sampleRates[`${verId}`] || sampleRates['3'];
  const bitrateKbps = brTable[brIdx] || 128;
  const sampleRate = srTable[srIdx] || 24000;

  if (!bitrateKbps || bitrateKbps === 0) return null;
  // duration = fileBytes * 8 / (bitrate_bps)
  const durationSec = (buf.length * 8) / (bitrateKbps * 1000);
  return { durationSec, bitrateKbps, sampleRate };
}

// 6) 主流程（含最多 1 次重试，仅针对网络/5xx 瞬态）
(async () => {
  let attempt = 0;
  let lastErr;
  while (attempt < 2) {
    attempt++;
    try {
      console.log(`\n[INFO] 第 ${attempt} 次合成：model=${MODEL} voice=${VOICE} format=${FORMAT}`);
      const result = await synthesizeOnce();
      const meta = estimateMp3Duration(OUT_FILE);
      console.log('\n===== 合成成功 =====');
      console.log(`文件位置 : ${OUT_FILE}`);
      console.log(`文件大小 : ${(result.size / 1024).toFixed(1)} KB`);
      if (meta) {
        console.log(`音频时长 : ${meta.durationSec.toFixed(2)} 秒（按 ${meta.bitrateKbps} kbps / ${meta.sampleRate} Hz 估算）`);
      } else {
        console.log('音频时长 : 无法解析帧头（文件仍已保存）');
      }
      console.log(`模型名   : ${MODEL}`);
      console.log(`音色     : ${VOICE}（龙安欢，女声）`);
      console.log(`用量     : input_tokens=${result.usage.input_tokens ?? '-'} output_tokens=${result.usage.output_tokens ?? '-'} characters=${result.usage.characters ?? '-'}`);
      console.log(`request_id: ${result.requestId}`);
      return;
    } catch (err) {
      lastErr = err;
      const classified = err.classified || classifyError({ status: err.status, message: err.message });
      const isTransient =
        (err.name === 'AbortError' || err.code === 'ETIMEDOUT' || err.code === 'ECONNRESET' || err.code === 'ENOTFOUND' || err.code === 'EAI_AGAIN' || /fetch failed|network/i.test(err.message)) ||
        (err.status && err.status >= 500);

      console.error(`\n[WARN] 第 ${attempt} 次失败：${classified}`);
      console.error(`       原始错误: ${err.message}`);

      if (attempt < 2 && isTransient) {
        console.error('       判定为网络/服务端瞬态错误，1 秒后重试 1 次...');
        await new Promise(r => setTimeout(r, 1000));
      } else {
        break; // 不无限重试
      }
    }
  }
  console.error('\n===== 最终失败 =====');
  console.error(lastErr.classified || classifyError({ status: lastErr.status, message: lastErr.message }));
  process.exit(1);
})();
