import CONSTANTS from "./constants.js";
import { Utils } from "./utils.js";

// ================================
// Logger utility
// ================================

/** Write module diagnostics and optional Foundry notifications. */
export default class Logger {
  /** Check whether the user or Developer Mode enabled diagnostics. */
  static get DEBUG() {
    return (
      Utils.getSetting("debug") ||
      game.modules.get("_dev-mode")?.api?.getPackageDebugValue(CONSTANTS.MODULE.ID, "boolean")
    );
  }
  // export let debugEnabled = 0;
  // 0 = none, warnings = 1, debug = 2, all = 3

  /** Log a message when diagnostics are enabled. */
  static debug(msg, ...args) {
    try {
      if (
        Utils.getSetting("debug") ||
        game.modules.get("_dev-mode")?.api?.getPackageDebugValue(CONSTANTS.MODULE.ID, "boolean")
      ) {
        console.log(`DEBUG | ${CONSTANTS.MODULE.ID} | ${msg}`, ...args);
      }
    } catch {
      // Settings may be unavailable during initialization.
    }
    return msg;
  }

  /** Send a group of values to the console. */
  static logObject(...args) {
    return this.log("", args);
  }

  /** Prefix a console message with the module ID. */
  static log(message, ...args) {
    try {
      message = `${CONSTANTS.MODULE.ID} | ${message}`;
      console.log(message.replace("<br>", "\n"), ...args);
    } catch (e) {
      console.error(e.message);
    }
    return message;
  }

  /** Show a Foundry notification and log the same text. */
  static notify(message, ...args) {
    try {
      message = `${CONSTANTS.MODULE.NAME} | ${message}`;
      ui.notifications?.notify(message);
      console.log(message.replace("<br>", "\n"), ...args);
    } catch (e) {
      console.error(e.message);
    }
    return message;
  }

  /** Log an informational message and optionally display it. */
  static info(info, notify = false, ...args) {
    try {
      info = `${CONSTANTS.MODULE.NAME} | ${info}`;
      if (notify) {
        ui.notifications?.info(info);
      }
      console.log(info.replace("<br>", "\n"), ...args);
    } catch (e) {
      console.error(e.message);
    }
    return info;
  }

  /** Log a warning and optionally display it. */
  static warn(warning, notify = false, ...args) {
    try {
      warning = `${CONSTANTS.MODULE.NAME} | ${warning}`;
      if (notify) {
        ui.notifications?.warn(warning);
      }
      console.warn(warning.replace("<br>", "\n"), ...args);
    } catch (e) {
      console.error(e.message);
    }
    return warning;
  }

  /** Create a logged error from the supplied values without a notification. */
  static errorObject(...args) {
    return this.error("", false, args);
  }

  /** Report the failure and return an error the caller can throw. */
  static error(error, notify = true, ...args) {
    try {
      error = `${CONSTANTS.MODULE.ID} | ${error}`;
      if (notify) {
        ui.notifications?.error(error);
      }
      console.error(error.replace("<br>", "\n"), ...args);
    } catch (e) {
      console.error(e.message);
    }
    return new Error(error.replace("<br>", "\n"));
  }

  /** Include the current timestamp in a console warning. */
  static timelog(message) {
    Logger.warn(`${Date.now()} ${message}`);
  }

  /** Look up and trim a translation. */
  static i18n = (key) => {
    return game.i18n.localize(key)?.trim();
  };

  /** Substitute values into a translation and trim it. */
  static i18nFormat = (key, data = {}) => {
    return game.i18n.format(key, data)?.trim();
  };

  // setDebugLevel = (debugText): void => {
  //   debugEnabled = { none: 0, warn: 1, debug: 2, all: 3 }[debugText] || 0;
  //   // 0 = none, warnings = 1, debug = 2, all = 3
  //   if (debugEnabled >= 3) CONFIG.debug.hooks = true;
  // };

  /** Render a warning with an icon for a dialog. */
  static dialogWarning(message, icon = "fas fa-exclamation-triangle") {
    return `<p class="${CONSTANTS.MODULE.ID}-dialog">
        <i style="font-size:3rem;" class="${icon}"></i><br><br>
        <strong style="font-size:1.2rem;">${CONSTANTS.MODULE.ID}</strong>
        <br><br>${message}
    </p>`;
  }
}
