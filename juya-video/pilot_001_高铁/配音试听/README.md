# 配音试听（pilot_001 口播句样品）

统一用口播第二句做样品，便于横向对比：「这条线北起雄安站，正线全长五百五十二公里，
设计时速三百五十公里，全线设十六座车站。」

## edge-tts（免费，即开即用，14 个中文音色到顶）

| 文件 | 音色 | 备注 |
|---|---|---|
| 01_云希 | 男·年轻明快 | v2/v3 现用 |
| 02_晓晓 | 女·温暖播音 | edge 女声里最稳 |
| 03_晓伊 | 女·年轻活泼 | |
| 04_云扬 | 男·新闻播音腔 | |
| 05_云健 | 男·浑厚大气 | |
| 06_晓北 | 女·东北口音 | 调性不符慎用 |

## 本地 GPT-SoVITS（`C:\manjuchuangzuoquanlilie\GPT-SoVITS-v2pro-20250604`）

| 文件 | 音色 | 已安装位置 | 版权备注 |
|---|---|---|---|
| 07_克隆演示 | 晓晓零样本克隆 | 无需安装 | 仅技术演示 |
| 08_对照 | edge 原版晓晓同句 | — | 对照 07 用 |
| 09_原神旁白 | 解说/旁白声 | GPT_weights_v4 + SoVITS_weights_v4 | 游戏 CV 克隆，**发布有风险** |
| 10_钟离播音腔 | 男·庄重播音 | 同上 | 同上 |
| 11_知性姐姐 | 女·知性播音 | GPT_weights_v2 + SoVITS_weights_v2 | X-D-Lab 出品，许可未标明 |

参考音频统一在 GPT-SoVITS 根目录 `voice_refs/`。API 用法：启动
`runtime/python.exe api_v2.py -p 9880` 后，`/set_gpt_weights`、`/set_sovits_weights`
热切模型，`POST /tts` 出声（中文 JSON 必须走 UTF-8 文件体，shell 直传会坏）。

## 想加新音色

音色库：ModelScope `aihobbyist/GPT-SoVITS_Model_Collection`（原神中文 263 个 + 星铁/
绝区零/明日方舟/崩坏三/雀魂等，约上千个，每包约 200MB zip）。安装套路同上：zip 里
ckpt/pth 按版本放权重目录、参考音频放 voice_refs。脚本参考 `C:\temp\gsv\` 下
download_models.py / install_models.py / gen_samples.py。

**注意**：zip 内 ckpt 是 `ZH-e10` 连字符、pth 是 `ZH_e10` 下划线，抄路径别抄混；
装好统一改 ASCII 文件名（现为 pangbai_/zhongli_/heartful_sister_*），中文文件名走
API 偶发 400。

## 稳参数变体（2026-10-02 二轮，修「音调怪」）

首轮 09-11 用默认采样（top_p=1.0）语调随机性大。变体统一：top_k=5、top_p=0.85、
temperature=0.85、speed=1.0（`_提速` 版 top_p=0.7 / temperature=0.75 / speed=1.1）。

| 文件 | 说明 |
|---|---|
| 09b/09c_旁白 | 10.6s / 10.1s |
| 10b/10c_钟离 | 8.9s / 8.1s |
| 11b/11c_知性姐姐 | 11.8s / 10.8s |

若稳参数版仍带「游戏腔」，那是参考音频语感所致，只能换角色/换参考或回到 edge-tts。

**红线提醒**：游戏/真人 CV 克隆音色用于公开发布的视频有人格权与版权风险——本地试听
随意，正式发布优先：自己的声音微调、有明确授权的音色、或 edge-tts/商业 API。
另：本机 RVC（`C:\manjuchuangzuoquanlilie\RVC20240604Nvidia\assets\weights`）有 4 个
已训练音色（guanguan/keruan/kiki/youzhan），可走「edge-tts 出声 → RVC 换音色」路线
（时长不变、字幕不用重排）。
