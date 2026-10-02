// 合成试水片：静态卡 zoompan 推拉 → xfade 转场 → 烧 srt 字幕 → 叠配音
// 用法: node make_video.mjs   （在 pilot_001_高铁 目录下运行，依赖 scenes/sceneN.png、vo.srt、vo.mp3）
import { execFileSync } from 'node:child_process';

const FPS = 30;
const D = 0.5; // 转场时长
// 每卡时长 = srt 句段时长 + 0.5（转场补偿）；末卡不补偿 → 总长 = Σ句段 = 音频+0.8s 尾
const segs = [7.69, 8.10, 4.00, 8.36, 7.41, 10.54, 8.64, 7.82]; // 来自 vo.srt（cue 起止）
const TOTAL = segs.reduce((a, b) => a + b, 0); // 62.56

const L = segs.map((s, i) => (i === segs.length - 1 ? s : s + D));
const args = [];
for (let i = 0; i < L.length; i++) args.push('-i', `scenes/scene${i + 1}.png`);
args.push('-i', 'vo.mp3');

const frames = L.map(l => Math.round(l * FPS));
const parts = [];
for (let i = 0; i < L.length; i++) {
  const n = frames[i];
  // 奇偶卡交替：放大 / 缩小，居中推拉；首卡淡入，末卡淡出
  const z = i % 2 === 0
    ? `'min(1+0.10*on/${n},1.10)'`
    : `'max(1.10-0.10*on/${n},1.0)'`;
  let chain = `[${i}:v]scale=1188:2112,zoompan=z=${z}:x='iw/2-(iw/zoom)/2':y='ih/2-(ih/zoom)/2':d=${n}:s=1080x1920:fps=${FPS},setsar=1`;
  if (i === 0) chain += `,fade=t=in:st=0:d=0.4`;
  if (i === L.length - 1) chain += `,fade=t=out:st=${(L[i] - 0.6).toFixed(2)}:d=0.6`;
  chain += `[v${i}]`;
  parts.push(chain);
}
// xfade 链：offset_k = Σ_{i≤k} L_i - k*D
let running = L[0];
for (let k = 1; k < L.length; k++) {
  const off = (running - D).toFixed(2);
  const inV = k === 1 ? `v0` : `x${k - 1}`;
  parts.push(`[${inV}][v${k}]xfade=transition=fade:duration=${D}:offset=${off}[x${k}]`);
  running = running + L[k] - D;
}
const style = "FontName=Microsoft YaHei,Bold=1,FontSize=10,PrimaryColour=&H00FFFFFF,OutlineColour=&HA0000000,BorderStyle=1,Outline=1,Shadow=0,MarginV=28";
parts.push(`[x${L.length - 1}]subtitles=vo.srt:force_style='${style}'[vout]`);

args.push(
  '-filter_complex', parts.join(';'),
  '-map', '[vout]', '-map', '8:a',
  '-af', 'apad',
  '-t', TOTAL.toFixed(2),
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', String(FPS),
  '-c:a', 'aac', '-b:a', '160k',
  '-movflags', '+faststart',
  '-y', 'output.mp4'
);
console.log('ffmpeg 时长目标 ' + TOTAL.toFixed(2) + 's，开始合成…');
try {
  execFileSync('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
} catch (e) {
  console.error(String(e.stderr).split('\n').slice(-15).join('\n'));
  process.exit(1);
}
console.log('done: output.mp4');
