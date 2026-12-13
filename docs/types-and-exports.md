# 导出、类型与版本

## `deno.json` exports

| 导出路径 | 实际文件 | 内容 |
| --- | --- | --- |
| `@funxdata/pages/router` | `router/core.ts` | `PagesRouter` 类 |
| `@funxdata/pages/router/browser` | `router/router.ts` | `GlobalPagesRouter`、`install`、`uninstall` |
| `@funxdata/pages/tpls` | `tpls/index.ts` | `Tpl`（Deno 端，带文件读取）、`TplError` |
| `@funxdata/pages/tpls/browser` | `tpls/browser.ts` | 浏览器入口，创建 `TplToHtml` |
| `@funxdata/pages/tools` | `tools/index.ts` | `pagination` |
| `@funxdata/pages/routtype` | `types/router.ts` | 路由类型 |
| `@funxdata/pages/tplstype` | `types/tpls.ts` | 模板类型 |
| `@funxdata/pages/toolstype` | `types/tools.ts` | 工具类型 |

> 类型入口保留了历史命名 `routtype` / `tplstype` / `toolstype`，实际类型分别维护在
> `router/types.ts`、`tpls/types/core.ts`、`tools/types.ts`。

## 类型来源

| 类型 | 单一来源 | 说明 |
| --- | --- | --- |
| `Route` / `RouteNode` / `PagesRouterInfo` / `PagesRouterConfig` | `router/types.ts` | 路由实例、配置、树节点 |
| `LinkLoadOptions` | `router/core/link.ts` | `loadLink` 的缓存与超时参数 |
| `Tpl` | `tpls/types/core.ts` | 从 `class Tpl` 推导 |
| `TplConfig` / `Options` | `tpls/types/config.ts` | 模板配置 |
| `AstObject` / `TagType` | `tpls/types/parse.ts` | 解析 AST |
| `paginationcfg` / `PaginationCallback` | `tools/pagination/type.ts` | 分页配置与回调 |

兼容入口只做 `export type { ... } from "..."`，不重复定义。

## 常用类型示例

```ts
import type {
  LinkLoadOptions,
  PagesRouterConfig,
  PagesRouterInfo,
  Route,
} from "@funxdata/pages/routtype";
import type { Tpl } from "@funxdata/pages/tplstype";

const config: Partial<PagesRouterConfig> = {
  removeLoadedScripts: true,
  removeLoadedLinks: true,
};

const linkOptions: LinkLoadOptions = {
  cacheBust: true,
  timeout: 5_000,
};

declare const router: PagesRouterInfo;
declare const route: Route;
declare const tpl: Tpl;
```

## `dytes.json`

`dytes.json` 描述 S3 发布元数据：

```json
{
  "name": "pages",
  "uuid": "84affd48-50de-4850-ac51-c6eee2d30f35",
  "version": "1.1.0",
  "description": "pages for html render",
  "keywords": ["pages", "html"],
  "author": "funxdata",
  "type": "web",
  "exports": {
    "./assets/pages_browser_1_1_0.js": "browser.js",
    "./assets/pages_router_1_1_0.js": "router.js"
  }
}
```

约定：

- `version` 必须与 `deno.json` 的 `version` 一致；
- `exports` 的 key 是本地构建产物路径，value 是远端发布路径；
- 版本升级后，`deno task pack` 生成的文件名会变化，`dytes.json` 的 key 也要同步更新；
- `dytes.json` 本身会被发布工具读取，不参与 JSR exports。

## 版本发布清单

1. 修改 `deno.json` 的 `version`；
2. 修改 `dytes.json` 的 `version` 与 `exports` 中的版本号；
3. 更新 `CHANGELOG.md`；
4. 本地验证：

   ```bash
   deno check router/router.ts router/core.ts tpls/browser.ts tpls/index.ts \
     src/app.ts src/router.ts src/tpls.ts
   deno test --allow-read test/
   ```

5. 提交并推送 `main`，CI 会执行检查、JSR 发布、打包与 S3 发布；
6. 或在 Actions 页面手动触发 `workflow_dispatch`。

## 依赖版本

当前主要依赖：

| 依赖 | 版本 | 用途 |
| --- | --- | --- |
| `@funxdata/template` | `^0.2.0` | 分页模板 `uicomps.pagination` |
| `@funxdata/toolkit` | `^0.2.23` | `deno task view/pack/release` |
| `@std/assert` | `^1.0.19` | 测试断言 |
| `@std/path` | `^1.1.6` | 文件路径处理 |
| `tailwindcss` | `^4.3.5` | 演示样式构建 |
