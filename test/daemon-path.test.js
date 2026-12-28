require("./setup.js");
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const { resolveDaemonScript, resetDependencyCache } = require("../src/shared/dependencies.ts");

const PLUGINS_DIR = "/Users/test/Library/Application Support/com.colliderli.iina/plugins";
const DAEMON_PATH = `${PLUGINS_DIR}/io.iina.chromecast.iinaplugin/dist/daemon.js`;

function resolvePath(input) {
  if (input.startsWith("@data/")) return `${PLUGINS_DIR}/.data/io.iina.chromecast`;
  if (input.startsWith("~/")) return input.replace("~", "/Users/test");
  if (!input.startsWith("/")) throw new Error(`The path should be an absolute path: ${input}`);
  return input;
}

test("resolveDaemonScript finds the daemon with IINA's path rules", (t) => {
  const previousIina = global.iina;
  global.iina = {
    file: { exists: (target) => target === DAEMON_PATH },
    utils: { resolvePath, fileInPath: () => false },
  };
  resetDependencyCache();
  const existsSync = t.mock.method(fs, "existsSync");
  t.after(() => {
    global.iina = previousIina;
    resetDependencyCache();
  });

  assert.strictEqual(resolveDaemonScript(), DAEMON_PATH);
  assert.strictEqual(existsSync.mock.callCount(), 0);
});
