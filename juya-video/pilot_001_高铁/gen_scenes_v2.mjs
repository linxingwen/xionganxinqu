// v2 场景卡生成器（r3）：8 张 1080×1920，其中 7 张为「时间纯函数动画」卡（window.__render(t)）
// 地图为示意画法（非比例）；卡2 用 P2 投影（整体上移避让字幕区），卡6 用 P 投影（已验收布局）
import fs from 'node:fs';

// ---------- 投影（示意，非比例）：lon/lat → px ----------
const mkProj = (yBase, k) => (lon, lat) =>
  [Math.round(540 + (lon - 115.4) * 160), Math.round(yBase + (40.35 - lat) * k)];
const P = mkProj(300, 150);   // 卡6 通道图（已验收）
const P2 = mkProj(500, 143);  // 卡2 线路图

// 雄商段 16 站（官方站序）；M = 图上标名的大站
const STATIONS = [
  ['雄安', 115.86, 38.95, 'M'], ['任丘西', 116.10, 38.68], ['肃宁河间', 116.08, 38.42],
  ['深州东', 115.60, 38.00], ['衡水南', 115.70, 37.72, 'M'], ['枣强南', 115.72, 37.50],
  ['清河西', 115.90, 37.06], ['临清东', 115.70, 36.85], ['聊城西', 115.98, 36.45],
  ['阳谷东', 115.79, 36.20], ['台前东', 115.87, 35.99], ['梁山', 116.09, 35.80],
  ['郓城', 115.90, 35.58], ['菏泽东', 115.58, 35.24, 'M'], ['曹县西', 115.73, 34.92], ['商丘', 115.65, 34.44, 'M'],
];
const ctx = {
  beijing: P(116.40, 39.90), shijiazhuang: P(114.51, 38.05), zhengzhou: P(113.65, 34.75),
  jinan: P(117.00, 36.65), xuzhou: P(117.18, 34.26),
};
const ctx2 = {
  beijing: P2(116.40, 39.90), shijiazhuang: P2(114.51, 38.05), zhengzhou: P2(113.65, 34.75),
  jinan: P2(117.00, 36.65), xuzhou: P2(117.18, 34.26),
};
const route = STATIONS.map(s => P(s[1], s[2]));    // 卡6 用（雄安/商丘端点）
const route2 = STATIONS.map(s => P2(s[1], s[2]));  // 卡2 用
const fracsOf = rt => {
  const cum = [0];
  for (let i = 1; i < rt.length; i++) {
    const dx = rt[i][0] - rt[i - 1][0], dy = rt[i][1] - rt[i - 1][1];
    cum.push(cum[i - 1] + Math.hypot(dx, dy));
  }
  return cum.map(c => +(c / cum[cum.length - 1]).toFixed(4));
};
const FRACS2 = fracsOf(route2);
const MAJOR = STATIONS.map((s, i) => (s[3] === 'M' ? i : -1)).filter(i => i >= 0);
const pts = (proj, a) => a.map(([lon, lat]) => proj(lon, lat).join(',')).join(' ');

// ---------- 共用 ----------
const CSS = `
  * { margin:0; padding:0; box-sizing:border-box; }
  body { background:#333; }
  #cover { position:absolute; left:60px; top:40px; width:1080px; height:1920px;
    background:linear-gradient(175deg,#4f2e0d 0%,#7c4c13 42%,#a9641c 72%,#c67d24 100%);
    font-family:'PingFang SC','Microsoft YaHei',sans-serif; color:#fff; overflow:hidden; }
  .brand { position:absolute; top:110px; left:0; right:0; text-align:center;
    font-size:34px; font-weight:700; letter-spacing:14px; color:rgba(255,255,255,.92); }
  .footer { position:absolute; bottom:120px; left:0; right:0; text-align:center;
    font-size:26px; letter-spacing:3px; color:rgba(255,255,255,.72); }
  .pill { display:inline-block; border:3px solid rgba(255,255,255,.85); border-radius:999px;
    padding:14px 44px; font-size:40px; font-weight:700; letter-spacing:6px; }
  .hero { font-weight:900; line-height:1.05; letter-spacing:6px; }
  .lbl { font-size:34px; letter-spacing:4px; color:rgba(255,255,255,.88); }
  .card { background:rgba(255,255,255,.10); border:2px solid rgba(255,255,255,.22); border-radius:28px; }
  .el { position:absolute; will-change:transform,opacity; }
  svg text { font-family:'PingFang SC','Microsoft YaHei',sans-serif; }
`;
const EASE = `const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const seg=(t,a,b)=>clamp((t-a)/(b-a),0,1);
const ease=x=>1-Math.pow(1-x,3);
const st=(el,o)=>{for(const k in o)el.style[k]=o[k];};
const show=(el,p,dy=0,sc=1)=>{el.style.opacity=p;el.style.transform='translateY('+((1-p)*dy)+'px) scale('+(sc-(sc-1)*p)+')';};`;

const page = (body, script = '') => `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><style>${CSS}</style></head>
<body><div id="cover">
<div class="brand">淀 边 儿 生 活</div>
${body}
<div class="footer" id="footer">淀边儿生活整理 · 以官方发布为准</div>
</div><script>${EASE}
${script}
if (window.__render) __render(0);
</script></body></html>`;

// ---------- 卡1 片头（0-7.69s） ----------
const scene1 = page(`
  <div class="el" style="left:0;right:0;top:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:52px;">
    <span class="pill" id="p1">京港高铁雄商段</span>
    <div class="hero" id="h" style="font-size:190px;">高铁南下</div>
    <div id="dv" style="width:560px;border-top:2px solid rgba(255,255,255,.4);"></div>
    <div class="lbl" id="s1" style="font-size:44px;">9月28日 正式开通运营</div>
    <div class="lbl" id="s2" style="font-size:32px;color:rgba(255,255,255,.75);">60 秒看懂这条新线</div>
  </div>`,
  `const g=id=>document.getElementById(id);
  __render=t=>{
    show(g('p1'),seg(t,0.3,1.1),36);
    show(g('h'),seg(t,0.8,2.0),60,0.94);
    st(g('dv'),{transform:'scaleX('+ease(seg(t,1.6,2.6))+')',opacity:seg(t,1.6,2.6)});
    show(g('s1'),seg(t,2.1,2.9),30);
    show(g('s2'),seg(t,2.6,3.4),24);
    st(g('footer'),{opacity:0.72*seg(t,0.2,0.8)});
  };`);

// ---------- 卡2 线路地图（7.69-15.79s）：线路生长 + 大站逐个点亮 ----------
const stationSvg2 = STATIONS.map((s, i) => {
  const [x, y] = route2[i]; const major = s[3] === 'M';
  let label = '';
  if (major) {
    if (i === 0) label = `<text id="t${i}" x="${x - 16}" y="${y - 30}" font-size="34" font-weight="900" fill="#ffffff" text-anchor="end" opacity="0">${s[0]}</text>`;
    else if (i === STATIONS.length - 1) label = `<text id="t${i}" x="${x - 26}" y="${y + 10}" font-size="34" font-weight="900" fill="#ffffff" text-anchor="end" opacity="0">${s[0]}</text>`;
    else label = `<text id="t${i}" x="${x + 22}" y="${y + 12}" font-size="34" font-weight="900" fill="#ffffff" opacity="0">${s[0]}</text>`;
  }
  return `<circle id="d${i}" cx="${x}" cy="${y}" r="${major ? 13 : 7}" fill="#ffca7a" stroke="#5c3410" stroke-width="3" opacity="0"/>${label}`;
}).join('\n');
const ctxDot = (p, name, dx, dy) =>
  `<circle cx="${p[0]}" cy="${p[1]}" r="8" fill="rgba(255,255,255,.5)"/>
   <text x="${p[0] + dx}" y="${p[1] + dy}" font-size="28" fill="rgba(255,255,255,.65)">${name}</text>`;
const scene2 = page(`
  <div class="el" id="title" style="left:0;right:0;top:150px;text-align:center;">
    <div class="hero" style="font-size:80px;">雄安 → 商丘</div>
  </div>
  <div class="el card" id="stats" style="left:90px;right:90px;top:280px;padding:22px 20px 24px;text-align:center;white-space:nowrap;">
    <div class="lbl" style="font-size:26px;color:rgba(255,255,255,.75);margin-bottom:10px;">经沧州 · 衡水 · 邢台 · 聊城 · 濮阳 · 济宁 · 菏泽</div>
    <div style="display:flex;justify-content:space-around;">
      <div><div class="hero" style="font-size:72px;">552<span style="font-size:34px;">公里</span></div><div class="lbl" style="font-size:28px;">正线全长</div></div>
      <div><div class="hero" style="font-size:72px;">350<span style="font-size:34px;">km/h</span></div><div class="lbl" style="font-size:28px;">设计时速</div></div>
      <div><div class="hero" style="font-size:72px;">16<span style="font-size:34px;">座</span></div><div class="lbl" style="font-size:28px;">沿线车站</div></div>
    </div>
  </div>
  <svg class="el" style="left:0;top:0;" width="1080" height="1920" viewBox="0 0 1080 1920">
    <line id="gx1" x1="${ctx2.beijing[0]}" y1="${ctx2.beijing[1]}" x2="${ctx2.shijiazhuang[0]}" y2="${ctx2.shijiazhuang[1]}" stroke="rgba(255,255,255,.28)" stroke-width="4" stroke-dasharray="2 14"/>
    <line id="gx2" x1="${ctx2.shijiazhuang[0]}" y1="${ctx2.shijiazhuang[1]}" x2="${ctx2.zhengzhou[0]}" y2="${ctx2.zhengzhou[1]}" stroke="rgba(255,255,255,.28)" stroke-width="4" stroke-dasharray="2 14"/>
    <line id="jh1" x1="${ctx2.beijing[0]}" y1="${ctx2.beijing[1]}" x2="${ctx2.jinan[0]}" y2="${ctx2.jinan[1]}" stroke="rgba(255,255,255,.28)" stroke-width="4" stroke-dasharray="2 14"/>
    <line id="jh2" x1="${ctx2.jinan[0]}" y1="${ctx2.jinan[1]}" x2="${ctx2.xuzhou[0]}" y2="${ctx2.xuzhou[1]}" stroke="rgba(255,255,255,.28)" stroke-width="4" stroke-dasharray="2 14"/>
    ${ctxDot(ctx2.beijing, '北京', -110, -16)}${ctxDot(ctx2.shijiazhuang, '石家庄', -124, 8)}
    ${ctxDot(ctx2.zhengzhou, '郑州', -92, 30)}${ctxDot(ctx2.jinan, '济南', 22, -14)}${ctxDot(ctx2.xuzhou, '徐州', 22, -20)}
    <polyline id="routeUnder" points="${route2.map(p => p.join(',')).join(' ')}" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
    <polyline id="route" points="${route2.map(p => p.join(',')).join(' ')}" fill="none" stroke="#ffd9a0" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
    ${stationSvg2}
  </svg>`,
  `const g=id=>document.getElementById(id);
  const route=g('route'), under=g('routeUnder');
  const LEN=route.getTotalLength();
  route.style.strokeDasharray=LEN; route.style.strokeDashoffset=LEN;
  const fr=${JSON.stringify(FRACS2)};
  const majors=${JSON.stringify(MAJOR)};
  __render=t=>{
    st(g('title'),{opacity:seg(t,0.2,0.9)});
    const p=ease(seg(t,0.7,4.3));
    route.style.strokeDashoffset=LEN*(1-p);
    st(under,{opacity:0.9*seg(t,0.5,1.0)});
    for(let i=0;i<16;i++){
      const on=seg(p,fr[i]-0.004,Math.min(fr[i]+0.05,1.0001));
      st(g('d'+i),{opacity:on});
    }
    for(const i of majors){ st(g('t'+i),{opacity:seg(p,fr[i]-0.004,Math.min(fr[i]+0.06,1.0001))}); }
    ['gx1','gx2','jh1','jh2'].forEach((id,i)=>st(g(id),{opacity:seg(t,0.3+i*0.08,1.0+i*0.08)}));
    show(g('stats'),seg(t,5.0,5.9),40);
    st(g('footer'),{opacity:0.72*seg(t,0.2,0.8)});
  };`);

// ---------- 卡3 运力（15.79-19.79s） ----------
const scene3 = page(`
  <div class="el" style="left:0;right:0;top:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:44px;">
    <span class="pill" id="p">开通运营初期</span>
    <div><span class="hero" id="n" style="font-size:320px;display:inline-block;">0</span><span class="hero" id="u" style="font-size:130px;">列</span></div>
    <div class="lbl" id="l" style="font-size:46px;">每日最高开行动车组列车</div>
  </div>`,
  `const g=id=>document.getElementById(id);
  __render=t=>{
    show(g('p'),seg(t,0.2,0.8),30);
    const p=ease(seg(t,0.6,2.1));
    st(g('n'),{opacity:seg(t,0.5,0.9),transform:'scale('+(0.92+0.08*p)+')'});
    g('n').textContent=Math.round(46*p);
    show(g('u'),seg(t,0.9,1.3),0);
    show(g('l'),seg(t,1.9,2.5),26);
    st(g('footer'),{opacity:0.72*seg(t,0.2,0.8)});
  };`);

// ---------- 卡4 时距（19.79-28.15s） ----------
const row4 = (id, dest, h, m, fmt, at, top) => `
  <div class="el card" id="${id}" style="left:110px;top:${top}px;width:860px;padding:36px 56px;display:flex;justify-content:space-between;align-items:center;">
    <div class="lbl" style="font-size:48px;font-weight:700;">${dest}</div>
    <div class="hero" style="font-size:92px;" data-h="${h}" data-m="${m}">${
      fmt === 'm'
        ? `<span id="${id}m">0</span><span style="font-size:52px;">分钟</span>`
        : `<span id="${id}h">0</span><span style="font-size:52px;">小时</span><span id="${id}m">0</span><span style="font-size:52px;">分</span>`
    }</div>
  </div>`;
const scene4 = page(`
  <div class="el" id="title" style="left:0;right:0;top:330px;text-align:center;"><div class="hero" style="font-size:72px;">从雄安出发 · 最快可达</div></div>
  ${row4('r1', '衡水南', 0, 41, 'm', 1.3, 560)}
  ${row4('r2', '菏泽东', 1, 59, 'hm', 3.3, 830)}
  ${row4('r3', '商丘', 2, 27, 'hm', 5.5, 1100)}`,
  `const g=id=>document.getElementById(id);
  const rows=[['r1',1.3],['r2',3.3],['r3',5.5]];
  __render=t=>{
    st(g('title'),{opacity:seg(t,0.2,0.9)});
    for(const[id,at]of rows){
      const p=ease(seg(t,at,at+0.8));
      st(g(id),{opacity:p,transform:'translateY('+((1-p)*140)+'px)'});
      const q=ease(seg(t,at+0.15,at+1.2));
      const box=g(id).querySelector('.hero');
      const mh=g(id+'h'), mm=g(id+'m');
      if(mh)mh.textContent=Math.round(+box.dataset.h*q);
      mm.textContent=Math.round(+box.dataset.m*q);
    }
    st(g('footer'),{opacity:0.72*seg(t,0.2,0.8)});
  };`);

// ---------- 卡5 远达（28.15-35.56s） ----------
const scene5 = page(`
  <div class="el" style="left:0;right:0;top:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:56px;">
    <span class="pill" id="p">首次开行 · 经雄商段等线路</span>
    <svg width="900" height="150" viewBox="0 0 900 150" id="arr">
      <line id="ln" x1="60" y1="75" x2="60" y2="75" stroke="#ffd9a0" stroke-width="9" stroke-linecap="round"/>
      <polygon id="hd" points="840,75 790,50 790,100" fill="#ffd9a0" opacity="0"/>
      <text x="60" y="34" font-size="34" font-weight="900" fill="#fff" text-anchor="middle">雄安</text>
      <text x="840" y="34" font-size="34" font-weight="900" fill="#fff" text-anchor="middle" id="tb" opacity="0">上海虹桥</text>
    </svg>
    <div><span class="hero" id="hh" style="font-size:170px;">0</span><span class="hero" style="font-size:90px;">小时</span><span class="hero" id="mm" style="font-size:170px;">0</span><span class="hero" style="font-size:90px;">分</span></div>
    <div class="lbl" id="l" style="font-size:44px;">最快可达</div>
  </div>`,
  `const g=id=>document.getElementById(id);
  __render=t=>{
    show(g('p'),seg(t,0.2,0.9),30);
    const p=ease(seg(t,0.9,2.6));
    g('ln').setAttribute('x2',60+(780-60)*p);
    st(g('hd'),{opacity:seg(p,0.96,1)});
    st(g('tb'),{opacity:seg(p,0.85,1)});
    const q=ease(seg(t,2.3,3.9));
    g('hh').textContent=Math.round(7*q); g('mm').textContent=Math.round(23*q);
    show(g('l'),seg(t,4.0,4.6),24);
    st(g('footer'),{opacity:0.72*seg(t,0.2,0.8)});
  };`);

// ---------- 卡6 通道地图（35.56-46.10s）：已验收布局，仅端点随 P ----------
const jingGuang = pts(P, [[116.40, 39.90], [114.51, 38.05], [113.65, 34.75]]);
const jingHu = pts(P, [[116.40, 39.90], [117.00, 36.65], [117.18, 34.26]]);
const jingGang = pts(P, [[116.40, 39.90], [115.86, 38.95], [115.65, 34.44]]);
const scene6 = page(`
  <div class="el" id="title" style="left:0;right:0;top:170px;text-align:center;"><div class="hero" style="font-size:62px;">京广与京沪之间，补上了这一纵</div></div>
  <svg class="el" style="left:0;top:0;" width="1080" height="1920" viewBox="0 0 1080 1920">
    <polyline id="kg" points="${jingGuang}" fill="none" stroke="rgba(255,255,255,.4)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <polyline id="jh" points="${jingHu}" fill="none" stroke="rgba(255,255,255,.4)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <polyline id="jg" points="${jingGang}" fill="none" stroke="#ffd9a0" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
    ${ctxDot(ctx.shijiazhuang, '石家庄', -124, 8)}${ctxDot(ctx.zhengzhou, '郑州', -92, 44)}
    ${ctxDot(ctx.jinan, '济南', 22, -14)}${ctxDot(ctx.xuzhou, '徐州', 22, 40)}
    <circle cx="${ctx.beijing[0]}" cy="${ctx.beijing[1]}" r="10" fill="rgba(255,255,255,.85)"/><text x="${ctx.beijing[0] - 20}" y="${ctx.beijing[1] - 24}" font-size="30" fill="rgba(255,255,255,.85)" text-anchor="end">北京</text>
    <circle id="xa" cx="${route[0][0]}" cy="${route[0][1]}" r="11" fill="#ffca7a" opacity="0"/><text id="xat" x="${route[0][0] - 20}" y="${route[0][1] - 26}" font-size="32" font-weight="900" fill="#fff" text-anchor="end" opacity="0">雄安</text>
    <circle id="sq" cx="${route[15][0]}" cy="${route[15][1]}" r="11" fill="#ffca7a" opacity="0"/><text id="sqt" x="${route[15][0] + 22}" y="${route[15][1] + 44}" font-size="32" font-weight="900" fill="#fff" opacity="0">商丘</text>
    <text id="kgt" x="240" y="600" font-size="34" fill="rgba(255,255,255,.75)" opacity="0">京广通道</text>
    <text id="jht" x="840" y="720" font-size="34" fill="rgba(255,255,255,.75)" opacity="0">京沪通道</text>
    <text id="jgt" x="640" y="1110" font-size="36" font-weight="900" fill="#ffd9a0" opacity="0">京港高铁</text>
  </svg>
  <div class="el card" id="stamp" style="left:170px;right:170px;top:1270px;padding:28px 30px;text-align:center;transform:rotate(-2deg);">
    <span class="hero" style="font-size:96px;">第3条</span>
    <div class="lbl" style="font-size:42px;font-weight:700;">北京南下高铁通道</div>
  </div>`,
  `const g=id=>document.getElementById(id);
  const jg=g('jg'); const LEN=jg.getTotalLength();
  jg.style.strokeDasharray=LEN; jg.style.strokeDashoffset=LEN;
  __render=t=>{
    st(g('title'),{opacity:seg(t,0.2,0.9)});
    ['kg','jh'].forEach((id,i)=>st(g(id),{opacity:seg(t,0.4+i*0.25,1.1+i*0.25)}));
    st(g('kgt'),{opacity:seg(t,1.2,1.8)}); st(g('jht'),{opacity:seg(t,1.5,2.1)});
    const p=ease(seg(t,1.6,4.4));
    jg.style.strokeDashoffset=LEN*(1-p);
    st(g('xa'),{opacity:seg(p,0.32,0.4)}); st(g('xat'),{opacity:seg(p,0.32,0.4)});
    st(g('sq'),{opacity:seg(p,0.95,1)}); st(g('sqt'),{opacity:seg(p,0.95,1)});
    st(g('jgt'),{opacity:seg(t,4.6,5.3)});
    const q=seg(t,6.6,7.6);
    st(g('stamp'),{opacity:q,transform:'rotate(-2deg) scale('+(0.9+0.1*ease(q))+')'});
    st(g('footer'),{opacity:0.72*seg(t,0.2,0.8)});
  };`);

// ---------- 卡7 展望（46.10-54.74s） ----------
const row7 = (id, name, year, at, top) => `
  <div class="el card" id="${id}" style="left:110px;top:${top}px;width:860px;padding:36px 56px;display:flex;justify-content:space-between;align-items:center;">
    <div class="lbl" style="font-size:50px;font-weight:700;">${name}</div>
    <div class="hero" style="font-size:92px;">${year}<span style="font-size:50px;">年</span></div>
  </div>`;
const scene7 = page(`
  <div class="el" id="title" style="left:0;right:0;top:380px;text-align:center;"><div class="hero" style="font-size:76px;">往后 · 预计建成通车</div></div>
  ${row7('r1', '雄忻高铁', 2027, 0.8, 640)}
  ${row7('r2', '津潍高铁', 2027, 2.5, 910)}
  ${row7('r3', '石雄城际', 2028, 4.9, 1180)}`,
  `const g=id=>document.getElementById(id);
  __render=t=>{
    st(g('title'),{opacity:seg(t,0.2,0.9)});
    for(const[id,at]of[['r1',0.8],['r2',2.5],['r3',4.9]]){
      const p=ease(seg(t,at,at+0.8));
      st(g(id),{opacity:p,transform:'translateY('+((1-p)*120)+'px)'});
    }
    st(g('footer'),{opacity:0.72*seg(t,0.2,0.8)});
  };`);

// ---------- 卡8 片尾（54.74-62.56s）：静态 ----------
const scene8 = page(`
  <div style="position:absolute;left:0;right:0;top:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:64px;">
    <div class="hero" style="font-size:96px;letter-spacing:16px;">淀边儿生活</div>
    <div style="width:560px;border-top:2px solid rgba(255,255,255,.4);"></div>
    <div class="card" style="padding:56px 64px;display:flex;flex-direction:column;gap:36px;">
      <div class="lbl" style="font-size:38px;">资料来源：人民雄安网 2026年9月28日报道</div>
      <div class="lbl" style="font-size:38px;">示意图非比例绘制 · 以官方发布为准</div>
      <div class="lbl" style="font-size:38px;">淀边儿生活整理 · AI辅助制作</div>
    </div>
    <div class="lbl" style="font-size:32px;">雄安本地信息 · 持续更新</div>
  </div>`,
  `__render=t=>{document.getElementById('footer').style.opacity=0.72;};`);

const scenes = [scene1, scene2, scene3, scene4, scene5, scene6, scene7, scene8];
fs.mkdirSync('scenes_v2', { recursive: true });
scenes.forEach((html, i) => fs.writeFileSync(`scenes_v2/scene${i + 1}.html`, html));
console.log('written ' + scenes.length + ' v2 scenes (r3)');
