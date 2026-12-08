import test from "node:test";
import assert from "node:assert/strict";
import { workspaceItemAction } from "../src/components/explorer/workspaceInteractions.js";

test("desktop inspection is separate from opening and batch selection", () => {
  assert.equal(workspaceItemAction(), "inspect");
  assert.equal(workspaceItemAction({ double: true }), "open");
  assert.equal(workspaceItemAction({ modified: true }), "toggle");
  assert.equal(workspaceItemAction({ selecting: true }), "toggle");
  assert.equal(workspaceItemAction({ selecting: true, double: true }), "ignore");
});

test("desktop folders open on one click while selection and long-press take priority", () => {
  assert.equal(workspaceItemAction({ folder: true }), "open");
  assert.equal(workspaceItemAction({ folder: true, double: true }), "ignore");
  assert.equal(workspaceItemAction({ folder: true, selecting: true }), "toggle");
  assert.equal(workspaceItemAction({ folder: true, modified: true }), "toggle");
  assert.equal(workspaceItemAction({ folder: true, held: true }), "ignore");
});

test("touch and narrow layouts open directly but selection still takes priority", () => {
  assert.equal(workspaceItemAction({ touch: true }), "open");
  assert.equal(workspaceItemAction({ narrow: true }), "open");
  assert.equal(workspaceItemAction({ touch: true, selecting: true }), "toggle");
  assert.equal(workspaceItemAction({ narrow: true, modified: true }), "toggle");
  assert.equal(workspaceItemAction({ touch: true, double: true }), "ignore");
});

test("a long press consumes the generated click instead of opening or toggling twice", () => {
  assert.equal(workspaceItemAction({ held: true, touch: true }), "ignore");
  assert.equal(workspaceItemAction({ held: true, selecting: true }), "ignore");
  assert.equal(workspaceItemAction({ held: false, touch: true, selecting: true }), "toggle");
});
