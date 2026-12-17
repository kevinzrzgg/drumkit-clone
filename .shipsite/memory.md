# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-17 · Drumkit Clone 的设计方向定为「highlighter-on-the-break」：荧光黄场 #f3cd2e、纸白工作台卡、波形上的黄色切片标记（同时是 logo、垫子亮色和进度条）。不要改成硬件面板或暗场摄影。 — why: 标记线来自切样这件事本身，竞品都是黑底工程界面；工具画成乐器属于“服装”，且本工作区 deck/mixer/console 工作台已重复出现。 (from run_9ede9aee-785-design)

## Open issues
- 2026-12-17 · 首页首屏只渲染过一次（额度已用完），渲染测得的问题（手机 390 横向溢出、第一操作过半屏、垫子 hover 读成禁用、缺错误时刻与结果到达动效）只能靠文档修正，不能重画；下一轮若要改构图需用新额度。 — why: 设计阶段每个文档只有一次 render_draft；修正已写进文档的「首页绘制后的修正」一节，工程师照文档做。 (from run_9ede9aee-785-design)

## Lessons
- 2026-12-17 · 写 design_system 这类大段 JSON 时少一个右括号会让后面的字段被吞进前一个对象里而不报错；交付前用 read_design 逐字段读回确认。 — why: 本轮首次草稿就出现这种情况，靠读回才发现。 (from run_9ede9aee-785-design)
