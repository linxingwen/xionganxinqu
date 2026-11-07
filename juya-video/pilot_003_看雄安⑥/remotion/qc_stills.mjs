// QC 抽帧第二轮：三处修改验证
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {selectComposition, renderStill} from '@remotion/renderer';

const serveUrl = await bundle({entryPoint: path.resolve('src/index.tsx')});
const composition = await selectComposition({serveUrl, id: 'KanXiongAn6'});
// SC1 原因字幕时点(约21.5-25s 字幕两行) / SC2 监测卡与AI框 / SC4 三连回顾与关注
const stills = [
  [24.5, 'v2_reason_subtitle'],   // SC1 原因字幕 vs 绕行链
  [34.0, 'v2_monitor_pre'],       // 监测卡入场后、AI框锁定前
  [36.5, 'v2_monitor_ai'],        // AI识别框锁定后
  [43.5, 'v2_296_43'],            // 两数字卡
  [65.6, 'v2_recap1'],            // 回顾01 断交提前绕
  [67.2, 'v2_recap2'],            // 回顾02 淀里鸟变多
  [69.5, 'v2_recap3'],            // 回顾03 假期好去处
  [72.0, 'v2_cta_follow'],        // 关注按钮
  [73.6, 'v2_cta_done'],          // ✓已关注+声明
];
for (const [s, name] of stills) {
  await renderStill({composition, serveUrl, frame: Math.round(s*composition.fps), imageFormat:'png', output: path.resolve('out/qc2_'+name+'.png')});
  console.log('still done:', name);
}
console.log('第二轮 QC 帧完成');
