import fs from 'node:fs/promises';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {selectComposition, renderMedia, renderStill} from '@remotion/renderer';

const out = path.resolve('out');
await fs.mkdir(out, {recursive: true});

const serveUrl = await bundle({entryPoint: path.resolve('src/index.tsx')});
const browserExecutable = process.env.LIVECANVAS_BROWSER || process.env.LIVECHART_BROWSER || undefined;
const composition = await selectComposition({serveUrl, id: 'XiongXinTest', browserExecutable});
const common = {composition, serveUrl, browserExecutable};

const mp4Path = path.join(out, 'xiongxin_liantiao.mp4');
await renderMedia({
  ...common,
  codec: 'h264',
  pixelFormat: 'yuv420p',
  crf: 18,
  concurrency: 3,
  outputLocation: mp4Path,
});

const qcPoints = [
  ['qc-01-hook.png', 1.8],
  ['qc-02-launch.png', 8.0],
  ['qc-03-88days.png', 14.5],
  ['qc-04-route.png', 22.0],
  ['qc-05-stations.png', 33.5],
];
for (const [name, sec] of qcPoints) {
  const frame = Math.min(composition.durationInFrames - 1, Math.round(Number(sec) * composition.fps));
  await renderStill({...common, frame, imageFormat: 'png', output: path.join(out, name)});
}

const st = await fs.stat(mp4Path);
if (st.size === 0) throw new Error('Empty render');
console.log(
  `Rendered out/xiongxin_liantiao.mp4 (${(st.size / 1048576).toFixed(2)} MB, ${(
    composition.durationInFrames / composition.fps
  ).toFixed(2)}s); ${qcPoints.length} QC stills.`
);
