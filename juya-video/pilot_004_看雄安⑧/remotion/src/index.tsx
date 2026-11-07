// pilot_004 看雄安⑧ · Remotion 版（§14 文案改稿规范：钩子开场 + CTA 收尾）
// 内容源：《淀边儿看雄安》第8期（2026-10-31 编发，转述人民日报/人民雄安网/中国雄安官网）
// 版式：安全区 SAFE_X=150（全面屏左右裁切避让）；配色沿用棕橙定稿色板
// 素材：自制信息卡（外卖食安，公众号同源）+ 卫星实景（Copernicus Sentinel-2 · EOX，非实时影像）
import React from 'react';
import {AbsoluteFill, Audio, Composition, Easing, Img, interpolate, registerRoot, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import wordCues from './word_cues.json';

// ---------- 常量与词级时间轴 ----------
const W = 1080, H = 1920, FPS = 30;
const SAFE_X = 150;
const SAFE_W = W - SAFE_X * 2;
const SENT = (wordCues as {sentences: {i: number; text: string; a: number; b: number}[]}).sentences;
const WORDS = (wordCues as {words: {text: string; t: number; d: number; sent: number}[]}).words;

// 场景 = 句子区间 [起句, 止句]
const SCENES: [number, number][] = [[0, 0], [1, 3], [4, 5], [6, 7], [8, 8], [9, 9]];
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
  // 最后一个场景保持到片尾定格（CTA 声明卡需要停留），其余场景正常淡出
  if (t < start - X || t >= end + (i === last ? 999 : X)) return null;
  const fadeIn = i === 0 ? 1 : segE(t, start - X, start);
  const fadeOut = i === last ? 1 : 1 - seg(t, end, end + X);
  const op = Math.min(fadeIn, fadeOut);
  const sc = 0.985 + 0.015 * segE(t, start - X, start + 0.6);
  return <AbsoluteFill style={{opacity: op, transform: `scale(${sc})`}}>{children(t - start)}</AbsoluteFill>;
};

const SceneTitle: React.FC<{t: number; at?: number; children: React.ReactNode}> = ({t, at = 0.3, children}) => (
  <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 390, textAlign: 'center', fontSize: 50, fontWeight: 900, letterSpacing: 2, lineHeight: 1.3, opacity: segE(t, at, at + 0.7), transform: `translateY(${(1 - segE(t, at, at + 0.7)) * 30}px)`}}>{children}</div>
);

// 已有图片展示卡（自制信息卡/卫星影像）：白框 + 图 + 来源行；ken=缓推（画面持续变化，防空白违规）
// fit: 'cover'=照片（允许裁切）；'contain'=信息卡（整卡完整显示不切字，img 自动等待加载）
// overlay: 卡内叠加层（如「位置示意」标签——卫星图只当"在哪"，不当"长什么样"）
const PhotoCard: React.FC<{t: number; at: number; img: string; source: string; top: number; height: number; ken?: [number, number]; fit?: 'cover' | 'contain'; overlay?: React.ReactNode}> = ({t, at, img, source, top, height, ken, fit = 'cover', overlay}) => {
  const p = segE(t, at, at + 0.6);
  if (p <= 0.001) return null;
  const zoom = ken ? interpolate(t, [at + 0.4, ken[0]], [1.0, ken[1]], clamp) : 1;
  return (
    <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top, opacity: p, transform: `translateY(${(1 - p) * 46}px)`}}>
      <div style={{background: '#fff', borderRadius: 20, padding: 12, boxShadow: '0 18px 60px rgba(30,15,3,.55)'}}>
        <div style={{position: 'relative', borderRadius: 12, overflow: 'hidden', height, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff'}}>
          <Img src={staticFile(img)} style={{width: '100%', height: '100%', objectFit: fit, display: 'block', transform: `scale(${zoom})`}}/>
          {overlay}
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
  const wBj = L('北京的事', 0, 0);      // 1.68s
  const wTel = L('一个电话', 0, 0);     // 3.09s
  return (
    <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 40, paddingBottom: 220}}>
      <div style={{position: 'absolute', width: 900, height: 900, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,217,160,.14) 0%, rgba(255,217,160,0) 62%)', top: 300}}/>
      <div style={{transform: `scale(${0.9 + 0.1 * pillSpring})`, opacity: Math.min(1, pillSpring * 1.6)}}><Pill>淀边儿看雄安 · 第8期</Pill></div>
      <div style={{fontSize: 34, letterSpacing: 5, color: 'rgba(255,255,255,.8)', opacity: segE(t, 0.4, 1.0)}}>2026年10月31日 · 本地动态</div>
      <div style={{fontSize: 64, fontWeight: 900, letterSpacing: 4, lineHeight: 1.25, opacity: segE(t, wBj, wBj + 0.5), transform: `translateY(${(1 - segE(t, wBj, wBj + 0.5)) * 30}px)`}}>北 京 的 事</div>
      <div style={{fontSize: 150, fontWeight: 900, lineHeight: 1.25, textAlign: 'center'}}>
        <span style={{opacity: segE(t, wTel, wTel + 0.45), display: 'inline-block', transform: `translateY(${(1 - segE(t, wTel, wTel + 0.45)) * 44}px)`}}>一个电话</span>
      </div>
      <div style={{fontSize: 32, color: 'rgba(255,255,255,.85)', letterSpacing: 3, opacity: segE(t, wTel + 0.6, wTel + 1.2)}}>京雄两地 · 一号通办</div>
    </div>
  );
};

// ---------- SC1 12345 京雄专线（句1-3）：步骤 + 双城互转 + 数字卡 ----------
const Scene1: React.FC<{t: number}> = ({t}) => {
  const wKey = L('三号键', 1, 1);        // 6.42 步骤卡
  const wTurn = L('一键互转', 1, 1);     // 8.59 双城行
  const wYb = L('医保报销', 2, 1);       // ~11.9 chips
  const wRx = L('孩子入学', 2, 1);
  const wJt = L('交通出行', 2, 1);
  const w2740 = L('两千七百四十', 2, 1); // 14.96 数字
  const w190 = L('一百九十多万', 3, 1);  // 21.21
  const w99 = L('九成九', 3, 1);         // 23.52
  const arrow = 0.5 + 0.5 * Math.sin(t * 3.2); // 双向箭头脉动
  const chips: [string, number][] = [['医保报销', wYb], ['孩子入学', wRx], ['交通出行', wJt]];
  return (
    <>
      <div style={{position: 'absolute', left: 0, right: 0, top: 360, textAlign: 'center', opacity: segE(t, 0.2, 0.9)}}>
        <Pill>12345 · 京雄同城化专线</Pill>
      </div>
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 480, ...card, padding: '26px 40px', textAlign: 'center', opacity: segE(t, wKey - 0.3, wKey + 0.3), transform: `translateY(${(1 - segE(t, wKey - 0.3, wKey + 0.3)) * 36}px)`}}>
        <div style={{fontSize: 52, fontWeight: 900, letterSpacing: 3, lineHeight: 1.25}}>拨 12345 · 转 <span style={{color: GOLD}}>3 号键</span></div>
        <div style={{fontSize: 28, color: 'rgba(255,255,255,.85)', marginTop: 10, opacity: segE(t, wTurn - 0.2, wTurn + 0.3)}}>京雄两地热线 · 不用打两个电话</div>
      </div>
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 700, display: 'flex', alignItems: 'center', gap: 18, opacity: segE(t, wTurn, wTurn + 0.45)}}>
        <div style={{flex: 1, ...card, textAlign: 'center', padding: '20px 4px'}}><div style={{fontSize: 40, fontWeight: 900}}>北 京</div></div>
        <div style={{fontSize: 44, fontWeight: 900, color: GOLD, opacity: arrow, letterSpacing: -6}}>⇄</div>
        <div style={{flex: 1, ...card, textAlign: 'center', padding: '20px 4px'}}><div style={{fontSize: 40, fontWeight: 900}}>雄 安</div></div>
      </div>
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 850, ...card, padding: '24px 36px', opacity: segE(t, wYb, wYb + 0.4), transform: `translateY(${(1 - segE(t, wYb, wYb + 0.4)) * 36}px)`}}>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <div style={{display: 'flex', gap: 14}}>
            {chips.map(([s, at], i) => (
              <span key={s} style={{background: 'rgba(255,217,160,.16)', border: '2px solid rgba(255,217,160,.5)', borderRadius: 10, padding: '10px 18px', fontSize: 26, fontWeight: 700, opacity: segE(t, at, at + 0.35)}}>{s}</span>
            ))}
          </div>
          <div style={{fontSize: 74, fontWeight: 900, fontVariantNumeric: 'tabular-nums', lineHeight: 1.25, opacity: segE(t, w2740, w2740 + 0.3)}}>
            {counter(t, w2740, w2740 + 0.9, 2740)}<span style={{fontSize: 34}}> 条</span>
          </div>
        </div>
        <div style={{fontSize: 26, color: 'rgba(255,255,255,.85)', marginTop: 10, opacity: segE(t, w2740 + 0.4, w2740 + 0.9)}}>两地共享知识库 · 高频事项在线直答</div>
      </div>
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 1060, display: 'flex', gap: 24}}>
        <div style={{flex: 1.2, ...card, textAlign: 'center', padding: '22px 16px', opacity: segE(t, w190, w190 + 0.45), transform: `translateY(${(1 - segE(t, w190, w190 + 0.45)) * 36}px)`}}>
          <div style={{fontSize: 60, fontWeight: 900, fontVariantNumeric: 'tabular-nums', lineHeight: 1.25}}>
            {counter(t, w190, w190 + 0.9, 190)}<span style={{fontSize: 32}}> 万+件</span>
          </div>
          <div style={{fontSize: 25, color: 'rgba(255,255,255,.88)', marginTop: 6}}>开通五年累计办理诉求</div>
        </div>
        <div style={{flex: 1, ...card, textAlign: 'center', padding: '22px 16px', opacity: segE(t, w99, w99 + 0.45), transform: `translateY(${(1 - segE(t, w99, w99 + 0.45)) * 36}px)`}}>
          <div style={{fontSize: 60, fontWeight: 900, fontVariantNumeric: 'tabular-nums', lineHeight: 1.25}}>99<span style={{fontSize: 32}}>%+</span></div>
          <div style={{fontSize: 25, color: 'rgba(255,255,255,.88)', marginTop: 6}}>接通 · 办结 · 满意率</div>
        </div>
      </div>
    </>
  );
};

// ---------- SC2 外卖食安（句4-5）：原生大字两卡（公众号卡缩放进视频字太小，2026-10-31 用户指出） ----------
const Scene2: React.FC<{t: number}> = ({t}) => {
  const wCard = L('后厨', 4, 2);          // ~26.3 卡1入场
  const wCook = L('明厨亮灶', 4, 2);      // 28.90 卡1副题
  const wSeal = L('食安封签', 5, 2);      // 卡2入场
  const wRefuse = L('拒收', 5, 2);        // 33.72 强调
  const wTel = L('一二三四五', 5, 2);     // 底条
  return (
    <>
      <div style={{position: 'absolute', left: 0, right: 0, top: 360, textAlign: 'center', opacity: segE(t, 0.2, 0.9)}}>
        <Pill>点外卖 · 先看两样</Pill>
      </div>
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 490, ...card, padding: '30px 40px', opacity: segE(t, wCard, wCard + 0.5), transform: `translateY(${(1 - segE(t, wCard, wCard + 0.5)) * 40}px)`}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 22}}>
          <div style={{flex: '0 0 60px', width: 60, height: 60, borderRadius: '50%', background: GOLD, color: '#4f2e0d', fontSize: 32, fontWeight: 900, textAlign: 'center', lineHeight: '60px'}}>1</div>
          <div>
            <div style={{fontSize: 46, fontWeight: 900, letterSpacing: 2, lineHeight: 1.25}}>看<span style={{color: GOLD}}>后厨直播</span></div>
            <div style={{fontSize: 28, color: 'rgba(255,255,255,.88)', marginTop: 10, lineHeight: 1.5, opacity: segE(t, wCook, wCook + 0.4)}}>明厨亮灶 · 线上实时展示，下单前点开就能看</div>
          </div>
        </div>
      </div>
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 750, ...card, padding: '30px 40px', opacity: segE(t, wSeal, wSeal + 0.5), transform: `translateY(${(1 - segE(t, wSeal, wSeal + 0.5)) * 40}px)`}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 22}}>
          <div style={{flex: '0 0 60px', width: 60, height: 60, borderRadius: '50%', background: GOLD, color: '#4f2e0d', fontSize: 32, fontWeight: 900, textAlign: 'center', lineHeight: '60px'}}>2</div>
          <div>
            <div style={{fontSize: 46, fontWeight: 900, letterSpacing: 2, lineHeight: 1.25}}>查<span style={{color: GOLD}}>食安封签</span></div>
            <div style={{fontSize: 28, color: 'rgba(255,255,255,.88)', marginTop: 10, lineHeight: 1.5}}>
              封签破损 <span style={{color: GOLD, fontWeight: 900, opacity: segE(t, wRefuse, wRefuse + 0.35)}}>可以拒收</span>
            </div>
          </div>
        </div>
      </div>
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 1030, textAlign: 'center', opacity: segE(t, wTel, wTel + 0.45), transform: `translateY(${(1 - segE(t, wTel, wTel + 0.45)) * 30}px)`}}>
        <span style={{display: 'inline-block', background: GOLD, color: '#4f2e0d', borderRadius: 999, padding: '12px 40px', fontSize: 34, fontWeight: 900, letterSpacing: 3}}>不放心？拨 12345 · 有专席核查</span>
      </div>
    </>
  );
};

// ---------- SC3 中苑开园（句6-7）：卫星实景空镜 + 六节点 ----------
const Scene3: React.FC<{t: number}> = ({t}) => {
  const wSat = L('中苑片区', 6, 3);     // 41.66 卫星卡强化（卡 0.5 即入，防空白）
  const wZr = L('自然课堂', 7, 3);      // 44.04
  const wYn = L('燕南堤', 7, 3);        // 47.64
  const row1: [string, number][] = [['南河枢纽', 1.0], ['游客中心', 1.35], ['自然课堂', wZr]];
  const row2: [string, number][] = [['春芳园', 2.4], ['燕南堤', wYn], ['城苑轩', 2.7]];
  return (
    <>
      <div style={{position: 'absolute', left: 0, right: 0, top: 360, textAlign: 'center', opacity: segE(t, 0.2, 0.9)}}>
        <Pill>周末去处 · 中苑片区开园</Pill>
      </div>
      <PhotoCard
        t={t} at={0.5} img="satellite_baiyangdian.jpg" top={480} height={540} ken={[14, 1.16]}
        source="位置示意 · 卫星影像 Sentinel-2 2025（EOX）· 非比例"
        overlay={
          <div style={{position: 'absolute', left: 16, top: 16, background: 'rgba(79,46,13,.9)', border: '2px solid rgba(255,217,160,.9)', borderRadius: 12, padding: '10px 20px', opacity: segE(t, wSat, wSat + 0.4)}}>
            <span style={{fontSize: 27, fontWeight: 900, color: GOLD, letterSpacing: 2}}>位置示意 · 中苑片区在启动区淀边</span>
          </div>
        }
      />
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 1120, display: 'flex', gap: 14, opacity: segE(t, wSat, wSat + 0.4)}}>
        {row1.map(([s, at], i) => (
          <div key={s} style={{flex: 1, ...card, textAlign: 'center', padding: '14px 2px', opacity: segE(t, at, at + 0.35), transform: `translateY(${(1 - segE(t, at, at + 0.35)) * 22}px)`}}>
            <div style={{fontSize: 28, fontWeight: 900, letterSpacing: 1}}>{s}</div>
          </div>
        ))}
      </div>
      <div style={{position: 'absolute', left: SAFE_X, right: SAFE_X, top: 1210, display: 'flex', gap: 14, opacity: segE(t, wZr + 0.3, wZr + 0.7)}}>
        {row2.map(([s, at], i) => (
          <div key={s} style={{flex: 1, ...card, textAlign: 'center', padding: '14px 2px', opacity: segE(t, at, at + 0.35), transform: `translateY(${(1 - segE(t, at, at + 0.35)) * 22}px)`}}>
            <div style={{fontSize: 28, fontWeight: 900, letterSpacing: 1}}>{s}</div>
          </div>
        ))}
      </div>
    </>
  );
};

// ---------- SC4 万兆宽带（句8）：大数字 + 对比条 ----------
const Scene4: React.FC<{t: number}> = ({t}) => {
  const wHw = L('华望城', 8, 4);        // ~52.2
  const wBig = L('九千八百', 8, 4);     // 56.28
  const wTen = L('十倍', 8, 4);         // 58.01
  return (
    <>
      <div style={{position: 'absolute', left: 0, right: 0, top: 360, textAlign: 'center', opacity: segE(t, 0.2, 0.9)}}>
        <Pill>家里宽带 · 能升万兆</Pill>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 500, textAlign: 'center', opacity: segE(t, wHw, wHw + 0.5)}}>
        <span style={{display: 'inline-block', background: GOLD, color: '#4f2e0d', borderRadius: 999, padding: '11px 38px', fontSize: 36, fontWeight: 900, letterSpacing: 3}}>华望城片区 · 全省首个规模商用</span>
      </div>
      <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 30, paddingBottom: 320}}>
        <div style={{position: 'absolute', width: 880, height: 880, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,217,160,.13) 0%, rgba(255,217,160,0) 62%)'}}/>
        <div style={{fontSize: 150, fontWeight: 900, lineHeight: 1.25, fontVariantNumeric: 'tabular-nums', opacity: segE(t, wBig, wBig + 0.45), transform: `translateY(${(1 - segE(t, wBig, wBig + 0.45)) * 44}px)`}}>
          9800<span style={{fontSize: 60}}> Mbps</span>
        </div>
        <div style={{fontSize: 34, letterSpacing: 3, color: 'rgba(255,255,255,.85)', opacity: segE(t, wBig + 0.5, wBig + 1.0)}}>万兆光网入户实测</div>
        <div style={{...card, padding: '16px 46px', fontSize: 42, fontWeight: 900, letterSpacing: 2, opacity: segE(t, wTen, wTen + 0.4), transform: `translateY(${(1 - segE(t, wTen, wTen + 0.4)) * 30}px)`}}>
          千兆 → 万兆 ≈ <span style={{color: GOLD}}>10×</span>
        </div>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 1290, textAlign: 'center', fontSize: 24, color: 'rgba(255,255,255,.72)', letterSpacing: 2, opacity: segE(t, wTen + 0.4, wTen + 0.9)}}>
        万兆覆盖进度以运营商公布为准
      </div>
    </>
  );
};

// ---------- SC5 CTA 片尾（句9）：三连回顾全屏动画 → 过渡到关注按钮 ----------
const Scene5: React.FC<{t: number}> = ({t}) => {
  const {fps} = useVideoConfig();
  const wFollow = L('关注淀边儿生活', 9, 5);  // 66.02
  const wEnd = L('下期见', 9, 5);             // 67.49
  const btnSpring = spring({frame: Math.max(0, (t - wFollow) * fps), fps, config: {damping: 12, stiffness: 130}, durationInFrames: 22});
  const done = t >= wEnd;
  const recap = [
    {n: '01', s: '一个电话两地办', a: L('一个电话两地办', 9, 5), b: L('外卖后厨能看', 9, 5)},
    {n: '02', s: '外卖后厨能看', a: L('外卖后厨能看', 9, 5), b: L('中苑开园能逛', 9, 5)},
    {n: '03', s: '中苑开园能逛', a: L('中苑开园能逛', 9, 5), b: wFollow},
  ];
  return (
    <div style={{position: 'absolute', inset: 0}}>
      {recap.map(r => {
        const vis = t >= r.a - 0.15 && t < r.b + 0.15;
        if (!vis) return null;
        const inP = segE(t, r.a - 0.15, r.a + 0.25);
        const outP = 1 - seg(t, r.b - 0.1, r.b + 0.15);
        const op = Math.min(inP, outP);
        return (
          <div key={r.n} style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 34, opacity: op}}>
            <div style={{fontSize: 44, fontWeight: 900, color: GOLD, letterSpacing: 10, opacity: 0.95}}>{r.n}</div>
            <div style={{fontSize: 88, fontWeight: 900, letterSpacing: 4, lineHeight: 1.25, transform: `translateY(${(1 - inP) * 40}px)`}}>{r.s}</div>
            <div style={{width: 260, borderTop: `3px solid ${GOLD}`, transform: `scaleX(${segE(t, r.a, r.a + 0.5)})`}}/>
          </div>
        );
      })}
      <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 52, opacity: segE(t, wFollow - 0.1, wFollow + 0.3)}}>
        <div style={{fontSize: 84, fontWeight: 900, letterSpacing: 2, transform: `translateY(${(1 - segE(t, wFollow, wFollow + 0.5)) * 36}px)`, textAlign: 'center'}}>关注淀边儿生活</div>
        <div style={{transform: `scale(${Math.max(0.001, 0.7 + 0.3 * btnSpring)})`, opacity: Math.min(1, btnSpring * 1.8)}}>
          <div style={{display: 'inline-flex', alignItems: 'center', gap: 16, background: done ? GOLD : 'rgba(255,255,255,.12)', border: `3px solid ${GOLD}`, borderRadius: 999, padding: '18px 56px', transition: 'background .3s'}}>
            <span style={{fontSize: 44, fontWeight: 900, color: done ? '#4f2e0d' : '#fff', letterSpacing: 4}}>{done ? '✓ 已关注' : '+ 关注'}</span>
          </div>
        </div>
        <div style={{...card, maxWidth: SAFE_W, padding: '34px 44px', display: 'flex', flexDirection: 'column', gap: 22, opacity: segE(t, wEnd - 0.2, wEnd + 0.4)}}>
          {['资料来源：人民日报 · 人民雄安网 · 中国雄安官网', '本期：《淀边儿看雄安》第8期', '卫星影像：Copernicus Sentinel-2 2025（EOX）· 非实时', '淀边儿生活整理 · AI辅助制作'].map((s, i) => (
            <div key={i} style={{fontSize: 30, letterSpacing: 2, lineHeight: 1.45, color: 'rgba(255,255,255,.88)', opacity: segE(t, wEnd + i * 0.12, wEnd + 0.5 + i * 0.12)}}>{s}</div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ---------- 主合成 ----------
const Video: React.FC = () => {
  const scenes = [Scene0, Scene1, Scene2, Scene3, Scene4, Scene5];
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
  <Composition id="KanXiongAn8" component={Video} width={W} height={H} fps={FPS} durationInFrames={Math.round(DUR)}/>
));
