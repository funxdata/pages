import { assertEquals } from "@std/assert";
import { PagesRouter } from "../router/core.ts";

function withBrowser<T>(
  href: string,
  fn: () => Promise<T>,
): Promise<T> {
  const originalLocation = Object.getOwnPropertyDescriptor(globalThis, "location");
  const originalHistory = Object.getOwnPropertyDescriptor(globalThis, "history");
  const url = new URL(href);
  Object.defineProperty(globalThis, "location", {
    value: {
      href: url.href,
      origin: url.origin,
      pathname: url.pathname,
      search: url.search,
    },
    configurable: true,
    writable: true,
  });
  const pushed: string[] = [];
  Object.defineProperty(globalThis, "history", {
    value: {
      pushState(_state: unknown, _title: string, target?: string | URL | null) {
        if (target !== undefined && target !== null) pushed.push(String(target));
      },
      replaceState(_state: unknown, _title: string, target?: string | URL | null) {
        if (target !== undefined && target !== null) pushed.push(String(target));
      },
    },
    configurable: true,
    writable: true,
  });
  return fn().finally(() => {
    if (originalLocation) {
      Object.defineProperty(globalThis, "location", originalLocation);
    } else {
      delete (globalThis as { location?: unknown }).location;
    }
    if (originalHistory) {
      Object.defineProperty(globalThis, "history", originalHistory);
    } else {
      delete (globalThis as { history?: unknown }).history;
    }
  });
}

Deno.test("同路由带 query 的 navigate（无 Pagination 回调）会重新加载页面模块", async () => {
  const container = { innerHTML: "" } as unknown as HTMLElement;
  const router = new PagesRouter({ container });
  const page = router.on("/chat", "AI")!;
  let runs = 0;
  page.hook = () => {
    runs++;
    container.innerHTML = `run-${runs}`;
  };

  await withBrowser("https://example.com/chat", async () => {
    await router.replace("/chat");
    assertEquals(runs, 1);

    // 新建对话 / 点击侧边栏：pathname 不变，仅 query 变化，应重新执行页面
    await router.navigate("/chat?uid=abc");
    assertEquals(runs, 2);

    await router.navigate("/chat?uid=def");
    assertEquals(runs, 3);
  });
});

Deno.test("同路由带 query 的 navigate 在注册 Pagination 时走分页回调而非重载", async () => {
  const container = { innerHTML: "" } as unknown as HTMLElement;
  const router = new PagesRouter({ container });
  const page = router.on("/list", "列表")!;
  let runs = 0;
  let paginations = 0;
  page.hook = () => {
    runs++;
  };
  page.Pagination = () => {
    paginations++;
  };

  await withBrowser("https://example.com/list", async () => {
    await router.replace("/list");
    assertEquals(runs, 1);

    await router.navigate("/list?page=2");
    assertEquals(paginations, 1);
    assertEquals(runs, 1);
  });
});

Deno.test("不同路由之间 navigate 仍正常加载", async () => {
  const container = { innerHTML: "" } as unknown as HTMLElement;
  const router = new PagesRouter({ container });
  let chatRuns = 0;
  let homeRuns = 0;
  router.on("/chat", "AI")!.hook = () => {
    chatRuns++;
  };
  router.on("/home", "首页")!.hook = () => {
    homeRuns++;
  };

  await withBrowser("https://example.com/home", async () => {
    await router.navigate("/home");
    assertEquals(homeRuns, 1);

    await router.navigate("/chat?uid=abc");
    assertEquals(chatRuns, 1);

    await router.navigate("/home");
    assertEquals(homeRuns, 2);
  });
});
