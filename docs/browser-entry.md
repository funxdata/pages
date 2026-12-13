# 浏览器入口与全局变量

`@funxdata/pages` 的浏览器用法围绕两个全局实例展开：

| 全局变量 | 来源 | 说明 |
| --- | --- | --- |
| `globalThis.TplToHtml` | `tpls/browser.ts` | 模板引擎单例，默认 `cache: true` |
| `globalThis.GlobalPagesRouter` | `router/router.ts` | 路由单例，自动安装全局监听 |

## 加载顺序

```html
<script type="module" src="/tpls/browser.ts"></script>
<script type="module" src="/router/router.ts"></script>
<script type="module" src="/src/app.ts"></script>
```

ES Module 脚本默认是 defer 行为，按文档顺序执行。因此：

1. `tpls/browser.ts` 先创建 `TplToHtml`；
2. `router/router.ts` 创建 `GlobalPagesRouter` 并安装点击/History 监听；
3. `src/app.ts` 注册路由并调用 `init()`。

如果顺序错误，`src/app.ts` 可能读到 `undefined`。仓库中的示例会在入口处显式检查：

```ts
const TplToHtml = globalThis.TplToHtml;
const GlobalPagesRouter = globalThis.GlobalPagesRouter;

if (!TplToHtml) throw new Error("load /tpls/browser.ts first");
if (!GlobalPagesRouter) throw new Error("load /router/router.ts first");
```

## 使用打包产物

`deno task pack` 会生成：

```text
assets/pages_browser_<version>.js
assets/pages_router_<version>.js
```

发布后由 `dytes.json` 映射为远端路径：

```json
{
  "exports": {
    "./assets/pages_browser_1_1_0.js": "browser.js",
    "./assets/pages_router_1_1_0.js": "router.js"
  }
}
```

页面中加载远端路径：

```html
<script type="module" src="/assets/browser.js"></script>
<script type="module" src="/assets/router.js"></script>
```

> 直接加载 `.ts` 需要服务器支持 TypeScript 转译（例如 `deno task view`）。
> 生产环境请使用打包后的 `.js`。

## 与宿主页面集成

### 只使用模板

```html
<script type="module" src="/assets/browser.js"></script>
<script type="module">
  const html = await globalThis.TplToHtml.renderString(
    "<h1><%= it.title %></h1>",
    { title: "首页" },
  );
  document.querySelector("#app").innerHTML = html;
</script>
```

### 只使用路由

```html
<script type="module" src="/assets/router.js"></script>
<script type="module">
  const router = globalThis.GlobalPagesRouter;

  router.on("/", "首页").hook = () => {
    document.querySelector("#app").innerHTML = "首页";
  };

  router.init();
</script>
```

全局实例同样提供 `router.loadLink()` / `router.removeLink()`，用于按需加载与移除 CSS；
详见 [router.md 的样式表动态加载](./router.md#样式表动态加载)。

### 同时使用

```ts
const router = globalThis.GlobalPagesRouter;

const route = router.on("/", "首页");
route.hook = async () => {
  document.querySelector("#app").innerHTML =
    await globalThis.TplToHtml.renderString("<h1><%= it.title %></h1>", {
      title: "首页",
    });
};

router.init();
```

## 安装与卸载全局监听

`router/router.ts` 在模块加载时会自动调用 `install()`。重复调用返回同一个清理函数：

```ts
import { install, uninstall } from "@funxdata/pages/router/browser";

const cleanup = install(); // 已安装时直接返回
uninstall(); // 解绑 click / popstate，并恢复 history 原始方法
```

适用场景：

- 单元测试中避免全局监听污染；
- 将路由嵌入其它 SPA 或微前端宿主；
- 需要在运行时切换路由实例。

## 全局监听行为

| 事件 | 行为 |
| --- | --- |
| 点击同源普通链接 | `preventDefault()` 后调用 `router.navigate(href)` |
| 修饰键 / 非左键 / 下载 / `target` / `rel=external` / `#` 锚点 | 不接管 |
| 跨域或非 http(s) 链接 | 不接管 |
| 外部 `history.pushState` | 200ms 防抖后 `router.replace(href)` |
| 外部 `history.replaceState` | 200ms 防抖后 `router.loading(href)` |
| `popstate` | 200ms 防抖后 `router.loading(href)` |

路由自身写入 history 时使用 `{ sys: true }` 标记，监听器会跳过，避免循环导航。

## 单页应用建议

- 路由注册尽量集中在入口文件，注册完成后再 `init()`；
- 页面模块通过 `loadjs` 加载时，`hook` 可以放在路由上，也可以放在页面模块内部；
- 动态页面需要清理定时器/事件时，在 `route.leave` 中处理；
- 生产环境建议关闭不必要的 `cacheBust`，或使用版本号代替随机参数；
- 如果页面使用 keep-alive，确保 `container` 指向稳定的内容容器。

## 相关文档

- 路由 API：[router.md](./router.md)
- 模板 API：[tpls.md](./tpls.md)
- 快速开始：[getting-started.md](./getting-started.md)
