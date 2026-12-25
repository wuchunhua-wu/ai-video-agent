// pipeline.js：编排顺序 脚本→分镜→TTS配音→实测时长→HyperFrames渲染，并做错误处理
const { generateScript } = require('./script');
const { writeIndexHtml } = require('./storyboard');
const { synthesizeAll } = require('./tts');
const render = require('./render');

// 预留：后续替换 harness（方案一）的接口位
// 当前为本地 pipeline；未来可把 render 步骤替换为调用云端/agent harness
const HARNESS_ADAPTER = {
  name: 'local-hyperframes',
  render: render.render, // 未来换成 harness 调用
};

async function run(topic, outputName = 'storyboard.mp4', narrations) {
  console.log(`\n=== pipeline 开始：主题 "${topic}" ===\n`);

  // 1) 脚本（失败回退内置模板，不无限重试）
  console.log('[1/4] 生成脚本 ...');
  let script;
  try {
    script = await generateScript(topic, narrations);
  } catch (e) {
    console.error('[1/4] 脚本生成失败：', e.message);
    process.exit(1);
  }
  console.log(`[1/4] 得到 ${script.length} 句旁白`);
  script.forEach((s, i) => console.log(`   镜${i + 1}《${s.title}》：${s.narration}`));

  // 2) 分镜 HTML
  console.log('\n[2/4] 生成分镜 index.html ...');
  const htmlPath = writeIndexHtml(script);
  console.log(`[2/4] 写入 ${htmlPath}`);

  // 3) TTS 配音；无 Key 或合成失败时由 tts 模块返回占位结果
  console.log('\n[3/4] TTS 配音 ...');
  const audioResults = await synthesizeAll(script);
  audioResults.forEach(a => console.log(`   s${a.index}: ${Number.isFinite(a.duration) ? `${a.duration}s` : '时长未知'}${a.placeholder ? '（占位/未生成音频）' : ''}${a.file ? ` -> ${a.file}` : ''}`));

  // 4) 渲染
  console.log('\n[4/4] HyperFrames 渲染 ...');
  try {
    await render.check();
    const mp4 = await HARNESS_ADAPTER.render(outputName);
    console.log(`\n=== pipeline 完成：${mp4} ===`);
    return { mp4, script, audioResults };
  } catch (e) {
    console.error('\n[pipeline] 渲染失败：', e.message);
    process.exit(1);
  }
}

module.exports = { run, HARNESS_ADAPTER };
