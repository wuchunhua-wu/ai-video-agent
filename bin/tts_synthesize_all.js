// 合成 s2/s3/s4（灵心），s1 复用已存在的
const config = require('../src/config');
const { synthesize } = require('../src/tts');

(async () => {
  // s1 已存在，跳过
  console.log('[skip] s1 复用 audio/s1_longanlingxin_v3.1.mp3');
  // s2 用灵心重合成（之前 s2 是龙安欢试听，不沿用）
  await synthesize('它照着稿子读，不会接着你的话往下聊。', 2, config.TTS_VOICE);
  await synthesize('另一种叫双工模型：它会边听边回应，你插话时还会停下来。', 3, config.TTS_VOICE);
  await synthesize('一个像播音员，一个像面试官。', 4, config.TTS_VOICE);
})();
