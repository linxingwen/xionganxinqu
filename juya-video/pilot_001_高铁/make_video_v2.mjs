// v2 合成：场景1-7 用逐帧序列，场景8 静卡 zoompan；xfade 转场 + 烧 srt + 配音
// 用法: node make_video_v2.mjs   （依赖 frames_s1~7/、scenes_v2/scene8.png、vo.srt、vo.mp3）
import { execFileSync } from 'node:child_process';

const FPS = 30, D = 0.5, TOTAL = 62.56;
const segs = [7.69, 8.10, 4.00, 8.36, 7.41, 10.54, 8.64, 7.82]; // vo.srt 句段（末卡含 0.8s 尾）
const L = segs.map((s, i) => (i === segs.length - 1 ? s : s + D));      // 目标时长
const N = L.map(l => Math.round(l * FPS));                              // 实际帧数
const DUR = N.map(n => n / FPS);                                        // 实际时长

const args = [];
for (let i = 0; i < 7; i++) args.push('-framerate', String(FPS), '-i', `frames_s${i + 1}/f_%05d.png`);
args.push('-i', 'scenes_v2/scene8.png', '-i', 'vo.mp3');

const parts = [];
for (let i = 0; i < 7; i++) parts.push(`[${i}:v]setsar=1,format=yuv420p[v${i}]`);
parts.push(`[7:v]scale=1188:2112,zoompan=z='max(1.10-0.10*on/${N[7]},1.0)':x='iw/2-(iw/zoom)/2':y='ih/2-(ih/zoom)/2':d=${N[7]}:s=1080x1920:fps=${FPS},setsar=1,format=yuv420p[v7]`);

let off = DUR[0] - D;
for (let k = 1; k < 8; k++) {
  const inV = k === 1 ? 'v0' : `x${k - 1}`;
  parts.push(`[${inV}][v${k}]xfade=transition=fade:duration=${D}:offset=${off.toFixed(4)}[x${k}]`);
  off = off + DUR[k] - D;
}
const style = "FontName=Microsoft YaHei,Bold=1,FontSize=10,PrimaryColour=&H00FFFFFF,OutlineColour=&HA0000000,BorderStyle=1,Outline=1,Shadow=0,MarginV=28";
parts.push(`[x7]subtitles=vo.srt:force_style='${style}'[vout]`);

args.push(
  '-filter_complex', parts.join(';'),
  '-map', '[vout]', '-map', '8:a',
  '-af', 'apad',
  '-t', TOTAL.toFixed(2),
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', String(FPS),
  '-c:a', 'aac', '-b:a', '160k',
  '-movflags', '+faststart',
  '-y', 'output_v2.mp4'
);
console.log(`v2 合成：7 个动画场景 ${N.slice(0, 7).reduce((a, b) => a + b, 0)} 帧 + 末卡 zoompan，目标 ${TOTAL}s…`);
try {
  execFileSync('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
} catch (e) {
  console.error(String(e.stderr).split('\n').slice(-15).join('\n'));
  process.exit(1);
}
console.log('done: output_v2.mp4');
