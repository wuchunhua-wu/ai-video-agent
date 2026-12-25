// script.js：真实调用百炼文本模型生成四镜分镜脚本
// 四句旁白固定；模型返回解析失败或报错时才回退内置模板。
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

// 真实调用文本模型：让它返回四镜 JSON（短标题、图形类型），旁白用传入的固定句
async function callTextModel(topic, narrations) {
  const body = {
    model: config.TEXT_MODEL,
    messages: [
      { role: 'system', content: '你是微课分镜助手，只输出合法 JSON 数组，不要 markdown。' },
      {
        role: 'user',
        content:
          `主题："${topic}"\n` +
          `四句旁白已固定，依次为：\n1. ${narrations[0]}\n2. ${narrations[1]}\n3. ${narrations[2]}\n4. ${narrations[3]}\n` +
          `请为每句生成：title（2-4字短标题）。\n` +
          `输出 JSON 数组，4 个对象，形如 [{"title":"语音合成"}, ...]。narration 用上面固定的旁白原文，不要改写。`,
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
  if (!Array.isArray(arr) || arr.length !== 4) {
    throw new Error(`返回不是 4 个对象的数组（实际 ${Array.isArray(arr) ? arr.length : '非数组'}）`);
  }
  // 用固定旁白 + 固定图形类型组装成标准结构
  return arr.map((item, i) => ({
    title: String(item.title || FALLBACK_SCRIPT[i].title),
    narration: narrations[i],
    visual: FALLBACK_SCRIPT[i].visual, // 图形类型固定（与分镜模板对应）
  }));
}

// 生成脚本：真实调用一次，失败/解析错才回退内置模板
// narrations 可选：默认用原四句；换素材时传入新的四句旁白
async function generateScript(topic, narrations = FIXED_NARRATIONS) {
  if (!config.DASHSCOPE_KEY) {
    console.warn('[script] DASHSCOPE_API_KEY 为空，回退内置模板');
    return FALLBACK_SCRIPT;
  }
  try {
    console.log('[script] 真实调用文本模型 ...');
    const script = await callTextModel(topic, narrations);
    console.log('[script] 模型返回解析成功');
    return script;
  } catch (e) {
    console.warn(`[script] 已回退模板（${e.message}）`);
    return FALLBACK_SCRIPT;
  }
}

module.exports = { generateScript, FALLBACK_SCRIPT, FIXED_NARRATIONS };
