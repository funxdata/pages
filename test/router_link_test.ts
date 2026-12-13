import { assertEquals, assertRejects } from "@std/assert";
import { PagesRouter } from "../router/core.ts";
import { Route } from "../router/core/router_map.ts";
import { loadLink, removeLink } from "../router/core/link.ts";

type Listener = () => void;

class FakeLink {
  rel = "";
  href = "";
  isConnected = false;
  onload: Listener | null = null;
  onerror: Listener | null = null;
  attributes = new Map<string, string>();

  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
  }

  hasAttribute(name: string) {
    return this.attributes.has(name);
  }

  remove() {
    this.isConnected = false;
  }
}

class FakeScript {
  src = "";
  isConnected = false;
  dataset: Record<string, string> = {};
  onload: Listener | null = null;
  onerror: Listener | null = null;

  remove() {
    this.isConnected = false;
  }
}

/** 最小 DOM 桩：实现 link/script 加载与查询需要的 API */
class FakeDocument {
  links: FakeLink[] = [];
  scripts: FakeScript[] = [];
  head: { appendChild: (node: FakeLink | FakeScript) => void };
  body: { appendChild: (node: FakeLink | FakeScript) => void };
  autoLoad: boolean;
  fail: boolean;

  constructor(options: { autoLoad?: boolean; fail?: boolean } = {}) {
    this.autoLoad = options.autoLoad ?? true;
    this.fail = options.fail ?? false;
    this.head = { appendChild: (node) => this.append(node) };
    this.body = { appendChild: (node) => this.append(node) };
  }

  private append(node: FakeLink | FakeScript) {
    node.isConnected = true;
    if (node instanceof FakeLink) {
      this.links.push(node);
    } else {
      this.scripts.push(node);
    }
    if (this.autoLoad) {
      setTimeout(() => {
        if (this.fail) node.onerror?.();
        else node.onload?.();
      }, 0);
    }
  }

  createElement(tag: string) {
    if (tag === "link") return new FakeLink();
    if (tag === "script") return new FakeScript();
    throw new Error(`unsupported tag: ${tag}`);
  }

  querySelectorAll(selector: string) {
    if (selector === 'link[rel="stylesheet"]') {
      return this.links.filter((link) => link.isConnected);
    }
    if (selector === "link[data-pages-link]") {
      return this.links.filter((link) =>
        link.isConnected && link.attributes.has("data-pages-link")
      );
    }
    return [];
  }
}

function withDocument<T>(
  options: { autoLoad?: boolean; fail?: boolean },
  fn: (doc: FakeDocument) => Promise<T>,
): Promise<T> {
  const doc = new FakeDocument(options);
  const original = (globalThis as { document?: unknown }).document;
  Object.defineProperty(globalThis, "document", {
    value: doc,
    configurable: true,
    writable: true,
  });
  return fn(doc).finally(() => {
    if (original === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      Object.defineProperty(globalThis, "document", {
        value: original,
        configurable: true,
        writable: true,
      });
    }
  });
}

Deno.test("loadLink 插入 stylesheet 并标记归属", async () => {
  await withDocument({}, async (doc) => {
    const link = await loadLink("/css/home.css");

    assertEquals(doc.links.length, 1);
    assertEquals(link.rel, "stylesheet");
    assertEquals(link.href, "/css/home.css");
    assertEquals(link.hasAttribute("data-pages-link"), true);
    assertEquals(link.isConnected, true);
  });
});

Deno.test("loadLink 重复/并发加载同一地址只插入一次", async () => {
  await withDocument({ autoLoad: false }, async (doc) => {
    const first = loadLink("/css/home.css");
    const second = loadLink("/css/home.css");

    assertEquals(doc.links.length, 1);
    doc.links[0].onload?.();

    const [a, b] = await Promise.all([first, second]);
    assertEquals(a, b);
    assertEquals(doc.links.length, 1);
  });
});

Deno.test("loadLink 页面已有同地址样式表时复用，不重复插入", async () => {
  await withDocument({}, async (doc) => {
    const external = new FakeLink();
    external.rel = "stylesheet";
    external.href = "/css/home.css";
    external.isConnected = true;
    doc.links.push(external);

    const link = await loadLink("/css/home.css");
    assertEquals(link, external as unknown as HTMLLinkElement);
    assertEquals(doc.links.length, 1);
  });
});

Deno.test("removeLink 只移除带 data-pages-link 的同地址样式表", async () => {
  await withDocument({}, async (doc) => {
    await loadLink("/css/home.css");

    const external = new FakeLink();
    external.rel = "stylesheet";
    external.href = "/css/home.css";
    external.isConnected = true;
    doc.links.push(external);

    assertEquals(removeLink("/css/home.css"), true);
    assertEquals(doc.links.filter((link) => link.isConnected), [external]);
  });
});

Deno.test("removeLink 支持传入元素", async () => {
  await withDocument({}, async (doc) => {
    const element = await loadLink("/css/home.css");
    assertEquals(removeLink(element), true);
    assertEquals(element.isConnected, false);
    assertEquals(doc.links.filter((link) => link.isConnected), []);
  });
});

Deno.test("loadLink 加载失败时移除节点并 reject", async () => {
  await withDocument({ fail: true }, async (doc) => {
    await assertRejects(() => loadLink("/css/missing.css"), Error);
    assertEquals(doc.links.filter((link) => link.isConnected), []);
  });
});

Deno.test("Route.loadLinks 随路由加载并在 do_unload 时移除", async () => {
  await withDocument({}, async (doc) => {
    const route = new Route("/a");
    route.loadLinks = ["/css/a.css", "/css/b.css", "/css/a.css"];

    await route.do_load();
    assertEquals(doc.links.length, 2);
    assertEquals(route.loadedLinks.length, 2);

    route.do_unload(true, true);
    assertEquals(doc.links.filter((link) => link.isConnected), []);
    assertEquals(route.loadedLinks, []);
  });
});

Deno.test("Route.do_unload 可单独保留样式表", async () => {
  await withDocument({}, async (doc) => {
    const route = new Route("/a");
    route.loadLinks = ["/css/a.css"];

    await route.do_load();
    route.do_unload(true, false);

    assertEquals(doc.links[0].isConnected, true);
    assertEquals(route.loadedLinks, []);
  });
});

Deno.test("Route.loadLinks 失败时触发 onLoadError 且不影响路由加载", async () => {
  await withDocument({ fail: true }, async () => {
    const route = new Route("/a");
    route.loadLinks = ["/css/missing.css"];
    let errors = 0;
    route.onLoadError = () => {
      errors++;
    };
    let hooks = 0;
    route.hook = () => {
      hooks++;
    };

    await route.do_load();
    assertEquals(errors, 1);
    assertEquals(hooks, 1);
  });
});

Deno.test("PagesRouter 暴露 loadLink/removeLink", async () => {
  await withDocument({}, async () => {
    const router = new PagesRouter();

    const link = await router.loadLink("/css/router.css");
    assertEquals(link.isConnected, true);
    assertEquals(router.removeLink("/css/router.css"), true);
    assertEquals(link.isConnected, false);
  });
});
