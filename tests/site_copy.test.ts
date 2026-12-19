import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const script = readFileSync(new URL("../site/site.js", import.meta.url), "utf8");

function setup(writeText: (text: string) => Promise<void>) {
  function button(id: string, textContent: string) {
    let handler: () => Promise<void>;
    return {
      textContent,
      getAttribute: () => id,
      addEventListener(name: string, callback: () => Promise<void>) {
        assert.equal(name, "click");
        handler = callback;
      },
      click: () => handler(),
    };
  }

  const first = button("first", "Copy");
  const second = button("second", "Copy example");
  let now = 0;
  let nextTimer = 0;
  const timers = new Map<number, { at: number; fire: () => void }>();
  runInNewContext(script, {
    document: {
      documentElement: {},
      getElementById: (id: string) =>
        id === "first" || id === "second" ? { textContent: `sample ${id}` } : null,
      querySelectorAll: (selector: string) => selector === "[data-copy]" ? [first, second] : [],
    },
    localStorage: { getItem: () => null },
    navigator: { clipboard: { writeText } },
    setTimeout(fire: () => void, delay: number) {
      timers.set(++nextTimer, { at: now + delay, fire });
      return nextTimer;
    },
    clearTimeout: (id: number) => timers.delete(id),
  });

  function advance(ms: number) {
    now += ms;
    for (const [id, timer] of timers) {
      if (timer.at <= now) {
        timers.delete(id);
        timer.fire();
      }
    }
  }
  return { first, second, advance };
}

test("successive clicks reset each button from its own latest click", async () => {
  const written: string[] = [];
  const { first, second, advance } = setup(async (text) => { written.push(text); });
  await first.click();
  advance(400);
  await second.click();
  advance(400);
  await first.click();
  assert.deepEqual(written, ["sample first", "sample second", "sample first"]);

  advance(800);
  assert.equal(first.textContent, "Copied");
  assert.equal(second.textContent, "Copied");
  advance(400);
  assert.equal(first.textContent, "Copied");
  assert.equal(second.textContent, "Copy example");
  advance(400);
  assert.equal(first.textContent, "Copy");
});

test("a successful retry restores the original label after a failed copy", async () => {
  let fail = true;
  const { first, advance } = setup(async () => {
    if (fail) throw new Error("clipboard denied");
  });
  await first.click();
  assert.equal(first.textContent, "Copy manually");
  fail = false;
  await first.click();
  assert.equal(first.textContent, "Copied");
  advance(1600);
  assert.equal(first.textContent, "Copy");
});

test("an older clipboard response does not change the latest feedback", async () => {
  let rejectFirst!: (reason: Error) => void;
  const pending = new Promise<void>((_, reject) => { rejectFirst = reject; });
  let attempts = 0;
  const { first, advance } = setup(async () => {
    if (++attempts === 1) await pending;
  });
  const older = first.click();
  await first.click();
  advance(800);
  rejectFirst(new Error("older attempt denied"));
  await older;
  assert.equal(first.textContent, "Copied");
  advance(800);
  assert.equal(first.textContent, "Copy");
});
