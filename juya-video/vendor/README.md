# vendor — 外部技术仓库克隆区

视频线引入的外部仓库克隆在这里（每仓一个子目录，保留原 .git，根仓库不跟踪）。

## 约定

- **登记先于克隆**：每个仓库先按卡片格式登记进 `信息收集制作项目/GitHub仓库汇总.md`（链接/星数/许可证/用途/坑），克隆后在该卡片补一行「本地路径」。
- **许可证纪律**：MIT/Apache 系可直接搬代码；非商用许可（PolyForm Noncommercial 等）只借鉴方法、不抄代码——账号有变现规划，按商用从严。
- **用法边界**：这里放「拿来学/抄配方」的参考仓库。真正进生产管线的依赖（如未来 Remotion 工程的 package.json）装在具体工程里，不在本目录。
- 更新：进入子目录 `git pull` 即可；不用了整个子目录删掉，登记卡保留（写明弃用）。

## 目录清单

- `livecanvas/` — 2026-10-02 引入，pilot_001 v3 迭代用（Remotion 工程起点 + Emil Kowalski 系动效方法论；Live Photo 封装部分 macOS-only 未用）。使用记录见《短视频动画技术参考.md》。
- `video-shotcraft/` — 2026-12-05 引入（Apache-2.0），含镜头配方库（`gallery/`）、剪映草稿导出（`jianying-export/`）、BGM 样音（`assets/audio/bgm/`）与 `workbench/`，可复用。
- `vibe-motion-skills/` — 2026-12-05 引入（无 LICENSE，已停更），含 17 个动效 Skill 配方；**按商用纪律仅借鉴思路，不直接搬运代码**。
