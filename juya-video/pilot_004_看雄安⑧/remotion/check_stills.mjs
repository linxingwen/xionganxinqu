// 抽帧自检：各场景"内容最满"帧（不整片渲染）
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {selectComposition, renderStill} from '@remotion/renderer';

const out = path.resolve('out');
await import('node:fs').then(fs => fs.mkdirSync(out, {recursive: true}));
const serveUrl = await bundle({entryPoint: path.resolve('src/index.tsx')});
const browserExecutable = process.env.LIVECANVAS_BROWSER || process.env.LIVECHART_BROWSER || undefined;
const composition = await selectComposition({serveUrl, id: 'KanXiongAn8', browserExecutable});
const common = {composition, serveUrl, browserExecutable};

const checks = [
  [3.6, 'hook-full'],        // 钩子两段都出
  [24.4, 'sc1-12345-full'],  // 步骤卡+双城+2740+双数字 全入场
  [34.5, 'sc2-waimai'],      // 外卖卡+拒收chip
  [48.4, 'sc3-sat-chips'],   // 卫星卡+六节点两行
  [58.6, 'sc4-9800'],        // 大数字+10倍条
  [69.6, 'cta-declare'],     // 关注按钮+声明卡
];
for (const [sec, name] of checks) {
  await renderStill({...common, frame: Math.round(sec * composition.fps), imageFormat: 'png', output: path.join(out, `check-${name}.png`)});
  console.log('still:', name);
}
console.log('done → out/check-*.png');
