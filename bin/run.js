#!/usr/bin/env node
// CLI 入口：node bin/run.js "主题" [输出名] [旁白文件.txt]
// 旁白文件：UTF-8 文本，每行一句，空行忽略；当前四镜模板最多 4 句。
const fs = require('fs');
const path = require('path');

// 纯函数：读取旁白文本行，便于离线测试
function parseNarrationText(text) {
  return String(text || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);
}

// 读取 UTF-8 旁白文件，空行忽略；当前四镜模板最多支持 4 句
function readNarrations(filePath) {
  const resolved = path.resolve(filePath);
  const lines = parseNarrationText(fs.readFileSync(resolved, 'utf8'));
  if (lines.length === 0) throw new Error(`旁白文件为空：${filePath}`);
  if (lines.length > 4) throw new Error(`当前四镜模板最多支持 4 句旁白，实际 ${lines.length} 句：${filePath}`);
  return lines;
}

async function main(argv = process.argv.slice(2)) {
  const topic = argv[0] || 'TTS 与双工语音的区别';
  const outputName = argv[1] || 'storyboard.mp4';
  const narrationFile = argv[2];
  const narrations = narrationFile ? readNarrations(narrationFile) : undefined;
  const { run } = require('../src/pipeline');
  return run(topic, outputName, narrations);
}

if (require.main === module) {
  main().catch(e => {
    console.error('运行失败：', e.message);
    process.exit(1);
  });
}

module.exports = { parseNarrationText, readNarrations, main };
