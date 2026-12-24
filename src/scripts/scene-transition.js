import CONSTANTS from "./constants.js";
import { SceneTransitionOptions, worldDefaults } from "./scene-transition-options.js";

/** Apply the same media layout to the editor preview and the full-screen slide. */
export function styleSlide(element, options, preview = false) {
  element.style.backgroundColor = options.transparent ? "transparent" : options.bgColor;
  const content = element.querySelector(".scene-transitions-content");
  content.style.color = options.fontColor;
  content.style.fontSize = options.fontSize + "px";
  const background = element.querySelector(".scene-transitions-bg");
  background.style.opacity = options.bgOpacity;
  background.style.backgroundPosition = options.bgPos;
  background.style.backgroundSize = options.bgSize;
  const videoSource = /\.(mp4|webm|m4v|ogv)(?:[?#]|$)/i.test(options.bgImg);
  const oldVideo = background.querySelector("video");
  background.style.backgroundImage =
    !videoSource && options.bgImg ? "url(" + JSON.stringify(options.bgImg) + ")" : "none";
  if (!videoSource) {
    oldVideo?.remove();
    return;
  }
  const video = oldVideo ?? document.createElement("video");
  video.playsInline = true;
  video.autoplay = false;
  video.loop = options.bgLoop;
  video.muted = preview || options.bgMuted;
  video.volume = options.volume;
  video.style.objectFit = options.bgSize === "contain" ? "contain" : "cover";
  video.style.objectPosition = options.bgPos;
  if (video.getAttribute("src") !== options.bgImg) video.src = options.bgImg;
  if (!oldVideo) background.append(video);
  return video;
}

/** Keep preview and live playback on the same clock, including slow video metadata. */
export function scheduleSlideEnd(video, delay, finish) {
  if (!delay) return;
  let timer;
  const cancel = () => {
    clearTimeout(timer);
    video?.removeEventListener("loadedmetadata", schedule);
  };
  const schedule = () => {
    clearTimeout(timer);
    const duration = Number.isFinite(video?.duration) && video.duration > 0 ? video.duration * 1000 : delay;
    timer = setTimeout(() => {
      cancel();
      finish();
    }, duration);
  };
  if (video && video.readyState < 1) video.addEventListener("loadedmetadata", schedule, { once: true });
  schedule();
  return cancel;
}

/** Own a single overlay and all of its asynchronous work. */
export class SceneTransition {
  /** @type {SceneTransition | null} */
  static activeTransition = null;
  #cancelEnd;
  #fadeTimer;
  #audio;
  #animation;
  #closing = false;

  constructor(options) {
    this.autoSceneId = options.autoSceneId;
    this.options = new SceneTransitionOptions(options, worldDefaults());
  }

  /** Replace the previous slide, including one still waiting for its template. */
  static async play(input, endAll) {
    const previous = SceneTransition.activeTransition;
    const slide = new SceneTransition(input);
    SceneTransition.activeTransition = slide;
    previous?.destroy(true);
    if (game.user.isGM && slide.options.gmHide) {
      SceneTransition.activeTransition = null;
      return;
    }
    try {
      await slide.#render(endAll);
    } catch (error) {
      slide.destroy(true);
      throw error;
    }
  }

  async #render(endAll) {
    const options = this.options;
    const html = await foundry.applications.handlebars.renderTemplate(CONSTANTS.TEMPLATE.SCENE_TRANSITION, {
      content: options.content,
      showCloseButton: game.user.isGM || options.allowPlayersToEnd,
    });
    if (this.#closing || SceneTransition.activeTransition !== this) return;
    const template = document.createElement("template");
    template.innerHTML = html.trim();
    const element = (this.element = template.content.firstElementChild);
    const video = styleSlide(element, options);
    element.style.zIndex = game.user.isGM || options.showUI ? "1" : "5000";
    // Monk's Common Display hides direct children of body with display:none !important.
    // Keep only this overlay visible, including when hide-ui toggles mid-transition.
    element.style.setProperty("display", "grid", "important");
    element.querySelector('[data-action="close"]')?.addEventListener("click", () => {
      if (game.user.isGM && options.gmEndAll) void endAll();
      else void this.destroy();
    });
    document.body.append(element);
    if (options.fadeIn) this.#animation = element.animate({ opacity: [0, 1] }, options.fadeIn);
    this.#cancelEnd = scheduleSlideEnd(video, options.delay, () => this.destroy());
    if (video) {
      video.play().catch((error) => {
        if (!this.#closing) console.warn("Scene Transitions | Video playback failed", error);
      });
    }
    if (options.audio) void this.#playAudio();
  }

  async #playAudio() {
    const { audio: src, volume, audioLoop: loop } = this.options;
    try {
      const sound = await foundry.audio.AudioHelper.play({ src, volume, loop, autoplay: true }, false);
      if (this.#closing) await sound?.stop();
      else this.#audio = sound;
    } catch (error) {
      console.warn("Scene Transitions | Audio playback failed", error);
    }
  }

  /** Stop timers and media before detaching this slide. A replacement cancels an ongoing fade. */
  destroy(instant = false) {
    if (this.#closing && !instant) return;
    this.#closing = true;
    this.#cancelEnd?.();
    clearTimeout(this.#fadeTimer);
    this.#animation?.cancel();
    const fade = instant ? 0 : this.options.fadeOut;
    if (this.#audio) {
      Promise.resolve(this.#audio.stop({ fade })).catch((error) =>
        console.warn("Scene Transitions | Audio stop failed", error),
      );
      this.#audio = null;
    }
    if (fade && this.element) {
      this.#animation = this.element.animate({ opacity: [1, 0] }, { duration: fade, fill: "forwards" });
      // Foundry or the browser may pause animation frames on an idle display.
      this.#fadeTimer = setTimeout(() => this.#detach(), fade);
      return;
    }
    this.#detach();
  }

  #detach() {
    const video = this.element?.querySelector("video");
    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
    this.element?.remove();
    this.element = null;
    if (SceneTransition.activeTransition === this) SceneTransition.activeTransition = null;
  }
}
