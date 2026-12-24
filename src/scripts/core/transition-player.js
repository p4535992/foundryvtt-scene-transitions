import CONSTANTS from "../constants.js";
import { SceneTransitionOptions, worldDefaults } from "./transition-options.js";
import { startEffects, expandText } from "../effects/slide-effects.js";

/** Use the playable sequence length, excluding any unavailable presets. */
export function slidePosition(index, count) {
  return count > 1 ? game.i18n.format("scene-transitions.position", { current: index + 1, count }) : "";
}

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

/** Keep the same pausable media clock in the editor and at the table. */
export function scheduleSlideEnd(video, delay, finish, meter) {
  if (!delay) return;
  const showProgress = meter && !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  let progress;
  let timer,
    paused = false,
    elapsed = 0,
    started = performance.now(),
    duration = delay;
  const cancel = () => {
    clearTimeout(timer);
    progress?.cancel();
    video?.removeEventListener("loadedmetadata", metadata);
  };
  function schedule() {
    if (paused) return;
    started = performance.now();
    if (showProgress) {
      progress?.cancel();
      progress = meter.animate({ transform: ["scaleX(1)", "scaleX(0)"] }, { duration, fill: "both" });
      progress.currentTime = elapsed;
    }
    timer = setTimeout(
      () => {
        cancel();
        finish();
      },
      Math.max(0, duration - elapsed),
    );
  }
  function metadata() {
    if (!Number.isFinite(video.duration) || video.duration <= 0) return;
    duration = video.duration * 1000;
    clearTimeout(timer);
    if (!paused) elapsed += performance.now() - started;
    schedule();
  }
  if (video?.readyState >= 1 && Number.isFinite(video.duration) && video.duration > 0) duration = video.duration * 1000;
  else video?.addEventListener("loadedmetadata", metadata, { once: true });
  schedule();
  return Object.assign(cancel, {
    /** Freeze the media clock. */
    pause() {
      if (paused) return;
      paused = true;
      progress?.pause();
      clearTimeout(timer);
      elapsed += performance.now() - started;
    },
    /** Resume the remaining delay. */
    resume() {
      if (!paused) return;
      paused = false;
      schedule();
    },
  });
}

const history = [];

/** Recent local displays, with no HTML or media copied into storage.
 * @returns {Array<{id:string,sceneId:string|null,index:number,time:number}>} Most recent first.
 */
export function getHistory() {
  return history.map((row) => ({ ...row }));
}

/** Forget the local playback history. */
export function clearHistory() {
  history.length = 0;
}

/** Own a single overlay and all of its asynchronous work. */
export class SceneTransition {
  /** @type {SceneTransition | null} */
  static activeTransition = null;
  #clock;
  #fadeTimer;
  #audio;
  #effects;
  #backdrop;
  #closing = false;
  #detached = false;
  #releaseCanvas;
  #reason;
  #finish;
  #started = false;
  paused = false;
  finished = new Promise((resolve) => {
    this.#finish = resolve;
  });

  constructor(input) {
    this.autoSceneId = input.autoSceneId;
    this.sceneId = input.autoSceneId || input.sceneID || null;
    this.destination = input.autoSceneId || (input.activateScene && input.sceneID);
    this.id = input.playbackId;
    this.index = input.index ?? 0;
    this.count = input.count ?? 1;
    this.coverNext = input.coverNext;
    this.coverPrevious = input.coverPrevious;
    this.preview = Boolean(input.preview);
    this.options = new SceneTransitionOptions(input, worldDefaults());
  }

  #emit(event, extra = {}) {
    globalThis.Hooks?.callAll?.("sceneTransitions." + event, {
      id: this.id,
      sceneId: this.sceneId,
      index: this.index,
      count: this.count,
      preview: this.preview,
      options: { ...this.options },
      ...extra,
    });
  }

  /** Render one slide, superseding pending rendering and any unfinished fade. */
  static async play(input, send, backdrop) {
    const previous = SceneTransition.activeTransition;
    const slide = new SceneTransition(input);
    slide.#backdrop = backdrop;
    SceneTransition.activeTransition = slide;
    previous?.destroy(true, "replaced");
    if (game.user.isGM && slide.options.gmHide) {
      slide.destroy(true, "hidden");
      return slide;
    }
    try {
      await slide.#render(send);
      return slide;
    } catch (error) {
      slide.#emit("error", { error });
      slide.destroy(true, "error");
      throw error;
    }
  }

  async #render(send) {
    const options = this.options;
    const html = await foundry.applications.handlebars.renderTemplate(CONSTANTS.TEMPLATE.SCENE_TRANSITION, {
      content: expandText(options.content, this.sceneId),
      showCloseButton: game.user.isGM || options.allowPlayersToEnd,
      showControls: game.user.isGM || this.preview,
      hasPrevious: this.index > 0,
      hasNext: this.index + 1 < this.count,
      position: slidePosition(this.index, this.count),
    });
    if (this.#closing || SceneTransition.activeTransition !== this) return;
    const template = document.createElement("template");
    template.innerHTML = html.trim();
    const element = (this.element = template.content.firstElementChild);
    const video = styleSlide(element, options);
    element.style.zIndex = game.user.isGM || options.showUI ? "1" : "5000";
    if (this.#backdrop?.isConnected) this.#backdrop.style.zIndex = element.style.zIndex;
    // Keep only this overlay visible when Monk's Common Display hides the UI.
    element.style.setProperty("display", "grid", "important");
    const command = (action) =>
      send(action).catch((error) => {
        this.#emit("error", { error });
        ui.notifications.error(error.message);
      });
    element.querySelector('[data-action="close"]')?.addEventListener("click", () => {
      if (game.user.isGM && options.gmEndAll && !this.preview) command("end");
      else this.destroy(false, "ended");
    });
    element
      .querySelector('[data-action="pause"]')
      ?.addEventListener("click", () => command(this.paused ? "resume" : "pause"));
    element.querySelector('[data-action="skip"]')?.addEventListener("click", () => command("skip"));
    element.querySelector('[data-action="previous"]')?.addEventListener("click", () => command("previous"));
    document.body.append(element);
    this.#started = true;
    if (!this.preview) {
      history.unshift({ id: this.id, sceneId: this.sceneId, index: this.index, time: Date.now() });
      history.length = Math.min(20, history.length);
    }
    this.#effects = startEffects(element, options);
    this.#clock = scheduleSlideEnd(video, options.delay, () => this.#elapsed(), element.querySelector(".st-duration"));
    if (video) video.play().catch((error) => this.#mediaError(error));
    if (options.audio) void this.#playAudio();
    if (this.paused) {
      this.#clock?.pause();
      this.#effects.pause();
      video?.pause();
    }
    this.#emit("start");
    if (!this.#closing) this.#emit("ready");
  }

  // The timer is a minimum duration. Keep the screen until our own target
  // is ready, with a bounded fallback when a load fails or is interrupted.
  #elapsed() {
    const board = globalThis.canvas;
    if (
      !this.options.waitForCanvas ||
      !this.destination ||
      !board?.initialized ||
      (board.ready && board.scene?.id === this.destination)
    )
      return this.destroy(false, "finished");
    const loading = this.element.querySelector(".st-loading");
    loading.hidden = false;
    const release = () => {
      loading.hidden = true;
      this.#releaseCanvas?.();
      if (!this.paused) this.destroy(false, "finished");
      else this.#clock = undefined;
    };
    const hook = Hooks.on("canvasReady", (canvas) => {
      if (canvas.scene?.id === this.destination) release();
    });
    const timeout = setTimeout(release, 30000);
    this.#releaseCanvas = () => {
      clearTimeout(timeout);
      Hooks.off("canvasReady", hook);
      this.#releaseCanvas = null;
    };
    this.#clock = undefined;
  }

  #mediaError(error) {
    if (this.#closing || this.paused) return;
    console.warn("Scene Transitions | Media playback failed", error);
    this.#emit("error", { error });
  }

  async #playAudio() {
    const { audio: src, volume, audioLoop: loop } = this.options;
    try {
      const sound = await foundry.audio.AudioHelper.play({ src, volume, loop, autoplay: true }, false);
      if (this.#closing) return await sound?.stop();
      this.#audio = sound;
      if (this.paused && sound?.playing) sound.pause();
    } catch (error) {
      this.#mediaError(error);
    }
  }

  /** Pause or resume this viewer's timer, effects and media. */
  setPaused(value) {
    if (this.#closing || this.paused === value) return;
    this.paused = value;
    const toggle = this.element?.querySelector('[data-action="pause"]');
    if (toggle) {
      toggle.querySelector("i").className = value ? "fa-solid fa-play" : "fa-solid fa-pause";
      toggle.title = game.i18n.localize(value ? "scene-transitions.resume" : "scene-transitions.pause");
      toggle.setAttribute("aria-label", toggle.title);
    }
    const video = this.element?.querySelector("video");
    if (value) {
      this.#clock?.pause();
      this.#effects?.pause();
      video?.pause();
      if (this.#audio?.playing) this.#audio.pause();
    } else {
      this.#clock?.resume();
      this.#effects?.resume();
      video?.play().catch((error) => this.#mediaError(error));
      this.#audio
        ?.play({ loop: this.options.audioLoop, volume: this.options.volume })
        .catch((error) => this.#mediaError(error));
      if (!this.#clock && !this.#releaseCanvas && this.options.delay && this.#started) this.destroy(false, "finished");
    }
    this.#emit(value ? "pause" : "resume");
  }

  /** Stop timers and media before detaching this slide. A replacement cancels an ongoing fade. */
  destroy(instant = false, reason = "ended") {
    if (this.#detached) return;
    if (this.#closing && !instant) {
      // Stopping the playlist during a slide's fade must still cancel its successor.
      if (reason === "ended") this.#reason = reason;
      return;
    }
    this.#closing = true;
    this.#reason = reason;
    this.#clock?.();
    this.#releaseCanvas?.();
    clearTimeout(this.#fadeTimer);
    // Keep the underlying game covered across both fades and the next template render.
    if (this.#backdrop) {
      const cover =
        reason === "previous" ? this.coverPrevious : this.coverNext && ["finished", "skipped"].includes(reason);
      if (this.element && cover && !this.options.transparent) {
        this.#backdrop.className = "scene-transitions-backdrop";
        this.#backdrop.style.backgroundColor = this.options.bgColor;
        this.#backdrop.style.zIndex = this.element.style.zIndex;
        this.element.before(this.#backdrop);
      } else this.#backdrop.remove();
    }
    const fade = instant ? 0 : this.options.fadeOut;
    if (this.#audio) {
      Promise.resolve(this.#audio.stop({ fade })).catch((error) =>
        console.warn("Scene Transitions | Audio stop failed", error),
      );
      this.#audio = null;
    }
    if (fade && this.element) {
      this.#effects?.pause();
      this.element.animate({ opacity: [1, 0] }, { duration: fade, fill: "forwards" });
      this.#fadeTimer = setTimeout(() => this.#detach(), fade);
      return;
    }
    this.#detach();
  }

  #detach() {
    this.#detached = true;
    this.#effects?.cancel();
    const video = this.element?.querySelector("video");
    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
    this.element?.remove();
    this.element = null;
    if (SceneTransition.activeTransition === this) SceneTransition.activeTransition = null;
    if (this.#started) {
      if (this.#reason === "skipped") this.#emit("skip");
      this.#emit("end", { reason: this.#reason });
    }
    this.#finish(this.#reason);
  }
}
