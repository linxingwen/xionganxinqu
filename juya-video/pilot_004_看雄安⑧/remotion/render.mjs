// pilot_004 看雄安⑧ 渲染管线（复用 pilot_003 结构）
// 输出 out/kanxiongan8.mp4 + 绑点验证静帧；QC 时间取「词前 0.4s / 词后 0.8s」成对
import fs from 'node:fs/promises';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {selectComposition, renderMedia, renderStill} from '@remotion/renderer';

const out = path.resolve('out');
await fs.mkdir(out, {recursive: true});
const serveUrl = await bundle({entryPoint: path.resolve('src/index.tsx')});
const browserExecutable = process.env.LIVECANVAS_BROWSER || process.env.LIVECHART_BROWSER || undefined;
const composition = await selectComposition({serveUrl, id: 'KanXiongAn8', browserExecutable});
const common = {composition, serveUrl, browserExecutable};

// 绑点（word_cues.json）：北京的事=1.68 一个电话=3.09 三号键=6.42 一键互转=8.59
// 两千七百四十=14.96 一百九十多万=21.21 九成九=23.52 明厨亮灶=28.90 拒收=33.72
// 中苑片区=41.66 自然课堂=44.04 燕南堤=47.64 九千八百=56.28 十倍=58.01
// 一个电话两地办=59.43 外卖后厨能看=61.03 中苑开园能逛=62.88 关注=66.02 下期见=67.49
const qcSecs = [
  1.28, 2.48,      // 北京的事（钩子段一）
  2.69, 3.89,      // 一个电话（钩子段二）
  6.02, 7.22,      // 三号键 步骤卡
  8.19, 9.39,      // 一键互转 双城行
  14.56, 15.76,    // 两千七百四十
  20.81, 22.01,    // 一百九十多万
  23.12, 24.32,    // 九成九
  26.0, 27.2,      // 后厨 外卖卡入场
  33.32, 34.52,    // 拒收
  39.9, 41.1,      // 卫星图入场
  41.26, 42.46,    // 中苑片区
  43.64, 44.84,    // 自然课堂
  47.24, 48.44,    // 燕南堤
  55.88, 57.08,    // 九千八百
  57.61, 58.81,    // 十倍
  65.62, 66.82,    // 关注
  69.5,            // 片尾声明
];
const qcFrames = qcSecs.map(s => Math.round(s * composition.fps));

await renderMedia({...common, codec: 'h264', pixelFormat: 'yuv420p', crf: 16, concurrency: 3, outputLocation: path.join(out, 'kanxiongan8.mp4')});
for (const frame of qcFrames) await renderStill({...common, frame, imageFormat: 'png', output: path.join(out, `qc-${String(frame).padStart(4, '0')}.png`)});

const mp4 = await fs.stat(path.join(out, 'kanxiongan8.mp4'));
if (mp4.size === 0) throw new Error('Empty render');
await fs.writeFile(path.join(out, 'render.json'), JSON.stringify({
  fps: composition.fps, durationInFrames: composition.durationInFrames,
  width: composition.width, height: composition.height, qcFrames,
  source: '《淀边儿看雄安》第8期 2026-10-31（人民日报/人民雄安网/中国雄安官网事实）',
}, null, 2));
console.log(`Rendered out/kanxiongan8.mp4 (${(mp4.size / 1048576).toFixed(1)} MB); ${qcFrames.length} QC stills.`);
