// storyboard.js：把脚本数据转成 index.html（四镜 composition）
// 每镜：短标题（上）+ 图形（中）+ 底部字幕（安全区）
const fs = require('fs');
const path = require('path');
const config = require('./config');

function buildShots(script) {
  // 每镜 data-start / data-duration（草稿：固定 SHOT_DURATION）
  return script.map((s, i) => ({
    ...s,
    start: i * config.SHOT_DURATION,
    duration: config.SHOT_DURATION,
  }));
}

function renderShotBody(shot, i) {
  // 根据 visual 类型产出中间图形 HTML
  let graph = '';
  if (shot.visual === 'wave-single') {
    graph = `<div class="wave-single" id="g${i + 1}-wave">
      <span style="height:20px"></span><span style="height:48px"></span>
      <span style="height:72px"></span><span style="height:56px"></span>
      <span style="height:80px"></span><span style="height:40px"></span>
      <span style="height:60px"></span><span style="height:28px"></span>
    </div>`;
  } else if (shot.visual === 'flow-arrow') {
    graph = `<div class="flow-row" id="g${i + 1}-flow"><span>文字稿</span><span id="g${i + 1}-arrow">→</span><span>声波</span></div>
    <div class="no-back" id="g${i + 1}-no-back">× 无反向回路</div>`;
  } else if (shot.visual === 'wave-dual') {
    graph = `<div class="wave-dual" id="g${i + 1}-dual">
      <div class="side left" id="g${i + 1}-user"><span style="height:40px"></span><span style="height:60px"></span><span style="height:72px"></span><span style="height:48px"></span></div>
      <div class="mid">↔</div>
      <div class="side right" id="g${i + 1}-model"><span style="height:40px"></span><span style="height:64px"></span><span style="height:80px"></span><span style="height:52px"></span><span style="height:36px"></span></div>
    </div>`;
  } else if (shot.visual === 'role-cards') {
    graph = `<div class="role-cards">
      <div class="role-card" id="g${i + 1}-announcer"><div class="role-name">播音员</div><div class="role-desc">照着稿念，单向输出</div></div>
      <div class="role-card right" id="g${i + 1}-interviewer"><div class="role-name">面试官</div><div class="role-desc">边听边应，可被打断</div></div>
    </div>`;
  }
  return graph;
}

function buildHtml(script) {
  const shots = buildShots(script);
  const totalDuration = shots.length * config.SHOT_DURATION;

  const clips = shots.map((s, i) => {
    const body = renderShotBody(s, i);
    return `    <div id="scene-${i + 1}" class="clip" data-start="${s.start}" data-duration="${s.duration}" data-track-index="0">
      <div class="title" id="t${i + 1}">${s.title}</div>
      <div class="stage">${body}</div>
      <div class="subtitle" id="sub-${i + 1}">${s.narration}</div>
    </div>`;
  }).join('\n\n');

  // GSAP 时间线（草稿：统一淡入 + 收尾淡出；按 visual 差异化关键动作）
  const tlLines = shots.map((s, i) => {
    const t = s.start;
    let lines = `  tl.fromTo("#t${i + 1}", { opacity: 0 }, { opacity: 1, duration: 0.7, ease: "power2.out" }, ${(t + 0.2).toFixed(1)});`;
    lines += `\n  tl.fromTo("#sub-${i + 1}", { opacity: 0 }, { opacity: 1, duration: 0.5 }, ${(t + 0.1).toFixed(1)});`;
    if (s.visual === 'wave-single') {
      lines += `\n  tl.fromTo("#g${i + 1}-wave", { opacity: 0, scaleX: 0.3 }, { opacity: 1, scaleX: 1, duration: 1.2, ease: "power2.out" }, ${(t + 0.6).toFixed(1)});`;
    } else if (s.visual === 'flow-arrow') {
      lines += `\n  tl.fromTo("#g${i + 1}-flow", { opacity: 0 }, { opacity: 1, duration: 0.6 }, ${(t + 0.6).toFixed(1)});`;
      lines += `\n  tl.fromTo("#g${i + 1}-arrow", { x: -16 }, { x: 16, duration: 0.8, ease: "power2.inOut", repeat: 1, yoyo: true }, ${(t + 1.0).toFixed(1)});`;
      lines += `\n  tl.fromTo("#g${i + 1}-no-back", { opacity: 0 }, { opacity: 1, duration: 0.6 }, ${(t + 1.6).toFixed(1)});`;
    } else if (s.visual === 'wave-dual') {
      lines += `\n  tl.fromTo("#g${i + 1}-dual", { opacity: 0 }, { opacity: 1, duration: 0.6 }, ${(t + 0.6).toFixed(1)});`;
      lines += `\n  tl.to("#g${i + 1}-model", { scaleY: 0.3, opacity: 0.5, duration: 0.5, ease: "power2.in" }, ${(t + 2.0).toFixed(1)});`;
    } else if (s.visual === 'role-cards') {
      lines += `\n  tl.fromTo("#g${i + 1}-announcer", { opacity: 0, x: -60 }, { opacity: 1, x: 0, duration: 0.8, ease: "power2.out" }, ${(t + 0.4).toFixed(1)});`;
      lines += `\n  tl.fromTo("#g${i + 1}-interviewer", { opacity: 0, x: 60 }, { opacity: 1, x: 0, duration: 0.8, ease: "power2.out" }, ${(t + 0.7).toFixed(1)});`;
    }
    return lines;
  }).join('\n');

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<title>${script[0] ? script[0].title : 'storyboard'}</title>
<style>
  html,body{margin:0;padding:0;width:100%;height:100%;background:#0f172a;overflow:hidden;font-family:"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif;}
  .composition{position:relative;width:${config.WIDTH}px;height:${config.HEIGHT}px;overflow:hidden;background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%);}
  .clip{position:absolute;inset:0;}
  .title{position:absolute;top:110px;left:50%;transform:translateX(-50%);font-size:64px;font-weight:700;color:#f8fafc;letter-spacing:8px;text-shadow:0 4px 24px rgba(0,0,0,0.45);}
  .stage{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:32px;}
  .wave-single{display:flex;align-items:center;gap:6px;height:90px;}
  .wave-single span{display:block;width:8px;border-radius:4px;background:#38bdf8;}
  .wave-dual{display:flex;align-items:center;gap:40px;height:90px;}
  .wave-dual .side{display:flex;align-items:center;gap:5px;}
  .wave-dual .side span{display:block;width:7px;border-radius:3px;}
  .wave-dual .left span{background:#34d399;}
  .wave-dual .right span{background:#38bdf8;}
  .wave-dual .mid{font-size:48px;color:#f8fafc;padding:0 8px;}
  .flow-row{display:flex;align-items:center;gap:18px;font-size:40px;color:#38bdf8;}
  .no-back{font-size:30px;color:#f87171;letter-spacing:2px;}
  .role-cards{display:flex;gap:80px;align-items:center;}
  .role-card{width:280px;padding:32px 24px;border-radius:16px;text-align:center;background:rgba(56,189,248,0.12);border:2px solid #38bdf8;}
  .role-card.right{background:rgba(52,211,153,0.12);border-color:#34d399;}
  .role-card .role-name{font-size:36px;font-weight:700;color:#f8fafc;margin-bottom:8px;}
  .role-card .role-desc{font-size:20px;color:#94a3b8;}
  .subtitle{position:absolute;left:50%;bottom:56px;transform:translateX(-50%);max-width:1080px;padding:10px 24px;border-radius:10px;background:rgba(15,23,42,0.78);color:#fde68a;font-size:26px;line-height:1.5;text-align:center;letter-spacing:1px;white-space:nowrap;}
</style>
<script src="./node_modules/gsap/dist/gsap.min.js"></script>
</head>
<body>
  <div id="root" class="composition" data-composition-id="root" data-width="${config.WIDTH}" data-height="${config.HEIGHT}" data-fps="${config.FPS}" data-start="0" data-duration="${totalDuration}" data-track-index="0">
${clips}
  </div>
<script>
  const tl = gsap.timeline({ paused: true });
${tlLines}
  window.__timelines = window.__timelines || {};
  window.__timelines["root"] = tl;
</script>
</body>
</html>
`;
}

function writeIndexHtml(script) {
  const html = buildHtml(script);
  const out = path.join(config.ROOT, 'index.html');
  fs.writeFileSync(out, html, 'utf8');
  return out;
}

module.exports = { buildShots, buildHtml, writeIndexHtml };
