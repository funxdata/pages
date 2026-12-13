# 开发、测试与发布

## 环境

- Deno `2.x`
- Windows / macOS / Linux
- 首次运行会下载 JSR / npm 依赖

```bash
deno --version
```

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `deno task view` | 启动演示站开发服务器 |
| `deno task pack ./router/router.ts` | 打包路由浏览器入口 |
| `deno task pack ./tpls/browser.ts` | 打包模板浏览器入口 |
| `deno task release` | 上传资源（使用 `@funxdata/toolkit/release`） |
| `deno test --allow-read test/` | 运行单元测试 |
| `deno check ...` | 类型检查 |

类型检查入口：

```bash
deno check router/router.ts router/core.ts tpls/browser.ts tpls/index.ts \
  src/app.ts src/router.ts src/tpls.ts
```

## 测试

测试位于 `test/`，当前 8 个文件、33 个用例：

| 文件 | 覆盖内容 |
| --- | --- |
| `test/check_url_test.ts` | `is_only_Pagination`、`safeURL`、组合键、同源判断 |
| `test/clear_search_test.ts` | `clearSearchOnLeave` 行为 |
| `test/dynamic_route_test.ts` | 动态参数、通配符、精确路由优先 |
| `test/keep_alive_test.ts` | keep-alive 缓存、清理、生命周期 |
| `test/match_test.ts` | 一级目录匹配规则 |
| `test/route_node_test.ts` | 路由树新增/查找/删除 |
| `test/router_script_test.ts` | 脚本加载、去重、清理、迟到 hook |
| `test/tpls_test.ts` | 模板插值、解析错误、注册模板、文件模板 |

运行：

```bash
deno test --allow-read test/
```

## CI

工作流：`.github/workflows/ci.yml`

触发条件：

- push 到 `main` / `develop`；
- Pull Request；
- 手动 `workflow_dispatch`。

任务：

```text
check
  ├─ actions/checkout
  ├─ denoland/setup-deno v2.x
  ├─ deno check
  └─ deno test --allow-read test/

publish（needs: check）
  ├─ 仅在 push main 或 workflow_dispatch 时运行
  ├─ permissions: contents: read, id-token: write
  ├─ deno publish --allow-slow-types --minimum-dependency-age=0
  ├─ deno task pack ./router/router.ts
  ├─ deno task pack ./tpls/browser.ts
  └─ dytescn/dytes@v0.3.1 → publish --force
```

`release.yml` 已合并进 `ci.yml`，不再单独存在。

## 构建产物

`deno task pack` 输出：

```text
assets/pages_<name>_<version>.js
```

例如 `1.1.0` 版本：

```text
assets/pages_router_1_1_0.js
assets/pages_browser_1_1_0.js
```

策略：

- 构建产物**不提交**，`.gitignore` 已忽略 `assets/browser.js`、`assets/router.js`、
  `assets/pages_*.js`、`assets/pages_*.css`；
- 发布前由 CI 重新构建，避免产物与源码失配；
- 本地如需产物，执行 `deno task pack` 后由 `dytes.json` 的 `exports` 映射到远端路径；
- `assets/` 已加入 `deno.json` 的 `exclude`，避免 lint/fmt 扫描压缩代码。

## 发布流程

1. 更新版本：
   - `deno.json` 的 `version`；
   - `dytes.json` 的 `version`；
   - `dytes.json` 的 `exports` key（包含版本号）；
   - `CHANGELOG.md`。
2. 本地验证：

   ```bash
   deno check router/router.ts router/core.ts tpls/browser.ts tpls/index.ts \
     src/app.ts src/router.ts src/tpls.ts
   deno test --allow-read test/
   ```

3. 提交并推送 `main`，或在 Actions 页面手动触发 `workflow_dispatch`。
4. 确认：
   - JSR 版本已发布；
   - `assets/pages_*` 构建成功；
   - S3 上的 `browser.js` / `router.js` 可访问；
   - CSS/字体响应的 `Content-Type` 正确。

## 常见问题

### `deno task view` 在 Windows 下静态资源全部 403

- 影响版本：`@funxdata/toolkit` < `0.2.23`
- 原因：Windows 反斜杠路径与 `ROOT + "/"` 判断不兼容；
- 处理：升级到 `^0.2.23`（当前项目已升级）。

### 修改被 import 的子模块后，浏览器热刷新看不到改动

- 影响版本：`@funxdata/toolkit` `0.2.23`
- 原因：`server/realtime.ts` 只按入口 mtime 缓存 bundle，子模块变化不会让入口缓存失效；
- 规避：重启 `deno task view`；
- 跟踪：`funxdata/web-tkit#4`。

### S3 上的 CSS / 字体返回 `application/octet-stream`

- 原因：`dytes publish` 未设置 `Content-Type`；
- 排查：

  ```bash
  curl -I https://<bucket>/assets/pages_browser_1_1_0.js
  curl -I https://<bucket>/assets/pages_browser_1_1_0.css
  ```

- 处理：等待 `dytescn/dytes#42` 修复，或手工修正对象元数据。

### `Route path already exists`

注册了重复路径。`router.on()` 会返回 `null`，检查路由表或先 `router.off(path)`。

### 模板文件读取失败

- 确认配置了 `views`；
- 确认运行命令带 `--allow-read`；
- 确认路径没有越出 `views` 目录。

### 脚本移除后页面仍有副作用

移除 `<script>` 不会撤销已执行模块的全局变量、事件监听、定时器。
在 `route.leave` 中显式清理：

```ts
route.leave = () => {
  clearInterval(timer);
  window.removeEventListener("resize", onResize);
};
```

### 分页回调不触发

- 确认 pathname 没变、只有 query 变化；
- 确认 `Route.Pagination` 已赋值；
- 确认首次加载走的是 `navigate` / `init`，而不是纯分页分支。

## 代码约定

- 路由、模板、工具各保留一份类型来源，`types/*` 只转发；
- 新增路由能力时同步更新 `router/types.ts` 与文档；
- 新增模板配置时同步更新 `tpls/types/config.ts` 与默认配置；
- 测试优先覆盖纯函数与可注入的浏览器行为；
- 发布前必须跑 `deno check` 与 `deno test`。

## 相关文档

- 架构与数据流：[architecture.md](./architecture.md)
- 导出与版本：[types-and-exports.md](./types-and-exports.md)
- 关联 issue：由团队内部需求池跟踪，不随仓库提交
