# OmniVoice 本地语音合成引擎（项目根目录自包含）

所有环境、模型权重缓存、锁定声纹与试听输出均隔离在本目录 `omnivoice/` 内（已在根 `.gitignore` 中忽略 `.conda/`、`hf_cache/`、`out/`）：

- `.conda/`：Python 3.11 + `torch 2.9.1+cu126` + `torchaudio` + `omnivoice 0.2.1`
- `hf_cache/`：Hugging Face 模型权重缓存目录（`HF_HOME`）
- `voices/`：已锁定的可复用声纹（如 `male_young_low.pt`）
- `out/`：试听输出目录
- **`tts.py`**：**跨项目正式入口**（已配套全局 Skill `~/.agents/skills/omnivoice-tts/SKILL.md`，可在任意项目调用，默认使用锁定声纹 `male_young_low` 并支持导出 `.wav`/`.mp3` 与句级 `timeline.json`）
- `test_xiongan.py`：最初的多音色批量对比测试脚本

## 0. 跨项目通用调用（`tts.py`，推荐）

```powershell
# 查看已保存声纹
& ".\omnivoice\.conda\python.exe" ".\omnivoice\tts.py" --list-voices

# 按行分段合成多行口播稿 + 导出句级时间轴（可输出到任意目录）
& ".\omnivoice\.conda\python.exe" ".\omnivoice\tts.py" `
  --text-file "script.txt" --speed 1.06 --pause-ms 180 --out "out.wav" --timeline "timeline.json"
```

---

## 1. 一键生成 3 种音色对比试听

在项目根目录 PowerShell 中运行（国内建议先设 `HF_ENDPOINT`）：

```powershell
$env:HF_ENDPOINT = "https://hf-mirror.com"
& ".\omnivoice\.conda\python.exe" ".\omnivoice\test_xiongan.py" --demo-all
```

会在 `omnivoice/out/` 生成：
- `sample_male.wav`（男、青年、中音调）
- `sample_female.wav`（女、青年、中音调）
- `sample_hebei.wav`（男、青年、石家庄话）

## 2. 单条合成（自定义口播文本）

```powershell
& ".\omnivoice\.conda\python.exe" ".\omnivoice\test_xiongan.py" `
  --text "今天带大家看一件和雄安车主有关的事，融智路这一段要断交到年底。" `
  --instruct "男, 青年, 中音调" `
  --speed 1.05 `
  --out ".\omnivoice\out\custom.wav"
```

可用声音设计标签（常用中文）：
- 性别：`男` / `女`
- 年龄：`儿童` / `少年` / `青年` / `中年` / `老年`
- 音调：`极低音调` / `低音调` / `中音调` / `高音调` / `极高音调`
- 风格/方言：`耳语`、`石家庄话`、`东北话`、`济南话`、`河南话`、`四川话` 等

## 3. 零样本克隆自己的声音

录一段 5～10 秒环境安静、口齿清晰的说话音频（如 `my_voice.wav`），搭配准确文字稿运行：

```powershell
& ".\omnivoice\.conda\python.exe" ".\omnivoice\test_xiongan.py" `
  --ref ".\omnivoice\my_voice.wav" `
  --ref-text "大家好，我是淀边儿生活，今天说说雄安的新变化。" `
  --text "在雄安生活的朋友注意了，北京的事，现在拨一二三四五转三号键就能办。" `
  --out ".\omnivoice\out\my_clone.wav"
```

## 4. 启动本地网页界面（Gradio WebUI）

```powershell
$env:HF_HOME = "$PWD\omnivoice\hf_cache"
$env:KMP_DUPLICATE_LIB_OK = "TRUE"
$env:HF_ENDPOINT = "https://hf-mirror.com"
& ".\omnivoice\.conda\Scripts\omnivoice-demo.exe" --ip 127.0.0.1
```

> 许可提示：OmniVoice 代码为 Apache-2.0，但预训练模型权重受训练数据协议约束为非商用（CC-BY-NC）。本环境适合本地试听与效果验证；正式商业化量产前需核对模型卡最新授权或改用真人配音/商用合规方案。
