# pilot_009_v2_cinema — K1 快速路到底还拆不拆？（高德实测坐标重制版）

> **第 3 期正式重制版**（替换旧版 `pilot_009_cinema/`），严格执行 [`../README.md`](../README.md)「空间纪录片」叙事法、`geo_lookup.mjs` 地理坐标零估算铁律，以及 `3:4` + `4:3` 双封面规范。

## 相比旧版的实质修正

1. **K1 真实走线**：通过高德 `Web服务` API 实测 `K1快速路辅路` 与 `涞河谷快速路辅路` 为同一坐标点，全线对应实景「涞河谷快速路」——从西北荣乌高速皮家营互通顺新盖房分洪道北岸斜向东南直抵雄安站南侧（[k1_true_axis.json](k1_true_axis.json)），不再使用旧版的假东西直线。
2. **沿线 8 个核心锚点 100% 实测 WGS-84**：
   - 修正 `孤庄头村`（西：`116.159042, 39.031846`）与 `李林庄村`（东：`116.170428, 39.032699`）的真实东西相对方位；
   - 精准落位 `皮家营互通`、`东河营村`、`雄安站`、`科创中心中试基地`、`袁庄村`、`昝王庄村` 及 `k1_east_ext.json` 东延路网。
3. **话术与安全区升级**：去掉旧版生造词“贴上园区”，全部改为大白话；字幕底边距底 `≥ 400px`，并同步输出 `1080×1440` 竖 3:4 与 `1440×1080` 横 4:3 双封面。

## 事实溯源（100% 出自 `信息收集制作项目/data/fulltext/`）

1. `xiongxian_content_159_61869_html.txt`（2022-03-09 注销公告）：2019 年第 26 批次（`冀政雄安转征函〔2019〕036号`）`K1快速路一期` 涉及东河营、孤庄头，2022 年证书已注销；近四年 K1 主线新增征地公告 `0` 条。
2. `xiongxian_content_159_65183_html.txt` / `65942_html.txt`（2023-11-20 `〔2023〕第186–190号`）：`昝岗E5(N11-N27)、N27(E5-K1)道路工程` 涉及 5 村共 `12.43` 公顷，仅李林庄含 `0.40` 公顷建设用地触及宅基地条款。
3. `xiongxian_content_159_68034_html.txt` / `68892_html.txt`（2024-04-20 `〔2024〕第123–127号`）：`中试基地（二期）项目` 涉及 5 村共 `39.06` 公顷，第 127 号孤庄头村写明“北至 K1 快速路”，孤庄头、李林庄两村含宅基地安置房条款。
4. `xiongxian_content_159_76032_html.txt`（2026-09-05 `〔2026〕61号`）：同文核销 `〔2025〕011号`（中试基地二期）与 `〔2025〕034号`（E5/N27 接 K1 道路），合同签完、补偿到位、权属注销。

## 复跑命令（在项目根目录）

```powershell
node juya-video/geo_lookup.mjs route "116.100175,39.062407" "116.155682,39.038725" --in-wgs84 --out "juya-video/pilot_009_v2_cinema/k1_true_axis.json"
node juya-video/geo_lookup.mjs route "116.155682,39.038725" "116.192262,39.027512" --in-wgs84 --out "juya-video/pilot_009_v2_cinema/k1_east_ext.json"

& "omnivoice\.conda\python.exe" "omnivoice\tts.py" `
  --text-file "juya-video/pilot_009_v2_cinema/vo_lines.txt" `
  --voice male_young_low --speed 0.95 --pause-ms 260 `
  --out "juya-video/pilot_009_v2_cinema/vo.wav" `
  --timeline "juya-video/pilot_009_v2_cinema/timeline.json"

& "omnivoice\.conda\python.exe" "juya-video/pilot_009_v2_cinema/make_cinema_audio.py"
node "juya-video/pilot_009_v2_cinema/render_preview.mjs"
node "juya-video/pilot_009_v2_cinema/render_cinema.mjs"
node "juya-video/pilot_009_v2_cinema/make_cover.mjs"
```
