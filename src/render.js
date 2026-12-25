// render.js：调 HyperFrames 渲染出 MP4
const { execFile } = require('child_process');
const path = require('path');
const config = require('./config');

function runHyperFrames(args) {
  return new Promise((resolve, reject) => {
    const env = { ...process.env, ...config.ENV };
    // Windows: 用 shell:true 让 Node 自动解析 npx.cmd（不手动拼 cmd /c）
    execFile('npx.cmd', ['hyperframes', ...args], {
      cwd: config.ROOT,
      env,
      shell: true,
      maxBuffer: 10 * 1024 * 1024,
    }, (err, stdout, stderr) => {
      if (err) return reject(new Error(`${stderr || stdout || err.message}`));
      resolve(stdout);
    });
  });
}

async function check() {
  console.log('[render] hyperframes check ...');
  const out = await runHyperFrames(['check']);
  if (/Check failed|error\(s\):\s*[1-9]/i.test(out)) {
    throw new Error(`check 未通过：\n${out.split('\n').filter(l => /error|fail/i.test(l)).join('\n')}`);
  }
  console.log('[render] check 通过');
  return out;
}

async function render(outputName = 'storyboard.mp4') {
  const outPath = path.join('renders', outputName);
  console.log(`[render] hyperframes render -> ${outPath} ...`);
  const out = await runHyperFrames(['render', '--quality', 'draft', '--workers', '1', '-o', outPath]);
  if (!/Render complete|hf-result/i.test(out)) {
    throw new Error(`render 失败：\n${out.split('\n').slice(-15).join('\n')}`);
  }
  console.log('[render] 渲染完成');
  return path.join(config.ROOT, outPath);
}

module.exports = { check, render, runHyperFrames };
