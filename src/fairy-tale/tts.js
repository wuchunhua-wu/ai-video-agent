// 《小刺猬与暖围巾》逐句配音：复用 src/tts.js + 本地 .env，不输出密钥。
const fs = require('fs');
const path = require('path');
const config = require('../config');
const { synthesize, ffprobeDuration } = require('../tts');

const AUDIO_DIR = path.join(config.ROOT, 'audio', 'fairy-tale');
const META_FILE = path.join(AUDIO_DIR, 'tts_meta.json');

const VOICES = {
  guoguo: { id: 'longhua_v2', name: '龙华（元气甜美女）', desc: '明亮温暖的少女音' },
  lili: { id: 'longjin_v2', name: '龙津（优雅温润男）', desc: '温柔轻软的少年音' },
};

// 旁白使用果果音色，通过 rate / pitch 降速并降低活泼感。
const LINES = [
  {
    shot: 1, speaker: 'guoguo', role: '果果',
    text: '栗栗！你看，我捡到一颗最大的橡果！',
    voice: VOICES.guoguo.id, rate: 0.75, pitch: 1.0, subtitle: '栗栗！你看，我捡到一颗最大的橡果！',
  },
  {
    shot: 2, speaker: 'lili', role: '栗栗',
    text: '别过来……我的刺，会扎疼你。',
    voice: VOICES.lili.id, rate: 0.67, pitch: 0.96, subtitle: '别过来……我的刺，会扎疼你。',
  },
  {
    shot: 3, speaker: 'narrator', role: '旁白',
    text: '栗栗总是先一步躲开。果果没有追上去。她想找到一个不会让他害怕的距离。',
    voice: VOICES.guoguo.id, rate: 0.67, pitch: 0.92,
    subtitle: '栗栗总是先一步躲开。果果没有追上去。\\N她想找到一个不会让他害怕的距离。',
  },
  {
    shot: 4, speaker: 'guoguo', role: '果果',
    text: '那我们用落叶，铺一条软软的小路，好不好？',
    voice: VOICES.guoguo.id, rate: 0.75, pitch: 1.0, subtitle: '那我们用落叶，铺一条软软的小路，好不好？',
  },
  {
    shot: 5, speaker: 'lili', role: '栗栗',
    text: '这样……好像真的不会扎到你了。',
    voice: VOICES.lili.id, rate: 0.68, pitch: 0.96, subtitle: '这样……好像真的不会扎到你了。',
  },
  {
    shot: 6, speaker: 'guoguo', role: '果果',
    text: '你不用拔掉刺。我们可以靠近得慢一点，再找一种合适的方式。',
    voice: VOICES.guoguo.id, rate: 0.70, pitch: 0.98,
    subtitle: '你不用拔掉刺。我们可以靠近得慢一点，\\N再找一种合适的方式。',
  },
  {
    shot: 7, speaker: 'narrator', role: '旁白',
    text: '真正的靠近，不是拔掉自己的刺，而是找到不会刺伤彼此的距离，和愿意一起慢慢靠近的温柔。',
    voice: VOICES.guoguo.id, rate: 0.58, pitch: 0.90,
    subtitle: '真正的靠近，不是拔掉自己的刺，\\N而是找到不会刺伤彼此的距离，\\N和愿意一起慢慢靠近的温柔。',
  },
];

(async () => {
  fs.mkdirSync(AUDIO_DIR, { recursive: true });
  const results = [];
  for (const line of LINES) {
    const fileStem = `s${line.shot}_${line.speaker}`;
    const r = await synthesize(line.text, line.shot, line.voice, {
      model: 'cosyvoice-v2',
      audioDir: AUDIO_DIR,
      fileStem,
      rate: line.rate,
      pitch: line.pitch,
    });
    if (r.placeholder || !r.file) {
      console.error(`[fairy-tts] 第 ${line.shot} 镜配音失败：${r.error || '未知错误'}`);
      process.exit(1);
    }
    const duration = await ffprobeDuration(r.file);
    if (!Number.isFinite(duration) || duration <= 0) {
      console.error(`[fairy-tts] 第 ${line.shot} 镜 ffprobe 时长无效：${r.file}`);
      process.exit(1);
    }
    results.push({
      shot: line.shot,
      speaker: line.speaker,
      role: line.role,
      voice: line.voice,
      voiceName: VOICES[line.speaker]?.name || '龙华（元气甜美女）',
      rate: line.rate,
      pitch: line.pitch,
      text: line.text,
      subtitle: line.subtitle,
      file: path.relative(config.ROOT, r.file).replace(/\\/g, '/'),
      duration,
    });
    console.log(`[fairy-tts] 镜${line.shot} ${line.role} ${duration.toFixed(3)}s -> ${path.basename(r.file)}`);
  }
  fs.writeFileSync(META_FILE, JSON.stringify({ model: 'cosyvoice-v2', lines: results }, null, 2), 'utf8');
  const total = results.reduce((sum, r) => sum + r.duration, 0);
  console.log(`[fairy-tts] 7 句配音总时长 ${total.toFixed(3)}s；元数据：${path.relative(config.ROOT, META_FILE)}`);
})();
