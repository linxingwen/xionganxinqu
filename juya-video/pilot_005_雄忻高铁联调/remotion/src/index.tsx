import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Composition,
  Easing,
  interpolate,
  registerRoot,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import timeline from './timeline.json';

const W = 1080;
const H = 1920;
const FPS = 30;
const SAFE_X = 88;
const SAFE_W = W - SAFE_X * 2;
const FONT = "'Microsoft YaHei', 'PingFang SC', 'Noto Sans SC', sans-serif";

const C = {
  bg: '#F6F4EE',
  grid: 'rgba(18, 35, 59, 0.045)',
  ink: '#12233B',
  sub: '#4A596E',
  muted: '#7B8797',
  accent: '#D94626',
  accentSoft: 'rgba(217, 70, 38, 0.10)',
  blue: '#1E56A0',
  blueSoft: 'rgba(30, 86, 160, 0.09)',
  card: '#FFFFFF',
  border: '#E2DDD2',
};

type SentenceCue = {i: number; text: string; a: number; b: number};
const SENTS = timeline.sentences as SentenceCue[];
const TOTAL_DUR = timeline.duration + 1.5;
const TOTAL_FRAMES = Math.ceil(TOTAL_DUR * FPS);

// 5 个紧密切换场景（每幕 <= 6.5s，消除中段静态与数字穿帮）
const SC = [
  {a: 0.0, b: SENTS[1].a},        // Scene 0: 句 0 强钩子开场
  {a: SENTS[1].a, b: SENTS[2].a}, // Scene 1: 句 1 首发发车专场（独立一幕，不剧透 88 天）
  {a: SENTS[2].a, b: SENTS[3].a}, // Scene 2: 句 2 88 天联调专场
  {a: SENTS[3].a, b: SENTS[4].a}, // Scene 3: 句 3 线路参数 + SVG 轨迹 + 路网衔接
  {a: SENTS[4].a, b: TOTAL_DUR},  // Scene 4: 句 4-5 六座车站逐站亮起 + 互动收尾
];

function getSubtitleSlice(sec: number): string {
  const sent = SENTS.find((s) => sec >= s.a && sec <= s.b + 0.12);
  if (!sent) return '';
  const rawParts = sent.text
    .split(/(?<=[，。！？：；])/)
    .map((p) => p.replace(/[，。！？：；]+$/, '').trim())
    .filter(Boolean);

  const parts: string[] = [];
  for (const p of rawParts) {
    if (parts.length > 0 && parts[parts.length - 1].length + p.length <= 16) {
      parts[parts.length - 1] += '，' + p;
    } else {
      parts.push(p);
    }
  }
  const totalChars = parts.reduce((acc, s) => acc + s.length, 0) || 1;
  const dur = Math.max(sent.b - sent.a, 0.4);
  let cursor = sent.a;
  for (const part of parts) {
    const segDur = dur * (part.length / totalChars);
    if (sec <= cursor + segDur + 0.05) return part;
    cursor += segDur;
  }
  return parts[parts.length - 1] ?? '';
}

const TopBar: React.FC<{sec: number}> = ({sec}) => {
  const pct = Math.min(100, Math.max(0, (sec / TOTAL_DUR) * 100));
  return (
    <div style={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20}}>
      <div style={{height: 8, background: 'rgba(18,35,59,0.08)', width: '100%'}}>
        <div style={{height: '100%', width: `${pct}%`, background: C.accent}} />
      </div>
      <div
        style={{
          marginTop: 50,
          paddingLeft: SAFE_X,
          paddingRight: SAFE_X,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
          <div style={{width: 14, height: 14, borderRadius: 99, background: C.accent}} />
          <span style={{fontSize: 30, fontWeight: 800, color: C.ink, letterSpacing: 2}}>
            淀边儿生活 · 雄安快报
          </span>
        </div>
        <div
          style={{
            padding: '8px 22px',
            borderRadius: 999,
            background: '#ECE7DC',
            fontSize: 24,
            fontWeight: 800,
            color: C.sub,
          }}
        >
          2026.12.01
        </div>
      </div>
    </div>
  );
};

const SceneWrap: React.FC<{
  index: number;
  sec: number;
  watermark?: string;
  children: React.ReactNode;
}> = ({index, sec, watermark, children}) => {
  const {a, b} = SC[index];
  const active = sec >= a - 0.12 && sec <= b + 0.2;
  if (!active) return null;
  const enter = interpolate(sec, [a, a + 0.25], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const exit =
    index === SC.length - 1
      ? 1
      : interpolate(sec, [b - 0.16, b + 0.04], [1, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
  const opacity = enter * exit;
  const y = interpolate(enter, [0, 1], [24, 0]);
  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE_X,
        width: SAFE_W,
        top: 140,
        bottom: 255,
        opacity,
        transform: `translateY(${y}px)`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      {watermark && (
        <div
          style={{
            position: 'absolute',
            right: -12,
            top: 24,
            fontSize: 210,
            fontWeight: 900,
            color: 'rgba(18, 35, 59, 0.04)',
            lineHeight: 0.9,
            pointerEvents: 'none',
            userSelect: 'none',
          }}
        >
          {watermark}
        </div>
      )}
      <div style={{position: 'relative', zIndex: 2}}>{children}</div>
    </div>
  );
};

const Scene0Hook: React.FC<{sec: number}> = ({sec}) => {
  const frame = Math.round(sec * FPS);
  const pulse = 0.7 + 0.3 * Math.sin((frame / FPS) * Math.PI * 5);
  const badgePop = spring({frame, fps: FPS, config: {damping: 14, stiffness: 150}});
  const cardRise = spring({frame: Math.max(0, frame - 5), fps: FPS, config: {damping: 15}});
  // 高铁光带从右往左流动（东起雄安 -> 西去保定、山西）
  const beamX = interpolate(sec, [0.3, 4.5], [105, -20], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 40}}>
      <div
        style={{
          alignSelf: 'flex-start',
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          padding: '15px 30px',
          borderRadius: 999,
          background: C.accentSoft,
          border: '2px solid rgba(217, 70, 38, 0.35)',
          transform: `scale(${badgePop})`,
        }}
      >
        <div
          style={{
            width: 16,
            height: 16,
            borderRadius: 99,
            background: C.accent,
            opacity: pulse,
          }}
        />
        <span style={{fontSize: 32, fontWeight: 800, color: C.accent}}>
          官方实锤 · 刚刚开始跑检测车
        </span>
      </div>

      <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
        <div style={{fontSize: 94, fontWeight: 900, lineHeight: 1.12, color: C.ink}}>
          雄忻高铁河北段
        </div>
        <div style={{fontSize: 90, fontWeight: 900, lineHeight: 1.14, color: C.accent}}>
          进入联调联试！
        </div>
      </div>

      <div
        style={{
          background: C.card,
          border: `2px solid ${C.border}`,
          borderRadius: 30,
          padding: '40px 42px',
          boxShadow: '0 18px 40px rgba(18,35,59,0.07)',
          transform: `translateY(${interpolate(cardRise, [0, 1], [24, 0])}px)`,
          display: 'flex',
          flexDirection: 'column',
          gap: 28,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <span style={{fontSize: 30, fontWeight: 800, color: C.sub}}>
            雄安往西直通保定、山西新通道
          </span>
          <span style={{fontSize: 26, fontWeight: 800, color: C.accent}}>350 km/h</span>
        </div>

        <div style={{position: 'relative', height: 10, borderRadius: 99, background: '#EAE5DA', overflow: 'hidden'}}>
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: `${beamX}%`,
              width: '32%',
              borderRadius: 99,
              background: `linear-gradient(90deg, ${C.accent}, ${C.blue})`,
            }}
          />
        </div>

        <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
          {['雄安站', '保定', '忻州西'].map((city, i) => {
            const hit = sec >= 0.7 + i * 0.75;
            return (
              <div
                key={city}
                style={{
                  padding: '12px 26px',
                  borderRadius: 18,
                  background: hit ? (i === 0 ? C.accentSoft : C.blueSoft) : '#F3F0E8',
                  border: `2px solid ${hit ? (i === 0 ? C.accent : C.blue) : C.border}`,
                  fontSize: 38,
                  fontWeight: 900,
                  color: hit ? (i === 0 ? C.accent : C.ink) : C.sub,
                }}
              >
                {city}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const Scene1Launch: React.FC<{sec: number}> = ({sec}) => {
  const localSec = Math.max(0, sec - SC[1].a);
  const frame = Math.round(localSec * FPS);
  const heroPop = spring({frame, fps: FPS, config: {damping: 15, stiffness: 130}});
  const trainProg = interpolate(localSec, [0.4, 5.2], [0.06, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 32}}>
      <div style={{fontSize: 44, fontWeight: 900, color: C.ink}}>
        首发检测列车现场节点
      </div>

      {/* 独立首发节点深墨蓝主卡 */}
      <div
        style={{
          background: C.ink,
          color: '#FFFFFF',
          borderRadius: 34,
          padding: '48px 44px',
          boxShadow: '0 22px 46px rgba(18,35,59,0.16)',
          transform: `scale(${interpolate(heroPop, [0, 1], [0.95, 1])})`,
          display: 'flex',
          flexDirection: 'column',
          gap: 24,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <span
            style={{
              padding: '8px 20px',
              borderRadius: 99,
              background: 'rgba(217, 70, 38, 0.24)',
              color: '#FF9E87',
              fontSize: 28,
              fontWeight: 800,
            }}
          >
            55032 次检测列车
          </span>
          <span style={{fontSize: 26, fontWeight: 700, color: 'rgba(255,255,255,0.72)'}}>
            静态验收已完成 ✓
          </span>
        </div>

        <div style={{fontSize: 82, fontWeight: 900, lineHeight: 1.15, letterSpacing: -1}}>
          11月30日 <span style={{color: '#FF8D70'}}>9:10</span>
        </div>
        <div style={{fontSize: 42, fontWeight: 800, color: 'rgba(255,255,255,0.92)'}}>
          从雄安站正式开出
        </div>

        {/* 轨道动态推进条 */}
        <div style={{marginTop: 8, display: 'flex', flexDirection: 'column', gap: 12}}>
          <div style={{height: 14, borderRadius: 99, background: 'rgba(255,255,255,0.14)', overflow: 'hidden'}}>
            <div
              style={{
                height: '100%',
                width: `${Math.round(trainProg * 100)}%`,
                borderRadius: 99,
                background: 'linear-gradient(90deg, #D94626, #FFB299)',
              }}
            />
          </div>
          <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 24, color: 'rgba(255,255,255,0.7)'}}>
            <span>雄安站出发</span>
            <span>雄忻高铁河北段 · 联调联试启动</span>
          </div>
        </div>
      </div>

      {/* 下方两张清晰状态卡 */}
      <div style={{display: 'flex', gap: 20}}>
        <div
          style={{
            flex: 1,
            background: C.card,
            border: `2px solid ${C.border}`,
            borderRadius: 24,
            padding: '28px 30px',
          }}
        >
          <div style={{fontSize: 24, fontWeight: 700, color: C.muted}}>工程阶段</div>
          <div style={{fontSize: 36, fontWeight: 900, color: C.ink, marginTop: 8}}>
            进入动态联调联试
          </div>
        </div>
        <div
          style={{
            flex: 1,
            background: C.card,
            border: `2px solid ${C.border}`,
            borderRadius: 24,
            padding: '28px 30px',
          }}
        >
          <div style={{fontSize: 24, fontWeight: 700, color: C.muted}}>实施单位</div>
          <div style={{fontSize: 34, fontWeight: 900, color: C.blue, marginTop: 8}}>
            中国铁路北京局
          </div>
        </div>
      </div>
    </div>
  );
};

const Scene2Test88: React.FC<{sec: number}> = ({sec}) => {
  const localSec = Math.max(0, sec - SC[2].a);
  const frame = Math.round(localSec * FPS);
  const pop = spring({frame, fps: FPS, config: {damping: 16}});
  const countUp = Math.round(
    interpolate(localSec, [0.15, 1.55], [0, 88], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.cubic),
    }),
  );
  const barPct = interpolate(localSec, [0.2, 5.0], [0.08, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const modules = [
    {title: '轨道 · 桥梁', desc: '道岔、路基综合验证'},
    {title: '牵引供电', desc: '接触网全线供电测试'},
    {title: '通信 · 信号', desc: '行车调度与客服系统'},
  ];

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 30}}>
      {/* 88 天主数字卡（一入场即从 0 -> 88 顺滑滚一次，绝不重滚） */}
      <div
        style={{
          background: C.card,
          border: `2px solid ${C.border}`,
          borderRadius: 34,
          padding: '48px 44px',
          boxShadow: '0 20px 44px rgba(18,35,59,0.08)',
          transform: `scale(${interpolate(pop, [0, 1], [0.95, 1])})`,
          display: 'flex',
          flexDirection: 'column',
          gap: 22,
        }}
      >
        <div style={{fontSize: 34, fontWeight: 800, color: C.sub}}>
          铁路部门计划联调联试周期
        </div>
        <div style={{display: 'flex', alignItems: 'baseline', gap: 18}}>
          <span
            style={{
              fontSize: 196,
              fontWeight: 900,
              lineHeight: 0.92,
              color: C.accent,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {countUp}
          </span>
          <span style={{fontSize: 64, fontWeight: 900, color: C.ink}}>天</span>
        </div>
        <div style={{height: 16, borderRadius: 99, background: '#EFECE4', overflow: 'hidden'}}>
          <div
            style={{
              height: '100%',
              width: `${Math.round(barPct * 100)}%`,
              borderRadius: 99,
              background: C.accent,
            }}
          />
        </div>
      </div>

      {/* 三大验证模块卡片（依次点亮） */}
      <div style={{display: 'flex', gap: 16}}>
        {modules.map((m, idx) => {
          const lit = localSec >= 1.8 + idx * 1.1;
          return (
            <div
              key={m.title}
              style={{
                flex: 1,
                background: lit ? '#EEF4FC' : C.card,
                border: `2px solid ${lit ? C.blue : C.border}`,
                borderRadius: 24,
                padding: '28px 18px',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                boxShadow: lit ? '0 10px 24px rgba(30, 86, 160, 0.12)' : 'none',
              }}
            >
              <div style={{fontSize: 30, fontWeight: 900, color: lit ? C.blue : C.ink}}>
                {m.title}
              </div>
              <div style={{fontSize: 22, fontWeight: 600, color: C.sub, lineHeight: 1.35}}>
                {m.desc}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const Scene3Route: React.FC<{sec: number}> = ({sec}) => {
  const localSec = Math.max(0, sec - SC[3].a);
  const t = interpolate(localSec, [0.2, 5.4], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const pathLen = 780;
  const dashOffset = pathLen * (1 - t);
  const trainX = interpolate(t, [0, 0.45, 1], [710, 410, 90]);
  const trainY = interpolate(t, [0, 0.45, 1], [122, 192, 128]);

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 26}}>
      <div style={{fontSize: 46, fontWeight: 900, color: C.ink}}>
        一条穿太行山的高速干线
      </div>

      {/* 双指标大卡 */}
      <div style={{display: 'flex', gap: 20}}>
        <div
          style={{
            flex: 1,
            background: C.card,
            border: `2px solid ${C.border}`,
            borderRadius: 28,
            padding: '34px 32px',
            boxShadow: '0 12px 28px rgba(18,35,59,0.05)',
          }}
        >
          <div style={{fontSize: 28, fontWeight: 700, color: C.muted}}>正线全长</div>
          <div style={{display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 10}}>
            <span style={{fontSize: 104, fontWeight: 900, color: C.ink, lineHeight: 1}}>
              342
            </span>
            <span style={{fontSize: 34, fontWeight: 800, color: C.sub}}>公里</span>
          </div>
        </div>

        <div
          style={{
            flex: 1,
            background: C.card,
            border: `2px solid ${C.border}`,
            borderRadius: 28,
            padding: '34px 32px',
            boxShadow: '0 12px 28px rgba(18,35,59,0.05)',
          }}
        >
          <div style={{fontSize: 28, fontWeight: 700, color: C.muted}}>设计时速</div>
          <div style={{display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 10}}>
            <span style={{fontSize: 104, fontWeight: 900, color: C.accent, lineHeight: 1}}>
              350
            </span>
            <span style={{fontSize: 32, fontWeight: 800, color: C.sub}}>km/h</span>
          </div>
        </div>
      </div>

      {/* SVG 线路生长卡 */}
      <div
        style={{
          background: C.card,
          border: `2px solid ${C.border}`,
          borderRadius: 30,
          padding: '34px 36px 26px',
          boxShadow: '0 16px 36px rgba(18,35,59,0.06)',
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12}}>
          <span style={{fontSize: 28, fontWeight: 800, color: C.ink}}>
            线路走向示意图（东起雄安 · 西至忻州）
          </span>
          <span style={{fontSize: 24, fontWeight: 800, color: C.blue}}>京昆通道</span>
        </div>

        <svg width={820} height={285} viewBox="0 0 800 285">
          <path
            d="M 710 122 L 410 192 L 90 128"
            fill="none"
            stroke="#E7E2D8"
            strokeWidth={12}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M 710 122 L 410 192 L 90 128"
            fill="none"
            stroke={C.blue}
            strokeWidth={12}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={pathLen}
            strokeDashoffset={dashOffset}
          />
          {[
            {x: 710, y: 122, name: '雄安站', sub: '起点', dx: -6, dy: -66, color: C.accent},
            {x: 410, y: 192, name: '保定南', sub: '河北枢纽', dx: 0, dy: 52, color: C.blue},
            {x: 90, y: 128, name: '忻州西', sub: '山西接入', dx: 6, dy: -66, color: C.ink},
          ].map((pt) => (
            <g key={pt.name}>
              <circle cx={pt.x} cy={pt.y} r={16} fill="#FFFFFF" stroke={pt.color} strokeWidth={7} />
              <text
                x={pt.x + pt.dx}
                y={pt.y + pt.dy}
                textAnchor="middle"
                fill={C.ink}
                fontSize={30}
                fontWeight={900}
                fontFamily={FONT}
              >
                {pt.name}
              </text>
              <text
                x={pt.x + pt.dx}
                y={pt.y + pt.dy + 30}
                textAnchor="middle"
                fill={C.muted}
                fontSize={21}
                fontWeight={700}
                fontFamily={FONT}
              >
                {pt.sub}
              </text>
            </g>
          ))}
          <circle cx={trainX} cy={trainY} r={22} fill="rgba(217,70,38,0.22)" />
          <circle cx={trainX} cy={trainY} r={10} fill={C.accent} />
        </svg>

        <div style={{marginTop: 6, fontSize: 22, color: C.muted, textAlign: 'center'}}>
          示意图非比例绘制，以官方发布为准
        </div>
      </div>

      {/* 底部衔接高铁网络徽章，填满下半区视觉平衡 */}
      <div style={{display: 'flex', gap: 14, alignItems: 'center'}}>
        <span style={{fontSize: 24, fontWeight: 800, color: C.sub, marginRight: 4}}>
          开通后衔接
        </span>
        {['京港高铁', '大西高铁', '津保铁路'].map((line) => (
          <div
            key={line}
            style={{
              flex: 1,
              textAlign: 'center',
              padding: '16px 12px',
              borderRadius: 18,
              background: '#ECE8DF',
              fontSize: 26,
              fontWeight: 800,
              color: C.ink,
            }}
          >
            {line}
          </div>
        ))}
      </div>
    </div>
  );
};

const STATIONS = [
  {no: '01', name: '雄安城际', tag: '新区'},
  {no: '02', name: '保定南', tag: '保定'},
  {no: '03', name: '望都北', tag: '保定'},
  {no: '04', name: '唐县', tag: '保定'},
  {no: '05', name: '曲阳', tag: '保定'},
  {no: '06', name: '阜平', tag: '保定'},
];

const Scene4StationsAndCTA: React.FC<{sec: number}> = ({sec}) => {
  const s4A = SENTS[4].a;
  const s4B = SENTS[4].b;
  const stStart = s4A + 1.95;
  const stStep = Math.max(0.45, (s4B - stStart - 0.15) / 6.0);

  const showCTA = sec >= SENTS[5].a - 0.08;
  const ctaSpring = spring({
    frame: Math.max(0, Math.round((sec - SENTS[5].a) * FPS)),
    fps: FPS,
    config: {damping: 14, stiffness: 130},
  });

  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 28}}>
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline'}}>
        <div style={{fontSize: 52, fontWeight: 900, color: C.ink}}>
          河北段新建 <span style={{color: C.accent}}>6</span> 座车站
        </div>
        <div style={{fontSize: 26, fontWeight: 700, color: C.muted}}>
          2022年10月开工建设
        </div>
      </div>

      {/* 2x3 站点网格，逐站精确对齐语音点亮 */}
      <div style={{display: 'flex', flexWrap: 'wrap', gap: 18}}>
        {STATIONS.map((st, idx) => {
          const hitSec = stStart + idx * stStep;
          const lit = sec >= hitSec;
          const pop = spring({
            frame: Math.max(0, Math.round((sec - (s4A + idx * 0.12)) * FPS)),
            fps: FPS,
            config: {damping: 15, stiffness: 150},
          });
          return (
            <div
              key={st.no}
              style={{
                width: (SAFE_W - 18) / 2,
                boxSizing: 'border-box',
                background: lit ? '#FFF6F3' : C.card,
                border: `2px solid ${lit ? C.accent : C.border}`,
                borderRadius: 24,
                padding: '32px 30px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                transform: `scale(${interpolate(pop, [0, 1], [0.9, 1])})`,
                boxShadow: lit
                  ? '0 12px 26px rgba(217, 70, 38, 0.15)'
                  : '0 8px 18px rgba(18, 35, 59, 0.04)',
              }}
            >
              <div style={{display: 'flex', flexDirection: 'column', gap: 6}}>
                <span style={{fontSize: 22, fontWeight: 800, color: lit ? C.accent : C.muted}}>
                  STATION {st.no}
                </span>
                <span style={{fontSize: 44, fontWeight: 900, color: C.ink}}>{st.name}</span>
              </div>
              <div
                style={{
                  padding: '9px 18px',
                  borderRadius: 99,
                  background: lit ? C.accent : '#EFECE4',
                  color: lit ? '#FFFFFF' : C.sub,
                  fontSize: 22,
                  fontWeight: 800,
                }}
              >
                {st.tag}
              </div>
            </div>
          );
        })}
      </div>

      {/* 句 5 弹出高亮互动条 */}
      {showCTA && (
        <div
          style={{
            background: C.accent,
            color: '#FFFFFF',
            borderRadius: 28,
            padding: '34px 38px',
            boxShadow: '0 16px 36px rgba(217, 70, 38, 0.28)',
            transform: `translateY(${interpolate(ctaSpring, [0, 1], [24, 0])}px)`,
            opacity: ctaSpring,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{fontSize: 42, fontWeight: 900}}>
            过不过你老家？评论区打个招呼
          </div>
          <div style={{fontSize: 28, fontWeight: 600, opacity: 0.94}}>
            关注「淀边儿生活」· 后续开通时间第一时间通知
          </div>
        </div>
      )}
    </div>
  );
};

const SubtitleAndFooter: React.FC<{sec: number}> = ({sec}) => {
  const sub = getSubtitleSlice(sec);
  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE_X,
        right: SAFE_X,
        bottom: 92,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 22,
        zIndex: 25,
      }}
    >
      {sub ? (
        <div
          style={{
            background: 'rgba(18, 35, 59, 0.94)',
            color: '#FFFFFF',
            padding: '16px 34px',
            borderRadius: 18,
            fontSize: 38,
            fontWeight: 800,
            lineHeight: 1.35,
            textAlign: 'center',
            boxShadow: '0 10px 26px rgba(18,35,59,0.2)',
          }}
        >
          {sub}
        </div>
      ) : (
        <div style={{height: 84}} />
      )}

      <div
        style={{
          fontSize: 22,
          fontWeight: 600,
          color: C.muted,
          textAlign: 'center',
          letterSpacing: 0.5,
        }}
      >
        资料来源：人民雄安网 12月1日报道 · 淀边儿生活整理（AI 辅助配音）· 以官方发布为准
      </div>
    </div>
  );
};

const XiongXinVideo: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const sec = frame / fps;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: C.bg,
        fontFamily: FONT,
        backgroundImage: `linear-gradient(${C.grid} 1px, transparent 1px), linear-gradient(90deg, ${C.grid} 1px, transparent 1px)`,
        backgroundSize: '48px 48px',
      }}
    >
      <Audio src={staticFile('vo.mp3')} volume={1.0} />
      <Audio src={staticFile('sfx.wav')} volume={0.6} />
      <TopBar sec={sec} />

      <SceneWrap index={0} sec={sec} watermark="350">
        <Scene0Hook sec={sec} />
      </SceneWrap>
      <SceneWrap index={1} sec={sec} watermark="55032">
        <Scene1Launch sec={sec} />
      </SceneWrap>
      <SceneWrap index={2} sec={sec} watermark="88">
        <Scene2Test88 sec={sec} />
      </SceneWrap>
      <SceneWrap index={3} sec={sec} watermark="342">
        <Scene3Route sec={sec} />
      </SceneWrap>
      <SceneWrap index={4} sec={sec} watermark="06">
        <Scene4StationsAndCTA sec={sec} />
      </SceneWrap>

      <SubtitleAndFooter sec={sec} />
    </AbsoluteFill>
  );
};

const Root: React.FC = () => (
  <Composition
    id="XiongXinTest"
    component={XiongXinVideo}
    durationInFrames={TOTAL_FRAMES}
    fps={FPS}
    width={W}
    height={H}
  />
);

registerRoot(Root);
