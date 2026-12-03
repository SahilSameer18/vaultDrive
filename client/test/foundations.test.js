import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../src/styles/foundations.css", import.meta.url), "utf8");

function tokens(block) {
  return Object.fromEntries([...block.matchAll(/(--vd-[\w-]+)\s*:\s*(#[\da-f]{3,8})\s*;/gi)]
    .map(([, name, value]) => [name, value]));
}

function luminance(hex) {
  const value = hex.slice(1);
  const full = value.length === 3 ? [...value].map((digit) => digit + digit).join("") : value;
  assert.equal(full.length, 6, `Expected an opaque RGB color, received ${hex}`);
  const channels = [0, 2, 4].map((offset) => {
    const channel = parseInt(full.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrast(first, second) {
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

const root = css.match(/:root\s*\{([^}]+)\}/s);
const charcoal = css.match(/\.vd-surface\[data-surface=["']?charcoal["']?\]\s*\{([^}]+)\}/s);
assert.ok(root, "The foundations must define root tokens");
assert.ok(charcoal, "The charcoal region must define its own contextual tokens");
const palettes = { light: tokens(root[1]), charcoal: { ...tokens(root[1]), ...tokens(charcoal[1]) } };

for (const [surface, palette] of Object.entries(palettes)) {
  test(`${surface} foundation text and interactive boundaries have readable contrast`, () => {
    const pairs = [
      ["--vd-text", "--vd-surface", 4.5],
      ["--vd-muted", "--vd-surface", 4.5],
      ["--vd-muted", "--vd-raised", 4.5],
      ["--vd-placeholder", "--vd-surface", 4.5],
      ["--vd-action-text", "--vd-action", 4.5],
      ["--vd-selected-text", "--vd-selected", 4.5],
      ["--vd-success", "--vd-success-bg", 4.5],
      ["--vd-danger", "--vd-danger-bg", 4.5],
      ["--vd-warning", "--vd-warning-bg", 4.5],
      ["--vd-info", "--vd-info-bg", 4.5],
      ["--vd-control-border", "--vd-surface", 3],
      ["--vd-focus", "--vd-surface", 3],
    ];
    for (const [foreground, background, minimum] of pairs) {
      assert.ok(palette[foreground] && palette[background], `Missing ${foreground}/${background}`);
      const ratio = contrast(palette[foreground], palette[background]);
      assert.ok(ratio >= minimum, `${surface}: ${foreground} on ${background} is ${ratio.toFixed(2)}:1; expected ${minimum}:1`);
    }
  });
}
