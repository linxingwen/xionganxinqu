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

// QC 抽帧：各卡代表时刻（秒）+ 运镜中段（t≈10.5s 线路南飞中）；15.2s=数字滚完的收尾态，53.5s=三卡齐
const qcSecs = [4, 9.5, 10.8, 15.2, 17.5, 24, 32.5, 38.5, 43.2, 53.5, 59];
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
