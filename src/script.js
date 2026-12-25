// script.js：调百炼文本模型生成口播脚本与四镜分镜
// 当前未真实调用（鉴权/网络未通时回退到内置模板），调用失败最多重试一次。
const config = require('./config');

const FALLBACK_SCRIPT = [
  { title: '语音合成', narration: '一句话要念出来，交给语音合成。', visual: 'wave-single' },
  { title: '单向朗读', narration: '它照着稿子读，不会接着你的话往下聊。', visual: 'flow-arrow' },
  { title: '双工对话', narration: '另一种叫双工模型：它会边听边回应，你插话时还会停下来。', visual: 'wave-dual' },
  { title: '角色对照', narration: '一个像播音员，一个像面试官。', visual: 'role-cards' },
];

// 真实调用预留：DashScope 文本补全端点
// 当前 Key 鉴权未通，不发请求，直接抛错让上层回退。
async function callTextModel(prompt) {
  if (!config.DASHSCOPE_KEY) {
    throw new Error('DASHSCOPE_API_KEY 未配置（.env 读取为空）');
  }
  throw new Error(`文本模型 ${config.TEXT_MODEL} 调用未接入（当前 Key 鉴权未通）`);
}

// 生成脚本：最多尝试一次调用，失败即回退内置模板，不无限重试
async function generateScript(topic) {
  try {
    await callTextModel(`把主题"${topic}"写成 4 句微课口播，输出 JSON 数组 [{title, narration, visual}]`);
    return FALLBACK_SCRIPT;
  } catch (e) {
    console.warn(`[script] 文本模型失败（${e.message}），回退内置模板`);
    return FALLBACK_SCRIPT;
  }
}

module.exports = { generateScript, FALLBACK_SCRIPT };
