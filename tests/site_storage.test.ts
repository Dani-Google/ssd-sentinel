import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const script = readFileSync(new URL("../site/site.js", import.meta.url), "utf8");

function element(textContent = "", attributes: Record<string, string> = {}) {
  const listeners = new Map<string, () => unknown>();
  const state = new Map(Object.entries(attributes));
  const classes = new Set<string>();
  return {
    textContent,
    classList: {
      toggle(name: string) {
        if (classes.delete(name)) return false;
        classes.add(name);
        return true;
      },
    },
    getAttribute(name: string) { return state.get(name) ?? null; },
    setAttribute(name: string, value: string) { state.set(name, value); },
    addEventListener(name: string, action: () => unknown) { listeners.set(name, action); },
    click() {
      const action = listeners.get("click");
      assert.ok(action, "click handler registered");
      return action();
    },
  };
}

function site(storage: { getItem(key: string): string | null; setItem(key: string, value: string): void }) {
  const root = element("", { "data-theme": "dark" });
  const theme = element();
  const menu = element();
  const nav = element();
  const copy = element("Copy", { "data-copy": "example" });
  const targets: Record<string, ReturnType<typeof element>> = {
    "theme-toggle": theme, "nav-toggle": menu, "site-nav": nav, example: element("ssd-sentinel --help"),
  };
  const copied: string[] = [];
  runInNewContext(script, {
    document: { documentElement: root, getElementById: (id: string) => targets[id] ?? null, querySelectorAll: () => [copy] },
    localStorage: storage,
    navigator: { clipboard: { async writeText(value: string) { copied.push(value); } } },
    setTimeout() { return 1; },
    clearTimeout() {},
  });
  return { root, theme, menu, copy, copied };
}

test("blocked theme storage does not stop the menu or copy controls", async () => {
  const denied = () => { throw new Error("Storage unavailable"); };
  const { root, theme, menu, copy, copied } = site({ getItem: denied, setItem: denied });
  assert.equal(root.getAttribute("data-theme"), "dark");
  assert.equal(theme.textContent, "Light Theme");
  menu.click();
  assert.equal(menu.getAttribute("aria-expanded"), "true");
  await copy.click();
  assert.deepEqual(copied, ["ssd-sentinel --help"]);
  assert.equal(copy.textContent, "Copied");
});

test("theme label and pressed state follow the page when preference writes fail", () => {
  const { root, theme } = site({
    getItem: () => "dark",
    setItem() { throw new Error("Storage unavailable"); },
  });
  theme.click();
  assert.equal(root.getAttribute("data-theme"), "light");
  assert.equal(theme.textContent, "Dark Theme");
  assert.equal(theme.getAttribute("aria-pressed"), "true");
  theme.click();
  assert.equal(root.getAttribute("data-theme"), "dark");
  assert.equal(theme.textContent, "Light Theme");
  assert.equal(theme.getAttribute("aria-pressed"), "false");
});

test("a stored theme is restored and normal writes still save the change", () => {
  const preference = new Map([["ssd-sentinel-site-theme", "light"]]);
  const { root, theme } = site({
    getItem: (key) => preference.get(key) ?? null,
    setItem: (key, value) => { preference.set(key, value); },
  });
  assert.equal(root.getAttribute("data-theme"), "light");
  theme.click();
  assert.equal(preference.get("ssd-sentinel-site-theme"), "dark");
});
