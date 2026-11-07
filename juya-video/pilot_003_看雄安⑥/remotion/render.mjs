// pilot_003 看雄安⑥ 渲染管线（复用 pilot_002 结构）
// 输出 out/kanxiongan6.mp4 + 绑点验证静帧；QC 时间取「词前 0.4s / 词后 0.8s」成对
import fs from 'node:fs/promises';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {selectComposition, renderMedia, renderStill} from '@remotion/renderer';

const out = path.resolve('out');
await fs.mkdir(out, {recursive: true});
const serveUrl = await bundle({entryPoint: path.resolve('src/index.tsx')});
const browserExecutable = process.env.LIVECANVAS_BROWSER || process.env.LIVECHART_BROWSER || undefined;
const composition = await selectComposition({serveUrl, id: 'KanXiongAn6', browserExecutable});
const common = {composition, serveUrl, browserExecutable};

// 绑点（word_cues.json）：年底=4.28 义学街=8.29 官方给出=13.85 正学街=15.88 九河大街=18.43
// 白洋淀=27.11 二百九十六种=42.08 四十三座=44.37 八百五十=54.80 一百万人次=63.18 关注=71.12 下期见=72.60
const qcSecs = [
  3.9, 5.1,        // 断交/到年底 词前/词后
  7.9, 9.1,        // 义学街 警示条
  13.45, 14.65,    // 官方给出 地图卡
  15.5, 16.7,      // 正学街
  18.0, 19.2,      // 九河大街
  26.7, 27.9,      // 白洋淀 卫星图
  41.7, 42.9,      // 二百九十六种
  44.0, 45.2,      // 四十三座
  54.4, 55.6,      // 八百五十
  62.8, 64.0,      // 一百万人次
  70.7, 71.9,      // 关注
  74.8,            // 片尾声明
];
const qcFrames = qcSecs.map(s => Math.round(s * composition.fps));

await renderMedia({...common, codec: 'h264', pixelFormat: 'yuv420p', crf: 16, concurrency: 3, outputLocation: path.join(out, 'kanxiongan6.mp4')});
for (const frame of qcFrames) await renderStill({...common, frame, imageFormat: 'png', output: path.join(out, `qc-${String(frame).padStart(4, '0')}.png`)});

const mp4 = await fs.stat(path.join(out, 'kanxiongan6.mp4'));
if (mp4.size === 0) throw new Error('Empty render');
await fs.writeFile(path.join(out, 'render.json'), JSON.stringify({
  fps: composition.fps, durationInFrames: composition.durationInFrames,
  width: composition.width, height: composition.height, qcFrames,
  source: '《淀边儿看雄安》第6期 2026-10-03（中国雄安官网/人民雄安网事实）',
}, null, 2));
console.log(`Rendered out/kanxiongan6.mp4 (${(mp4.size / 1048576).toFixed(1)} MB); ${qcFrames.length} QC stills.`);
