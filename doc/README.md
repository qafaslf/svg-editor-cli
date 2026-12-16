# SVG 编辑器 CLI：架构与过程记录

Git 仓库：<https://github.com/qafaslf/svg-editor-cli>

## 架构方案

### 模块划分

| 模块 | 目录 | 职责 |
|---|---|---|
| CLI 与应用服务 | `src/main.ts` | 读取命令行输入、解析引号参数、校验命令语法并调用文档/命令历史；输出统一错误前缀。 |
| 图形模型 | `src/Shape.ts`、`src/Rect.ts`、`src/Circle.ts`、`src/Ellipse.ts`、`src/Line.ts`、`src/Text.ts`、`src/Group.ts` | 封装图形属性及移动、缩放、属性修改、摘要显示；Group 递归管理子图形。 |
| 图形创建 | `src/ShapeFactory.ts` | 根据类型名创建六种内置图形。类型名分派集中在此，未来可以改成注册表。 |
| 文档与 SVG IO | `src/SvgDocument.ts` | 管理根节点、尺寸、id 查找、树遍历、SVG 解析和序列化。 |
| 命令抽象与历史 | `src/Command.ts`、`src/SnapshotCommand.ts`、`src/CommandHistory.ts` | Command 接口、快照事务和 undo/redo 历史；每条编辑命令作为一个可撤销事务。 |

```plantuml
@startuml
package "CLI / Application" {
  [main.ts] as CLI
}
package "Command History" {
  [Command.ts / SnapshotCommand.ts / CommandHistory.ts] as Commands
}
package "Document / SVG IO" {
  [SvgDocument.ts] as Document
}
package "Shape Model" {
  [Shape.ts] as Shape
  [Rect / Circle / Ellipse / Line / Text] as Leaves
  [Group.ts] as Group
}
package "Creation" {
  [ShapeFactory.ts] as Factory
}
CLI --> Commands
CLI --> Document
CLI --> Factory
Commands --> Document
Document --> Group
Document --> Leaves
Leaves --|> Shape
Group --|> Shape
Factory --> Leaves
Factory --> Group
@enduml
```

### 设计模式的选择

- **Command**：每个编辑操作通过 `SnapshotCommand` 封装为可执行、撤销、重做的对象；执行失败会恢复执行前文档快照。文档 IO 操作清空历史并设置 undo 屏障。
- **Composite**：`Group` 与叶子图形继承 `Shape`，统一提供 `move`、`scale` 和 `set`。组操作递归传递到后代。
- **Factory**：`ShapeFactory` 集中创建内置形状，避免 CLI 直接实例化模型类。

命令词的解析目前集中在 CLI 的 `run` 函数中，图形类型分派集中在 `ShapeFactory`。它们是本阶段明确允许的两处按名字分派点。后续可以将 CLI 条件分支替换为命令注册表，并保持 Command 对象接口不变。图形 id、属性和父容器关系由 `Shape` 封装；`Group` 只通过受控的 `add` / `remove` 操作维护子项关系。

### 依赖方向规则

1. CLI 可以依赖命令历史、文档、工厂和模型类型，用于输入适配与应用流程编排。
2. 命令历史只依赖文档接口/状态，不依赖 CLI 输入输出或具体图形类型。
3. 文档层可以依赖模型类与 SVG XML 库；模型层不依赖文档、CLI 或文件系统。
4. ShapeFactory 可以依赖各 Shape 实现；Shape 实现不得反向依赖工厂。
5. 图形模型之间通过 `Shape` / `Group` 表达组合；不允许模型调用 CLI 或直接进行文件 IO。

该方向把终端和文件格式放在边界，图形语义留在模型层。当前 `main.ts` 负责命令语法、应用操作和输出，属于本阶段允许的架构层集中点；模型类仍保持封装和多态。

### 变化点假设

- **增加命令**：当前命令词集中在 `run`。命令增多后改为命令注册表，每个命令单独实现 Command，可降低 CLI 复杂度。
- **增加图形类型/插件**：目前 `ShapeFactory` 是内置类型注册点。后续引入 `ShapeProvider`，插件提供创建、属性语义及 SVG round-trip 标记；本阶段不实现 `box`。
- **替换文件格式或 XML 库**：解析/序列化被限制在 `SvgDocument`，模型不感知 XML DOM。
- **更换历史策略**：命令历史集中在 `CommandHistory`。当前快照策略实现简单且可靠；大文档时可改用命令自身的逆操作或差量记录，减少内存占用。
- **增加交互界面**：CLI 是输入输出适配层，可复用文档模型和命令接口。

## 过程记录

1. 从规格提取阶段边界时确认六种内置形状与 `box` 插件目标的区别，因此不把后续阶段功能误实现为内核功能。
2. 选择以 `Shape` 抽象类表达多态行为，让 `Group` 递归执行操作；类型分派只留在约定允许的 ShapeFactory，不在编辑操作里按 tag 写分支。
3. 对 undo/redo 采用命令前后快照：一次 CLI 编辑作为一个命令事务，失败时恢复执行前文档快照，group/delete 等多对象修改仍是单个 undo 单元。
4. 检查 `group` 的树变更时发现新容器应占据原同级所选元素的位置；初版把新组固定加到根层会改变层级和渲染顺序。已改为同父级时插在最早所选元素处，跨父级时归入文档根层，并按文档遍历顺序保留子项顺序。
5. 保存并读回的手工验收第一次得到空树，定位到 XML DOM 遍历依赖了未实现的 `firstElementChild`。改为按 childNodes 过滤元素节点后，层级和图形属性能正确 round-trip。
6. 同一验收还发现尾部不完整的 `in` 子句会被误读成普通参数；现按命令末尾识别该子句并在缺少容器 id 时报用法错误。
7. SVG 读写委托给 `SvgDocument`，缺失 id 按标签名补号并警告；未知 SVG 元素跳过，避免把不支持节点伪装成可编辑图形。
8. 使用 Node.js 与 TypeScript strict 完成构建并进行 CLI 手工回放。后续对照失败原子性要求发现 `canvas` 在第二个参数错误时会先写入宽度，已改为完整校验后一次提交。新增 13 项 Node 内置测试，覆盖失败原子性、undo/redo、注释、组合树不变量、Phase 1 示例会话、溢出回滚、SVG 重复与缺失 id、XML 转义和读入失败。

## 一致性自查

1. **模块划分**：实际目录与方案一致，模型按类拆分到独立文件；应用命令编排集中在 `src/main.ts`，已在方案中注明为当前架构层集中点。
2. **依赖方向**：抽样检查模型类只依赖 `Shape` 抽象，文档层依赖工厂与模型，工厂依赖具体 Shape 实现，CLI 位于最外层。未发现模型对 CLI、文件 IO 的反向依赖。命令接口、快照命令与历史分别位于独立文件。

## 质量保证手段

- TypeScript strict 构建：`pnpm run build`。
- 自动回归测试：`pnpm test`，13 项 Node 内置 test runner 检查覆盖 CLI 会话与模型不变量。
- CLI 会话回归覆盖初始化、层级创建、group、undo/redo、失败命令状态保持、SVG 保存与读回、缺失及重复 id、文本和属性 XML 转义、读入失败。
- 构建后可用 `pnpm run start` 启动交互式命令行；开发时也可用 `pnpm run cli` 直接运行 TypeScript 源码，并通过 `tree` 与 `show` 检查层级和属性。
