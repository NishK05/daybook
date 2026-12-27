// Clip player: canvas + play/pause/scrub. One player instance per incident screen.
import { CLIPS, renderFrame, VW, VH } from './clips.js';
import { icon, reducedMotion } from './ui.js';

const fmt = s => `0:${String(Math.floor(s)).padStart(2, '0')}`;

export function mountPlayer(root) {
  root.innerHTML = `
    <div class="clip-stage">
      <canvas width="${VW}" height="${VH}" role="img"></canvas>
      <button type="button" class="clip-big" aria-label="Play clip">${icon.play}</button>
    </div>
    <div class="clip-bar">
      <button type="button" class="clip-pp" aria-label="Play">${icon.play}</button>
      <input type="range" class="clip-scrub" min="0" max="10" step="0.05" value="0" aria-label="Position in clip">
      <span class="clip-time" aria-hidden="true">0:00 / 0:00</span>
    </div>`;
  const canvas = root.querySelector('canvas'), ctx = canvas.getContext('2d');
  const big = root.querySelector('.clip-big'), pp = root.querySelector('.clip-pp'), scrub = root.querySelector('.clip-scrub'), time = root.querySelector('.clip-time');
  let id = null, t = 0, playing = false, raf = 0, last = 0, lastDraw = 0, started = false;

  const draw = () => { try { renderFrame(ctx, id, t, { still: !playing }); } catch (e) { console.error(e); } };
  function ui() {
    const clip = CLIPS[id], ended = t >= clip.dur - .01;
    pp.innerHTML = playing ? icon.pause : ended ? icon.replay : icon.play;
    pp.setAttribute('aria-label', playing ? 'Pause' : ended ? 'Replay' : 'Play');
    big.hidden = playing || started;
    scrub.value = t; scrub.setAttribute('aria-valuetext', `${Math.round(t)} of ${Math.round(clip.dur)} seconds`);
    time.textContent = `${fmt(t)} / ${fmt(clip.dur)}`;
  }
  function frame(ts) {
    if (!playing) return;
    if (!canvas.isConnected) { playing = false; return; }
    const dt = Math.min(.1, (ts - last) / 1000); last = ts; t += dt;
    const clip = CLIPS[id];
    if (t >= clip.dur) { t = clip.dur; playing = false; draw(); ui(); return; }
    if (ts - lastDraw > 30) { lastDraw = ts; draw(); scrub.value = t; time.textContent = `${fmt(t)} / ${fmt(clip.dur)}`; }
    raf = requestAnimationFrame(frame);
  }
  function play() {
    const clip = CLIPS[id];
    if (!started || t >= clip.dur - .01) t = 0;
    playing = true; started = true; last = performance.now(); ui(); raf = requestAnimationFrame(frame);
  }
  function pause() { playing = false; cancelAnimationFrame(raf); draw(); ui(); }
  const toggle = () => (playing ? pause() : play());

  big.addEventListener('click', play);
  pp.addEventListener('click', toggle);
  canvas.addEventListener('click', toggle);
  scrub.addEventListener('input', () => { t = +scrub.value; started = true; if (!playing) draw(); ui(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing && canvas.isConnected) pause(); });

  return {
    load(clipId, { autoplay = false, alt = '' } = {}) {
      cancelAnimationFrame(raf); playing = false;
      id = clipId; const clip = CLIPS[id];
      t = clip.poster; started = false; scrub.max = clip.dur;
      canvas.setAttribute('aria-label', `Simulated clip. ${alt}`);
      draw(); ui();
      if (autoplay && !reducedMotion()) { t = 0; play(); }
    },
    stop() { cancelAnimationFrame(raf); playing = false; },
  };
}
