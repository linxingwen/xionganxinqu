# pilot_009_cinema — K1 快速路还拆不拆？（雄县 6 份官网原文空间纪录片）

> **第 3 期正式作品**，严格执行 [`../README.md`](../README.md)「空间纪录片」叙事法与 `pilot_008_cinema/` 60fps 卫星地图渲染管线。

## 事实溯源（100% 出自 `信息收集制作项目/data/fulltext/`）

1. `xiongxian_content_159_61869_html.txt`（2022-03-09 不动产权属证书注销公告）：2019 年第 26 批次（`冀政雄安转征函〔2019〕036号`）`K1快速路一期` 涉及大营镇东河营村、昝岗镇孤庄头村，权属证书已于 2022 年注销清零；此后主库内 K1 主线新增征地公告为 0 条。
2. `xiongxian_content_159_65183_html.txt`（2023-09-22 预公告）& `xiongxian_content_159_65942_html.txt`（2023-11-20 `〔2023〕第186–190号`）：`昝岗E5(N11-N27)、N27(E5-K1)道路工程` 涉及袁庄、昝南、昝王庄、昝西、李林庄 5 村共 **12.43 公顷**（约 186.5 亩），其中仅李林庄含 0.40 公顷建设用地与宅基地补偿条款。
3. `xiongxian_content_159_68034_html.txt`（2024-04-03 预公告）& `xiongxian_content_159_68892_html.txt`（2024-04-20 `〔2024〕第123–127号`）：`中试基地（二期）项目` 涉及昝南、李林庄、小四方、刘神堂、孤庄头 5 村共 **39.06 公顷**（约 585.9 亩），第 127 号孤庄头村四至原文写明“北至 K1 快速路”，李林庄与孤庄头含宅基地房屋补偿安置条款。
4. `xiongxian_content_159_76032_html.txt`（2026-09-05 `〔2026〕61号` 32 个批次不动产注销公告）：同文核销第 10 项 `〔2025〕011号`（中试基地二期 5 村）与第 24 项 `〔2025〕034号`（昝岗 E5/N27 接 K1 道路 5 村），载明补偿到位、权属注销。

## 复跑命令（在项目根目录）

```powershell
& "omnivoice\.conda\python.exe" "omnivoice\tts.py" `
  --text-file "juya-video/pilot_009_cinema/vo_lines.txt" `
  --voice male_young_low --speed 0.95 --pause-ms 260 `
  --out "juya-video/pilot_009_cinema/vo.wav" `
  --timeline "juya-video/pilot_009_cinema/timeline.json"

& "omnivoice\.conda\python.exe" "juya-video/pilot_009_cinema/make_cinema_audio.py"
node "juya-video/pilot_009_cinema/render_preview.mjs"
node "juya-video/pilot_009_cinema/render_cinema.mjs"
node "juya-video/pilot_009_cinema/make_cover.mjs"
```
