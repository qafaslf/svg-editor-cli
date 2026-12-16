# SVG 编辑器 CLI

Lab1 个人项目，使用 TypeScript 实现基于命令行的 SVG 编辑器，支持六种内置图形、分组、SVG 读写及 undo/redo。

- GitHub 仓库：https://github.com/qafaslf/svg-editor-cli
- 架构、设计模式、过程记录与验收说明：[doc/README.md](doc/README.md)

## 运行

```bash
pnpm install
pnpm run build
pnpm run start
```

## 测试

```bash
pnpm test
```

交互示例：

```text
svg> init 800 600
svg> create g flow
svg> create rect start 120 100 160 60 #4a90d9 in flow
svg> tree
svg> save diagram.svg
```
