// 生成 8 张 1080×1920 场景卡 HTML —— 橙色系，与公众号封面/配图同设计语言
// 用法: node gen_scenes.mjs  （在 pilot_001_高铁 目录下运行）
import fs from 'node:fs';

const CSS = `
  * { margin:0; padding:0; box-sizing:border-box; }
  body { background:#333; }
  #cover {
    position:relative; width:1080px; height:1920px;
    background:linear-gradient(175deg,#4f2e0d 0%,#7c4c13 42%,#a9641c 72%,#c67d24 100%);
    font-family:'PingFang SC','Microsoft YaHei',sans-serif; color:#ffffff; overflow:hidden;
  }
  .brand { position:absolute; top:110px; left:0; right:0; text-align:center;
    font-size:34px; font-weight:700; letter-spacing:14px; color:rgba(255,255,255,.92); }
  .footer { position:absolute; bottom:120px; left:0; right:0; text-align:center;
    font-size:26px; letter-spacing:3px; color:rgba(255,255,255,.72); }
  .pill { display:inline-block; border:3px solid rgba(255,255,255,.85); border-radius:999px;
    padding:14px 44px; font-size:40px; font-weight:700; letter-spacing:6px; }
  .center { position:absolute; top:0; left:0; right:0; bottom:0;
    display:flex; flex-direction:column; align-items:center; justify-content:center; gap:56px; }
  .hero { font-weight:900; line-height:1.05; letter-spacing:6px; }
  .lbl { font-size:34px; letter-spacing:4px; color:rgba(255,255,255,.88); }
  .divider { width:560px; border-top:2px solid rgba(255,255,255,.4); }
  .card { background:rgba(255,255,255,.10); border:2px solid rgba(255,255,255,.22);
    border-radius:28px; }
`;

const page = body => `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><style>${CSS}</style></head>
<body><div id="cover">
<div class="brand">淀 边 儿 生 活</div>
${body}
<div class="footer">淀边儿生活整理 · 以官方发布为准</div>
</div></body></html>`;

const scenes = [
  // 1 片头 0.00-7.69
  page(`
  <div class="center">
    <span class="pill">京港高铁雄商段</span>
    <div class="hero" style="font-size:190px;">高铁南下</div>
    <div class="divider"></div>
    <div class="lbl" style="font-size:44px;">9月28日 正式开通运营</div>
  </div>`),

  // 2 线路 7.69-15.79
  page(`
  <div class="center" style="gap:48px;">
    <div class="hero" style="font-size:88px;">雄安 → 商丘</div>
    <div class="card" style="padding:40px 48px; display:flex; gap:44px; text-align:center; white-space:nowrap;">
      <div><div class="hero" style="font-size:96px;">552<span style="font-size:40px;">公里</span></div><div class="lbl">正线全长</div></div>
      <div><div class="hero" style="font-size:96px;">350<span style="font-size:40px;">km/h</span></div><div class="lbl">设计时速</div></div>
      <div><div class="hero" style="font-size:96px;">16<span style="font-size:40px;">座</span></div><div class="lbl">沿线车站</div></div>
    </div>
    <div class="lbl" style="font-size:32px;">经沧州 · 衡水 · 邢台 · 聊城 · 濮阳 · 济宁 · 菏泽</div>
  </div>`),

  // 3 运力 15.79-19.79
  page(`
  <div class="center" style="gap:40px;">
    <span class="pill">开通运营初期</span>
    <div><span class="hero" style="font-size:320px;">46</span><span class="hero" style="font-size:130px;">列</span></div>
    <div class="lbl" style="font-size:46px;">每日最高开行动车组列车</div>
  </div>`),

  // 4 时距 19.79-28.15
  page(`
  <div class="center" style="gap:44px;">
    <div class="hero" style="font-size:72px;">从雄安出发 · 最快可达</div>
    <div class="card" style="width:860px; padding:40px 60px; display:flex; justify-content:space-between; align-items:center;">
      <div class="lbl" style="font-size:48px; font-weight:700;">衡水南</div>
      <div class="hero" style="font-size:96px;">41分钟</div>
    </div>
    <div class="card" style="width:860px; padding:40px 60px; display:flex; justify-content:space-between; align-items:center;">
      <div class="lbl" style="font-size:48px; font-weight:700;">菏泽东</div>
      <div class="hero" style="font-size:96px;">1小时59分</div>
    </div>
    <div class="card" style="width:860px; padding:40px 60px; display:flex; justify-content:space-between; align-items:center;">
      <div class="lbl" style="font-size:48px; font-weight:700;">商丘</div>
      <div class="hero" style="font-size:96px;">2小时27分</div>
    </div>
  </div>`),

  // 5 远达 28.15-35.56
  page(`
  <div class="center" style="gap:52px;">
    <span class="pill">首次开行 · 经雄商段等线路</span>
    <div class="hero" style="font-size:92px;">雄安 → 上海虹桥</div>
    <div class="divider"></div>
    <div><span class="hero" style="font-size:190px;">7小时</span><span class="hero" style="font-size:120px;">23分</span></div>
    <div class="lbl" style="font-size:44px;">最快可达</div>
  </div>`),

  // 6 意义 35.56-46.10
  page(`
  <div class="center" style="gap:48px;">
    <span class="pill">八纵八横 · 京港高铁一纵</span>
    <div class="lbl" style="font-size:46px; line-height:1.7; text-align:center;">填补京广、京沪两大干线之间的<br>路网空缺</div>
    <div class="divider"></div>
    <div><span class="hero" style="font-size:250px;">第3条</span></div>
    <div class="lbl" style="font-size:52px;">北京南下高铁通道</div>
  </div>`),

  // 7 展望 46.10-54.74
  page(`
  <div class="center" style="gap:44px;">
    <div class="hero" style="font-size:80px;">往后 · 预计建成通车</div>
    <div class="card" style="width:860px; padding:38px 60px; display:flex; justify-content:space-between; align-items:center;">
      <div class="lbl" style="font-size:50px; font-weight:700;">雄忻高铁</div>
      <div class="hero" style="font-size:92px;">2027年</div>
    </div>
    <div class="card" style="width:860px; padding:38px 60px; display:flex; justify-content:space-between; align-items:center;">
      <div class="lbl" style="font-size:50px; font-weight:700;">津潍高铁</div>
      <div class="hero" style="font-size:92px;">2027年</div>
    </div>
    <div class="card" style="width:860px; padding:38px 60px; display:flex; justify-content:space-between; align-items:center;">
      <div class="lbl" style="font-size:50px; font-weight:700;">石雄城际</div>
      <div class="hero" style="font-size:92px;">2028年</div>
    </div>
  </div>`),

  // 8 片尾 54.74-62.56
  page(`
  <div class="center" style="gap:64px;">
    <div class="hero" style="font-size:96px; letter-spacing:16px;">淀边儿生活</div>
    <div class="divider"></div>
    <div class="card" style="padding:56px 64px; display:flex; flex-direction:column; gap:36px;">
      <div class="lbl" style="font-size:38px;">资料来源：人民雄安网 2026年9月28日报道</div>
      <div class="lbl" style="font-size:38px;">示意图非比例绘制 · 以官方发布为准</div>
      <div class="lbl" style="font-size:38px;">淀边儿生活整理 · AI辅助制作</div>
    </div>
    <div class="lbl" style="font-size:32px;">雄安本地信息 · 持续更新</div>
  </div>`)
];

scenes.forEach((html, i) => fs.writeFileSync(`scenes/scene${i + 1}.html`, html));
console.log('written ' + scenes.length + ' scenes');
