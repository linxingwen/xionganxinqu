// pilot_001 v3 · Remotion 版（livecanvas 方法论迁移）
// 时间轴/事实/地图几何全部复用 v2（溯源自人民雄安网 2026-09-28 报道）。
// 动效纪律（源自 livecanvas/references/design.md，Emil Kowalski animate 原则）：
//  - 入场 Easing.bezier(0.23,1,0.32,1)；移动 Easing.bezier(0.77,0,0.175,1)；标注错开 30–80ms
//  - 数据进度不加弹簧过冲（计数器、条形、线路生长均为单调缓动）；spring 只用于装饰（图章/胶囊）
//  - 全部动画由 useCurrentFrame() 驱动，无 CSS animation、无墙钟，逐帧确定性
import React from 'react';
import {AbsoluteFill, Audio, Composition, Easing, Sequence, interpolate, registerRoot, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
// 词级时间轴（pilot 根目录 gen_vo.py 生成）：句子边界与元素绑点都来自它，改稿后重跑即自动同步
import wordCues from './word_cues.json';

// ---------- 常量：尺寸 / 时间轴（秒，句子时间来自 word_cues.json，与配音逐句对齐） ----------
const W = 1080, H = 1920, FPS = 30;
const SENT = (wordCues as {sentences: {i: number; text: string; a: number; b: number}[]}).sentences;
const WORDS = (wordCues as {words: {text: string; t: number; d: number; sent: number}[]}).words;
const LINES = [
  ['九月二十八号，京港高铁雄安至商丘段正式开通，', '雄安向南的高铁通道打通了。'],
  ['这条线北起雄安站，正线全长五百五十二公里，', '设计时速三百五十公里，全线设十六座车站。'],
  ['开通初期，每天最高开行四十六列动车组。'],
  ['从雄安出发，到衡水南最快四十一分钟，', '到菏泽东一小时五十九分，', '到商丘两小时二十七分。'],
  ['经雄商段等线路，还首次开行了', '直达上海虹桥的高铁，最快七小时二十三分。'],
  ['京港高铁是国家八纵八横高铁网的一纵，雄商段', '填补了京广、京沪之间的路网空缺，北京南下，', '有了第三条高铁通道。'],
  ['往后，雄忻高铁、津潍高铁预计二〇二七年', '建成通车，石雄城际预计二〇二八年开通。'],
  ['以上信息来自人民雄安网九月二十八日报道，', '淀边儿生活整理，以官方发布为准。'],
];
const CUES: {a: number; b: number; lines: string[]}[] = SENT.map((s, i) => ({a: s.a, b: s.b, lines: LINES[i]}));
const SCENE_END = SENT.map((s, i) => (i === 7 ? s.b + 2.2 : s.b)); // 每卡结束=对应句结束；片尾句后多留 2.2s
const DUR = SCENE_END[7] * FPS;

// 词级绑点：句内拼接定位（TTS 分词会跨词切名，如「到衡/水南」），词内线性插值到字
const wordAt = (phrase: string, si: number): number => {
  const ws = WORDS.filter(w => w.sent === si);
  const joined = ws.map(w => w.text).join('');
  const k = joined.indexOf(phrase);
  if (k < 0) throw new Error('cue 未命中: 句' + si + ' ' + phrase);
  let acc = 0;
  for (const w of ws) {
    const len = w.text.length;
    if (acc <= k && k < acc + len) return w.t + w.d * ((k - acc) / len);
    acc += len;
  }
  throw new Error('cue 定位失败: ' + phrase);
};

// ---------- 缓动 / 工具 ----------
const easeIn = Easing.bezier(0.23, 1, 0.32, 1);   // 入场
const easeMove = Easing.bezier(0.77, 0, 0.175, 1); // 移动/运镜
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const seg = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], clamp);
const segE = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], {...clamp, easing: easeIn});
const segM = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], {...clamp, easing: easeMove});
const counter = (t: number, a: number, b: number, target: number) => Math.round(target * segE(t, a, b));

// ---------- 地图数据（与 v2 相同：示意非比例投影） ----------
const mkProj = (yBase: number, k: number) => (lon: number, lat: number): [number, number] =>
  [Math.round(540 + (lon - 115.4) * 160), Math.round(yBase + (40.35 - lat) * k)];
const P2 = mkProj(500, 143); // 卡2
const P6 = mkProj(300, 150); // 卡6
const STATIONS: [string, number, number, boolean][] = [
  ['雄安', 115.86, 38.95, true], ['任丘西', 116.10, 38.68, false], ['肃宁河间', 116.08, 38.42, false],
  ['深州东', 115.60, 38.00, false], ['衡水南', 115.70, 37.72, true], ['枣强南', 115.72, 37.50, false],
  ['清河西', 115.90, 37.06, false], ['临清东', 115.70, 36.85, false], ['聊城西', 115.98, 36.45, false],
  ['阳谷东', 115.79, 36.20, false], ['台前东', 115.87, 35.99, false], ['梁山', 116.09, 35.80, false],
  ['郓城', 115.90, 35.58, false], ['菏泽东', 115.58, 35.24, true], ['曹县西', 115.73, 34.92, false], ['商丘', 115.65, 34.44, true],
];
const route2 = STATIONS.map(s => P2(s[1], s[2]));
const route6 = STATIONS.map(s => P6(s[1], s[2]));
const cum = [0];
for (let i = 1; i < route2.length; i++) cum.push(cum[i - 1] + Math.hypot(route2[i][0] - route2[i - 1][0], route2[i][1] - route2[i - 1][1]));
const FR = cum.map(c => c / cum[cum.length - 1]);
const pointAt = (rt: [number, number][], p: number): [number, number] => {
  const q = Math.min(Math.max(p, 0), 1) * (rt.length - 1);
  const i = Math.min(Math.floor(q), rt.length - 2), f = q - i;
  return [rt[i][0] + (rt[i + 1][0] - rt[i][0]) * f, rt[i][1] + (rt[i + 1][1] - rt[i][1]) * f];
};
const CTX6 = {beijing: P6(116.40, 39.90), shijiazhuang: P6(114.51, 38.05), zhengzhou: P6(113.65, 34.75), jinan: P6(117.00, 36.65), xuzhou: P6(117.18, 34.26)};
const CTX2 = {beijing: P2(116.40, 39.90), shijiazhuang: P2(114.51, 38.05), zhengzhou: P2(113.65, 34.75), jinan: P2(117.00, 36.65), xuzhou: P2(117.18, 34.26)};

// ---------- 品牌公共层 ----------
const FONT = '"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';
const BG = 'linear-gradient(175deg,#0d3a6e 0%,#135c9c 42%,#1e78bd 72%,#3f97d6 100%)'; // 天蓝试验：原暖琥珀为 'linear-gradient(175deg,#4f2e0d 0%,#7c4c13 42%,#a9641c 72%,#c67d24 100%)'
const card: React.CSSProperties = {background: 'rgba(255,255,255,.10)', border: '2px solid rgba(255,255,255,.22)', borderRadius: 28};

const Brand: React.FC<{t: number}> = ({t}) => (
  <div style={{position: 'absolute', top: 110, left: 0, right: 0, textAlign: 'center', fontSize: 34, fontWeight: 700, letterSpacing: 14, color: 'rgba(255,255,255,.92)', opacity: 0.92 * seg(t, 0.1, 0.7)}}>淀 边 儿 生 活</div>
);
const Footer: React.FC<{t: number}> = ({t}) => (
  <div style={{position: 'absolute', bottom: 80, left: 0, right: 0, textAlign: 'center', fontSize: 26, letterSpacing: 3, color: 'rgba(255,255,255,.85)', opacity: 0.85 * seg(t, 0.2, 0.8)}}>淀边儿生活整理 · 以官方发布为准</div>
);
const Pill: React.FC<{children: React.ReactNode; p: number; dy?: number}> = ({children, p, dy = 30}) => (
  <span style={{display: 'inline-block', border: '3px solid rgba(255,255,255,.85)', borderRadius: 999, padding: '14px 44px', fontSize: 40, fontWeight: 700, letterSpacing: 6, opacity: p, transform: `translateY(${(1 - p) * dy}px)`}}>{children}</span>
);

// 顶部全片进度条（媒体感细节，帧驱动）
const Progress: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 7, background: 'rgba(255,255,255,.25)'}}>
      <div style={{height: '100%', width: `${(f / DUR) * 100}%`, background: '#a8d8ff', opacity: 0.95}}/>
    </div>
  );
};

// 字幕（React 渲染替代 v2 的 ffmpeg 烧录；安全区 y>1500，内容区 ≤1350）
const Subtitle: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const cue = CUES.find(c => t >= c.a - 0.05 && t < c.b + 0.1);
  if (!cue) return null;
  const inP = segE(t, cue.a - 0.05, cue.a + 0.25);
  const outP = 1 - seg(t, cue.b - 0.15, cue.b + 0.1);
  const op = Math.min(inP, outP);
  return (
    <div style={{position: 'absolute', left: 60, right: 60, bottom: 150, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, opacity: op, transform: `translateY(${(1 - op) * 14}px)`}}>
      {cue.lines.map((ln, i) => (
        <div key={i} style={{fontSize: 42, fontWeight: 700, lineHeight: 1.35, color: '#fff', textShadow: '0 2px 10px rgba(60,32,6,.95), 0 0 2px rgba(60,32,6,.9)', textAlign: 'center'}}>{ln}</div>
      ))}
    </div>
  );
};

// 场景窗：0.4s 交叉淡化 + 轻微缩放接力
const SceneWindow: React.FC<{i: number; children: (t: number) => React.ReactNode}> = ({i, children}) => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const start = i === 0 ? 0 : CUES[i].a;
  const end = SCENE_END[i];
  const X = 0.4;
  if (t < start - X || t >= end + (i === 7 ? 0 : X)) return null;
  const fadeIn = i === 0 ? 1 : segE(t, start - X, start);
  const fadeOut = i === 7 ? 1 : 1 - seg(t, end, end + X);
  const op = Math.min(fadeIn, fadeOut);
  const sc = 0.985 + 0.015 * segE(t, start - X, start + 0.6);
  return <>
    <AbsoluteFill
      style={{
        opacity: op,
        transform: `scale(${sc})`
      }}
      durationInFrames={1755}
    >
      {children(t - start)}
    </AbsoluteFill>
    <AbsoluteFill
      style={{
        opacity: op,
        transform: `scale(${sc})`
      }}
      from={1755}
      trimBefore={1755}
    >
      {children(t - start)}
    </AbsoluteFill>
  </>;
};

// ---------- 卡1 片头（0–7.69s） ----------
const Scene1: React.FC<{t: number}> = ({t}) => {
  const {fps} = useVideoConfig();
  const pillSpring = spring({frame: t * fps, fps, config: {damping: 14, stiffness: 120}, durationInFrames: 25});
  const glow = 0.5 + 0.5 * Math.sin(t * 1.1); // 装饰呼吸，帧驱动
  return (
    <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 52}}>
      <div style={{position: 'absolute', width: 900, height: 900, borderRadius: '50%', background: `radial-gradient(circle, rgba(168,216,255,${0.10 + 0.05 * glow}) 0%, rgba(168,216,255,0) 62%)`, top: 380}}/>
      <div style={{transform: `scale(${0.9 + 0.1 * pillSpring})`, opacity: Math.min(1, pillSpring * 1.6)}}><Pill p={1} dy={0}>京港高铁雄商段</Pill></div>
      <div style={{fontSize: 190, fontWeight: 900, lineHeight: 1.05, letterSpacing: 6, opacity: segE(t, 0.8, 2.0), transform: `translateY(${(1 - segE(t, 0.8, 2.0)) * 60}px) scale(${0.94 + 0.06 * segE(t, 0.8, 2.4)})`}}>高铁南下</div>
      <div style={{width: 560, borderTop: '2px solid rgba(255,255,255,.4)', transform: `scaleX(${segE(t, 1.6, 2.6)})`, opacity: seg(t, 1.6, 2.6)}}/>
      <div style={{fontSize: 44, letterSpacing: 4, color: 'rgba(255,255,255,.88)', opacity: segE(t, 2.1, 2.9), transform: `translateY(${(1 - segE(t, 2.1, 2.9)) * 30}px)`}}>9月28日 正式开通运营</div>
      <div style={{fontSize: 32, color: 'rgba(255,255,255,.75)', opacity: segE(t, 2.6, 3.4), transform: `translateY(${(1 - segE(t, 2.6, 3.4)) * 24}px)`}}>60 秒看懂这条新线</div>
    </div>
  );
};

// ---------- 卡2 线路地图（7.69–15.79s）：相机运镜 · 镜头沿线飞行 ----------
// 虚拟画布 1080×1920 内作图，相机 = (中心点, 缩放)，把虚拟坐标映射到屏幕锚点 (540,780)
const Scene2: React.FC<{t: number}> = ({t}) => {
  const p = segE(t, 1.2, 4.2);                       // 线路生长（单调，不过冲）
  const tip = pointAt(route2, p);
  // 相机关键帧：全景 → 推近雄安 → 跟随线路南飞 → 拉回全景
  const sA = 0.94 + 0.06 * segM(t, 0, 0.7);
  const zoom = 1 + 0.55 * segM(t, 0.7, 1.3);         // → 1.55
  const trackCam = pointAt(route2, Math.max(0, p - 0.025));
  const cxZ = route2[0][0], cyZ = route2[0][1];
  const k1 = segM(t, 0.7, 1.3), k2 = segM(t, 1.3, 4.2), k3 = segM(t, 4.2, 5.0);
  const camX = interpolate(k2, [0, 1], [cxZ, trackCam[0]], clamp);
  const camY = interpolate(k2, [0, 1], [cyZ, trackCam[1]], clamp);
  const finalCx = interpolate(k2, [0, 1], [trackCam[0], 540], clamp);
  const finalCy = interpolate(k2, [0, 1], [trackCam[1], 780], clamp);
  let s = sA + (zoom - sA) * k1; let cx = 540 + (cxZ - 540) * k1, cy = 780 + (cyZ - 780) * k1;
  // 跟随段：中心=相机点，结尾向全景中心过渡
  if (k2 > 0) { s = zoom - 0.32 * k2 * k2; cx = camX; cy = camY; }
  if (k3 > 0) { const e = k3; s = (zoom - 0.32) + (1.0 - (zoom - 0.32)) * e; cx = finalCx + (cx - finalCx) * (1 - e); cy = finalCy + (cy - finalCy) * (1 - e); }
  const AX = 540, AY = 780;
  const tx = AX - cx * s, ty = AY - cy * s;
  const ctxLab = Math.max(0, Math.min(1, 1 - (s - 1) * 10)); // 推近时远景参照城市退场（最西的郑州放大后必然出画，需在出画前淡尽），拉回后重现
  const statsP = segE(t, 5.2, 6.1);
  return (
    <>
      <div style={{position: 'absolute', left: 0, right: 0, top: 150, textAlign: 'center', fontSize: 80, fontWeight: 900, letterSpacing: 4, opacity: segE(t, 0.2, 0.9) * (1 - seg(t, 0.7, 1.0)) * seg(t, 4.4, 4.9)}}>雄安 → 商丘</div>
      <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
        <defs><clipPath id="s2safe" clipPathUnits="userSpaceOnUse"><rect x={0} y={455} width={W} height={965}/></clipPath></defs>
        {/* 安全区裁剪：地图限制在 y 455–1420，运镜时不压顶部数据卡/底部字幕区 */}
        <g clipPath="url(#s2safe)">
        <g transform={`translate(${tx} ${ty}) scale(${s})`}>
          {[['gx1', CTX2.beijing, CTX2.shijiazhuang], ['gx2', CTX2.shijiazhuang, CTX2.zhengzhou], ['jh1', CTX2.beijing, CTX2.jinan], ['jh2', CTX2.jinan, CTX2.xuzhou]].map(([id, a, b], i) => {
            const [ax, ay] = a as [number, number], [bx, by] = b as [number, number];
            return <line key={id as string} x1={ax} y1={ay} x2={bx} y2={by} stroke="rgba(255,255,255,.28)" strokeWidth={4} strokeDasharray="2 14" opacity={seg(t, 0.3 + i * 0.08, 1.0 + i * 0.08)}/>;
          })}
          {([['北京', CTX2.beijing, -110, -16], ['石家庄', CTX2.shijiazhuang, -124, 8], ['郑州', CTX2.zhengzhou, -92, 30], ['济南', CTX2.jinan, 22, -14], ['徐州', CTX2.xuzhou, 22, -20]] as [string, [number, number], number, number][]).map(([n, [x, y], dx, dy]) => (
            <g key={n} opacity={seg(t, 0.4, 1.1) * ctxLab}>
              <circle cx={x} cy={y} r={8} fill="rgba(255,255,255,.5)"/>
              <text x={x + dx} y={y + dy} fontSize={28} fill="rgba(255,255,255,.65)">{n}</text>
            </g>
          ))}
          <polyline points={route2.map(q => q.join(',')).join(' ')} fill="none" stroke="rgba(0,0,0,.28)" strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" opacity={0.9 * seg(t, 0.5, 1.0)}/>
          <polyline points={route2.map(q => q.join(',')).join(' ')} fill="none" stroke="#a8d8ff" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={cum[cum.length - 1]} strokeDashoffset={cum[cum.length - 1] * (1 - p)}/>
          {STATIONS.map((st, i) => {
            const [x, y] = route2[i];
            const on = seg(p, FR[i] - 0.004, Math.min(FR[i] + 0.05, 1.0001));
            const major = st[3];
            let label = null;
            if (major) {
              const lp = seg(p, FR[i] - 0.004, Math.min(FR[i] + 0.06, 1.0001));
              const lx = i === 0 || i === 15 ? x - 22 : x + 22;
              const ly = i === 0 ? y - 30 : i === 15 ? y + 10 : y + 12;
              label = <text x={lx} y={ly} fontSize={34} fontWeight={900} fill="#fff" textAnchor={i === 0 || i === 15 ? 'end' : 'start'} opacity={lp}>{st[0]}</text>;
            }
            return <g key={i}><circle cx={x} cy={y} r={major ? 13 : 7} fill="#6fc4ff" stroke="#0e3358" strokeWidth={3} opacity={on}/>{label}</g>;
          })}
          {/* 列车光点：贴着线头飞行（装饰） */}
          <circle cx={tip[0]} cy={tip[1]} r={10} fill="#fff" opacity={0.9 * seg(t, 1.2, 1.5) * (1 - seg(t, 4.2, 4.5))} style={{filter: 'drop-shadow(0 0 6px rgba(255,255,255,.9))'}}/>
        </g>
        </g>
      </svg>
      <div style={{position: 'absolute', left: 90, right: 90, top: 270, ...card, padding: '22px 20px 24px', textAlign: 'center', opacity: statsP, transform: `translateY(${(1 - statsP) * 40}px)`}}>
        <div style={{fontSize: 26, letterSpacing: 3, color: 'rgba(255,255,255,.75)', marginBottom: 10}}>经沧州 · 衡水 · 邢台 · 聊城 · 濮阳 · 济宁 · 菏泽</div>
        <div style={{display: 'flex', justifyContent: 'space-around', whiteSpace: 'nowrap'}}>
          {[['552', '公里', '正线全长', 5.2], ['350', 'km/h', '设计时速', 5.35], ['16', '座', '沿线车站', 5.5]].map(([n, u, l, at]) => (
            <div key={l as string} style={{opacity: segE(t, at as number, (at as number) + 0.6)}}>
              <div style={{fontSize: 72, fontWeight: 900}}>{counter(t, at as number, (at as number) + 1.3, n as number)}<span style={{fontSize: 34}}>{u as string}</span></div>
              <div style={{fontSize: 28, letterSpacing: 3, color: 'rgba(255,255,255,.88)'}}>{l as string}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
};

// ---------- 卡3 运力（句2 时段）：46 列绑词「四十六列」 ----------
const Scene3: React.FC<{t: number}> = ({t}) => {
  const w = wordAt('四十六列', 2) - CUES[2].a; // 口播念到「四十六列」才开始亮数字
  const n = counter(t, w, w + 1.2, 46);
  const lit = Math.round(46 * seg(t, w, w + 1.2));
  return (
    <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 40}}>
      <div style={{opacity: segE(t, 0.2, 0.8), transform: `translateY(${(1 - segE(t, 0.2, 0.8)) * 30}px)`}}><Pill p={1} dy={0}>开通运营初期</Pill></div>
      <div style={{opacity: seg(t, w - 0.1, w + 0.2)}}>
        <span style={{fontSize: 300, fontWeight: 900, fontVariantNumeric: 'tabular-nums'}}>{n}</span>
        <span style={{fontSize: 120, fontWeight: 900}}>列</span>
      </div>
      {/* 列车方阵：与「开通运营初期」胶囊同步入场（错开50ms），点亮仍绑词「四十六列」 */}
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(16, 46px)', gap: 10, padding: '26px 34px', ...card, opacity: segE(t, 0.25, 0.85), transform: `translateY(${(1 - segE(t, 0.25, 0.85)) * 30}px)`}}>
        {Array.from({length: 46}, (_, i) => {
          const on = seg(t, (w - 0.1) + i * 0.028, (w + 0.35) + i * 0.028);
          return <div key={i} style={{width: 46, height: 20, borderRadius: 6, background: '#a8d8ff', opacity: 0.14 + 0.86 * on, transform: `scaleX(${0.4 + 0.6 * on})`}}/>;
        })}
      </div>
      <div style={{fontSize: 46, letterSpacing: 4, color: 'rgba(255,255,255,.88)', opacity: segE(t, w + 0.9, w + 1.5), transform: `translateY(${(1 - segE(t, w + 0.9, w + 1.5)) * 26}px)`}}>每日最高开行动车组列车</div>
    </div>
  );
};

// ---------- 卡4 时距（句3 时段）：双重绑词——站名随站名出，数值随数值词落 ----------
const ROWS4 = [['衡水南', 41], ['菏泽东', 119], ['商丘', 147]] as [string, number][];
const NUM4 = ['四十一分钟', '一小时五十九分', '两小时二十七分'];
const Scene4: React.FC<{t: number}> = ({t}) => {
  const AT4 = ROWS4.map(r => wordAt(r[0], 3) - CUES[3].a);              // 卡片入场=站名词
  const AN4 = NUM4.map(ph => wordAt(ph, 3) - CUES[3].a);               // 数值落锤=数值词
  return (
    <div style={{position: 'absolute', inset: 0}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 330, textAlign: 'center', fontSize: 72, fontWeight: 900, letterSpacing: 4, opacity: segE(t, 0.2, 0.9)}}>从雄安出发 · 最快可达</div>
      {ROWS4.map(([dest, mins], i) => {
        const at = AT4[i], atN = AN4[i];
        const p = segE(t, at, at + 0.8);
        const q = seg(t, atN + 0.1, atN + 1.0);
        const h = Math.floor(mins / 60), m = mins % 60;
        return (
          <div key={dest} style={{position: 'absolute', left: 110, top: 560 + i * 270, width: 860, ...card, padding: '30px 56px 34px', opacity: p, transform: `translateY(${(1 - p) * 140}px)`}}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <div style={{fontSize: 48, fontWeight: 700, letterSpacing: 3}}>{dest}</div>
              {/* 小时不滚动（个位数滚动只会闪0），分钟随数值词滚动 */}
              <div style={{fontSize: 88, fontWeight: 900, fontVariantNumeric: 'tabular-nums', opacity: segE(t, atN, atN + 0.25)}}>
                {h > 0 && <>{h}<span style={{fontSize: 50}}>小时</span></>}
                {counter(t, atN, atN + 0.8, m)}<span style={{fontSize: 50}}>分钟</span>
              </div>
            </div>
            {/* 相对时长条：三行同尺度，可比较（数据线性，不过冲） */}
            <div style={{marginTop: 18, height: 10, borderRadius: 5, background: 'rgba(255,255,255,.14)'}}>
              <div style={{height: '100%', width: `${(mins / 147) * 100 * q}%`, borderRadius: 5, background: '#a8d8ff'}}/>
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ---------- 卡5 远达（句4 时段）：虹桥站名/数字绑词 ----------
const Scene5: React.FC<{t: number}> = ({t}) => {
  const p = segE(t, 0.9, 2.6);
  const wSH = wordAt('上海虹桥', 4) - CUES[4].a;   // 念到「上海虹桥」亮站名
  const w7 = wordAt('七小时二十三分', 4) - CUES[4].a; // 念到「七小时二十三分」才开始滚数字
  const pulse = 0.5 + 0.5 * Math.sin((t - w7 - 0.25) * 4.2);
  return (
    <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 52}}>
      <div style={{opacity: segE(t, 0.2, 0.9), transform: `translateY(${(1 - segE(t, 0.2, 0.9)) * 30}px)`}}><Pill p={1} dy={0}>首次开行 · 经雄商段等线路</Pill></div>
      <svg width={900} height={150} viewBox="0 0 900 150">
        <line x1={60} y1={75} x2={60 + 730 * p} y2={75} stroke="#a8d8ff" strokeWidth={9} strokeLinecap="round"/>
        <polygon points={`840,75 790,50 790,100`} fill="#a8d8ff" opacity={seg(p, 0.96, 1)}/>
        <text x={60} y={34} fontSize={34} fontWeight={900} fill="#fff" textAnchor="middle" opacity={segE(t, 0.5, 1.0)}>雄安</text>
        <text x={840} y={34} fontSize={34} fontWeight={900} fill="#fff" textAnchor="middle" opacity={segE(t, wSH, wSH + 0.4)}>上海虹桥</text>
        {t > w7 + 0.25 && <circle cx={840} cy={75} r={12 + 10 * pulse} fill="none" stroke="#a8d8ff" strokeWidth={3} opacity={(1 - pulse) * 0.8}/>}
      </svg>
      {/* 数字块绑词「七小时二十三分」：出现即落锤；小时个位数不滚动（同 S4 规则），分钟滚 */}
      <div style={{fontVariantNumeric: 'tabular-nums', opacity: segE(t, w7, w7 + 0.25)}}>
        <span style={{fontSize: 165, fontWeight: 900}}>7</span>
        <span style={{fontSize: 88, fontWeight: 900}}>小时</span>
        <span style={{fontSize: 165, fontWeight: 900}}>{counter(t, w7, w7 + 0.8, 23)}</span>
        <span style={{fontSize: 88, fontWeight: 900}}>分</span>
      </div>
      <div style={{fontSize: 44, letterSpacing: 4, color: 'rgba(255,255,255,.88)', opacity: segE(t, w7 + 1.1, w7 + 1.7), transform: `translateY(${(1 - segE(t, w7 + 1.1, w7 + 1.7)) * 24}px)`}}>最快可达</div>
    </div>
  );
};

// ---------- 卡6 通道地图（35.56–46.10s）：三通道 + 相机缓推 ----------
const jg6 = [CTX6.beijing, route6[0], route6[15]];
const poly = (pts: [number, number][]) => pts.map(q => q.join(',')).join(' ');
const Scene6: React.FC<{t: number}> = ({t}) => {
  const p = segE(t, 1.6, 4.4);
  const tip = pointAt([jg6[1], jg6[2]], p);
  // 相机：先缓推看北京三线分岔（1→1.28），再跟线南移，末段拉回
  const k1 = segM(t, 0.2, 1.2), k2 = segM(t, 1.6, 4.4), k3 = segM(t, 4.4, 5.2);
  const bx = CTX6.beijing[0], by = CTX6.beijing[1];
  let s = 1 + 0.28 * k1 * (1 - k2);
  let cx = 540 + (bx - 540) * k1, cy = 640 + (by - 640) * k1;
  if (k2 > 0) { const e = k2; cx = cx + (tip[0] - cx) * e * 0.35; cy = cy + (tip[1] - cy) * e * 0.9; s = (1 + 0.28) - 0.28 * e; }
  cx = Math.min(660, Math.max(420, cx)); // 横向钳制：参照城市标签不出左右边缘
  if (k3 > 0) { s = 1; cx = 540 + (cx - 540) * (1 - k3); cy = 820 + (cy - 820) * (1 - k3); }
  const ctxLab = Math.max(0, Math.min(1, 1 - (s - 1) * 10)); // 推近时远景参照城市退场，拉回后重现（北京为推近焦点不淡出）
  const AX = 540, AY = 800;
  const wStamp = wordAt('第三条', 5) - CUES[5].a;     // 念到「第三条」才砸图章
  const wYz = wordAt('一纵', 5) - CUES[5].a;          // 念到「一纵」亮京港高铁标
  const stampP = spring({frame: Math.max(0, (t - wStamp) * 30), fps: 30, config: {damping: 11, stiffness: 160}, durationInFrames: 30});
  return (
    <>
      <div style={{position: 'absolute', left: 0, right: 0, top: 170, textAlign: 'center', fontSize: 62, fontWeight: 900, letterSpacing: 4, opacity: segE(t, 0.2, 0.9)}}>京广与京沪之间，补上了这一纵</div>
      <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
        <defs><clipPath id="s6safe" clipPathUnits="userSpaceOnUse"><rect x={0} y={290} width={W} height={1140}/></clipPath></defs>
        {/* 安全区裁剪：地图限制在 y 290–1430，运镜时标签不压字幕区 */}
        <g clipPath="url(#s6safe)">
        <g transform={`translate(${AX - cx * s} ${AY - cy * s}) scale(${s})`}>
          <polyline points={poly([CTX6.beijing, CTX6.shijiazhuang, CTX6.zhengzhou])} fill="none" stroke="rgba(255,255,255,.4)" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" opacity={seg(t, 0.4, 1.1)}/>
          <polyline points={poly([CTX6.beijing, CTX6.jinan, CTX6.xuzhou])} fill="none" stroke="rgba(255,255,255,.4)" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" opacity={seg(t, 0.65, 1.35)}/>
          <polyline points={poly(jg6)} fill="none" stroke="rgba(0,0,0,.25)" strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" opacity={0.85 * seg(t, 1.4, 1.8)}/>
          <polyline points={poly(jg6)} fill="none" stroke="#a8d8ff" strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={2000} strokeDashoffset={2000 * (1 - p)}/>
          {([['石家庄', CTX6.shijiazhuang, -124, 8], ['郑州', CTX6.zhengzhou, -92, 44], ['济南', CTX6.jinan, 22, -14], ['徐州', CTX6.xuzhou, 22, 40]] as [string, [number, number], number, number][]).map(([n, [x, y], dx, dy]) => (
            <g key={n} opacity={seg(t, 0.5, 1.2) * ctxLab}><circle cx={x} cy={y} r={8} fill="rgba(255,255,255,.5)"/><text x={x + dx} y={y + dy} fontSize={28} fill="rgba(255,255,255,.65)">{n}</text></g>
          ))}
          <g opacity={seg(t, 0.5, 1.2)}><circle cx={bx} cy={by} r={10} fill="rgba(255,255,255,.85)"/><text x={bx - 20} y={by - 24} fontSize={30} fill="rgba(255,255,255,.85)" textAnchor="end">北京</text></g>
          <g opacity={seg(p, 0.30, 0.38)}><circle cx={route6[0][0]} cy={route6[0][1]} r={11} fill="#6fc4ff"/><text x={route6[0][0] - 20} y={route6[0][1] - 26} fontSize={32} fontWeight={900} fill="#fff" textAnchor="end">雄安</text></g>
          <g opacity={seg(p, 0.95, 1)}><circle cx={route6[15][0]} cy={route6[15][1]} r={11} fill="#6fc4ff"/><text x={route6[15][0] + 26} y={route6[15][1] + 54} fontSize={32} fontWeight={900} fill="#fff">商丘</text></g>
          <text x={240} y={600} fontSize={34} fill="rgba(255,255,255,.75)" opacity={seg(t, 1.2, 1.8)}>京广通道</text>
          <text x={840} y={720} fontSize={34} fill="rgba(255,255,255,.75)" opacity={seg(t, 1.5, 2.1)}>京沪通道</text>
          <text x={640} y={1110} fontSize={36} fontWeight={900} fill="#a8d8ff" opacity={segE(t, wYz, wYz + 0.7)}>京港高铁</text>
        </g>
        </g>
      </svg>
      <div style={{position: 'absolute', left: 170, right: 170, top: 1270, ...card, padding: '28px 30px', textAlign: 'center', opacity: Math.min(1, stampP * 1.2), transform: `rotate(-2deg) scale(${0.9 + 0.1 * stampP})`}}>
        <span style={{fontSize: 96, fontWeight: 900}}>第3条</span>
        <div style={{fontSize: 42, fontWeight: 700, letterSpacing: 3}}>北京南下高铁通道</div>
      </div>
    </>
  );
};

// ---------- 卡7 展望（句6 时段）：行卡绑词「雄忻高铁/津潍高铁/石雄城际」 ----------
const ROWS7 = [['雄忻高铁', 2027], ['津潍高铁', 2027], ['石雄城际', 2028]] as [string, number][];
const Scene7: React.FC<{t: number}> = ({t}) => {
  const axisP = segE(t, 0.4, 1.6);
  const AT7 = ROWS7.map(r => wordAt(r[0], 6) - CUES[6].a); // 念到线路名才入场（用户认可的效果，机制化）
  return (
    <div style={{position: 'absolute', inset: 0}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: 380, textAlign: 'center', fontSize: 76, fontWeight: 900, letterSpacing: 4, opacity: segE(t, 0.2, 0.9)}}>往后 · 预计建成通车</div>
      {/* 年份轴：2026 → 2028 */}
      <div style={{position: 'absolute', left: 130, right: 130, top: 600}}>
        <div style={{position: 'absolute', left: 0, right: 0, top: 24, height: 4, borderRadius: 2, background: '#a8d8ff', transform: `scaleX(${axisP})`, opacity: 0.9}}/>
        {[2026, 2027, 2028].map((yr, i) => (
          <div key={yr} style={{position: 'absolute', left: `${i * 50}%`, top: 0, transform: 'translateX(-50%)', textAlign: 'center', opacity: segE(t, 0.5 + i * 0.25, 1.0 + i * 0.25)}}>
            <div style={{width: 14, height: 14, borderRadius: '50%', background: '#a8d8ff', margin: '9px auto 14px'}}/>
            <div style={{fontSize: 34, fontWeight: 700, color: 'rgba(255,255,255,.85)'}}>{yr}</div>
          </div>
        ))}
      </div>
      {ROWS7.map(([name, yr], i) => {
        const at = AT7[i];
        const p = segE(t, at, at + 0.8);
        return (
          <div key={name} style={{position: 'absolute', left: 110, top: 780 + i * 210, width: 860, ...card, padding: '30px 56px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: p, transform: `translateY(${(1 - p) * 120}px)`}}>
            <div style={{fontSize: 50, fontWeight: 700, letterSpacing: 3}}>{name}</div>
            <div style={{fontSize: 88, fontWeight: 900, fontVariantNumeric: 'tabular-nums'}}>{yr}<span style={{fontSize: 48}}>年</span></div>
          </div>
        );
      })}
    </div>
  );
};

// ---------- 卡8 片尾（54.74–62.57s） ----------
const Scene8: React.FC<{t: number}> = ({t}) => (
  <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 64, transform: `scale(${1 + 0.02 * seg(t, 0, 7.8)})`}}>
    <div style={{fontSize: 96, fontWeight: 900, letterSpacing: 16, opacity: segE(t, 0.1, 0.8)}}>淀边儿生活</div>
    <div style={{width: 560, borderTop: '2px solid rgba(255,255,255,.4)', transform: `scaleX(${segE(t, 0.4, 1.2)})`}}/>
    <div style={{...card, padding: '56px 64px', display: 'flex', flexDirection: 'column', gap: 36, opacity: segE(t, 0.7, 1.5), transform: `translateY(${(1 - segE(t, 0.7, 1.5)) * 40}px)`}}>
      {['资料来源：人民雄安网 2026年9月28日报道', '示意图非比例绘制 · 以官方发布为准', '淀边儿生活整理 · AI辅助制作'].map((s, i) => (
        <div key={i} style={{fontSize: 38, letterSpacing: 2, color: 'rgba(255,255,255,.88)', opacity: segE(t, 0.8 + i * 0.15, 1.4 + i * 0.15)}}>{s}</div>
      ))}
    </div>
    <div style={{fontSize: 32, letterSpacing: 3, color: 'rgba(255,255,255,.75)', opacity: segE(t, 1.6, 2.3)}}>雄安本地信息 · 持续更新</div>
  </div>
);

// ---------- 主合成 ----------
const Video: React.FC = () => {
  const scenes = [Scene1, Scene2, Scene3, Scene4, Scene5, Scene6, Scene7, Scene8];
  return (
    <AbsoluteFill style={{background: BG, color: '#fff', fontFamily: FONT}}>
      <Audio src={staticFile('vo.mp3')}/>
      <Brand t={0.3}/>
      <Footer t={0.3}/>
      {scenes.map((S, i) => (
        <SceneWindow key={i} i={i}>{t => <S t={Math.max(0, t)}/>}</SceneWindow>
      ))}
      <Progress/>
      <Subtitle/>
    </AbsoluteFill>
  );
};

registerRoot(() => (
  <Composition id="XiongShangV3" component={Video} width={W} height={H} fps={FPS} durationInFrames={Math.round(DUR)}/>
));
