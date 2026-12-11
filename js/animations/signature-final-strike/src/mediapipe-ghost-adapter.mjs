// Bridge the existing 0.2.78 HandCam sample to the experimental Ghost Hand Slap stage API.
// This module consumes landmarks locally. It never serialises or sends camera frames.
export function createGhostHandAdapter(stage, {
  isOpenPalm = () => false,
  mirror = true,
  velocityThreshold = 520,
  minConfidence = 0.35,
  mapPoint = (x, y, rect) => [x * rect.width, y * rect.height]
} = {}) {
  if (!stage || typeof stage.ffGhostHandUpdate !== 'function') {
    throw new Error('Ghost Hand Slap is not active on this stage');
  }
  let previous = null;
  let triggered = false;

  function reset() {
    previous = null;
    triggered = false;
    stage.ffGhostHandReset?.();
  }

  function update(sample) {
    const hand = sample?.hands?.[0];
    const score = sample?.scores?.[0]?.score;
    if (!Array.isArray(hand) || hand.length < 21 || (Number.isFinite(score) && score < minConfidence)) {
      reset();
      return false;
    }
    // Palm centre from wrist and the four MCP joints, not fingertip jitter.
    const ids = [0, 5, 9, 13, 17];
    const px = ids.reduce((v, i) => v + hand[i].x, 0) / ids.length;
    const py = ids.reduce((v, i) => v + hand[i].y, 0) / ids.length;
    const rect = stage.getBoundingClientRect();
    const [x, y] = mapPoint(mirror ? 1 - px : px, py, rect);
    const time = Number.isFinite(sample.capturedMono) ? sample.capturedMono :
      Number.isFinite(sample.at) ? sample.at : performance.now();
    let velocity = 0;
    if (previous) {
      const dt = Math.max(1, time - previous.time) / 1000;
      velocity = Math.hypot(x - previous.x, y - previous.y) / dt;
    }
    previous = {x, y, time};
    const openPalm = !!isOpenPalm(hand, sample);
    const slap = openPalm && velocity >= velocityThreshold && !triggered;
    if (slap) triggered = true;
    stage.ffGhostHandUpdate({x, y, openPalm, velocity, slap});
    return slap;
  }

  return Object.freeze({update, reset});
}
