// script.js：真实调用百炼文本模型生成四镜分镜脚本
// 默认使用 DDL 四句固定旁白；也可传入自定义旁白（最多 4 句）。
// 模型返回解析失败或报错时按传入旁白回退；自定义旁白不会被固定 DDL 文案覆盖。
const config = require('./config');

// 固定四句旁白（用户指定，《DDL 拖延症反转》）
const FIXED_NARRATIONS = [
  '作业刚发下来，我心想：时间还多，先玩一会儿。',
  '于是刷手机、发呆、收拾桌面，就是没打开文档。',
  '直到截止前一晚我才慌了，键盘都快敲出火星子。',
  '终于在最后一分钟提交——下次，我一定不拖了。',
];

// 内置模板（回退用）：短标题 + 图形类型 + 固定旁白
const FALLBACK_SCRIPT = [
  { title: '先玩会儿', narration: FIXED_NARRATIONS[0], visual: 'desk-relax' },
  { title: '继续摸鱼', narration: FIXED_NARRATIONS[1], visual: 'desk-procrastinate' },
  { title: '通宵赶工', narration: FIXED_NARRATIONS[2], visual: 'desk-panic' },
  { title: '终于提交', narration: FIXED_NARRATIONS[3], visual: 'desk-submit' },
];

const ENDPOINT = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';

// 规范化旁白：未传或为空时沿用 DDL 默认四句；最多 4 句（四镜模板）
function resolveNarrations(narrations) {
  if (!Array.isArray(narrations) || narrations.length === 0) return FIXED_NARRATIONS;
  const lines = narrations.map(s => String(s).trim()).filter(Boolean);
  if (lines.length === 0) return FIXED_NARRATIONS;
  if (lines.length > 4) throw new Error(`当前四镜模板最多支持 4 句旁白（实际 ${lines.length} 句）`);
  return lines;
}

// 自定义旁白回退时的基础短标题：取句子前 4 个有效字符
function titleFromNarration(text, index) {
  const clean = String(text || '').replace(/[，。！？、；：,.!?;:\s—…“”"'‘’（）()《》【】]/g, '');
  return clean ? clean.slice(0, 4) : `镜${index + 1}`;
}

// 本地回退脚本：默认旁白保持原 DDL 模板；自定义旁白使用传入句子生成基础 title/narration/visual
function buildFallbackScript(narrations = FIXED_NARRATIONS) {
  const lines = resolveNarrations(narrations);
  const isFixed = lines.length === FIXED_NARRATIONS.length &&
    lines.every((line, i) => line === FIXED_NARRATIONS[i]);
  if (isFixed) return FALLBACK_SCRIPT;
  return lines.map((narration, i) => ({
    title: titleFromNarration(narration, i),
    narration,
    visual: FALLBACK_SCRIPT[i % FALLBACK_SCRIPT.length].visual,
  }));
}

// 真实调用文本模型：让它返回对应镜数的 JSON（短标题），旁白使用传入的句子
async function callTextModel(topic, narrations) {
  const narrationLines = narrations.map((n, i) => `${i + 1}. ${n}`).join('\n');
  const body = {
    model: config.TEXT_MODEL,
    messages: [
      { role: 'system', content: '你是微课分镜助手，只输出合法 JSON 数组，不要 markdown。' },
      {
        role: 'user',
        content:
          `主题："${topic}"\n` +
          `旁白共 ${narrations.length} 句，依次为：\n${narrationLines}\n` +
          `请为每句生成：title（2-4字短标题）。\n` +
          `输出 JSON 数组，${narrations.length} 个对象，形如 [{"title":"语音合成"}, ...]。narration 用上面给出的旁白原文，不要改写。`,
      },
    ],
    temperature: 0.5,
  };

  const resp = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'Authorization': 'bearer ' + config.DASHSCOPE_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`HTTP ${resp.status} ${resp.statusText}: ${text.slice(0, 300)}`);
  }

  const json = await resp.json();
  const content = json?.choices?.[0]?.message?.content || '';
  return parseModelJson(content, narrations);
}

// 解析模型返回的 JSON（容错：去掉 markdown 代码块围栏）
function parseModelJson(content, narrations) {
  let s = content.trim();
  s = s.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '');
  const arr = JSON.parse(s); // 解析失败会抛错，由上层捕获
  if (!Array.isArray(arr) || arr.length !== narrations.length) {
    throw new Error(`返回不是 ${narrations.length} 个对象的数组（实际 ${Array.isArray(arr) ? arr.length : '非数组'}）`);
  }
  const fallback = buildFallbackScript(narrations);
  // 用传入旁白 + 对应图形类型组装成标准结构
  return arr.map((item, i) => ({
    title: String((item && item.title) || fallback[i].title),
    narration: narrations[i],
    visual: fallback[i].visual,
  }));
}

// 生成脚本：真实调用一次，失败/解析错才回退本地脚本
// narrations 可选：默认用 DDL 原四句；传入自定义旁白时，模型与本地回退均使用这些句子
async function generateScript(topic, narrations) {
  const lines = resolveNarrations(narrations);
  const fallback = buildFallbackScript(lines);
  if (!config.DASHSCOPE_KEY) {
    console.warn('[script] DASHSCOPE_API_KEY 为空，回退本地脚本');
    return fallback;
  }
  try {
    console.log('[script] 真实调用文本模型 ...');
    const script = await callTextModel(topic, lines);
    console.log('[script] 模型返回解析成功');
    return script;
  } catch (e) {
    console.warn(`[script] 已回退本地脚本（${e.message}）`);
    return fallback;
  }
}

module.exports = { generateScript, buildFallbackScript, FALLBACK_SCRIPT, FIXED_NARRATIONS };
