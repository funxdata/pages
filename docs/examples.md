# 示例 Demo 集

本文按模块整理可直接改造的示例。仓库中已有的示例文件：

| 文件 | 说明 |
| --- | --- |
| `examples/render.ts` | Deno 端字符串模板渲染 |
| `examples/tpl_sample.ts` + `examples/tpl_sample.tpl` | Deno 端文件模板渲染 |
| `examples/menu_view.ts` | 演示站菜单模板 |
| `examples/about.ts` | 路由按需加载的页面脚本 |
| `examples/load_js_a.ts` / `load_js_b.ts` / `load_js_cc.ts` | 脚本加载演示 |
| `assets/router.json` | 演示站路由数据 |

运行 Deno 示例：

```bash
deno run examples/render.ts
deno run --allow-read examples/tpl_sample.ts
```

## 1. 浏览器最小路由

```html
<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <title>最小路由</title>
    <script type="module" src="/tpls/browser.ts"></script>
    <script type="module" src="/router/router.ts"></script>
  </head>
  <body>
    <nav>
      <a href="/">首页</a>
      <a href="/about">关于</a>
    </nav>
    <main id="app"></main>
    <script type="module">
      const router = globalThis.GlobalPagesRouter;

      router.on("/", "首页").hook = () => {
        document.querySelector("#app").innerHTML = "<h1>首页</h1>";
      };
      router.on("/about", "关于").hook = () => {
        document.querySelector("#app").innerHTML = "<h1>关于</h1>";
      };

      router.init();
    </script>
  </body>
</html>
```

## 2. 按路由加载脚本 + 清理

```ts
const router = globalThis.GlobalPagesRouter;

const home = router.on("/", "首页");
home.loadjs = "/examples/load_js_a.ts";

const about = router.on("/about", "关于");
about.loadjs = "/examples/about.ts";

// 离开时保留脚本
about.keepLoadedScript = true;

router.init();
```

- 默认离开路由会移除本次加载的 `<script>`；
- `keepLoadedScript = true` 可保留；
- 全局 `removeLoadedScripts: false` 可关闭清理。

## 3. 动态路由与 404

```ts
const router = globalThis.GlobalPagesRouter;

router.on("/user/:id", "用户").hook = () => {
  const id = router.currentRoute?.params.id;
  document.querySelector("#app").innerHTML = `<h1>用户 ${id}</h1>`;
};

router.on("/files/*", "文件").hook = () => {
  const path = router.currentRoute?.params["*"];
  document.querySelector("#app").innerHTML = `<h1>文件 ${path}</h1>`;
};

router.config.onNotFound = (url) => {
  document.querySelector("#app").innerHTML =
    `<h1>404</h1><p>${url} 不存在</p>`;
};

router.init();
```

## 4. keep-alive 列表页

```ts
const router = new PagesRouter({
  keepAlive: true,
  restoreScroll: true,
  container: "#main",
});

const list = router.on("/list", "列表");
list.keepAlive = true;
list.hook = async () => {
  document.querySelector("#main").innerHTML = await loadListHtml();
};

router.init();

// 需要重新构建时
// router.clearKeepAlive("/list");
```

## 5. 路由分页

```ts
const list = router.on("/list", "列表");

list.hook = () => renderList(1);
list.Pagination = () => {
  const page = Number(new URLSearchParams(location.search).get("page") ?? "1");
  renderList(page);
};

async function renderList(page: number) {
  const data = await fetch(`/api/list?page=${page}`).then((res) => res.json());
  document.querySelector("#list").innerHTML = data.items
    .map((item: string) => `<li>${item}</li>`)
    .join("");
}
```

访问 `/list?page=2` 时只触发 `Pagination`，不会重新加载页面。

## 6. 模板字符串渲染

```ts
import { Tpl } from "@funxdata/pages/tpls";

const tpl = new Tpl();
const html = tpl.renderString(
  "<ul><% it.items.forEach(function (item) { %><li><%= item %></li><% }) %></ul>",
  { items: ["A", "B", "C"] },
);
console.log(html);
```

## 7. 模板文件 + include + layout

`views/layout.tpl`：

```ejs
<!DOCTYPE html>
<html>
  <head><title><%= it.title %></title></head>
  <body><%~ it.body %></body>
</html>
```

`views/header.tpl`：

```ejs
<header><h1><%= it.title %></h1></header>
```

`views/page.tpl`：

```ejs
<% layout("layout", { title: it.title }) %>
<%~ include("header", it) %>
<main><%= it.content %></main>
```

```ts
import { Tpl } from "@funxdata/pages/tpls";

const tpl = new Tpl({ views: "./views", cache: true });
const html = tpl.render("./page", {
  title: "首页",
  content: "Hello",
});
```

```bash
deno run --allow-read main.ts
```

## 8. 模板插件

```ts
import { Tpl } from "@funxdata/pages/tpls";

const tpl = new Tpl({
  plugins: [
    {
      processTemplate(str) {
        // 把 {{ name }} 转成 <%= it.name %>
        return str.replace(/\{\{\s*(\w+)\s*\}\}/g, "<%= it.$1 %>");
      },
    },
  ],
});

console.log(tpl.renderString("Hello {{ name }}", { name: "Dowell" }));
```

## 9. 分页组件

```html
<div id="pager"></div>
<script type="module">
  import { pagination } from "/tools/index.ts";

  const cfg = { size: 10, num: 1, total: 95 };
  await pagination(
    document.querySelector("#pager"),
    cfg,
    (next) => console.log("page", next.num, "amount", next.amount),
  );
</script>
```

完整 DOM 契约见 [tools.md](./tools.md)。

## 10. 演示站（`src/`）

演示站通过 `assets/router.json` 描述菜单与页面脚本：

```json
[
  {
    "title": "about",
    "child": [
      { "path": "/about", "url": "/examples/about.ts", "title": "about" }
    ]
  }
]
```

`src/app.ts` 会：

1. 请求 `/assets/router.json`；
2. 遍历分组注册路由并设置 `loadjs`；
3. 渲染菜单模板；
4. 设置 `onNotFound`；
5. 调用 `GlobalPagesRouter.init()`。

启动：

```bash
deno task view
```

## 11. 在现有页面中只使用模板

```html
<script type="module" src="/assets/browser.js"></script>
<script type="module">
  const tpl = globalThis.TplToHtml;
  const html = await tpl.renderString("<h1><%= it.title %></h1>", {
    title: "嵌入式模板",
  });
  document.querySelector("#app").innerHTML = html;
</script>
```

## 12. 在现有页面中只使用路由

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

## 相关文档

- 路由 API：[router.md](./router.md)
- 模板 API：[tpls.md](./tpls.md)
- 分页组件：[tools.md](./tools.md)
- 浏览器入口：[browser-entry.md](./browser-entry.md)
