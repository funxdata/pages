# @funxdata/pages 文档

`@funxdata/pages` 是一个面向浏览器的单页路由与 EJS 风格模板引擎，配套 FunxData 文档站使用。
它不依赖任何前端框架，入口是一个 ES Module，既能作为 JSR 包导入，也能直接通过
`<script type="module">` 加载。

- 当前版本：`1.1.0`（以 `deno.json` / `dytes.json` 为准）
- 运行时：Deno 2.x、现代浏览器（支持 ES Module、History API）
- 许可协议：MIT

## 能力概览

| 模块 | 入口 | 说明 |
| --- | --- | --- |
| 路由 | `@funxdata/pages/router` | `PagesRouter` 类，History API 导航、按路由加载脚本与 CSS、资源清理、keep-alive、动态参数、分页 |
| 路由浏览器入口 | `@funxdata/pages/router/browser` | 创建 `GlobalPagesRouter` 并自动劫持点击、`pushState`、`replaceState`、`popstate` |
| 模板 | `@funxdata/pages/tpls` | `Tpl` 类（Deno 端带文件读取），支持转义/原样插值、`include`、`layout`、同步/异步渲染 |
| 模板浏览器入口 | `@funxdata/pages/tpls/browser` | 创建 `globalThis.TplToHtml`，默认开启缓存 |
| 工具 | `@funxdata/pages/tools` | 分页组件 `pagination` |
| 类型 | `@funxdata/pages/routtype` 等 | 兼容类型入口，实际类型统一维护在实现目录 |

## 文档索引

| 文档 | 内容 |
| --- | --- |
| [getting-started.md](./getting-started.md) | 安装、浏览器接入、最小可运行示例、Deno 端模板示例 |
| [router.md](./router.md) | 路由完整 API、生命周期、脚本与样式表加载/清理、动态路由、keep-alive、分页、全局监听 |
| [tpls.md](./tpls.md) | 模板语法、配置、渲染 API、文件模板、`include` / `layout`、插件与错误 |
| [tools.md](./tools.md) | 分页组件的参数、DOM 契约、回调与完整示例 |
| [browser-entry.md](./browser-entry.md) | 浏览器入口的加载顺序、全局变量、与宿主页面集成方式 |
| [architecture.md](./architecture.md) | 目录结构、模块关系、导航与模板渲染数据流、发布链路 |
| [types-and-exports.md](./types-and-exports.md) | `deno.json` 导出表、类型来源、`dytes.json` 与版本约定 |
| [development.md](./development.md) | 开发命令、测试、CI、打包发布、常见问题排查 |
| [examples.md](./examples.md) | 按模块整理的完整示例 demo（路由、模板、分页、演示站） |

## 快速导航

- 第一次使用：从 [getting-started.md](./getting-started.md) 开始。
- 只想查 API：直接看 [router.md](./router.md) 和 [tpls.md](./tpls.md)。
- 要接入现有站点：看 [browser-entry.md](./browser-entry.md)。
- 要改源码或发布：看 [architecture.md](./architecture.md) 和 [development.md](./development.md)。

## 稳定性说明

| 模块 | 状态 | 备注 |
| --- | --- | --- |
| 路由核心 `PagesRouter` | 稳定 | 已覆盖脚本/CSS 加载与清理、keep-alive、动态路由、分页 |
| 浏览器入口 `GlobalPagesRouter` | 稳定 | 会安装全局监听，可作为单例使用 |
| 模板核心 `Tpl` | 稳定 | 语法与 EJS 兼容，文件模板面向 Deno |
| 模板浏览器入口 `TplToHtml` | 稳定 | 仅字符串/已注册模板，不支持文件读取 |
| 分页组件 `pagination` | 稳定 | 依赖全局 `TplToHtml` 与约定 DOM id |
| `src/` 演示站 | 示例 | 不属于发布 exports，仅用于本地演示 |
