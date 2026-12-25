// 换素材验收：主题"一次 Git 提交是怎么被保存的"，四句旁白自定义
const { run } = require('../src/pipeline');

const NARRATIONS = [
  '先看见改动：你改了文件，Git 先在工作区里看见变化。',
  '挑选并打包：先放进暂存区，再让提交拍下快照。',
  '写进历史：每个提交都有编号、作者、时间和说明。',
  '随时可回看：快照留在本地仓库，可以随时回看。',
];

run('一次 Git 提交是怎么被保存的', 'git-commit-storyboard.mp4', NARRATIONS)
  .catch(e => { console.error('失败：', e.message); process.exit(1); });
