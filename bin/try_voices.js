// 试听：两个音色各读一句
const { synthesize } = require('../src/tts');
const config = require('../src/config');

(async () => {
  console.log('=== 试听：两个音色各读一句 ===');
  console.log('默认音色:', config.TTS_VOICE, ' 备用:', config.TTS_VOICE_ALT);

  // 第1句用默认音色 longanlingxin_v3.1
  const a = await synthesize('一句话要念出来，交给语音合成。', 1, config.TTS_VOICE);
  console.log('结果1:', JSON.stringify({ file: a.file, duration: a.duration, voice: a.voice }));

  // 第2句用备用音色 longanhuan_v3.1
  const b = await synthesize('它照着稿子读，不会接着你的话往下聊。', 2, config.TTS_VOICE_ALT);
  console.log('结果2:', JSON.stringify({ file: b.file, duration: b.duration, voice: b.voice }));
})();
