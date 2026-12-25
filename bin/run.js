#!/usr/bin/env node
// CLI 入口：node bin/run.js "主题" [输出名]
const { run } = require('../src/pipeline');

const topic = process.argv[2] || 'TTS 与双工语音的区别';
const outputName = process.argv[3] || 'storyboard.mp4';

run(topic, outputName).catch(e => {
  console.error('运行失败：', e.message);
  process.exit(1);
});
