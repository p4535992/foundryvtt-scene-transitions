/** Replace only the documented placeholders. Never evaluate arbitrary template code. */
export function expandText(content, sceneId) {
  const scene = (sceneId && game.scenes.get(sceneId)) || globalThis.canvas?.scene;
  return content.replace(/{{\s*(scene\.name|user\.name)\s*}}/g, (_match, key) => {
    const value = key === "user.name" ? game.user.name : (!game.user.isGM && scene?.navName) || scene?.name;
    return foundry.utils.escapeHTML(value ?? "");
  });
}

// Reveal text nodes in reading order without breaking markup or splitting a grapheme.
function typewriter(content) {
  const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
  const segmenter = new Intl.Segmenter();
  const nodes = [];
  let length = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const chars = Array.from(segmenter.segment(node.data), (part) => part.segment);
    nodes.push({ node, chars, original: node.data });
    length += chars.length;
    node.data = "";
  }
  let index = 0,
    offset = 0,
    timer;
  const tick = () => {
    while (index < nodes.length && offset >= nodes[index].chars.length) {
      index++;
      offset = 0;
    }
    if (index >= nodes.length) return;
    const { node, chars } = nodes[index];
    node.appendData(chars[offset++]);
    timer = setTimeout(tick, 42);
  };
  if (length) tick();
  return {
    pause: () => clearTimeout(timer),
    resume: tick,
    cancel: () => {
      clearTimeout(timer);
      for (const { node, original } of nodes) node.data = original;
    },
  };
}

/** Run the same entrance, background motion and text effects in the tab and on screen. */
export function startEffects(element, options) {
  const animations = [];
  if (options.fadeIn) animations.push(element.animate({ opacity: [0, 1] }, options.fadeIn));
  if (!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    const bg = element.querySelector(".scene-transitions-bg");
    const duration = options.delay || 12000;
    if (options.effect === "zoom")
      animations.push(bg.animate({ transform: ["scale(1)", "scale(1.18)"] }, { duration, fill: "forwards" }));
    if (options.effect === "pan")
      animations.push(
        bg.animate(
          { transform: ["scale(1.22) translateX(-8%)", "scale(1.22) translateX(8%)"] },
          { duration, fill: "forwards" },
        ),
      );
    if (options.effect === "blur")
      animations.push(bg.animate({ filter: ["blur(16px)", "blur(0px)"] }, Math.max(options.fadeIn, 900)));
    if (options.typewriter) {
      const writer = typewriter(element.querySelector(".scene-transitions-content"));
      animations.push({ pause: writer.pause, play: writer.resume, cancel: writer.cancel });
    }
  }
  return {
    /** Pause active visual effects. */
    pause: () => {
      for (const animation of animations) {
        if (animation.playState !== "finished") animation.pause();
      }
    },
    /** Continue visual effects. */
    resume: () => {
      for (const animation of animations) {
        if (animation.playState !== "finished") animation.play();
      }
    },
    /** Restore the static slide. */
    cancel: () => animations.forEach((animation) => animation.cancel()),
  };
}
