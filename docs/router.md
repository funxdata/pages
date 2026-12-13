# 路由 `@funxdata/pages/router`

路由模块提供：

- 基于 History API 的前进/后退导航；
- 按路由动态加载 JS 模块；
- 按路由动态加载/移除 CSS；
- 离开路由时清理本次加载的 `<script>` 与 `<link>`；
- 动态参数（`/user/:id`）与通配符（`/files/*`）；
- keep-alive（缓存容器 DOM 与滚动位置）；
- 查询参数变化（分页）与并发补偿；
- 全局错误回调与 404 回调。

## 两个入口

| 入口 | 导出 | 适用场景 |
| --- | --- | --- |
| `@funxdata/pages/router` | `PagesRouter` | 需要自行创建实例、测试、嵌入宿主 |
| `@funxdata/pages/router/browser` | `GlobalPagesRouter`、`install`、`uninstall` | 浏览器单例，自动安装全局监听 |

```ts
// 可编程实例
import { PagesRouter } from "@funxdata/pages/router";

// 浏览器单例入口（会挂到 globalThis）
import "@funxdata/pages/router/browser";
```

## `PagesRouter`

### 构造配置

```ts
import { PagesRouter } from "@funxdata/pages/router";

const router = new PagesRouter({
  removeLoadedScripts: true,
  removeLoadedLinks: true,
  scriptTimeout: 10_000,
  cacheBust: true,
  keepAlive: false,
  restoreScroll: false,
  clearSearchOnLeave: false,
  container: "#showmain",
  onNotFound: (url) => console.warn("404", url),
  onError: (err) => console.error(err),
});
```

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `removeLoadedScripts` | `boolean` | `true` | 离开路由时移除该路由通过 `loadjs` 插入的脚本 |
| `removeLoadedLinks` | `boolean` | `true` | 离开路由时移除该路由通过 `loadLinks` 插入的样式表 |
| `scriptTimeout` | `number` | `10000` | 脚本加载超时（毫秒） |
| `cacheBust` | `boolean` | `true` | 脚本 URL 追加 `mt_rand` 随机参数 |
| `keepAlive` | `boolean` | `false` | 全局开启 keep-alive；路由可用 `keepAlive: false` 关闭 |
| `restoreScroll` | `boolean` | `false` | 非 keep-alive 页面也记录/恢复滚动位置（需容器） |
| `clearSearchOnLeave` | `boolean` | `false` | 离开带查询参数的页面时先清理地址栏参数 |
| `container` | `string \| HTMLElement` | 未配置 | keep-alive 缓存的 DOM 容器；未配置时不缓存 DOM |
| `onNotFound` | `(url: string) => void` | 未配置 | 未匹配路由时的回调 |
| `onError` | `(error: unknown) => void` | 未配置 | 脚本加载、生命周期回调等统一错误回调 |

### 方法

| 方法 | 签名 | 说明 |
| --- | --- | --- |
| `on` | `(path, title) => Route \| null` | 注册路由；重复路径会 `console.warn` 并返回 `null` |
| `off` | `(path) => boolean` | 移除路由；若移除的是当前路由，会触发 `leave` |
| `search` | `(path) => Route \| null` | 查找路由，支持动态路由；精确路径优先 |
| `navigate` | `(url) => Promise<void>` | 匹配路由、写入 history、加载页面 |
| `replace` | `(url) => Promise<void>` | 与 `navigate` 类似，但强制替换当前历史项 |
| `loading` | `(url) => Promise<void>` | 只加载页面，不写 history |
| `init` | `(url?) => void` | 按传入 URL 或 `location.href` 执行首次导航 |
| `loadLink` | `(url, options?) => Promise<HTMLLinkElement>` | 动态加载 CSS；同一 URL 去重，返回 `<link>` 元素 |
| `removeLink` | `(url \| element) => boolean` | 移除由 `loadLink` 插入的 CSS |
| `clearKeepAlive` | `(path?) => void` | 清理指定路由的 keep-alive 缓存；不传参数清空全部 |

### `Route`

`router.on()` 返回 `Route` 实例，可通过字段和回调控制页面行为。

```ts
const route = router.on("/home", "首页");

route.loadjs = "/pages/home.ts"; // 进入路由时加载模块
route.loadLinks = ["/styles/home.css"]; // 进入路由时加载样式表
route.keepLoadedScript = true; // 离开时保留本次加载的脚本
route.keepAlive = true; // 缓存页面 DOM（需配置 container）
route.is_history = 1; // 1 = pushState，其它值 = replaceState

route.already = () => {}; // 加载前
route.before = () => {}; // 加载前
route.hook = () => {}; // 页面初始化（脚本加载完成后执行）
route.after = () => {}; // 加载后
route.leave = () => {}; // 离开时
route.Pagination = () => {}; // 仅查询串变化时
route.onLoadError = (err) => {}; // 脚本加载失败/超时
```

| 字段 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `pathname` | `string` | 注册值 | 路由路径，支持 `:param` 与 `*` |
| `title` | `string \| undefined` | 注册值 | 路由标题 |
| `loadjs` | `string \| undefined` | 未配置 | 进入路由时加载的脚本 |
| `loadLinks` | `string[] \| undefined` | 未配置 | 进入路由时加载的样式表列表 |
| `keepLoadedScript` | `boolean` | `false` | 离开时保留本路由加载的脚本 |
| `keepAlive` | `boolean \| undefined` | 未设置 | 单路由 keep-alive 覆盖 |
| `params` | `Record<string, string>` | `{}` | 动态参数 |
| `loadedScripts` | `HTMLScriptElement[]` | `[]` | 本路由加载并持有的脚本 |
| `loadedLinks` | `HTMLLinkElement[]` | `[]` | 本路由加载并持有的样式表 |
| `hook` / `already` / `before` / `after` / `leave` / `Pagination` | `() => void \| Promise<void>` | 未配置 | 生命周期回调 |
| `onLoadError` | `(error: Error) => void` | 未配置 | 脚本加载错误 |
| `is_history` | `number` | `1` | `1` 使用 `pushState`，其它值使用 `replaceState` |
| `do_load()` | `Promise<void>` | — | 手动加载 |
| `do_unload(removeScripts?, removeLinks?)` | `void` | — | 手动清理脚本/样式表；`removeLinks` 默认与 `removeScripts` 相同 |
| `load_Pagination()` | `Promise<void>` | — | 手动触发分页回调 |

## 生命周期

存在 `loadjs` 或 `loadLinks` 时：

```text
进入路由
  ├─ 插入 <link rel="stylesheet" data-pages-link>（loadLinks，可失败继续）
  └─ 插入 <script type="module">（loadjs）
       ├─ 加载成功 → hook()
       └─ 加载失败/超时 → onLoadError() → onError()
离开路由
  ├─ leave()
  ├─ keep-alive 保存 DOM / 滚动位置
  └─ do_unload()（按配置移除脚本与样式表）
```

不存在 `loadjs` 时，按固定顺序执行：

```text
already → before → hook → after
```

> `do_load()` 在路径层级大于 1 时还会调用内部 `service_plugin()`；当前为空实现，保留扩展位。

## 脚本加载与清理

### 加载

```ts
const route = router.on("/users", "用户列表");
route.loadjs = "/pages/users.ts";
```

路由会插入：

```html
<script type="module" async data-pages-route="/users" src="/pages/users.ts?mt_rand=..."></script>
```

行为细节：

- 同一路由并发进入时复用同一个加载 Promise；
- 以去掉 query/hash 的绝对 URL 去重，避免 `/a.js` 与 `/a.jsx` 误判；
- 页面中已有同地址脚本时不再插入，也不接管其所有权；
- 超时或加载失败会移除脚本并触发 `onLoadError` / `onError`；
- 加载期间切走路由时，迟到的脚本不会执行 `hook`。

### 清理

默认离开路由时移除本路由插入的 `<script>`。以下情况保留：

- 路由设置 `keepLoadedScript = true`；
- 页面处于 keep-alive 状态；
- 全局配置 `removeLoadedScripts: false`。

```ts
const route = router.on("/dashboard", "仪表盘");
route.loadjs = "/pages/dashboard.ts";
route.keepLoadedScript = true; // 离开后脚本仍保留
```

> 移除 `<script>` 不会撤销模块副作用。全局变量、事件监听、定时器等需要在
> `route.leave` 中自行清理。

## 样式表动态加载

路由提供两条 CSS 管理路径：

| 方式 | 适用场景 |
| --- | --- |
| `Route.loadLinks` | 页面样式随路由自动加载/移除 |
| `router.loadLink` / `router.removeLink` | 主题切换、打印样式、组件按需加载等手动控制 |

### 随路由加载

```ts
const route = router.on("/dashboard", "仪表盘");
route.loadLinks = ["/styles/dashboard.css", "/styles/charts.css"];
```

进入路由时会插入带归属标记的样式表：

```html
<link rel="stylesheet" data-pages-link href="/styles/dashboard.css">
```

行为细节：

- 同一 URL 只插入一次，并发进入路由时复用同一个加载 Promise；
- 页面中已有同地址样式表（例如宿主页面加载的）时直接复用，不接管所有权；
- `loadLinks` 中的重复 URL 会被忽略；
- 单个 CSS 加载失败或超时只触发 `onLoadError`，不会中断路由与 `loadjs` 的加载；
- 离开路由时默认移除本路由插入的样式表，受 `removeLoadedLinks` 与 keep-alive 控制。

### `loadLink(url, options?)`

```ts
const router = globalThis.GlobalPagesRouter;
const link = await router.loadLink("/styles/print.css");
```

| 参数 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `url` | `string` | 必填 | 样式表地址，支持相对路径与绝对路径 |
| `options.cacheBust` | `boolean` | `false` | 为 URL 追加 `mt_rand` 随机参数，强制刷新 |
| `options.timeout` | `number` | `10000` | 加载超时（毫秒）；设为 `0` 表示不超时 |

返回值为 `Promise<HTMLLinkElement>`：

- 页面中已有同地址样式表时，直接返回已存在的元素，不会重复插入；
- 加载失败或超时时 Promise 会 `reject`，并自动移除插入的节点；
- 只加载 CSS。JS 继续使用 `Route.loadjs`，避免与模块副作用清理逻辑混用。

> `Route.loadLinks` 复用 `RouteLoadOptions.scriptTimeout` 作为 CSS 超时，
> 并使用 `cacheBust` 配置决定是否追加随机参数。

### `removeLink(target)`

```ts
router.removeLink("/styles/print.css"); // 按 URL 移除
router.removeLink(link); // 直接移除元素
```

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `target` | `string \| HTMLLinkElement` | URL 或 `loadLink` 返回的元素 |

返回 `boolean` 表示是否移除了节点。传入 URL 时只匹配带 `data-pages-link` 标记的
同地址样式表，因此不会误删宿主页面原有的 `<link>`；传入元素时直接移除该节点。

### 常见用法

#### 主题 / 皮肤切换

先加载新主题，再移除旧主题，避免切换瞬间出现无样式状态：

```ts
let currentTheme = "light";

async function setTheme(theme: "light" | "dark" | "blue") {
  if (theme === currentTheme) return;

  const next = `/styles/theme-${theme}.css`;
  const previous = `/styles/theme-${currentTheme}.css`;

  await router.loadLink(next);
  router.removeLink(previous);
  currentTheme = theme;
}
```

> 如果初始主题写在 `index.html` 中（没有 `data-pages-link` 标记），`removeLink` 不会删除它。
> 需要完全由路由管理时，初始主题也通过 `router.loadLink()` 加载。

#### 打印样式

```ts
async function printReport() {
  await router.loadLink("/styles/report-print.css", { timeout: 3_000 });
  globalThis.print();
  // 打印对话框关闭后再移除，避免样式提前失效
  setTimeout(() => router.removeLink("/styles/report-print.css"), 1_000);
}
```

#### 组件级样式按需加载

```ts
async function openDialog() {
  await router.loadLink("/styles/dialog.css");
  showDialog();
}

function closeDialog() {
  hideDialog();
  router.removeLink("/styles/dialog.css");
}
```

### 清理规则

| 场景 | 离开路由后的行为 |
| --- | --- |
| 默认 | 移除本路由通过 `loadLinks` 插入的样式表 |
| `removeLoadedLinks: false` | 保留，后续进入同路由不会重复插入 |
| 路由命中 keep-alive | 保留，与脚本一致 |
| 样式表由宿主页面或其他路由加载 | 不接管、不移除 |

### 注意事项

- **加载时序**：`do_load()` 会先等待 `loadLinks` 完成（或失败）再加载 `loadjs`。
  CSS 较大时可通过 `timeout` 限制等待时间，或改用 `router.loadLink()` 在页面脚本中自行控制。
- **样式优先级**：动态插入的 `<link>` 位于 `document.head` 末尾，同优先级规则下通常覆盖
  页面原有样式；需要固定顺序时，请把基础样式保留在 HTML 中。
- **样式不会自动回滚**：移除 `<link>` 后浏览器会重新计算样式，但页面已内联的样式、
  CSS 变量或组件内联值不会恢复，主题切换需要页面自行处理状态。
- **无 DOM 环境**：`document` 不可用时 `loadLink` 会直接 `reject`，在 SSR 环境调用前请先判断。
- **跨域样式表**：可以加载，但读取 `link.sheet.cssRules` 会受 CORS 限制，本模块不做 CSSOM 操作。

## 动态路由

支持 `:name` 单段参数与 `*` 剩余路径：

```ts
router.on("/user/:id", "用户详情");
router.on("/files/*", "文件");

router.search("/user/42")?.params.id; // "42"
router.search("/files/a/b.txt")?.params["*"]; // "a/b.txt"
```

规则：

- 精确路由优先；
- 动态路由按注册顺序匹配；
- 参数会 `decodeURIComponent`；
- 动态路由不参与一级目录节点树规则。

## 一级目录规则

只注册一级目录时，如果该路由没有配置 `loadjs`，访问会落到第一个子路由：

```ts
router.on("/product", "产品");
router.on("/product/infos", "产品信息");

// 访问 /product 时实际匹配 /product/infos，并重定向到 /product/infos
```

如果一级目录没有子路由，则返回当前路由本身，不会 404。

## keep-alive

```ts
const router = new PagesRouter({
  keepAlive: true,
  container: "#showmain",
  restoreScroll: true,
});

const list = router.on("/list", "列表");
list.keepAlive = true;

// 需要重新构建时清理缓存
router.clearKeepAlive("/list");
```

行为：

- 离开时保存 `container.innerHTML` 与 `scrollY`；
- 再次进入时恢复 DOM，并跳过 `do_load()`；
- 开启 keep-alive 的路由离开时不会移除本次加载的脚本；
- `clearKeepAlive()` 后下次进入会重新构建。

## 查询参数与分页

当 pathname 不变、只有查询串变化时，只触发 `Route.Pagination`，不重新加载页面：

```ts
const list = router.on("/list", "列表");
list.Pagination = async () => {
  const params = new URLSearchParams(location.search);
  const page = Number(params.get("page") ?? "1");
  await loadPageData(page);
};
```

- 分页加载中再次触发会记录一次 pending，当前加载完成后补执行（以最后一次为准）；
- `clearSearchOnLeave: true` 时，离开带查询参数的页面前会先清理当前历史项的查询串；
- `navigate` 首次加载不会走纯分页分支，会正常执行页面加载。

## 浏览器入口与全局监听

`@funxdata/pages/router/browser` 会：

1. 创建 `GlobalPagesRouter` 并挂到 `globalThis.GlobalPagesRouter`；
2. 安装 `click` 与 `popstate` 监听；
3. 包装 `history.pushState` / `history.replaceState`。

```ts
import { install, uninstall } from "@funxdata/pages/router/browser";

// 重复调用返回同一个清理函数
const cleanup = install();

// 解绑全局监听，便于测试或嵌入宿主
uninstall();
```

点击接管规则：只处理同源、左键、无修饰键、非 `target` / `download` / `rel=external`、
非纯 `#` 锚点的普通链接。其它情况保持浏览器默认行为。

History 监听规则：

- 路由自身写入的 state 带 `{ sys: true }`，监听器会忽略，避免循环；
- 外部 `pushState` 在 200ms 防抖后调用 `router.replace(href)`；
- 外部 `replaceState` 在 200ms 防抖后调用 `router.loading(href)`；
- `popstate` 在 200ms 防抖后调用 `router.loading(href)`。

## 完整示例

### 1. 浏览器单例 + 脚本按需加载

```ts
// 前置：页面已加载 tpls/browser.ts 和 router/router.ts
const router = globalThis.GlobalPagesRouter;

const home = router.on("/", "首页");
home.loadjs = "/pages/home.ts";

const about = router.on("/about", "关于");
about.loadjs = "/pages/about.ts";

router.config.onNotFound = (url) => {
  document.querySelector("#app")!.innerHTML =
    `<h1>404</h1><p>页面不存在：${url}</p>`;
};

router.init();
```

`/pages/home.ts`：

```ts
document.querySelector("#app")!.innerHTML = "<h1>首页</h1>";
```

### 2. 动态路由与参数

```ts
const router = new PagesRouter();
router.on("/user/:id", "用户");
router.on("/files/*", "文件");

const route = router.search("/user/42");
console.log(route?.params.id); // "42"
```

### 3. keep-alive 列表页

```ts
const router = new PagesRouter({
  keepAlive: true,
  container: "#main",
  restoreScroll: true,
});

const list = router.on("/list", "列表");
list.hook = async () => {
  document.querySelector("#main")!.innerHTML = await fetchListHtml();
};
list.keepAlive = true;

router.init();
```

### 4. 分页

```ts
const list = router.on("/list", "列表");
list.hook = () => renderList();
list.Pagination = () => renderList();

// 链接：/list?page=2 → 只触发 Pagination
```

## 相关文档

- 浏览器入口加载顺序：[browser-entry.md](./browser-entry.md)
- 模板引擎：[tpls.md](./tpls.md)
- 分页组件：[tools.md](./tools.md)
- 更多示例：[examples.md](./examples.md)
