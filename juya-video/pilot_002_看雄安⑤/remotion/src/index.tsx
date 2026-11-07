// pilot_002 看雄安⑤ · Remotion 版
// 内容源：《淀边儿看雄安》第5期（2026-10-01 发布，事实溯源自人民雄安网）
// 纪律：见《信息收集制作项目/短视频动画技术参考.md》§12 动效硬规则（七条）
//  - 无裸挂元素：每个元素有入场门，节拍前不可见
//  - 容器入场与内部动画两层分离；双重绑词（名称绑名称词、数值绑数值词）
//  - 个位数不滚动；词级同步（wordAt）；Studio 先验后渲
import React from 'react';
import {AbsoluteFill, Audio, Composition, Easing, interpolate, registerRoot, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import wordCues from './word_cues.json';

// ---------- 常量与词级时间轴 ----------
const W = 1080, H = 1920, FPS = 30;
// 横向安全区（2026-10-03）：抖音在 19.5:9~20:9 全面屏按高度铺满播放，左右各裁 97~108px
// （21:9 极端 128px）——信息元素一律收进左右 150px 安全边距，内容带宽 780。
// 竖向遮挡见《短视频动画技术参考.md》§12 补充二（顶220/底400）。
const SAFE_X = 150;
const SAFE_W = W - SAFE_X * 2;
const SENT = (wordCues as {sentences: {i: number; text: string; a: number; b: number}[]}).sentences;
const WORDS = (wordCues as {words: {text: string; t: number; d: number; sent: number}[]}).words;

// 场景 = 句子区间 [起句, 止句]（第6场到最后）
const SCENES: [number, number][] = [[0, 0], [1, 2], [3, 3], [4, 6], [7, 10], [11, 11]];
const S_START = SCENES.map(([a]) => SENT[a].a);
const S_END = SCENES.map(([, b]) => SENT[b].b);
const DUR = (S_END[S_END.length - 1] + 2.2) * FPS;

// 词级绑点：句内拼接定位（TTS 分词会跨词切名），词内线性插值到字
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

// 词级分句字幕数据：按标点把每句切成小段，段起止由词级时间轴对齐（说哪段亮哪段）
type Clause = {a: number; b: number; text: string};
const CLAUSES: Clause[] = SENT.flatMap((s2, si) => {
  const parts = s2.text.split(/(?<=[，。；！？、])/).map(x => x.trim()).filter(x => /[\w一-鿿]/.test(x));
  const segs: Clause[] = [];
  for (const part of parts) {
    const clean = part.replace(/[，。；！？、\s]/g, '');
    if (!clean) continue;
    segs.push({a: wordAt(clean, si), b: 0, text: part});
  }
  for (let i = 0; i < segs.length; i++) segs[i].b = i + 1 < segs.length ? segs[i + 1].a : s2.b;
  return segs;
});

// 场景内局部时间：全局词时 - 场景起点
const L = (phrase: string, si: number, scene: number) => wordAt(phrase, si) - S_START[scene];

// ---------- 缓动 / 工具 ----------
const easeIn = Easing.bezier(0.23, 1, 0.32, 1);
const easeMove = Easing.bezier(0.77, 0, 0.175, 1);
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const seg = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], clamp);
const segE = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], {...clamp, easing: easeIn});
const counter = (t: number, a: number, b: number, target: number) => Math.round(target * segE(t, a, b));

// ---------- 品牌公共层（沿用 pilot_001 视觉体系） ----------
const FONT = '"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';
const BG = 'linear-gradient(175deg,#4f2e0d 0%,#7c4c13 42%,#a9641c 72%,#c67d24 100%)';
const GOLD = '#ffd9a0';
const card: React.CSSProperties = {background: 'rgba(255,255,255,.10)', border: '2px solid rgba(255,255,255,.22)', borderRadius: 28};

const Brand: React.FC = () => <div style={{position: 'absolute', top: 270, left: 0, right: 0, textAlign: 'center', fontSize: 34, fontWeight: 700, letterSpacing: 14, color: 'rgba(255,255,255,.92)', opacity: 0.92 * seg(useCurrentFrame() / FPS, 0.1, 0.7)}}>淀 边 儿 生 活</div>;
const Footer: React.FC = () => <div style={{position: 'absolute', top: 322, left: 0, right: 0, textAlign: 'center', fontSize: 22, letterSpacing: 3, color: 'rgba(255,255,255,.75)', opacity: 0.75 * seg(useCurrentFrame() / FPS, 0.2, 0.8)}}>淀边儿生活整理 · 以官方发布为准</div>;
const Pill: React.FC<{children: React.ReactNode}> = ({children}) => <span style={{display: 'inline-block', border: '3px solid rgba(255,255,255,.85)', borderRadius: 999, padding: '12px 36px', fontSize: 38, fontWeight: 700, letterSpacing: 4}}>{children}</span>;

const Progress: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 7, background: 'rgba(255,255,255,.25)'}}>
      <div style={{height: '100%', width: `${(f / DUR) * 100}%`, background: GOLD, opacity: 0.95}}/>
    </div>
  );
};

const Subtitle: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const cl = CLAUSES.find(c => t >= c.a - 0.08 && t < c.b + 0.05);
  if (!cl) return null;
  const op = Math.min(segE(t, cl.a - 0.08, cl.a + 0.12), 1 - seg(t, cl.b - 0.06, cl.b + 0.04));
  const txt = cl.text;
  const lines = txt.length > 14 ? [txt.slice(0, Math.ceil(txt.length / 2)), txt.slice(Math.ceil(txt.length / 2))] : [txt];
  return (
    <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, bottom: 400, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, opacity: op, transform: `translateY(${(1 - op) * 10}px)`}}>
      {lines.map((ln, i) => (
        <div key={i} style={{fontSize: 44, fontWeight: 700, lineHeight: 1.3, color: '#fff', textShadow: '0 2px 10px rgba(60,32,6,.95), 0 0 2px rgba(60,32,6,.9)', textAlign: 'center'}}>{ln}</div>
      ))}
    </div>
  );
};

// 场景窗：按句子区间，0.4s 交叉淡化
const SceneWindow: React.FC<{i: number; children: (t: number) => React.ReactNode}> = ({i, children}) => {
  const t = useCurrentFrame() / FPS;
  const start = S_START[i], end = S_END[i];
  const X = 0.4, last = SCENES.length - 1;
  if (t < start - X || t >= end + (i === last ? 0 : X)) return null;
  const fadeIn = i === 0 ? 1 : segE(t, start - X, start);
  const fadeOut = i === last ? 1 : 1 - seg(t, end, end + X);
  const op = Math.min(fadeIn, fadeOut);
  const sc = 0.985 + 0.015 * segE(t, start - X, start + 0.6);
  return <AbsoluteFill style={{opacity: op, transform: `scale(${sc})`}} from={5}>{children(t - start)}</AbsoluteFill>;
};

const SceneTitle: React.FC<{t: number; at?: number; children: React.ReactNode}> = ({t, at = 0.2, children}) => (
  <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 390, textAlign: 'center', fontSize: 50, fontWeight: 900, letterSpacing: 2, lineHeight: 1.3, opacity: segE(t, at, at + 0.7), transform: `translateY(${(1 - segE(t, at, at + 0.7)) * 30}px)`}}>{children}</div>
);

// 官方原文截图卡（来源可信度 + 填充新闻开场段）：淡入→停留→淡出，接力给动画元素
const SourceCard: React.FC<{t: number; inAt: number; outAt: number; img: string; caption: string; top?: number}> = ({t, inAt, outAt, img, caption, top = 470}) => {
  const op = Math.min(segE(t, inAt, inAt + 0.5), 1 - seg(t, outAt, outAt + 0.4));
  if (op <= 0.001) return null;
  const sc = 0.96 + 0.04 * segE(t, inAt, inAt + 0.5);
  return (
    <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top, opacity: op, transform: `scale(${sc})`}}>
      <div style={{background: '#fff', borderRadius: 20, padding: 14, boxShadow: '0 18px 60px rgba(30,15,3,.55)'}}>
        <img src={staticFile(img)} style={{width: '100%', borderRadius: 12, display: 'block'}}/>
        <div style={{color: '#7c4c13', fontSize: 24, letterSpacing: 2, textAlign: 'center', padding: '12px 0 4px', fontWeight: 700}}>{caption}</div>
      </div>
    </div>
  );
};

// ---------- S1 片头（句0）：三件实事 ----------
const Scene1: React.FC<{t: number}> = ({t}) => {
  const {fps} = useVideoConfig();
  const pillSpring = spring({frame: t * fps, fps, config: {damping: 14, stiffness: 120}, durationInFrames: 25});
  const w3 = L('三件', 0, 0);
  const kw = ['高铁南下达', '游船进城淀', '长护险落地'];
  return (
    <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 44, paddingBottom: 260}}>
      <div style={{position: 'absolute', width: 900, height: 900, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,217,160,.14) 0%, rgba(255,217,160,0) 62%)', top: 300}}/>
      <div style={{transform: `scale(${0.9 + 0.1 * pillSpring})`, opacity: Math.min(1, pillSpring * 1.6)}}><Pill>淀边儿看雄安 · 第5期</Pill></div>
      <div style={{fontSize: 36, letterSpacing: 6, color: 'rgba(255,255,255,.8)', opacity: segE(t, 0.4, 1.1)}}>2026年10月1日 · 本地动态</div>
      <div style={{fontSize: 180, fontWeight: 900, letterSpacing: 10, opacity: segE(t, w3, w3 + 0.7), transform: `translateY(${(1 - segE(t, w3, w3 + 0.7)) * 60}px) scale(${0.94 + 0.06 * segE(t, w3, w3 + 1.1)})`}}>三件实事</div>
      <div style={{width: 560, borderTop: '2px solid rgba(255,255,255,.4)', transform: `scaleX(${segE(t, w3 + 0.5, w3 + 1.2)})`, opacity: seg(t, w3 + 0.5, w3 + 1.2)}}/>
      <div style={{display: 'flex', gap: 40}}>
        {kw.map((k, i) => (
          <div key={k} style={{fontSize: 38, color: 'rgba(255,255,255,.88)', letterSpacing: 3, opacity: segE(t, w3 + 0.6 + i * 0.18, w3 + 1.2 + i * 0.18), transform: `translateY(${(1 - segE(t, w3 + 0.6 + i * 0.18, w3 + 1.2 + i * 0.18)) * 24}px)`}}>{k}</div>
        ))}
      </div>
    </div>
  );
};

// ---------- S2 高铁数据（句1-2）：552/350/16/46 四宫格 ----------
const STATS2: [string, string, number, string, string][] = [
  // [显示数字, 单位, 目标值数, 说明, 绑词（句2）]
  ['552', '公里', 552, '正线全长', '五百五十二'],
  ['350', 'km/h', 350, '设计时速', '三百五十'],
  ['16', '座', 16, '沿线车站 · 10座新建', '十六座'],
  ['46', '列', 46, '每日最高（初期）', '四十六列'],
];
const Scene2: React.FC<{t: number}> = ({t}) => {
  const wTitle = L('雄安', 1, 1);  // 标题随「雄安向南」念出（payoff 词，不早泄）
  const wSkel = L('打通', 1, 1) + 0.5; // 四宫格骨架在句1收尾时成组登场（标签先行，杜绝空屏）
  return (
    <>
      <div style={{position: 'absolute', left: 0, right: 0, top: 360, textAlign: 'center', opacity: segE(t, 0.3, 1.0)}}>
        <Pill>京港高铁雄商段 · 9月28日开通</Pill>
      </div>
      <SourceCard t={t} inAt={0.8} outAt={wTitle - 0.6} img="src_gaotie.png" caption="人民雄安网 9月28日报道 · rmxiongan.com"/>
      <div style={{position: 'absolute', left: 0, right: 0, top: 560, textAlign: 'center', fontSize: 76, fontWeight: 900, letterSpacing: 4, opacity: segE(t, wTitle, wTitle + 0.7), transform: `translateY(${(1 - segE(t, wTitle, wTitle + 0.7)) * 30}px)`}}>雄安向南 · 通道打通</div>
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 730, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28}}>
        {STATS2.map(([, unit, target, label, phrase], i) => {
          const atSkel = wSkel + i * 0.08;   // 骨架：整组入场（标签+占位）
          const atVal = L(phrase, 2, 1);     // 数值：各自随词落（双重绑词纪律不动）
          const p = segE(t, atSkel, atSkel + 0.6);
          const vp = segE(t, atVal, atVal + 0.3);
          return (
            <div key={label} style={{...card, padding: '30px 20px 26px', textAlign: 'center', opacity: p, transform: `translateY(${(1 - p) * 50}px)`}}>
              <div style={{fontSize: 96, fontWeight: 900, fontVariantNumeric: 'tabular-nums', lineHeight: 1.05}}>
                {vp <= 0
                  ? <span style={{opacity: 0.22, fontWeight: 400}}>—</span>
                  : <>{counter(t, atVal, atVal + 0.9, target)}<span style={{fontSize: 40}}>{unit}</span></>}
              </div>
              <div style={{fontSize: 28, letterSpacing: 2, color: 'rgba(255,255,255,.88)', marginTop: 8}}>{label}</div>
            </div>
          );
        })}
      </div>
    </>
  );
};

// ---------- S3 高铁时距（句3）：4 行卡，双重绑词 ----------
const ROWS3: [string, number, string][] = [
  ['衡水南', 41, '四十一分钟'],
  ['菏泽东', 119, '一小时五十九分'],
  ['商丘', 147, '两小时二十七分'],
  ['上海虹桥', 443, '七小时二十三分'],
];
const Scene3: React.FC<{t: number}> = ({t}) => (
  <>
    <SceneTitle t={t}>从雄安出发 · 最快可达</SceneTitle>
    {ROWS3.map(([dest, mins, phrase], i) => {
      const at = L(dest, 3, 2);      // 卡片入场=站名词
      const atN = L(phrase, 3, 2);   // 数值落锤=数值词
      const p = segE(t, at, at + 0.7);
      const h = Math.floor(mins / 60), m = mins % 60;
      const barP = seg(t, atN + 0.1, atN + 1.0);
      return (
        <div key={dest} style={{position: 'absolute', left: SAFE_X, top: 480 + i * 195, width: SAFE_W, ...card, padding: '22px 40px 24px', opacity: p, transform: `translateY(${(1 - p) * 110}px)`}}>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <div style={{fontSize: 44, fontWeight: 700, letterSpacing: 3}}>{dest}</div>
            <div style={{fontSize: 68, fontWeight: 900, fontVariantNumeric: 'tabular-nums', opacity: segE(t, atN, atN + 0.25)}}>
              {h > 0 && <>{h}<span style={{fontSize: 38}}>小时</span></>}
              {counter(t, atN, atN + 0.8, m)}<span style={{fontSize: 38}}>分钟</span>
            </div>
          </div>
          <div style={{marginTop: 10, height: 9, borderRadius: 5, background: 'rgba(255,255,255,.14)'}}>
            <div style={{height: '100%', width: `${(mins / 443) * 100 * barP}%`, borderRadius: 5, background: GOLD}}/>
          </div>
        </div>
      );
    })}
  </>
);

// ---------- S4 水上游线（句4-6）：航线节点 + 班次 + 购票 ----------
const NODES4: [string, number, number, string][] = [
  // [名称, x, y（svg 内坐标）, 绑词句]
  ['城苑轩码头', 150, 200, '城苑轩码头'],
  ['中央绿谷', 330, 110, '中央绿谷'],
  ['十七孔桥', 510, 200, '十七孔桥'],
  ['春芳园', 690, 110, '春芳园'],
  ['南河枢纽', 830, 200, '南河枢纽'],
  ['燕南堤', 950, 110, '燕南堤'],
];
// 小船沿节点折线插值（贴合线路，不再用正弦近似导致漂移）
const BOAT_PTS = NODES4.map(([, x, y]) => [x, y] as [number, number]);
const boatXY = (p: number): [number, number] => {
  const cuml = [0];
  let tot = 0;
  for (let i = 0; i < BOAT_PTS.length - 1; i++) { tot += Math.hypot(BOAT_PTS[i + 1][0] - BOAT_PTS[i][0], BOAT_PTS[i + 1][1] - BOAT_PTS[i][1]); cuml.push(tot); }
  const rem = Math.max(0, Math.min(1, p)) * tot;
  for (let i = 0; i < cuml.length - 1; i++) if (rem <= cuml[i + 1]) {
    const f = (rem - cuml[i]) / (cuml[i + 1] - cuml[i]);
    return [BOAT_PTS[i][0] + (BOAT_PTS[i + 1][0] - BOAT_PTS[i][0]) * f, BOAT_PTS[i][1] + (BOAT_PTS[i + 1][1] - BOAT_PTS[i][1]) * f];
  }
  return BOAT_PTS[BOAT_PTS.length - 1];
};
const Scene4: React.FC<{t: number}> = ({t}) => {
  const wMid = L('贯通', 4, 3);    // 大标题随「贯通城区与淀区」念出
  const wLine = L('城苑轩码头', 5, 3); // 航线随后续句「城苑轩码头」出现
  const boatP = segE(t, L('登船', 5, 3), L('南河枢纽', 5, 3) + 0.8); // 小船随句5航程
  const [bx0, by0] = boatXY(boatP);
  const bx = bx0, by = by0 - 10 + Math.sin(t * 5) * 5; // 贴线 + 轻微浮沉
  return (
    <>
      <div style={{position: 'absolute', left: 0, right: 0, top: 360, textAlign: 'center', opacity: segE(t, 0.3, 1.0)}}>
        <Pill>城淀水上游线 · 9月30日启航</Pill>
      </div>
      <SourceCard t={t} inAt={0.6} outAt={wMid - 0.4} img="src_youxian.png" caption="人民雄安网 9月30日报道 · rmxiongan.com"/>
      <div style={{position: 'absolute', left: 0, right: 0, top: 500, textAlign: 'center', fontSize: 64, fontWeight: 900, letterSpacing: 4, opacity: segE(t, wMid, wMid + 0.7)}}>首条贯通城区与淀区</div>
      {/* 航线 SVG：viewBox 收到 [80,1000] 再映射进 780 安全区宽（节点坐标/小船逻辑不动，等比缩放 0.85） */}
      <svg width={SAFE_W} height={340} viewBox="80 0 920 340" style={{position: 'absolute', left: SAFE_X, top: 640}}>
        {/* 航线骨架：随句5「城苑轩码头」出现（先有路，再有站） */}
        <path d="M150,200 C210,170 270,140 330,110 C390,80 450,170 510,200 C570,230 630,140 690,110 C750,80 780,170 830,200 C880,230 900,140 950,110" fill="none" stroke="rgba(255,217,160,.5)" strokeWidth={8} strokeLinecap="round" strokeDasharray="1 22" opacity={segE(t, wLine - 0.4, wLine + 0.3)}/>
        {NODES4.map(([name, x, y, phrase]) => {
          const at = L(phrase, 5, 3);
          const on = segE(t, at, at + 0.5);
          return (
            <g key={name} opacity={on}>
              <circle cx={x} cy={y} r={13} fill={GOLD} stroke="#5c3410" strokeWidth={4}/>
              <text x={x} y={y - 34} fontSize={34} fontWeight={700} fill="#fff" textAnchor="middle" style={{textShadow: '0 2px 8px rgba(60,32,6,.9)'}}>{name}</text>
            </g>
          );
        })}
        {boatP > 0 && boatP < 1 && <g opacity={segE(t, L('登船', 5, 3), L('登船', 5, 3) + 0.4)}><circle cx={bx} cy={by} r={16} fill="#fff" style={{filter: 'drop-shadow(0 0 8px rgba(255,255,255,.9))'}}/></g>}
      </svg>
      {/* 班次卡：日游/夜游绑词（上移出底部遮挡区） */}
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 990, display: 'flex', gap: 30}}>
        {([['日游', '9:00 · 11:00 · 14:00 · 16:00'], ['夜游', '19:30']] as [string, string][]).map(([k, v]) => {
          const at = L(k, 6, 3);
          const p = segE(t, at, at + 0.6);
          return (
            <div key={k} style={{flex: 1, ...card, padding: '26px 34px', textAlign: 'center', opacity: p, transform: `translateY(${(1 - p) * 24}px)`}}>
              <div style={{fontSize: 42, fontWeight: 900, color: GOLD, letterSpacing: 4}}>{k} {v === '19:30' ? '一班' : '四班'}</div>
              <div style={{fontSize: 32, color: 'rgba(255,255,255,.88)', marginTop: 8, fontVariantNumeric: 'tabular-nums'}}>{v}</div>
            </div>
          );
        })}
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 1230, textAlign: 'center', fontSize: 38, color: 'rgba(255,255,255,.9)', letterSpacing: 3, opacity: segE(t, L('微信小程序', 6, 3), L('微信小程序', 6, 3) + 0.6)}}>购票：微信搜索「雄安见」小程序</div>
    </>
  );
};

// ---------- S5 长护险（句7-10）：第六险 + 缴费 + 待遇 + 报销/申请 ----------
const Scene5: React.FC<{t: number}> = ({t}) => {
  const w6 = L('第六险', 7, 4);
  const wEmp = L('在职职工', 8, 4);   // 缴费卡骨架随句8开通词
  const wFee = L('百分之零点三', 8, 4);
  const wHalf = L('各承担一半', 8, 4);
  const wSevere = L('重度', 9, 4);    // 待遇卡骨架随句9首词（标签先行，值随词）
  const w24 = L('二十四', 9, 4);
  const w50 = L('五十元', 9, 4);
  const w40 = L('四十', 9, 4);
  const w70 = L('七成', 10, 4);
  const wApply = L('小程序', 10, 4);
  return (
    <>
      <SceneTitle t={t}>长期护理保险 · 10月1日起实施</SceneTitle>
      <SourceCard t={t} inAt={0.6} outAt={w6 - 0.9} top={508} img="src_changhuxian.png" caption="人民雄安网 9月30日报道 · rmxiongan.com"/>
      <div style={{position: 'absolute', left: 0, right: 0, top: 540, textAlign: 'center', opacity: segE(t, w6 - 0.3, w6 + 0.4), transform: `scale(${0.8 + 0.2 * segE(t, w6 - 0.3, w6 + 0.4)})`}}>
        <span style={{display: 'inline-block', background: GOLD, color: '#4f2e0d', borderRadius: 999, padding: '16px 52px', fontSize: 52, fontWeight: 900, letterSpacing: 6}}>社保第六险</span>
      </div>
      {/* 缴费卡：骨架随句8「在职职工」，数值随「百分之零点三」 */}
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 650, ...card, padding: '26px 40px', opacity: segE(t, wEmp, wEmp + 0.6), transform: `translateY(${(1 - segE(t, wEmp, wEmp + 0.6)) * 50}px)`}}>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <div style={{fontSize: 44, fontWeight: 700, letterSpacing: 3}}>在职职工费率</div>
          <div style={{fontSize: 76, fontWeight: 900, fontVariantNumeric: 'tabular-nums', lineHeight: 1.25, opacity: segE(t, wFee, wFee + 0.3)}}>0.3<span style={{fontSize: 44}}>%</span></div>
        </div>
        <div style={{fontSize: 32, color: 'rgba(255,255,255,.85)', marginTop: 10, opacity: segE(t, wHalf, wHalf + 0.5)}}>单位、个人各 0.15% · 实发工资不变</div>
      </div>
      {/* 待遇卡：骨架（两行标签）随句9「重度失能」，数值各自随词 */}
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 890, ...card, padding: '20px 40px', opacity: segE(t, wSevere, wSevere + 0.5), transform: `translateY(${(1 - segE(t, wSevere, wSevere + 0.5)) * 50}px)`}}>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <div style={{fontSize: 42, fontWeight: 700}}>居家护理 <span style={{fontSize: 30, color: 'rgba(255,255,255,.75)'}}>每月最高</span></div>
          <div style={{fontSize: 62, fontWeight: 900, fontVariantNumeric: 'tabular-nums', lineHeight: 1.25, opacity: segE(t, w24, w24 + 0.3)}}>24–36<span style={{fontSize: 38}}>小时</span></div>
        </div>
        <div style={{fontSize: 32, color: 'rgba(255,255,255,.85)', marginTop: 6, opacity: segE(t, w50, w50 + 0.5)}}>基金支付 <b>50元/小时</b></div>
        <div style={{borderTop: '2px solid rgba(255,255,255,.16)', margin: '10px 0'}}/>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <div style={{fontSize: 42, fontWeight: 700}}>机构护理</div>
          <div style={{fontSize: 62, fontWeight: 900, fontVariantNumeric: 'tabular-nums', lineHeight: 1.25, opacity: segE(t, w40, w40 + 0.25)}}>40–60<span style={{fontSize: 38}}>元/天</span></div>
        </div>
      </div>
      {/* 报销 + 申请 */}
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 1185, display: 'flex', gap: 30}}>
        <div style={{flex: 1, ...card, padding: '28px 26px', textAlign: 'center', opacity: segE(t, w70, w70 + 0.5), transform: `translateY(${(1 - segE(t, w70, w70 + 0.5)) * 40}px)`}}>
          <div style={{fontSize: 62, fontWeight: 900}}>{counter(t, w70, w70 + 0.8, 70)}<span style={{fontSize: 40}}>%</span></div>
          <div style={{fontSize: 29, color: 'rgba(255,255,255,.85)', marginTop: 6, whiteSpace: 'nowrap'}}>职工报销 · 居家+5%</div>
        </div>
        <div style={{flex: 1, ...card, padding: '28px 26px', textAlign: 'center', opacity: segE(t, wApply, wApply + 0.5), transform: `translateY(${(1 - segE(t, wApply, wApply + 0.5)) * 40}px)`}}>
          <div style={{fontSize: 40, fontWeight: 900, letterSpacing: 2}}>河北智慧医保</div>
          <div style={{fontSize: 29, color: 'rgba(255,255,255,.85)', marginTop: 8, whiteSpace: 'nowrap'}}>失能6个月以上可申请</div>
        </div>
      </div>
    </>
  );
};

// ---------- S6 片尾（句11）：三件实事收束 + 声明 ----------
const Scene6: React.FC<{t: number}> = ({t}) => (
  <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 56, transform: `scale(${1 + 0.02 * seg(t, 0, 9)})`}}>
    <div style={{fontSize: 92, fontWeight: 900, letterSpacing: 14, opacity: segE(t, 0.1, 0.8)}}>淀边儿生活</div>
    <div style={{fontSize: 48, letterSpacing: 6, color: 'rgba(255,255,255,.9)', opacity: segE(t, 0.5, 1.2)}}>高铁往南 · 船进淀里 · 照护落地</div>
    <div style={{width: 560, borderTop: '2px solid rgba(255,255,255,.4)', transform: `scaleX(${segE(t, 0.8, 1.6)})`}}/>
    <div style={{...card, maxWidth: SAFE_W, padding: '40px 44px', display: 'flex', flexDirection: 'column', gap: 28, opacity: segE(t, 1.2, 2.0)}}>
      {['资料来源：人民雄安网 9月28日–10月1日报道', '本期：《淀边儿看雄安》第5期摘要', '示意图非比例绘制 · 以官方发布为准', '淀边儿生活整理 · AI辅助制作'].map((s, i) => (
        <div key={i} style={{fontSize: 31, letterSpacing: 2, lineHeight: 1.45, color: 'rgba(255,255,255,.88)', opacity: segE(t, 1.3 + i * 0.15, 1.9 + i * 0.15)}}>{s}</div>
      ))}
    </div>
  </div>
);

// ---------- 主合成 ----------
const Video: React.FC = () => {
  const scenes = [Scene1, Scene2, Scene3, Scene4, Scene5, Scene6];
  return (
    <AbsoluteFill style={{background: BG, color: '#fff', fontFamily: FONT}}>
      <Audio src={staticFile('vo.mp3')}/>
      <Brand/>
      <Footer/>
      {scenes.map((S, i) => (
        <SceneWindow key={i} i={i}>{t => <S t={Math.max(0, t)}/>}</SceneWindow>
      ))}
      <Progress/>
      <Subtitle/>
    </AbsoluteFill>
  );
};

registerRoot(() => (
  <Composition id="KanXiongAn5" component={Video} width={W} height={H} fps={FPS} durationInFrames={Math.round(DUR)}/>
));
