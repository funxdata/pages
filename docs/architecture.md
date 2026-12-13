# 架构与数据流

## 目录结构

```text
.
├── router/                 路由引擎
│   ├── core.ts             PagesRouter 类（导航、切换、keep-alive、分页）
│   ├── router.ts           浏览器入口（GlobalPagesRouter + 全局监听）
│   ├── types.ts            路由类型（单一来源）
│   ├── core/
│   │   ├── check_url.ts    URL 解析、跨域判断、组合键判断、分页判断
│   │   ├── link.ts         样式表动态加载与移除（loadLink / removeLink）
│   │   ├── match.ts        路由匹配与一级目录规则
│   │   ├── pattern.ts      动态路由匹配（:param / *）
│   │   ├── route_node.ts   路由树
│   │   ├── router_map.ts   Route 类（脚本/样式加载、生命周期、清理）
│   │   ├── service_plugin.ts  扩展占位（当前为空）
│   │   └── utils.ts        URL 规范化、去重、缓存参数
│   └── watch/              全局监听
│       ├── watch_click.ts  点击接管
│       ├── watch_pop.ts    popstate 防抖
│       ├── watch_push.ts   pushState 防抖
│       └── watch_replace.ts replaceState 防抖
├── tpls/                   模板引擎
│   ├── core.ts             Tpl 类
│   ├── index.ts            Deno 端入口（带文件读取）
│   ├── browser.ts          浏览器入口（TplToHtml）
│   ├── parse.ts            解析为 AST
│   ├── compile.ts          编译为函数
│   ├── compile-string.ts   生成函数源码 / 函数体
│   ├── render.ts           渲染与缓存
│   ├── config.ts           默认配置
│   ├── storage.ts          Cacher
│   ├── file-handling.ts    文件读取与路径解析
│   ├── err.ts              错误类型
│   ├── utils.ts            空白裁剪与 XML 转义
│   └── types/              模板类型
├── tools/                  工具
│   ├── index.ts            tools 入口
│   └── pagination/         分页组件
├── src/                    演示站（不属于发布 exports）
├── examples/               示例脚本与模板
├── test/                   单元测试
├── types/                  兼容类型转发入口
├── docs/                   项目文档
├── assets/                 演示样式、字体、路由 JSON、构建产物
├── deno.json               包元数据、exports、tasks、imports
└── dytes.json              S3 发布元数据
```

## 模块关系

```text
                 ┌────────────────────┐
                 │  tpls/browser.ts   │
                 │  globalThis.Tpl    │
                 └─────────┬──────────┘
                           │
     ┌─────────────────────┼─────────────────────┐
     │                     │                     │
┌────▼─────┐        ┌──────▼──────┐       ┌──────▼──────┐
│ tools/   │        │ src/app.ts  │       │ router/     │
│ pagination        │ 演示站       │       │ router.ts   │
└──────────┘        └──────┬──────┘       │ GlobalRouter│
                           │              └──────┬──────┘
                           └─────────────────────┘
                                     │
                              ┌──────▼──────┐
                              │ router/core │
                              └─────────────┘
```

- `tools/pagination` 通过全局 `TplToHtml` 渲染模板；
- `src/app.ts` 同时消费 `TplToHtml` 与 `GlobalPagesRouter`；
- `router/router.ts` 只负责创建实例与安装监听，导航逻辑在 `router/core.ts`。

## 路由导航数据流

```text
用户点击链接
  │
  ▼
WatchClickLink
  ├─ 过滤修饰键 / target / download / 外链 / #
  ├─ safeURL()
  └─ router.navigate(href)
        │
        ▼
  PagesRouter.navigate()
  ├─ is_only_Pagination() → 是否只改查询串
  ├─ safeURL() → 解析 URL
  ├─ MatchRoute() → 精确/动态/一级目录规则
  ├─ clearSearchOnLeave?
  ├─ history.pushState / replaceState
  ├─ 纯分页 → only_load_pagination()
  └─ 普通加载 → _match_loading()
        │
        ▼
  switch_route(rt)
  ├─ currentRoute = rt
  ├─ 有旧路由 → leave_route()
  │    ├─ route.leave()
  │    ├─ keep-alive 保存 DOM / 滚动
  │    └─ route.do_unload() 清理脚本与样式表
  └─ restore_route(rt)
       ├─ 命中 keep-alive → 恢复 DOM，跳过 do_load
       └─ 未命中 → route.do_load()
            ├─ loadLinks → 插 <link>（失败不阻断）
            ├─ loadjs → 插脚本 → hook()
            └─ 无 loadjs → already → before → hook → after
```

外部调用 `history.pushState` / `replaceState` 时会经过包装器：

```text
history.pushState(state, title, url)
  ├─ 原始 pushState
  └─ WatchPushState()
       └─ state.sys ? 忽略 : 200ms 后 router.replace(url)
```

## 模板渲染数据流

```text
模板字符串
  │
  ▼
parse()
  ├─ processTemplate 插件
  ├─ rmWhitespace
  ├─ 生成 AST
  └─ processAST 插件
        │
        ▼
compileToString()
  ├─ compileBody() 生成函数体
  ├─ 注入 include / includeAsync / layout / __tpl
  └─ processFnString 插件
        │
        ▼
new Function() / AsyncFunction()
        │
        ▼
render() / renderString()
  ├─ 数据对象作为 it
  ├─ 转义 / 原样输出
  ├─ include → this.render()
  ├─ layout → 二次渲染
  └─ 返回 HTML
```

## 发布链路

```text
源码
  │  deno task pack ./router/router.ts
  │  deno task pack ./tpls/browser.ts
  ▼
assets/pages_router_<version>.js
assets/pages_browser_<version>.js
  │  dytes publish --force
  ▼
S3（远端路径由 dytes.json exports 映射）
  ├─ /assets/router.js
  └─ /assets/browser.js
```

JSR 发布与 S3 发布在同一个 CI 工作流中：

```text
push main / workflow_dispatch
  └─ check（deno check + deno test）
       └─ publish
            ├─ deno publish --allow-slow-types
            ├─ deno task pack × 2
            └─ dytescn/dytes@v0.3.1 publish --force
```

## 设计约定

- 路由类型、模板类型、工具类型各只有一份来源，`types/*` 只做转发；
- 路由脚本按规范化 URL 去重，避免重复执行；
- keep-alive 与脚本清理互斥：keep-alive 页面默认保留脚本；
- 模板引擎的浏览器实例与 Deno 实例共享核心，差异只在文件读取能力；
- 构建产物不提交，发布前由 CI 重新生成，避免源码与产物失配。
