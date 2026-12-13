# 工具 `@funxdata/pages/tools`

当前提供分页组件 `pagination`。它依赖：

- 全局模板实例 `globalThis.TplToHtml`（由 `tpls/browser.ts` 创建）；
- `@funxdata/template` 的 `pagination` 模板；
- 约定的 DOM id。

## 导入

```ts
import { pagination } from "@funxdata/pages/tools";
```

## API

```ts
await pagination(node, cfg, (next) => {
  console.log(next.num, next.size, next.total, next.amount);
});
```

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `node` | `HTMLElement` | 承载分页组件的容器 |
| `cfg` | `paginationcfg` | 分页配置 |
| `docallback` | `(cfg) => void` | 页码变化或初始化时回调 |

`paginationcfg`：

```ts
type paginationcfg = {
  size: number; // 每页数量
  num: number; // 当前页码
  total: number; // 总条数
  amount?: number; // 总页数（组件内部计算）
};
```

## 行为

- 初始化时渲染模板并触发一次回调；
- 点击上一页/下一页、修改页码输入框会更新状态并触发回调；
- 页码被限制在 `1..amount`；
- `total` 变化时页码重置为 `1`；
- `cfg` 上的 `num` / `size` / `total` 会被安装为访问器，外部赋值也会触发回调；
- 组件内部使用闭包保存状态，避免直接改写 `cfg` 造成递归。

## DOM 契约

模板由 `@funxdata/template/uicomps` 的 `pagination` 提供，包含以下 id：

| 选择器 | 用途 |
| --- | --- |
| `#pagination_front` | 上一页按钮 |
| `#pagination_behind` | 下一页按钮 |
| `#pagination_input` | 页码输入框 |
| `#pagination_total` | 总条数展示 |
| `#pagination_amount` | 总页数展示 |

如果替换模板，需要保留这些 id，或同步修改组件实现。

## 完整示例

```html
<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <title>分页示例</title>
    <script type="module" src="/tpls/browser.ts"></script>
  </head>
  <body>
    <div id="pager"></div>
    <ul id="list"></ul>
    <script type="module">
      import { pagination } from "/tools/index.ts";

      const all = Array.from({ length: 95 }, (_, i) => `条目 ${i + 1}`);
      const cfg = { size: 10, num: 1, total: all.length };

      const renderList = () => {
        const start = (cfg.num - 1) * cfg.size;
        const pageItems = all.slice(start, start + cfg.size);
        document.querySelector("#list").innerHTML = pageItems
          .map((item) => `<li>${item}</li>`)
          .join("");
      };

      await pagination(
        document.querySelector("#pager"),
        cfg,
        () => renderList(),
      );
    </script>
  </body>
</html>
```

## 在路由中配合分页

```ts
const pager = document.querySelector("#pager")!;
const cfg = { size: 10, num: 1, total: 0 };
let ready = false;

const list = router.on("/list", "列表");

list.hook = async () => {
  await pagination(pager, cfg, () => renderList(cfg.num));
  ready = true;
};

list.Pagination = () => {
  if (!ready) return;
  // 查询串变化时读取页码；赋值会触发组件回调
  cfg.num = Number(new URLSearchParams(location.search).get("page") ?? "1");
};
```

## 注意事项

- 必须在 `tpls/browser.ts` 之后使用，否则 `TplToHtml` 不存在；
- 组件渲染是异步的，使用 `await` 或等待回调完成；
- `cfg` 会被安装访问器，不要再用对象展开复制后写回；
- 分页模板的类名/结构由 `@funxdata/template` 维护，升级 template 时注意复核 DOM id。

## 相关文档

- 模板入口：[browser-entry.md](./browser-entry.md)
- 模板引擎：[tpls.md](./tpls.md)
- 路由分页：[router.md](./router.md)
