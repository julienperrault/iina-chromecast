import { state, runtime, isCastingActive } from "./state.js";
import {
  ensureDaemonStarted,
  updateAdaptivePolling,
  sendRpc,
  registerClientHooks,
} from "./daemon-client.js";
import {
  syncSidebar,
  probeCurrentFile,
  refreshCurrentMediaInfo,
  setupSidebarHandlers,
  castToDevice,
  notifySidebarFeedback,
} from "./sidebar-bridge.js";
import {
  setupNativeControlsMirroring,
  playNextInPlaylist,
} from "./controls-mirror.js";
import { registerMenuEntries } from "./menu.js";

const { core, event, sidebar, preferences } = iina;

let servicesInitialized = false;
let fileLoadedSettleTimer: NodeJS.Timeout | null = null;

function isWindowLoaded(): boolean {
  try {
    return Boolean(core.window && core.window.loaded);
  } catch {
    return false;
  }
}

export function loadSidebar(): void {
  try {
    sidebar.loadFile("ui/sidebar.html");
  } catch (err) {
    console.warn(`[Chromecast] Failed to load sidebar: ${err}`);
  }
}

export function initPluginUI(): void {
  if (!servicesInitialized) {
    servicesInitialized = true;
    setupSidebarHandlers();
    setupNativeControlsMirroring();
    registerMenuEntries();
    ensureDaemonStarted();
    updateAdaptivePolling();
  }

  if (isWindowLoaded() && !runtime.sidebarReady) {
    loadSidebar();
  }
}

registerClientHooks({
  syncSidebar,
  probeCurrentFile,
  playNextInPlaylist,
  notifySidebarFeedback,
});

// Initialize plugin services and try loading sidebar if window is already available (e.g. plugin reload)
initPluginUI();

event.on("iina.window-loaded", () => {
  initPluginUI();
  loadSidebar();
});

event.on("iina.file-loaded", () => {
  initPluginUI();
  if (!runtime.sidebarReady) {
    loadSidebar();
  }

  const shouldContinueCasting =
    isCastingActive() ||
    (state.castState === "CONNECTING" && state.activeDevice !== null);
  const targetDeviceId = state.activeDevice?.id || state.selectedDeviceId;

  runtime.fileTransitionUntil = Date.now() + 2500;
  runtime.suppressLocalEvents = true;

  if (fileLoadedSettleTimer) clearTimeout(fileLoadedSettleTimer);
  fileLoadedSettleTimer = setTimeout(() => {
    refreshCurrentMediaInfo();
    state.currentTime = 0;

    if (shouldContinueCasting && targetDeviceId) {
      if (
        preferences.get("pause_local_on_cast") !== false &&
        !core.status.paused
      ) {
        core.pause();
      }
      castToDevice(targetDeviceId, undefined, true);
    } else {
      probeCurrentFile();
      syncSidebar(true);
    }

    setTimeout(() => {
      runtime.suppressLocalEvents = false;
    }, 900);
  }, 180);
});

event.on("iina.window-will-close", () => {
  if (runtime.pollTimer) {
    clearInterval(runtime.pollTimer);
    runtime.pollTimer = null;
  }
  if (isCastingActive()) {
    sendRpc("stop");
  }
});
