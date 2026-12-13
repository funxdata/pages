# 快速开始

本文覆盖三种使用方式：

1. 在 Deno 项目里通过 JSR 导入路由或模板；
2. 在浏览器中直接加载 ES Module 入口；
3. 运行仓库自带的演示站。

## 环境要求

- Deno `2.x`
- 浏览器支持 ES Module、`history.pushState` / `replaceState`、`popstate`

## 安装

```bash
deno add jsr:@funxdata/pages
```

安装后可在 `deno.json` 中看到依赖，并按下面的入口导入：

```ts
import { PagesRouter } from "@funxdata/pages/router";
import { Tpl } from "@funxdata/pages/tpls";
import { pagination } from "@funxdata/pages/tools";
```

## 浏览器最小示例

浏览器的关键在于**加载顺序**：先创建模板全局实例，再创建路由全局实例，最后执行页面代码。

```html
<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <title>Pages Demo</title>
    <script type="module" src="/tpls/browser.ts"></script>
    <script type="module" src="/router/router.ts"></script>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/app.ts"></script>
  </body>
</html>
```

三个脚本分别负责：

| 脚本 | 作用 |
| --- | --- |
| `/tpls/browser.ts` | 创建 `globalThis.TplToHtml`（模板引擎实例，开启缓存） |
| `/router/router.ts` | 创建 `globalThis.GlobalPagesRouter` 并安装全局监听 |
| `/src/app.ts` | 注册路由、渲染页面、调用 `GlobalPagesRouter.init()` |

`src/app.ts` 的最小实现：

```ts
const router = globalThis.GlobalPagesRouter;
const tpl = globalThis.TplToHtml;

const home = router.on("/", "首页");
home.hook = () => {
  document.querySelector("#app")!.innerHTML = "首页";
};

const about = router.on("/about", "关于");
about.hook = () => {
  document.querySelector("#app")!.innerHTML = "关于";
};

// 注册完成后执行首次导航
router.init();
```

> `router/router.ts` 在模块加载时就会安装点击与 History 监听；`init()` 只负责按当前地址
> 完成第一次路由匹配。两者不要混淆。

## 使用打包后的浏览器文件

仓库的 `deno task pack` 会生成带版本号的文件，例如：

```text
assets/pages_browser_1_0_2.js
assets/pages_router_1_0_2.js
```

这些文件发布到 S3 后可在页面中直接加载：

```html
<script type="module" src="/assets/browser.js"></script>
<script type="module" src="/assets/router.js"></script>
```

> 发布路径由 `dytes.json` 的 `exports` 映射决定：本地 `assets/pages_*` 构建产物会发布为
> 远端 `browser.js` / `router.js`。构建产物不提交到 git，由 `deno task pack` 或 CI 生成。

## Deno 端模板示例

`@funxdata/pages/tpls` 提供带文件系统能力的 `Tpl`：

```ts
import { Tpl } from "@funxdata/pages/tpls";

const tpl = new Tpl({ cache: true });

const html = tpl.renderString("Hello <%= it.name %>!", { name: "Dowell" });
console.log(html); // Hello Dowell!
```

读取文件模板时配置 `views`：

```ts
import { Tpl } from "@funxdata/pages/tpls";

const tpl = new Tpl({ views: "./views", cache: true });
const html = await tpl.render("./page", { title: "首页" });
```

对应文件 `views/page.tpl`：

```ejs
<h1><%= it.title %></h1>
```

运行：

```bash
deno run --allow-read main.ts
```

## Deno 端路由示例

路由核心不依赖浏览器即可实例化，适合在测试或 SSR 场景中做路径匹配：

```ts
import { PagesRouter } from "@funxdata/pages/router";

const router = new PagesRouter();
router.on("/", "首页");
router.on("/user/:id", "用户");
router.on("/files/*", "文件");

const user = router.search("/user/42");
console.log(user?.params.id); // "42"

const file = router.search("/files/a/b.txt");
console.log(file?.params["*"]); // "a/b.txt"
```

> 真正执行导航（`navigate` / `replace` / `init`）会访问 `history`、`document` 等浏览器 API，
> 请只在浏览器环境或提供这些全局对象的测试环境中调用。

## 运行仓库演示站

```bash
deno task view
```

默认由 `@funxdata/toolkit/view` 启动本地开发服务器（具体端口以命令输出为准）。
演示站入口为 `index.html`，页面代码在 `src/`，示例脚本在 `examples/`。

常用校验命令：

```bash
deno check router/router.ts router/core.ts tpls/browser.ts tpls/index.ts \
  src/app.ts src/router.ts src/tpls.ts
deno test --allow-read test/
```

## 下一步

- 路由细节：[router.md](./router.md)
- 模板语法与 API：[tpls.md](./tpls.md)
- 分页组件：[tools.md](./tools.md)
- 完整示例：[examples.md](./examples.md)
