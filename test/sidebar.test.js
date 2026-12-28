require("./setup.js");
const test = require("node:test");
const assert = require("node:assert");

function createIinaMock() {
  const listeners = new Map();
  const sent = [];
  return {
    listeners,
    sent,
    core: { status: {}, subtitle: {}, osd() {} },
    utils: {},
    file: {},
    http: {},
    console,
    preferences: { get: () => undefined },
    mpv: { getString: () => "" },
    sidebar: {
      loadFile: () => listeners.clear(),
      onMessage: (name, callback) => listeners.set(name, callback),
      postMessage: (name, data) => sent.push({ name, data }),
      show() {},
    },
  };
}

const EXPECTED_HANDLERS = [
  "ui_ready",
  "scan_devices",
  "select_device",
  "start_cast",
  "stop_cast",
  "select_tracks",
];

test("sidebar handlers survive loadFile(), which clears listeners in IINA", () => {
  const mock = createIinaMock();
  global.iina = mock;
  const { loadSidebar } = require("../src/index/sidebar-bridge.ts");

  loadSidebar();
  assert.deepStrictEqual([...mock.listeners.keys()], EXPECTED_HANDLERS);

  loadSidebar();
  assert.deepStrictEqual([...mock.listeners.keys()], EXPECTED_HANDLERS);
});
