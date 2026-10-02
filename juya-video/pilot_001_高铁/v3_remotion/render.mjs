// v3 渲染管线：改自 livecanvas/assets/remotion/render.mjs
// 输出 1080×1920 30fps 1877 帧（62.57s）H.264 + 配音，另抽 10 帧 QC 静帧
import fs from 'node:fs/promises';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {selectComposition, renderMedia, renderStill} from '@remotion/renderer';

const out = path.resolve('out');
await fs.mkdir(out, {recursive: true});
const serveUrl = await bundle({entryPoint: path.resolve('src/index.tsx')});
const browserExecutable = process.env.LIVECANVAS_BROWSER || process.env.LIVECHART_BROWSER || undefined;
const composition = await selectComposition({serveUrl, id: 'XiongShangV3', browserExecutable});
const common = {composition, serveUrl, browserExecutable};

// QC 抽帧：词级绑点验证（词前 0.3~0.5s 元素应缺席 / 词后 0.5~1.2s 应在场）+ 各卡代表时刻
// 绑点来自 gen_vo.py 的 word_cues.json：四十六列19.02 菏泽东25.04 七小时二十三分35.42 第三条46.31
const qcSecs = [4, 12.5, 18.6, 19.9, 21.5, 23.0, 24.6, 25.9, 35.0, 36.5, 45.9, 47.5, 59.5];
const qcFrames = qcSecs.map(s => Math.round(s * composition.fps));

await renderMedia({...common, codec: 'h264', pixelFormat: 'yuv420p', crf: 16, concurrency: 3, outputLocation: path.join(out, 'v3.mp4')});
for (const frame of qcFrames) await renderStill({...common, frame, imageFormat: 'png', output: path.join(out, `qc-${String(frame).padStart(4, '0')}.png`)});

const mp4 = await fs.stat(path.join(out, 'v3.mp4'));
if (mp4.size === 0) throw new Error('Empty render: v3.mp4');
await fs.writeFile(path.join(out, 'render.json'), JSON.stringify({
  fps: composition.fps, durationInFrames: composition.durationInFrames,
  width: composition.width, height: composition.height,
  qcFrames, source: 'livecanvas 方法论 + Remotion 4.0.530',
  facts: '人民雄安网 2026-09-28 报道（同 v2，未改动）',
}, null, 2));
console.log(`Rendered ${out}/v3.mp4 (${(mp4.size / 1048576).toFixed(1)} MB); ${qcFrames.length} QC stills.`);
