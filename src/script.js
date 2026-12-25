// script.js：真实调用百炼文本模型生成四镜分镜脚本
// 四句旁白固定；模型返回解析失败或报错时才回退内置模板。
const config = require('./config');

// 固定四句旁白（用户指定）
const FIXED_NARRATIONS = [
  '一句话要念出来，交给语音合成。',
  '它照着稿子读，不会接着你的话往下聊。',
  '另一种叫双工模型：它会边听边回应，你插话时还会停下来。',
  '一个像播音员，一个像面试官。',
];

// 内置模板（回退用）：短标题 + 图形类型 + 固定旁白
const FALLBACK_SCRIPT = [
  { title: '语音合成', narration: FIXED_NARRATIONS[0], visual: 'wave-single' },
  { title: '单向朗读', narration: FIXED_NARRATIONS[1], visual: 'flow-arrow' },
  { title: '双工对话', narration: FIXED_NARRATIONS[2], visual: 'wave-dual' },
  { title: '角色对照', narration: FIXED_NARRATIONS[3], visual: 'role-cards' },
];

const ENDPOINT = 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions';

// 真实调用文本模型：让它返回四镜 JSON（短标题、图形类型、底部字幕）
async function callTextModel(topic) {
  const body = {
    model: config.TEXT_MODEL,
    messages: [
      { role: 'system', content: '你是微课分镜助手，只输出合法 JSON 数组，不要 markdown。' },
      {
        role: 'user',
        content:
          `主题："${topic}"\n` +
          `四句旁白已固定，依次为：\n1. ${FIXED_NARRATIONS[0]}\n2. ${FIXED_NARRATIONS[1]}\n3. ${FIXED_NARRATIONS[2]}\n4. ${FIXED_NARRATIONS[3]}\n` +
          `请为每句生成：title（2-4字短标题）、visual（图形类型，取值仅 wave-single / flow-arrow / wave-dual / role-cards 之一）。\n` +
          `输出 JSON 数组，4 个对象，形如 [{"title":"语音合成","visual":"wave-single"}, ...]。narration 用上面固定的旁白原文，不要改写。`,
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
  return parseModelJson(content);
}

// 解析模型返回的 JSON（容错：去掉 markdown 代码块围栏）
function parseModelJson(content) {
  let s = content.trim();
  s = s.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '');
  const arr = JSON.parse(s); // 解析失败会抛错，由上层捕获
  if (!Array.isArray(arr) || arr.length !== 4) {
    throw new Error(`返回不是 4 个对象的数组（实际 ${Array.isArray(arr) ? arr.length : '非数组'}）`);
  }
  // 用固定旁白组装成标准结构
  return arr.map((item, i) => ({
    title: String(item.title || FALLBACK_SCRIPT[i].title),
    narration: FIXED_NARRATIONS[i], // 旁白固定，不采用模型改写
    visual: FALLBACK_SCRIPT[i].visual, // 图形类型固定（与分镜模板对应）
  }));
}

// 生成脚本：真实调用一次，失败/解析错才回退内置模板
async function generateScript(topic) {
  if (!config.DASHSCOPE_KEY) {
    console.warn('[script] DASHSCOPE_API_KEY 为空，回退内置模板');
    return FALLBACK_SCRIPT;
  }
  try {
    console.log('[script] 真实调用文本模型 ...');
    const script = await callTextModel(topic);
    console.log('[script] 模型返回解析成功');
    return script;
  } catch (e) {
    console.warn(`[script] 已回退模板（${e.message}）`);
    return FALLBACK_SCRIPT;
  }
}

module.exports = { generateScript, FALLBACK_SCRIPT, FIXED_NARRATIONS };
