// pilot_002 看雄安⑤ 渲染管线（复用 pilot_001 v3 结构）
// 输出 out/kanxiongan5.mp4 + 绑点验证静帧；QC 时间取「词前 0.4s / 词后 0.8s」成对
import fs from 'node:fs/promises';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {selectComposition, renderMedia, renderStill} from '@remotion/renderer';

const out = path.resolve('out');
await fs.mkdir(out, {recursive: true});
const serveUrl = await bundle({entryPoint: path.resolve('src/index.tsx')});
const browserExecutable = process.env.LIVECANVAS_BROWSER || process.env.LIVECHART_BROWSER || undefined;
const composition = await selectComposition({serveUrl, id: 'KanXiongAn5', browserExecutable});
const common = {composition, serveUrl, browserExecutable};

// 绑点（word_cues.json）：5552=13.38 46列=20.59 41分=23.54 十七孔桥=43.90 日游=50.73 第六险=61.61 费率=64.79 50元=75.94 七成=80.90 小程序=87.69
const qcSecs = [
  3.1, 3.9,        // 片头「三件实事」词前/词后
  13.0, 13.9,      // 552 词前/词后
  23.1, 24.0,      // 四十一分钟 词前/词后
  43.4, 44.4,      // 十七孔桥 词前/词后
  50.3, 51.3,      // 日游 词前/词后
  61.1, 62.2,      // 第六险 词前/词后
  75.4, 76.6,      // 五十元 词前/词后
  80.4, 81.6,      // 七成 词前/词后
  96.0,            // 片尾声明
];
const qcFrames = qcSecs.map(s => Math.round(s * composition.fps));

await renderMedia({...common, codec: 'h264', pixelFormat: 'yuv420p', crf: 16, concurrency: 3, outputLocation: path.join(out, 'kanxiongan5.mp4')});
for (const frame of qcFrames) await renderStill({...common, frame, imageFormat: 'png', output: path.join(out, `qc-${String(frame).padStart(4, '0')}.png`)});

const mp4 = await fs.stat(path.join(out, 'kanxiongan5.mp4'));
if (mp4.size === 0) throw new Error('Empty render');
await fs.writeFile(path.join(out, 'render.json'), JSON.stringify({
  fps: composition.fps, durationInFrames: composition.durationInFrames,
  width: composition.width, height: composition.height, qcFrames,
  source: '《淀边儿看雄安》第5期 2026-10-01（人民雄安网转载事实）',
}, null, 2));
console.log(`Rendered out/kanxiongan5.mp4 (${(mp4.size / 1048576).toFixed(1)} MB); ${qcFrames.length} QC stills.`);
