// 试听：两个音色各读一句
const config = require('../src/config');
const { synthesize } = require('../src/tts');

(async () => {
  // 第一句用默认音色 longanlingxin_v3.1
  await synthesize('一句话要念出来，交给语音合成。', 1, config.TTS_VOICE);
  // 第二句用备用音色 longanhuan_v3.1
  await synthesize('它照着稿子读，不会接着你的话往下聊。', 2, config.TTS_VOICE_ALT);
})();
