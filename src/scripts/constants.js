export const MODULE_ID = "scene-transitions";
export const MODULE_TITLE = "Scene Transitions";
export const MODULE_VERSION = "14.1.0";
export const MODULE_PATH = `modules/${MODULE_ID}`;

const CONSTANTS = {
  MODULE: {
    ID: MODULE_ID,
    NAME: MODULE_TITLE,
    PATH: `${MODULE_PATH}/`,
  },
  DEFAULT_SETTING: {
    gmHide: false,
    fontColor: "#777777",
    fontSize: 28,
    bgImg: "",
    bgPos: "center center",
    bgLoop: true,
    bgMuted: true,
    bgSize: "cover",
    bgColor: "#000000",
    bgOpacity: 0.7,
    fadeIn: 400,
    delay: 4000,
    fadeOut: 1000,
    volume: 1.0,
    audioLoop: true,
    allowPlayersToEnd: true,
    gmEndAll: true,
    showUI: false,
    activateScene: true,
    content: "",
    audio: "",
    transparent: false,
    bgFolder: "",
    randomText: "",
    autoPlay: true,
    rollTable: "",
    effect: "none",
    typewriter: false,
    waitForCanvas: true,
    playlist: "",
  },
  SETTING: {
    DEBUG: "debug",
    DEFAULT_OPTIONS_MENU: {
      KEY: "default-options-menu",
      NAME: `${MODULE_ID}.setting.defaultOptionsMenu.name`,
      HINT: `${MODULE_ID}.setting.defaultOptionsMenu.hint`,
      LABEL: `${MODULE_ID}.setting.defaultOptionsMenu.label`,
      ICON: "fas fa-gear",
    },
    DEFAULT_OPTIONS: "default-options",
    PRESETS: "presets",
    SHOW_JOURNAL_HEADER: "show-journal-header-transition",
  },
  TEMPLATE: {
    LAUNCHER: `${MODULE_PATH}/templates/transition-launcher.hbs`,
    EDIT_TRANSITION_FORM: `${MODULE_PATH}/templates/edit-transition-form.hbs`,
    SCENE_TRANSITION: `${MODULE_PATH}/templates/scene-transition.hbs`,
  },
};

export default CONSTANTS;
