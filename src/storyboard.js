// storyboard.js：《DDL 拖延症反转》四镜校园宿舍/书桌场景
// 复用现有漫剧立绘（assets/characters，透明 PNG，base=闭嘴、talk=张嘴两态）
// 道具全部 SVG/CSS 矢量；腰部裁切统一由 .desk 压住；口型靠两图切换 + 位移/抖动/后仰表现情绪
const fs = require('fs');
const path = require('path');
const config = require('./config');

const ASSETS = './assets/characters';
// 实测音频时长与句间停顿（总 18.804s）
const TIMINGS = config.SHOT_TIMINGS || [4.296, 4.704, 4.848, 4.056];
const GAP = config.SHOT_GAP == null ? 0.3 : config.SHOT_GAP;

// 每镜起始时间：start = 之前时长之和 + 停顿
function buildShots(script) {
  let cursor = 0;
  return script.map((s, i) => {
    const duration = TIMINGS[i] || config.SHOT_DURATION;
    const shot = { ...s, start: cursor, duration };
    cursor = cursor + duration + GAP;
    return shot;
  });
}

// 立绘：base = 闭嘴态，talk = 张嘴态（同尺寸 PNG，叠加切换）
function charEl(id, left, width, base, talk) {
  return `      <div class="char" id="${id}" style="left:${left}px;width:${width}px">
        <img class="base" src="${ASSETS}/${base}" alt="">
        <img class="talk" src="${ASSETS}/${talk}" alt="">
      </div>`;
}

function waveBars(heights, main, light) {
  return heights
    .map((h, k) => `        <i style="height:${h}px;background:${k % 2 ? light : main}"></i>`)
    .join('\n');
}

// 矢量气泡（白卡 + 尾巴），text 用中文
function spch(id, left, top, text, color = '#1F2937', bg = '#FFFFFF') {
  return `      <div class="spch" id="${id}" style="left:${left}px;top:${top}px;background:${bg};color:${color}">${text}</div>`;
}

// ---------- 镜1 先玩会儿：暖光书桌，A 靠椅看手机，电脑空白文档，日历日期远，气泡"时间还多" ----------
function scene1(shot) {
  const S = 0.000;
  const html = `      <svg class="abs" width="1280" height="720">
        <defs><pattern id="p1" width="46" height="46" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="4" fill="#FFB35C" opacity="0.10"/></pattern></defs>
        <rect width="1280" height="720" fill="#FFF9F2"/>
        <rect width="1280" height="720" fill="url(#p1)"/>
      </svg>

${charEl('a1', 130, 330, 'charA_pointing.png', 'charA_pointing_open.png')}

      <div class="desk"></div>

      <div class="phone" id="ph1" style="left:470px;top:330px;width:110px;height:200px">
        <div class="screen" style="left:9px;right:9px;top:24px;height:140px"><i style="width:60px"></i><i style="width:44px"></i><i style="width:52px"></i></div>
        <span class="dot" style="width:16px;height:16px;margin-left:-8px;bottom:12px"></span>
      </div>

      <svg class="abs" id="lap1" style="left:690px;top:330px" width="330" height="200">
        <rect x="0" y="10" width="330" height="150" rx="12" fill="#2B3245"/>
        <rect x="14" y="24" width="302" height="122" rx="6" fill="#FFFFFF"/>
        <rect x="34" y="46" width="120" height="9" rx="4" fill="#E5E7EB"/>
        <rect x="34" y="66" width="200" height="9" rx="4" fill="#F0F1F4"/>
        <rect x="34" y="86" width="170" height="9" rx="4" fill="#F0F1F4"/>
        <rect x="34" y="106" width="150" height="9" rx="4" fill="#F0F1F4"/>
        <text x="165" y="128" text-anchor="middle" font-size="13" fill="#C2C7D2">空白文档</text>
        <rect x="-14" y="160" width="358" height="22" rx="10" fill="#1F2635"/>
      </svg>

      <svg class="abs" id="cal1" style="left:1030px;top:120px" width="150" height="150">
        <rect x="6" y="10" width="138" height="130" rx="10" fill="#FFFFFF"/>
        <rect x="6" y="10" width="138" height="34" rx="10" fill="#FF8A3D"/>
        <rect x="6" y="34" width="138" height="12" fill="#FF8A3D"/>
        <rect x="34" y="0" width="10" height="26" rx="4" fill="#C96A2E"/>
        <rect x="106" y="0" width="10" height="26" rx="4" fill="#C96A2E"/>
        <text x="75" y="34" text-anchor="middle" font-size="16" fill="#FFFFFF" font-weight="700">12月</text>
        <text x="75" y="96" text-anchor="middle" font-size="42" fill="#1F2937" font-weight="700">30</text>
        <text x="75" y="122" text-anchor="middle" font-size="12" fill="#9AA1AD">截止还早</text>
      </svg>

${spch('say1', 380, 250, '时间还多')}

      <div class="title" id="t1">${shot.title}</div>
      <div class="pill c" id="pl1">距离截止还早</div>
      <div class="subtitle" id="sub-1">${shot.narration}</div>`;

  const tl = `  tl.fromTo("#t1", { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }, ${S + 0.1});
  tl.fromTo("#pl1", { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" }, ${S + 0.25});
  tl.fromTo("#a1", { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.5, ease: "power2.out" }, ${S + 0.2});
  tl.to("#a1", { rotation: -3, duration: 1.1, yoyo: true, repeat: 1, ease: "sine.inOut" }, ${S + 0.6});
  tl.fromTo("#ph1", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.45 }, ${S + 0.6});
  tl.fromTo("#lap1", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }, ${S + 0.8});
  tl.fromTo("#cal1", { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(1.6)" }, ${S + 1.0});
  tl.fromTo("#say1", { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(1.8)" }, ${S + 1.2});
  tl.to("#a1 .talk", { keyframes: [{ opacity: 1 }, { opacity: 0 }], duration: 0.22, repeat: 6, ease: "none" }, ${S + 1.0});
  tl.fromTo("#sub-1", { opacity: 0 }, { opacity: 1, duration: 0.4 }, ${S + 0.15});
  tl.to(["#t1", "#pl1", "#ph1", "#lap1", "#cal1", "#say1", "#a1", "#sub-1"], { opacity: 0, duration: 0.3 }, ${S + shot.duration - 0.3});`;
  return { html, tl };
}

// ---------- 镜2 继续摸鱼：A 刷手机，桌面零食杂物，文档进度 0%、时钟走动，气泡"再玩五分钟" ----------
function scene2(shot) {
  const S = 4.596;
  const html = `      <svg class="abs" width="1280" height="720">
        <defs><pattern id="p2" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="34" fill="#FFB35C" opacity="0.10"/></pattern></defs>
        <rect width="1280" height="720" fill="#FFF9F2"/>
        <rect width="1280" height="720" fill="url(#p2)"/>
      </svg>

${charEl('a2', 110, 340, 'charA_pointing.png', 'charA_pointing_open.png')}

      <div class="desk"></div>

      <div class="phone" id="ph2" style="left:430px;top:300px;width:140px;height:250px">
        <div class="screen" style="left:12px;right:12px;top:30px;height:180px"><i style="width:80px"></i><i style="width:56px"></i><i style="width:70px"></i><i style="width:44px"></i></div>
        <span class="dot" style="width:18px;height:18px;margin-left:-9px;bottom:14px"></span>
      </div>

      <svg class="abs" id="lap2" style="left:700px;top:350px" width="360" height="190">
        <rect x="0" y="10" width="360" height="150" rx="12" fill="#2B3245"/>
        <rect x="14" y="24" width="332" height="122" rx="6" fill="#FFFFFF"/>
        <text x="30" y="50" font-size="14" fill="#1F2937" font-weight="700">作业.docx</text>
        <rect x="30" y="66" width="300" height="16" rx="8" fill="#EEF0F4"/>
        <rect id="bar2" x="30" y="66" width="4" height="16" rx="8" fill="#FF8A3D"/>
        <text x="30" y="112" font-size="14" fill="#9AA1AD">进度 0%</text>
        <rect x="-14" y="160" width="388" height="22" rx="10" fill="#1F2635"/>
      </svg>

      <svg class="abs" id="sn2" style="left:560px;top:560px" width="150" height="60">
        <rect x="6" y="14" width="70" height="40" rx="8" fill="#FFD166"/>
        <rect x="6" y="14" width="70" height="12" rx="6" fill="#E8B94E"/>
        <rect x="86" y="20" width="46" height="34" rx="8" fill="#FF9D6B"/>
        <rect x="132" y="26" width="14" height="26" rx="7" fill="#C9D2E0"/>
      </svg>

      <svg class="abs" id="clk2" style="left:1050px;top:130px" width="120" height="120">
        <circle cx="60" cy="60" r="54" fill="#FFFFFF"/>
        <circle cx="60" cy="60" r="54" fill="none" stroke="#E5E7EB" stroke-width="4"/>
        <g id="hand2" style="transform-origin:60px 60px">
          <rect x="57" y="20" width="6" height="42" rx="3" fill="#1F2937"/>
          <rect x="57" y="52" width="5" height="30" rx="2" fill="#FF8A3D"/>
        </g>
        <circle cx="60" cy="60" r="6" fill="#1F2937"/>
      </svg>

${spch('say2', 560, 250, '再玩五分钟')}

      <div class="title" id="t2">${shot.title}</div>
      <div class="pill c" id="pl2">文档进度 0%</div>
      <div class="subtitle" id="sub-2">${shot.narration}</div>`;

  const tl = `  tl.fromTo("#t2", { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }, ${S + 0.1});
  tl.fromTo("#pl2", { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" }, ${S + 0.25});
  tl.fromTo("#a2", { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.5, ease: "power2.out" }, ${S + 0.2});
  tl.fromTo("#ph2", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.45 }, ${S + 0.5});
  tl.to("#ph2", { y: -6, duration: 0.35, yoyo: true, repeat: 6, ease: "sine.inOut" }, ${S + 1.0});
  tl.fromTo("#lap2", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }, ${S + 0.7});
  tl.fromTo("#sn2", { opacity: 0 }, { opacity: 1, duration: 0.4 }, ${S + 0.9});
  tl.fromTo("#clk2", { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(1.6)" }, ${S + 1.0});
  tl.to("#hand2", { rotation: 240, duration: 1.4, ease: "none" }, ${S + 1.0});
  tl.fromTo("#say2", { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(1.8)" }, ${S + 1.3});
  tl.to("#a2 .talk", { keyframes: [{ opacity: 1 }, { opacity: 0 }], duration: 0.22, repeat: 7, ease: "none" }, ${S + 1.1});
  tl.fromTo("#sub-2", { opacity: 0 }, { opacity: 1, duration: 0.4 }, ${S + 0.15});
  tl.to(["#t2", "#pl2", "#ph2", "#lap2", "#sn2", "#clk2", "#say2", "#a2", "#sub-2"], { opacity: 0, duration: 0.3 }, ${S + shot.duration - 0.3});`;
  return { html, tl };
}

// ---------- 镜3 通宵赶工：夜晚台灯深色，A 慌乱敲键盘，加速度线/汗滴/感叹号，红截止日历+闹钟，B 旁举"截止啦" ----------
function scene3(shot) {
  const S = 9.600;
  const html = `      <svg class="abs" width="1280" height="720">
        <rect width="1280" height="720" fill="#1B2130"/>
        <circle cx="330" cy="360" r="300" fill="#FFD166" opacity="0.10"/>
        <circle cx="330" cy="360" r="190" fill="#FFD166" opacity="0.10"/>
      </svg>

${charEl('a3', 210, 340, 'charA_broadcaster.png', 'charA_broadcaster_open.png')}

${charEl('b3', 900, 260, 'charB_duplex_buddy_closed.png', 'charB_duplex_buddy.png')}

      <div class="desk" style="background:#2A3040;border-top-color:#3A4154"></div>

      <svg class="abs" id="lamp3" style="left:150px;top:250px" width="120" height="200">
        <rect x="48" y="60" width="10" height="120" fill="#4A5164"/>
        <rect x="10" y="170" width="100" height="14" rx="7" fill="#4A5164"/>
        <polygon points="20,60 100,60 84,10 36,10" fill="#FFD166"/>
      </svg>

      <svg class="abs" id="kb3" style="left:560px;top:560px" width="220" height="60">
        <rect x="0" y="0" width="220" height="46" rx="8" fill="#3A4154"/>
        <g fill="#6B7386">
          <rect x="10" y="10" width="24" height="10" rx="3"/><rect x="40" y="10" width="24" height="10" rx="3"/>
          <rect x="70" y="10" width="24" height="10" rx="3"/><rect x="100" y="10" width="24" height="10" rx="3"/>
          <rect x="130" y="10" width="24" height="10" rx="3"/><rect x="160" y="10" width="24" height="10" rx="3"/>
          <rect x="190" y="10" width="18" height="10" rx="3"/>
        </g>
      </svg>

      <svg class="abs" id="cal3" style="left:1010px;top:110px" width="160" height="160">
        <rect x="6" y="10" width="148" height="138" rx="10" fill="#FFFFFF"/>
        <rect x="6" y="10" width="148" height="34" rx="10" fill="#E33434"/>
        <rect x="6" y="34" width="148" height="12" fill="#E33434"/>
        <rect x="36" y="0" width="10" height="26" rx="4" fill="#8E1F1F"/>
        <rect x="114" y="0" width="10" height="26" rx="4" fill="#8E1F1F"/>
        <text x="80" y="34" text-anchor="middle" font-size="15" fill="#FFFFFF" font-weight="700">今晚截止</text>
        <text x="80" y="100" text-anchor="middle" font-size="40" fill="#E33434" font-weight="700">23:59</text>
        <text x="80" y="128" text-anchor="middle" font-size="12" fill="#9AA1AD">就现在！</text>
      </svg>

      <svg class="abs" id="al3" style="left:560px;top:430px" width="110" height="110">
        <circle cx="55" cy="62" r="34" fill="#FFFFFF"/>
        <rect x="52" y="14" width="6" height="20" fill="#E33434"/>
        <circle cx="24" cy="30" r="12" fill="#E33434"/>
        <circle cx="86" cy="30" r="12" fill="#E33434"/>
        <rect x="46" y="58" width="5" height="20" rx="2" fill="#1F2937"/>
        <rect x="55" y="62" width="16" height="4" rx="2" fill="#E33434"/>
      </svg>

      <svg class="abs" id="ex3" style="left:430px;top:150px" width="60" height="90">
        <rect x="24" y="6" width="12" height="52" rx="6" fill="#FFD166"/>
        <circle cx="30" cy="76" r="8" fill="#FFD166"/>
      </svg>

      <div class="sweat" id="sw3" style="left:500px;top:240px"></div>

${spch('say3', 720, 260, '截止啦', '#FFFFFF', '#FF8A3D')}

      <div class="title" id="t3">${shot.title}</div>
      <div class="pill b" id="pl3">今晚截止！</div>
      <div class="subtitle" id="sub-3">${shot.narration}</div>`;

  const tl = `  tl.fromTo("#t3", { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }, ${S + 0.1});
  tl.fromTo("#pl3", { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" }, ${S + 0.25});
  tl.fromTo("#a3", { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.45, ease: "power2.out" }, ${S + 0.2});
  tl.fromTo("#b3", { opacity: 0, x: 30 }, { opacity: 1, x: 0, duration: 0.45, ease: "power2.out" }, ${S + 0.3});
  tl.to("#a3", { x: 3, duration: 0.06, yoyo: true, repeat: 24, ease: "none" }, ${S + 0.8});
  tl.fromTo("#kb3", { opacity: 0 }, { opacity: 1, duration: 0.3 }, ${S + 0.6});
  tl.to("#kb3", { y: -2, duration: 0.08, yoyo: true, repeat: 18, ease: "none" }, ${S + 0.8});
  tl.fromTo("#lamp3", { opacity: 0 }, { opacity: 1, duration: 0.4 }, ${S + 0.4});
  tl.fromTo("#cal3", { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(1.7)" }, ${S + 0.7});
  tl.fromTo("#al3", { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }, ${S + 0.9});
  tl.to("#al3", { rotation: 8, duration: 0.09, yoyo: true, repeat: 8, ease: "none" }, ${S + 1.2});
  tl.fromTo("#ex3", { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }, ${S + 0.9});
  tl.fromTo("#sw3", { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.4 }, ${S + 1.0});
  tl.fromTo("#say3", { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(1.8)" }, ${S + 1.3});
  tl.to("#b3 .talk", { keyframes: [{ opacity: 1 }, { opacity: 0 }], duration: 0.22, repeat: 6, ease: "none" }, ${S + 1.4});
  tl.to("#a3 .talk", { keyframes: [{ opacity: 1 }, { opacity: 0 }], duration: 0.18, repeat: 10, ease: "none" }, ${S + 1.0});
  tl.fromTo("#sub-3", { opacity: 0 }, { opacity: 1, duration: 0.4 }, ${S + 0.15});
  tl.to(["#t3", "#pl3", "#a3", "#b3", "#kb3", "#lamp3", "#cal3", "#al3", "#ex3", "#sw3", "#say3", "#sub-3"], { opacity: 0, duration: 0.3 }, ${S + shot.duration - 0.3});`;
  return { html, tl };
}

// ---------- 镜4 终于提交：暖光，屏幕"提交成功"对勾，A 松一口气，花字"下次一定" ----------
function scene4(shot) {
  const S = 14.748;
  const html = `      <svg class="abs" width="1280" height="720">
        <defs><pattern id="p4" width="40" height="40" patternUnits="userSpaceOnUse">
          <circle cx="10" cy="10" r="3" fill="#2D6BFF" opacity="0.08"/><circle cx="30" cy="30" r="3" fill="#2D6BFF" opacity="0.08"/>
        </pattern></defs>
        <rect width="1280" height="720" fill="#FFF9F2"/>
        <rect width="1280" height="720" fill="url(#p4)"/>
      </svg>

${charEl('a4', 150, 330, 'charA_broadcaster.png', 'charA_broadcaster_open.png')}

      <div class="desk"></div>

      <svg class="abs" id="lap4" style="left:640px;top:320px" width="420" height="230">
        <rect x="0" y="10" width="420" height="180" rx="12" fill="#2B3245"/>
        <rect x="16" y="26" width="388" height="150" rx="8" fill="#FFFFFF"/>
        <circle id="ck4" cx="206" cy="92" r="42" fill="#2FB380"/>
        <path id="ckp4" d="M188,92 L202,106 L226,80" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
        <text x="206" y="150" text-anchor="middle" font-size="22" fill="#1F2937" font-weight="700">提交成功</text>
        <rect x="-16" y="190" width="452" height="26" rx="12" fill="#1F2635"/>
      </svg>

      <div class="floral" id="fl4" style="left:640px;top:196px;width:420px">下次一定</div>

${spch('say4', 470, 260, "呼——赶上了")}

      <div class="title" id="t4">${shot.title}</div>
      <div class="pill" id="pl4" style="left:50%;transform:translateX(-50%)">提交成功</div>
      <div class="subtitle" id="sub-4">${shot.narration}</div>`;

  const tl = `  tl.fromTo("#t4", { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }, ${S + 0.1});
  tl.fromTo("#pl4", { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" }, ${S + 0.25});
  tl.fromTo("#a4", { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.5, ease: "power2.out" }, ${S + 0.2});
  tl.to("#a4", { rotation: 4, duration: 0.9, yoyo: true, repeat: 1, ease: "sine.inOut" }, ${S + 0.6});
  tl.fromTo("#lap4", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }, ${S + 0.4});
  tl.fromTo("#ck4", { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.5, ease: "back.out(2)" }, ${S + 0.9});
  tl.fromTo("#ckp4", { opacity: 0 }, { opacity: 1, duration: 0.4 }, ${S + 1.2});
  tl.fromTo("#say4", { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(1.8)" }, ${S + 1.0});
  tl.fromTo("#fl4", { opacity: 0, scale: 0.5, y: 10 }, { opacity: 1, scale: 1, y: 0, duration: 0.6, ease: "back.out(1.8)" }, ${S + 1.6});
  tl.to("#a4 .talk", { keyframes: [{ opacity: 1 }, { opacity: 0 }], duration: 0.22, repeat: 4, ease: "none" }, ${S + 1.2});
  tl.fromTo("#sub-4", { opacity: 0 }, { opacity: 1, duration: 0.4 }, ${S + 0.15});
  tl.to(["#t4", "#pl4", "#a4", "#lap4", "#say4", "#fl4", "#sub-4"], { opacity: 0, duration: 0.35 }, ${S + shot.duration - 0.35});`;
  return { html, tl };
}

const SCENES = [scene1, scene2, scene3, scene4];

function css() {
  return `  html,body{margin:0;padding:0;width:100%;height:100%;background:#FFF9F2;overflow:hidden;font-family:"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif;}
  .composition{position:relative;width:${config.WIDTH}px;height:${config.HEIGHT}px;overflow:hidden;background:#FFF9F2;}
  .clip{position:absolute;inset:0;overflow:hidden;}
  .abs{position:absolute;overflow:visible;}
  .title{position:absolute;top:60px;left:0;width:100%;text-align:center;font-size:52px;font-weight:700;color:#1F2937;letter-spacing:6px;line-height:1.2;}
  .pill{position:absolute;top:140px;font-size:19px;line-height:1;padding:9px 22px;border-radius:999px;background:rgba(255,255,255,.92);border:1px solid #FFC39B;color:#1F2937;letter-spacing:1px;box-shadow:0 6px 0 rgba(255,138,61,.16);white-space:nowrap;}
  .pill.b{border-color:#E33434;box-shadow:0 6px 0 rgba(227,52,52,.2);}
  .pill.c{left:50%;transform:translateX(-50%);}
  .desk{position:absolute;left:0;top:556px;width:1280px;height:164px;background:#F0E3D3;border-top:6px solid #E6D6C2;}
  .char{position:absolute;bottom:120px;transform-origin:50% 100%;}
  .char .base{display:block;width:100%;height:auto;}
  .char .talk{position:absolute;left:0;top:0;width:100%;height:auto;opacity:0;}
  .phone{position:absolute;border-radius:22px;background:#FFFFFF;border:1.5px solid #E9DFD2;box-shadow:0 6px 0 #E7DDD0;}
  .phone .screen{position:absolute;left:12px;right:12px;top:26px;height:170px;border-radius:12px;background:#F4F7FF;padding:20px 14px;box-sizing:border-box;}
  .phone .screen i{display:block;height:10px;border-radius:5px;background:#C9D6EE;margin-bottom:12px;}
  .phone .dot{position:absolute;left:50%;bottom:18px;width:24px;height:24px;margin-left:-12px;border-radius:12px;background:#FF8A3D;}
  .spch{position:absolute;display:flex;align-items:center;justify-content:center;padding:14px 26px;border-radius:16px;font-size:26px;font-weight:700;letter-spacing:2px;box-shadow:0 6px 0 rgba(0,0,0,.08);white-space:nowrap;z-index:30;}
  .spch::after{content:"";position:absolute;left:36px;bottom:-16px;width:0;height:0;border-left:10px solid transparent;border-right:10px solid transparent;border-top:16px solid inherit;}
  .sweat{position:absolute;width:14px;height:22px;border-radius:50% 50% 50% 0;background:#7FC4FF;transform:rotate(-45deg);box-shadow:0 3px 0 #5AA9E6;z-index:30;}
  .floral{position:absolute;left:640px;top:120px;width:420px;text-align:center;font-size:64px;font-weight:900;letter-spacing:8px;color:#FF8A3D;-webkit-text-stroke:3px #FFFFFF;text-shadow:0 6px 0 #E8B94E;z-index:35;}
  .subtitle{position:absolute;left:50%;bottom:56px;transform:translateX(-50%);max-width:1120px;padding:10px 24px;border-radius:16px;background:#1F2937;color:#FFF9F2;font-size:26px;line-height:1.4;text-align:center;letter-spacing:1px;white-space:nowrap;z-index:40;}`;
}

function buildHtml(script) {
  const shots = buildShots(script);
  const totalDuration = shots[shots.length - 1].start + shots[shots.length - 1].duration;

  const clips = shots
    .map((s, i) => {
      const scene = SCENES[i](s);
      return `    <div id="scene-${i + 1}" class="clip" data-start="${s.start.toFixed(3)}" data-duration="${s.duration.toFixed(3)}" data-track-index="0">
${scene.html}
    </div>`;
    })
    .join('\n\n');

  const tlBody = shots.map((s, i) => SCENES[i](s).tl).join('\n');

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<title>${script[0] ? script[0].title : 'storyboard'}</title>
<style>
${css()}
</style>
<script src="./node_modules/gsap/dist/gsap.min.js"></script>
</head>
<body>
  <!--
    《DDL 拖延症反转》时间轴（实测音频 ddl_s1~s4，句间 0.3s 停顿，总 18.804s）：
    镜1: 0.000-4.296 / 镜2: 4.596-9.300 / 镜3: 9.600-14.448 / 镜4: 14.748-18.804
    角色素材：assets/characters（透明 PNG，base=闭嘴、talk=张嘴）；腰部裁切边统一由 .desk 压住
  -->
  <div id="root" class="composition" data-composition-id="root" data-width="${config.WIDTH}" data-height="${config.HEIGHT}" data-fps="${config.FPS}" data-start="0" data-duration="${totalDuration.toFixed(3)}" data-track-index="0">

${clips}

  </div>
<script>
  const tl = gsap.timeline({ paused: true });
${tlBody}
  window.__timelines = window.__timelines || {};
  window.__timelines["root"] = tl;
  // 预览定帧：index.html?t=秒（不影响 HyperFrames 的 seek）；仅预览时按时间隐藏非当前镜
  const pm = /[?&]t=([\\d.]+)/.exec(location.search);
  if (pm) {
    const pt = parseFloat(pm[1]);
    document.querySelectorAll(".clip").forEach(function (el) {
      const cs = parseFloat(el.dataset.start), cd = parseFloat(el.dataset.duration);
      el.style.display = (pt >= cs && pt < cs + cd) ? "" : "none";
    });
    tl.pause(pt);
  }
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
