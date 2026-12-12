// test/support/adapter.mjs：适配器用例共用的「够用的宿主」。
// 适配器只认 ctx.on / effect / get 这几个口子，用例把钩子收进 Map，服务换成替身。
import path from "node:path";

export const fakeHost = (services) => {
  const handlers = new Map();
  const ctx = {
    on(name, fn) { handlers.set(name, fn); },
    effect(fn) { fn(); return () => {}; },
    get(name) { return services[name]; },
  };
  return { ctx, handlers };
};

export const sessionOf = (root) => ({ id: "s-" + path.basename(root), header: { cwd: root, id: "s-" + path.basename(root) } });
