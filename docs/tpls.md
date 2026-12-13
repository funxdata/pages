# 模板 `@funxdata/pages/tpls`

模板引擎兼容 EJS 常用语法，提供：

- 转义插值、原样输出、执行 JS；
- `include`、`includeAsync`、`layout`；
- 同步/异步渲染；
- 字符串模板与文件模板；
- 模板缓存、文件路径缓存；
- 解析插件（`processTemplate` / `processAST` / `processFnString`）；
- 带行列号的解析错误与带上下文的运行时错误。

## 两个入口

| 入口 | 导出 | 能力 |
| --- | --- | --- |
| `@funxdata/pages/tpls` | `Tpl`、`TplError` | Deno/Node 端，带文件读取与路径解析 |
| `@funxdata/pages/tpls/browser` | `globalThis.TplToHtml` | 浏览器端，仅字符串/已注册模板，不支持文件读取 |

```ts
// Deno 端
import { Tpl } from "@funxdata/pages/tpls";

// 浏览器端
import "@funxdata/pages/tpls/browser";
```

浏览器入口等价于：

```ts
const TplToHtml = new Tpl({ cache: true });
globalThis.TplToHtml = TplToHtml;
```

## 语法

| 语法 | 名称 | 说明 |
| --- | --- | --- |
| `<%= expr %>` | 转义插值 | 默认经过 HTML/XML 转义 |
| `<%~ expr %>` | 原样输出 | 不转义，直接拼接 |
| `<% code %>` | 执行 | 执行任意 JS，可配合循环/条件 |
| `<%# comment %>` | 注释 | 不输出 |
| `<%-` / `<%_` | 左侧空白控制 | `-` 去掉一个换行，`_` 去掉全部空白 |
| `-%>` / `_%>` | 右侧空白控制 | 同上 |
| `include(name, data)` | 包含 | 渲染已注册模板或文件模板 |
| `includeAsync(name, data)` | 异步包含 | 异步渲染 |
| `layout(name, data)` | 布局 | 渲染结果作为 `body` 传入布局模板 |

默认标签为 `<%` 与 `%>`，可在配置中修改。

### 插值与执行

```ejs
<h1><%= it.title %></h1>
<p><%~ it.html %></p>
<% if (it.list.length) { %>
  <ul>
    <% it.list.forEach(function (item) { %>
      <li><%= item %></li>
    <% }) %>
  </ul>
<% } %>
```

- `<%= %>` 默认转义 `& < > " '`；
- `<%~ %>` 适合输出已经可信的 HTML；
- `<% %>` 中的代码直接进入模板函数体。

### 注释与空白控制

```ejs
<%# 这行不会输出 %>
<p>
  <%- it.text -%>
</p>
```

`-` 只去掉相邻的一个换行，`_` 会去掉相邻全部空白。也可以在 `autoTrim` 中配置默认行为。

## `Tpl` API

### 创建实例

```ts
import { Tpl } from "@funxdata/pages/tpls";

const tpl = new Tpl({
  views: "./views", // 文件模板根目录
  cache: true, // 缓存编译结果
  debug: true, // 错误信息带行列号
});
```

```ts
// 浏览器端
const tpl = globalThis.TplToHtml;
```

### 方法

| 方法 | 说明 |
| --- | --- |
| `render(template, data?, meta?)` | 渲染模板；`template` 可以是文件名、已注册名称或编译后的函数 |
| `renderAsync(template, data?, meta?)` | 异步渲染 |
| `renderString(template, data?)` | 把传入字符串当模板编译并渲染（同步） |
| `renderStringAsync(template, data?)` | 把传入字符串当模板编译并渲染（异步） |
| `compile(template, options?)` | 编译为模板函数 |
| `compileToString(template, options?)` | 编译为函数源码字符串 |
| `compileBody(ast)` | 把 AST 编译为函数体片段 |
| `parse(template)` | 解析为 AST |
| `loadTemplate(name, template, options?)` | 注册模板；`options.async` 区分同步/异步缓存 |
| `withConfig(config)` | 合并配置 |
| `RuntimeErr(err, str, lineNo, filepath?)` | 运行时错误格式化 |

### 字符串模板

```ts
const tpl = new Tpl();
console.log(tpl.renderString("Hello <%= it.name %>!", { name: "Dowell" }));
// Hello Dowell!
```

`renderString` 始终把输入当字符串模板，不会去读文件。

### 已注册模板

```ts
const tpl = new Tpl();
tpl.loadTemplate("header", "<h1><%= it.title %></h1>");
tpl.loadTemplate("footer", "<footer>© <%= it.year %></footer>");

const html = tpl.renderString(
  "<%~ include('header', it) %><main><%= it.body %></main><%~ include('footer', it) %>",
  { title: "首页", year: 2026, body: "内容" },
);
```

浏览器端同理：

```ts
TplToHtml.loadTemplate("header", "<h1><%= it.title %></h1>");
const html = await TplToHtml.renderStringAsync(
  "<%~ include('header', it) %>",
  { title: "首页" },
);
```

### 文件模板

文件模板只在配置了 `views` 且实例具备文件读取能力时启用：

```ts
import { Tpl } from "@funxdata/pages/tpls";

const tpl = new Tpl({
  views: "./views",
  cache: true,
});

const html = await tpl.render("./page", { title: "首页" });
```

对应文件 `views/page.tpl`：

```ejs
<h1><%= it.title %></h1>
```

规则：

- 未写扩展名时自动补 `defaultExtension`（默认 `.tpl`）；
- 以 `@` 开头的模板名不会走文件解析；
- 相对路径会限制在 `views` 目录内，越界会抛 `TplFileResolutionError`；
- `cacheFilepaths` 控制路径解析缓存。

Deno 运行需要读权限：

```bash
deno run --allow-read main.ts
```

## `include` 与 `layout`

### include

```ejs
<%~ include("header", it) %>
<main><%= it.body %></main>
<%~ include("footer", it) %>
```

- `include` 使用当前实例的 `render`，因此同样支持文件模板或已注册模板；
- 被包含模板可以继续 `include`；
- 异步模板使用 `includeAsync`。

### layout

```ejs
<% layout("layout", { title: it.title }) %>
<p><%= it.content %></p>
```

`layout.tpl`：

```ejs
<!DOCTYPE html>
<html>
  <head><title><%= it.title %></title></head>
  <body><%~ it.body %></body>
</html>
```

`layout()` 会把当前模板的渲染结果放入 `body`，再渲染布局模板。

## 配置

```ts
const tpl = new Tpl({
  autoEscape: true,
  autoFilter: false,
  autoTrim: [false, "nl"],
  cache: false,
  cacheFilepaths: true,
  debug: false,
  escapeFunction: (value) => String(value),
  filterFunction: (value) => String(value),
  functionHeader: "",
  parse: { exec: "", interpolate: "=", raw: "~" },
  plugins: [],
  rmWhitespace: false,
  tags: ["<%", "%>"],
  useWith: false,
  varName: "it",
  defaultExtension: ".tpl",
});
```

| 配置 | 默认值 | 说明 |
| --- | --- | --- |
| `autoEscape` | `true` | `<%= %>` 是否自动转义 |
| `autoFilter` | `false` | 是否对所有插值应用 `filterFunction` |
| `autoTrim` | `[false, "nl"]` | 自动空白裁剪 |
| `cache` | `false` | 是否缓存编译结果 |
| `cacheFilepaths` | `true` | 是否缓存文件路径解析结果 |
| `debug` | `false` | 解析/运行时错误是否带行列号与上下文 |
| `escapeFunction` | `XMLEscape` | 转义函数 |
| `filterFunction` | `String` | 过滤函数 |
| `functionHeader` | `""` | 插入模板函数头部的代码 |
| `parse.exec` | `""` | 执行标签前缀 |
| `parse.interpolate` | `"="` | 转义插值前缀 |
| `parse.raw` | `"~"` | 原样输出前缀 |
| `plugins` | `[]` | 解析插件列表 |
| `rmWhitespace` | `false` | 是否移除可安全移除的空白 |
| `tags` | `["<%", "%>"]` | 标签定界符 |
| `useWith` | `false` | 是否用 `with` 让数据直接成为变量 |
| `varName` | `"it"` | 数据对象变量名 |
| `views` | 未配置 | 文件模板根目录 |
| `defaultExtension` | `".tpl"` | 文件模板默认扩展名 |

> 修改 `withConfig` 会合并配置，不会重置已有配置。

## 缓存

`Tpl` 内部使用 `Cacher`：

```ts
tpl.templates.define("key", value);
tpl.templates.has("key"); // boolean
tpl.templates.keys(); // string[]
tpl.templates.size(); // number
tpl.templates.remove("key");
tpl.templates.clear();
```

- `templatesSync` / `templatesAsync` 分别保存同步/异步注册模板；
- 文件模板以解析后的绝对路径为缓存 key；
- 关闭 `cache` 后每次渲染都会重新编译。

## 插件

插件在三个时机介入：

```ts
const tpl = new Tpl({
  plugins: [
    {
      // 1. 解析前处理原始模板字符串
      processTemplate(str, config) {
        return str;
      },
      // 2. 解析后处理 AST
      processAST(ast, config) {
        return ast;
      },
      // 3. 生成函数源码后处理代码字符串
      processFnString(code, config) {
        return code;
      },
    },
  ],
});
```

| 钩子 | 时机 | 返回值 |
| --- | --- | --- |
| `processTemplate(str, config)` | `parse` 开始前 | 新的模板字符串 |
| `processAST(ast, config)` | `parse` 完成后 | 新的 AST 数组 |
| `processFnString(code, config)` | `compileToString` 完成后 | 新的函数源码 |

插件适合做自定义语法、注入变量、代码转换等。注意插件会作用于该实例的所有模板。

## 错误处理

| 错误名 | 触发场景 |
| --- | --- |
| `TplParseError` | 标签/字符串/注释未闭合，`debug` 时带行列号 |
| `TplNameResolutionError` | `render` 找不到已注册或文件模板 |
| `TplFileResolutionError` | 文件不存在或路径越出 `views` |
| `TplRuntimeError` | 模板执行期异常，`debug` 时带上下文 |

```ts
try {
  tpl.renderString("<%= it.name", { name: "A" });
} catch (err) {
  if (err instanceof TplError) {
    console.error(err.name, err.message);
  }
}
```

`debug: true` 时错误示例：

```text
TplParseError: unclosed tag at line 1, col 14:
  <%= it.name
              ^
```

## 完整示例

### 1. 同步字符串渲染

```ts
import { Tpl } from "@funxdata/pages/tpls";

const tpl = new Tpl();
const html = tpl.renderString(
  "<ul><% it.items.forEach(function (item) { %><li><%= item %></li><% }) %></ul>",
  { items: ["A", "B"] },
);
console.log(html);
```

### 2. 文件模板 + include + layout

`views/layout.tpl`：

```ejs
<!DOCTYPE html>
<html>
  <head><title><%= it.title %></title></head>
  <body><%~ it.body %></body>
</html>
```

`views/page.tpl`：

```ejs
<% layout("layout", { title: it.title }) %>
<%~ include("header", it) %>
<p><%= it.content %></p>
```

```ts
import { Tpl } from "@funxdata/pages/tpls";

const tpl = new Tpl({ views: "./views", cache: true });
tpl.loadTemplate("header", "<h1><%= it.title %></h1>");

const html = tpl.render("./page", {
  title: "首页",
  content: "Hello",
});
```

### 3. 异步模板

```ts
const tpl = new Tpl();
const html = await tpl.renderStringAsync(
  "<%~ await includeAsync('async-header', it) %>",
  { title: "首页" },
);
```

### 4. 浏览器全局实例

```ts
const html = await TplToHtml.renderString(
  "<h1><%= it.title %></h1>",
  { title: "首页" },
);
document.querySelector("#app")!.innerHTML = html;
```

## 相关文档

- 浏览器入口：[browser-entry.md](./browser-entry.md)
- 分页组件（依赖 `TplToHtml`）：[tools.md](./tools.md)
- 更多示例：[examples.md](./examples.md)
