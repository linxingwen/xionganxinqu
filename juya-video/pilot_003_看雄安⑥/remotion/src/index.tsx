// pilot_003 看雄安⑥ · Remotion 版（首期执行 §14 文案改稿规范：钩子开场 + CTA 收尾）
// 内容源：《淀边儿看雄安》第6期（2026-10-03 编发，转述中国雄安官网/人民雄安网）
// 版式：安全区 SAFE_X=150（全面屏左右裁切避让，2026-10-03 规则）；配色沿用棕橙定稿色板
// 新能力：已有图片展示——官方通告附图（绕行地图）+ 卫星影像直接入片（卫星图 Ken Burns 缓推）
import React from 'react';
import {AbsoluteFill, Audio, Composition, Easing, interpolate, registerRoot, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import wordCues from './word_cues.json';

// ---------- 常量与词级时间轴 ----------
const W = 1080, H = 1920, FPS = 30;
// 横向安全区：抖音全面屏按高度铺满播放，左右各裁 97~128px —— 信息元素收进左右 150px
const SAFE_X = 150;
const SAFE_W = W - SAFE_X * 2;
const SENT = (wordCues as {sentences: {i: number; text: string; a: number; b: number}[]}).sentences;
const WORDS = (wordCues as {words: {text: string; t: number; d: number; sent: number}[]}).words;

// 场景 = 句子区间 [起句, 止句]
const SCENES: [number, number][] = [[0, 0], [1, 3], [4, 7], [8, 9], [10, 10]];
const S_START = SCENES.map(([a]) => SENT[a].a);
const S_END = SCENES.map(([, b]) => SENT[b].b);
const DUR = (S_END[S_END.length - 1] + 2.4) * FPS;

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

type Clause = {a: number; b: number; text: string};
const CLAUSES: Clause[] = SENT.flatMap((s2, si) => {
  const parts = s2.text.split(/(?<=[，。；！？、：])/).map(x => x.trim()).filter(x => /[\w一-鿿]/.test(x));
  const segs: Clause[] = [];
  for (const part of parts) {
    const clean = part.replace(/[，。；！？、：\s]/g, '');
    if (!clean) continue;
    segs.push({a: wordAt(clean, si), b: 0, text: part});
  }
  for (let i = 0; i < segs.length; i++) segs[i].b = i + 1 < segs.length ? segs[i + 1].a : s2.b;
  return segs;
});

const L = (phrase: string, si: number, scene: number) => wordAt(phrase, si) - S_START[scene];

// ---------- 缓动 / 工具 ----------
const easeIn = Easing.bezier(0.23, 1, 0.32, 1);
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const seg = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], clamp);
const segE = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], {...clamp, easing: easeIn});
const counter = (t: number, a: number, b: number, target: number) => Math.round(target * segE(t, a, b));

// ---------- 品牌公共层（棕橙定稿色板） ----------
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

const SceneWindow: React.FC<{i: number; children: (t: number) => React.ReactNode}> = ({i, children}) => {
  const t = useCurrentFrame() / FPS;
  const start = S_START[i], end = S_END[i];
  const X = 0.4, last = SCENES.length - 1;
  if (t < start - X || t >= end + (i === last ? 0 : X)) return null;
  const fadeIn = i === 0 ? 1 : segE(t, start - X, start);
  const fadeOut = i === last ? 1 : 1 - seg(t, end, end + X);
  const op = Math.min(fadeIn, fadeOut);
  const sc = 0.985 + 0.015 * segE(t, start - X, start + 0.6);
  return <AbsoluteFill style={{opacity: op, transform: `scale(${sc})`}}>{children(t - start)}</AbsoluteFill>;
};

const SceneTitle: React.FC<{t: number; at?: number; children: React.ReactNode}> = ({t, at = 0.3, children}) => (
  <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 390, textAlign: 'center', fontSize: 50, fontWeight: 900, letterSpacing: 2, lineHeight: 1.3, opacity: segE(t, at, at + 0.7), transform: `translateY(${(1 - segE(t, at, at + 0.7)) * 30}px)`}}>{children}</div>
);

// 已有图片展示卡（官方附图/卫星影像）：白框 + 图 + 来源行；ken=缓推秒数（画面持续变化，防空白违规）
const PhotoCard: React.FC<{t: number; at: number; img: string; source: string; top: number; height: number; ken?: [number, number]}> = ({t, at, img, source, top, height, ken}) => {
  const p = segE(t, at, at + 0.6);
  if (p <= 0.001) return null;
  const zoom = ken ? interpolate(t, [at + 0.4, ken[0]], [1.0, ken[1]], clamp) : 1;
  return (
    <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top, opacity: p, transform: `translateY(${(1 - p) * 46}px)`}}>
      <div style={{background: '#fff', borderRadius: 20, padding: 12, boxShadow: '0 18px 60px rgba(30,15,3,.55)'}}>
        <div style={{borderRadius: 12, overflow: 'hidden', height}}>
          <img src={staticFile(img)} style={{width: '100%', height: '100%', objectFit: 'cover', display: 'block', transform: `scale(${zoom})`}}/>
        </div>
        <div style={{color: '#7c4c13', fontSize: 23, letterSpacing: 2, textAlign: 'center', padding: '10px 0 2px', fontWeight: 700}}>{source}</div>
      </div>
    </div>
  );
};

// ---------- SC0 开场钩子（句0）：钩子两段式揭晓 ----------
const Scene0: React.FC<{t: number}> = ({t}) => {
  const {fps} = useVideoConfig();
  const pillSpring = spring({frame: t * fps, fps, config: {damping: 14, stiffness: 120}, durationInFrames: 25});
  const wRoad = L('融智路', 0, 0);   // 2.6s 路名先行
  const wCut = L('断交', 0, 0);      // 3.83s
  const wYear = L('年底', 0, 0);     // 4.28s 补全
  return (
    <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 40, paddingBottom: 220}}>
      <div style={{position: 'absolute', width: 900, height: 900, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,217,160,.14) 0%, rgba(255,217,160,0) 62%)', top: 300}}/>
      <div style={{transform: `scale(${0.9 + 0.1 * pillSpring})`, opacity: Math.min(1, pillSpring * 1.6)}}><Pill>淀边儿看雄安 · 第6期</Pill></div>
      <div style={{fontSize: 34, letterSpacing: 5, color: 'rgba(255,255,255,.8)', opacity: segE(t, 0.4, 1.0)}}>2026年10月3日 · 本地动态</div>
      <div style={{fontSize: 62, fontWeight: 900, letterSpacing: 4, opacity: segE(t, wRoad, wRoad + 0.5), transform: `translateY(${(1 - segE(t, wRoad, wRoad + 0.5)) * 30}px)`}}>融 智 路</div>
      <div style={{fontSize: 150, fontWeight: 900, lineHeight: 1.12, textAlign: 'center'}}>
        <span style={{opacity: segE(t, wCut, wCut + 0.45), display: 'inline-block', transform: `translateY(${(1 - segE(t, wCut, wCut + 0.45)) * 44}px)`}}>断交</span>
        <span style={{opacity: segE(t, wYear, wYear + 0.45), display: 'inline-block', transform: `translateY(${(1 - segE(t, wYear, wYear + 0.45)) * 44}px)`}}>到年底</span>
      </div>
      <div style={{fontSize: 32, color: 'rgba(255,255,255,.85)', letterSpacing: 3, opacity: segE(t, wYear + 0.6, wYear + 1.2)}}>开车的朋友，这段路先记下</div>
    </div>
  );
};

// ---------- SC1 断交 + 绕行（句1-3）：官方地图图片展示 ----------
const Scene1: React.FC<{t: number}> = ({t}) => {
  const wDate = L('九月三十号', 1, 1);   // 0.10
  const wRoad = L('义学街', 1, 1);       // 2.72 警示条
  const wBan = L('全幅断交', 1, 1);      // 4.52 禁行行
  const wMap = L('官方给出', 2, 1);      // 8.28 地图卡
  const pulse = 1 + 0.12 * Math.sin(t * 4.5); // 禁行叉持续脉动（防静态）
  const nodes = ['正学街', '文德路', '九河大街'] as const;
  return (
    <>
      <div style={{position: 'absolute', left: 0, right: 0, top: 360, textAlign: 'center', opacity: segE(t, 0.1, 0.7)}}>
        <Pill>融智路断交 · 出行提醒</Pill>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 480, textAlign: 'center', opacity: segE(t, wDate, wDate + 0.45)}}>
        <span style={{display: 'inline-block', background: GOLD, color: '#4f2e0d', borderRadius: 999, padding: '11px 38px', fontSize: 40, fontWeight: 900, letterSpacing: 3}}>9月30日 — 12月31日</span>
      </div>
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 580}}>
        <div style={{background: 'repeating-linear-gradient(45deg,rgba(180,35,24,.30),rgba(180,35,24,.30) 16px,rgba(180,35,24,.18) 16px,rgba(180,35,24,.18) 32px)', border: '2px solid rgba(217,138,128,.85)', borderRadius: 14, padding: '16px 26px', opacity: segE(t, wRoad, wRoad + 0.5), transform: `translateY(${(1 - segE(t, wRoad, wRoad + 0.5)) * 30}px)`}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
            <span style={{display: 'inline-block', width: 50, height: 50, borderRadius: '50%', border: '3px solid #ffb3a6', color: '#ffd9d0', fontSize: 32, fontWeight: 900, textAlign: 'center', lineHeight: '46px', transform: `scale(${pulse})`}}>✕</span>
            <span style={{fontSize: 36, fontWeight: 900, letterSpacing: 2}}>融智路 · 义学街至九河大街段</span>
          </div>
          <div style={{fontSize: 26, color: 'rgba(255,217,208,.92)', fontWeight: 700, marginTop: 6, opacity: segE(t, wBan, wBan + 0.45)}}>全幅断交施工 · 禁止一切车辆、行人通行</div>
        </div>
      </div>
      <PhotoCard t={t} at={wMap} img="src_romap.png" source="绕行示意图 · 中国雄安官网9月22日通告附图" top={710} height={430} ken={[20, 1.05]}/>
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 1270, display: 'flex', alignItems: 'center', gap: 14}}>
        {nodes.map((n, i) => {
          const at = L(n, 2, 1);
          const p = segE(t, at, at + 0.45);
          return (
            <React.Fragment key={n}>
              {i > 0 && <div style={{fontSize: 34, fontWeight: 900, color: GOLD, opacity: p}}>→</div>}
              <div style={{flex: 1, ...card, textAlign: 'center', padding: '16px 4px', opacity: p, transform: `translateY(${(1 - p) * 30}px)`}}>
                <div style={{fontSize: 38, fontWeight: 900, letterSpacing: 2}}>{n}</div>
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </>
  );
};

// ---------- SC2 白洋淀候鸟（句4-7）：模拟监测画面（青头潜鸭资料图+AI识别）+ 数字 ----------
const Scene2: React.FC<{t: number}> = ({t}) => {
  const wCard = L('大批候鸟', 4, 2);     // 1.2 监测卡入场
  const wDuck = L('青头潜鸭', 5, 2);     // 9.29 AI识别框锁定
  const wChip = wDuck + 0.9;             // chip 稍随其后
  const wNew = L('二百九十六种', 6, 2);  // 15.56 296卡
  const wTow = L('四十三座', 7, 2);      // 17.85 43卡
  const recBlink = 0.5 + 0.5 * Math.sin(t * 5);   // REC 红点闪烁
  const zoom = interpolate(t, [wCard + 0.4, 21], [1.0, 1.10], clamp); // 照片缓推
  return (
    <>
      <div style={{position: 'absolute', left: 0, right: 0, top: 360, textAlign: 'center', opacity: segE(t, 0.3, 1.0)}}>
        <Pill>白洋淀 · 候鸟迁徙季</Pill>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 480, textAlign: 'center', opacity: segE(t, wChip, wChip + 0.5)}}>
        <span style={{display: 'inline-block', background: GOLD, color: '#4f2e0d', borderRadius: 999, padding: '10px 36px', fontSize: 38, fontWeight: 900, letterSpacing: 3}}>采蒲台村附近 · 近百只青头潜鸭</span>
      </div>
      {/* 模拟监测画面：青头潜鸭资料图 + 监测UI（数字瞭望塔/24小时值守的可视化） */}
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 590, opacity: segE(t, wCard, wCard + 0.6), transform: `translateY(${(1 - segE(t, wCard, wCard + 0.6)) * 46}px)`}}>
        <div style={{background: '#fff', borderRadius: 20, padding: 12, boxShadow: '0 18px 60px rgba(30,15,3,.55)'}}>
          <div style={{position: 'relative', borderRadius: 12, overflow: 'hidden', height: 500, background: '#0b1f18'}}>
            <img src={staticFile('duck_b.jpg')} style={{width: '100%', height: '100%', objectFit: 'cover', display: 'block', transform: `scale(${zoom})`}}/>
            <div style={{position: 'absolute', top: 14, left: 14, display: 'flex', alignItems: 'center', gap: 10}}>
              <span style={{width: 14, height: 14, borderRadius: '50%', background: '#ff4d3d', display: 'inline-block', opacity: recBlink}}/>
              <span style={{fontSize: 24, fontWeight: 900, color: '#fff', letterSpacing: 2, textShadow: '0 1px 6px rgba(0,0,0,.8)'}}>REC</span>
              <span style={{fontSize: 20, color: 'rgba(255,255,255,.85)', letterSpacing: 1}}>雄安新区 · 鸟类监测中心</span>
            </div>
            <div style={{position: 'absolute', top: 14, right: 14, background: 'rgba(0,0,0,.55)', borderRadius: 8, padding: '4px 12px'}}>
              <span style={{fontSize: 18, color: 'rgba(255,255,255,.75)', letterSpacing: 1}}>模拟监测画面</span>
            </div>
            <div style={{position: 'absolute', left: '38%', top: '16%', width: '48%', height: '52%', border: `3px solid ${GOLD}`, borderRadius: 12, opacity: segE(t, wDuck, wDuck + 0.4), boxShadow: '0 0 0 10000px rgba(6,20,15,.18)'}}>
              <div style={{position: 'absolute', left: -3, top: -46, background: GOLD, color: '#4f2e0d', fontSize: 24, fontWeight: 900, borderRadius: 8, padding: '5px 14px', letterSpacing: 2}}>AI识别：青头潜鸭 ✓</div>
            </div>
          </div>
          <div style={{color: '#7c4c13', fontSize: 23, letterSpacing: 2, textAlign: 'center', padding: '10px 0 2px', fontWeight: 700}}>青头潜鸭（资料图 · 图源：鸟网）｜ 数字瞭望塔 24小时 AI 值守</div>
        </div>
      </div>
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 1180, display: 'flex', gap: 28}}>
        <div style={{flex: 1.2, ...card, textAlign: 'center', padding: '26px 16px', opacity: segE(t, wNew, wNew + 0.5), transform: `translateY(${(1 - segE(t, wNew, wNew + 0.5)) * 40}px)`}}>
          <div style={{fontSize: 66, fontWeight: 900, fontVariantNumeric: 'tabular-nums', lineHeight: 1.1}}>
            206 → {counter(t, wNew, wNew + 0.9, 296)}
            <span style={{fontSize: 34}}> 种</span>
          </div>
          <div style={{fontSize: 27, color: 'rgba(255,255,255,.88)', marginTop: 8}}>野生鸟类 · 设立前→今</div>
        </div>
        <div style={{flex: 1, ...card, textAlign: 'center', padding: '26px 16px', opacity: segE(t, wTow, wTow + 0.5), transform: `translateY(${(1 - segE(t, wTow, wTow + 0.5)) * 40}px)`}}>
          <div style={{fontSize: 66, fontWeight: 900, fontVariantNumeric: 'tabular-nums', lineHeight: 1.1}}>
            {counter(t, wTow, wTow + 0.8, 43)}
            <span style={{fontSize: 34}}> 座</span>
          </div>
          <div style={{fontSize: 27, color: 'rgba(255,255,255,.88)', marginTop: 8}}>数字瞭望塔 · 24小时</div>
        </div>
      </div>
    </>
  );
};

// ---------- SC3 围棋 + 邻里（句8-9）：卡片分步入场 ----------
const Scene3: React.FC<{t: number}> = ({t}) => {
  const wFirst = L('第一届', 8, 3);      // 1.15 围棋卡骨架
  const wOpen = L('开打', 8, 3);         // 3.72 日期行
  const wGo = L('八百五十', 8, 3);       // 4.50 数字
  const wKids = L('小棋手', 8, 3);       // 5.32 明细行
  const wCen = L('易安邻里中心', 9, 3);  // 8.47 邻里卡骨架
  const wFlo = L('二至四层', 9, 3);      // 9.71 日期行
  const wMil = L('一百万人次', 9, 3);    // 12.88 数字
  return (
    <>
      <SceneTitle t={t}>假期收尾 · 两个去处</SceneTitle>
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 560, ...card, padding: '30px 40px', opacity: segE(t, wFirst, wFirst + 0.5), transform: `translateY(${(1 - segE(t, wFirst, wFirst + 0.5)) * 40}px)`}}>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <div>
            <div style={{fontSize: 40, fontWeight: 900, letterSpacing: 2}}>第一届“雄安杯”</div>
            <div style={{fontSize: 28, color: 'rgba(255,255,255,.85)', marginTop: 8, opacity: segE(t, wOpen, wOpen + 0.4)}}>青少年围棋公开赛 · 10月1日至4日</div>
          </div>
          <div style={{fontSize: 78, fontWeight: 900, fontVariantNumeric: 'tabular-nums', opacity: segE(t, wGo, wGo + 0.3)}}>
            {counter(t, wGo, wGo + 0.9, 850)}<span style={{fontSize: 36}}>余名</span>
          </div>
        </div>
        <div style={{fontSize: 28, color: 'rgba(255,255,255,.85)', marginTop: 10, opacity: segE(t, wKids, wKids + 0.4)}}>全国20多个省市小棋手 · 按年龄设五个组别</div>
      </div>
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 820, ...card, padding: '30px 40px', opacity: segE(t, wCen, wCen + 0.5), transform: `translateY(${(1 - segE(t, wCen, wCen + 0.5)) * 40}px)`}}>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <div>
            <div style={{fontSize: 40, fontWeight: 900, letterSpacing: 2}}>易安邻里中心</div>
            <div style={{fontSize: 28, color: 'rgba(255,255,255,.85)', marginTop: 8, opacity: segE(t, wFlo, wFlo + 0.4)}}>二至四层 10月1日投用 · 团圆季活动</div>
          </div>
          <div style={{fontSize: 78, fontWeight: 900, fontVariantNumeric: 'tabular-nums', opacity: segE(t, wMil, wMil + 0.3)}}>
            {counter(t, wMil, wMil + 0.9, 100)}<span style={{fontSize: 36}}>万+</span>
          </div>
        </div>
        <div style={{fontSize: 28, color: 'rgba(255,255,255,.85)', marginTop: 10, opacity: segE(t, wMil + 0.4, wMil + 0.9)}}>开业以来服务居民与疏解员工人次</div>
      </div>
    </>
  );
};

// ---------- SC4 CTA 片尾（句10）：三连回顾全屏动画 → 过渡到关注按钮 ----------
const Scene4: React.FC<{t: number}> = ({t}) => {
  const {fps} = useVideoConfig();
  const wFollow = L('关注淀边儿生活', 10, 4);  // 6.27
  const wEnd = L('下期见', 10, 4);             // 7.75
  const btnSpring = spring({frame: Math.max(0, (t - wFollow) * fps), fps, config: {damping: 12, stiffness: 130}, durationInFrames: 22});
  const done = t >= wEnd;
  // 三连回顾：逐条全屏大字，各自入场→停留→让位（用户方案：三动画后过渡到关注）
  const recap = [
    {n: '01', s: '断交提前绕', a: L('断交提前绕', 10, 4), b: L('淀里鸟变多', 10, 4)},
    {n: '02', s: '淀里鸟变多', a: L('淀里鸟变多', 10, 4), b: L('假期也有好去处', 10, 4)},
    {n: '03', s: '假期好去处', a: L('假期也有好去处', 10, 4), b: wFollow},
  ];
  return (
    <div style={{position: 'absolute', inset: 0}}>
      {/* 阶段一：三连回顾（每条全屏大字，快速切换） */}
      {recap.map(r => {
        const vis = t >= r.a - 0.15 && t < r.b + 0.15;
        if (!vis) return null;
        const inP = segE(t, r.a - 0.15, r.a + 0.25);
        const outP = 1 - seg(t, r.b - 0.1, r.b + 0.15);
        const op = Math.min(inP, outP);
        return (
          <div key={r.n} style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 34, opacity: op}}>
            <div style={{fontSize: 44, fontWeight: 900, color: GOLD, letterSpacing: 10, opacity: 0.95}}>{r.n}</div>
            <div style={{fontSize: 96, fontWeight: 900, letterSpacing: 4, transform: `translateY(${(1 - inP) * 40}px)`}}>{r.s}</div>
            <div style={{width: 260, borderTop: `3px solid ${GOLD}`, transform: `scaleX(${segE(t, r.a, r.a + 0.5)})`}}/>
          </div>
        );
      })}
      {/* 阶段二：关注 CTA（回顾结束后登场） */}
      <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 52, opacity: segE(t, wFollow - 0.1, wFollow + 0.3)}}>
        <div style={{fontSize: 84, fontWeight: 900, letterSpacing: 2, transform: `translateY(${(1 - segE(t, wFollow, wFollow + 0.5)) * 36}px)`, textAlign: 'center'}}>关注淀边儿生活</div>
        <div style={{transform: `scale(${Math.max(0.001, 0.7 + 0.3 * btnSpring)})`, opacity: Math.min(1, btnSpring * 1.8)}}>
          <div style={{display: 'inline-flex', alignItems: 'center', gap: 16, background: done ? GOLD : 'rgba(255,255,255,.12)', border: `3px solid ${GOLD}`, borderRadius: 999, padding: '18px 56px', transition: 'background .3s'}}>
            <span style={{fontSize: 44, fontWeight: 900, color: done ? '#4f2e0d' : '#fff', letterSpacing: 4}}>{done ? '✓ 已关注' : '+ 关注'}</span>
          </div>
        </div>
        <div style={{...card, maxWidth: SAFE_W, padding: '34px 44px', display: 'flex', flexDirection: 'column', gap: 22, opacity: segE(t, wEnd - 0.2, wEnd + 0.4)}}>
          {['资料来源：中国雄安官网 · 人民雄安网', '本期：《淀边儿看雄安》第6期', '示意图非比例绘制 · 以官方发布为准', '淀边儿生活整理 · AI辅助制作'].map((s, i) => (
            <div key={i} style={{fontSize: 30, letterSpacing: 2, lineHeight: 1.45, color: 'rgba(255,255,255,.88)', opacity: segE(t, wEnd + i * 0.12, wEnd + 0.5 + i * 0.12)}}>{s}</div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ---------- 主合成 ----------
const Video: React.FC = () => {
  const scenes = [Scene0, Scene1, Scene2, Scene3, Scene4];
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
  <Composition id="KanXiongAn6" component={Video} width={W} height={H} fps={FPS} durationInFrames={Math.round(DUR)}/>
));
