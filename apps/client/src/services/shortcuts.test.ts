import { describe, expect, test, vi } from "vitest";

import { createShortcutRegistry, normalizeSequence } from "./shortcuts";

describe("normalizeSequence", () => {
  test("sorts modifiers and lowercases the key", () => {
    expect(normalizeSequence("Shift + Meta + K")).toBe("Meta+Shift+k");
    expect(normalizeSequence("Alt+Ctrl+Meta+Shift+P")).toBe(
      "Meta+Ctrl+Shift+Alt+p",
    );
  });
});

describe("createShortcutRegistry", () => {
  test("registers, looks up, and unregisters a shortcut", () => {
    const registry = createShortcutRegistry();
    const cb = vi.fn();

    const unregister = registry.register("Meta+K", cb);
    expect(registry.get("Meta+k")).toBe(cb);

    unregister();
    expect(registry.get("Meta+k")).toBeUndefined();
  });

  test("overwriting replaces stale binding and old cleanup keeps the new one", () => {
    const registry = createShortcutRegistry();
    const first = vi.fn();
    const second = vi.fn();

    const unregisterFirst = registry.register("Meta+k", first);
    const unregisterSecond = registry.register("Meta+k", second);

    expect(registry.get("Meta+k")).toBe(second);

    // Cleaning up the superseded registration must not remove the newer one
    unregisterFirst();
    expect(registry.get("Meta+k")).toBe(second);

    unregisterSecond();
    expect(registry.get("Meta+k")).toBeUndefined();
  });
});
