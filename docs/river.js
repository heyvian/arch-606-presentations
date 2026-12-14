import { createRiverTraffic, drawMapLife } from "./break-life.js?v=illustrated-activity";
import { drawIslandLife, drawCityTraffic } from "./break-city.js?v=illustrated-activity";

// Coordinates follow the waterways in the supplied masterplan, from west to east.
const MAIN_CHANNEL = [[19, 286], [84, 305], [151, 297], [212, 275], [270, 245], [310, 234],
  [369, 228], [426, 231], [489, 233], [550, 238], [610, 239], [671, 235], [725, 234],
  [784, 222], [824, 211], [854, 197], [886, 165], [923, 140], [960, 121]];
const SOUTH_CHANNEL = [[139, 322], [183, 336], [248, 358], [312, 374], [392, 379],
  [478, 384], [552, 386], [621, 391], [652, 381], [697, 362], [729, 350], [765, 323],
  [808, 290], [829, 263], [851, 230]];
const INNER_CHANNEL = [[391, 241], [410, 263], [434, 292], [471, 313],
  [503, 322], [544, 307], [582, 297], [612, 272], [631, 249]];
const BACKWATER = [[579, 299], [622, 300], [662, 306], [687, 317], [703, 334],
  [726, 344], [750, 361], [771, 375], [800, 376], [824, 374], [858, 380]];
const mapWidth = 980;
const mapHeight = 634;

function current(points, spacing, speed, spread, color) {
  let length = 0;
  const segments = points.slice(1).map(([x, y], index) => {
    const [fromX, fromY] = points[index];
    const dx = x - fromX;
    const dy = y - fromY;
    const distance = Math.hypot(dx, dy);
    length += distance;
    return { x: fromX, y: fromY, dx, dy, distance, end: length };
  });
  return { segments, length, spacing, speed, spread, color };
}

const currents = [
  current(MAIN_CHANNEL, 27, 38, 19, "rgba(224, 250, 255, .32)"),
  current(SOUTH_CHANNEL, 29, 7, 3, "rgba(235, 254, 255, .36)"),
  current(INNER_CHANNEL, 22, 4, 5, "rgba(231, 250, 255, .31)"),
  current(BACKWATER, 23, 5, 1.3, "rgba(231, 250, 255, .33)"),
];

function channelPoint(channel, position) {
  const along = Math.max(0, Math.min(channel.length - .001, position));
  const { x, y, dx, dy, distance, end } = channel.segments.find(({ end }) => along < end);
  const local = (along - end + distance) / distance;
  return [x + dx * local, y + dy * local];
}

function pointOnChannel(channel, position, lane) {
  const [x, y] = channelPoint(channel, position);
  const [beforeX, beforeY] = channelPoint(channel, position - 8);
  const [afterX, afterY] = channelPoint(channel, position + 8);
  const heading = Math.atan2(afterY - beforeY, afterX - beforeX);
  return [x - Math.sin(heading) * lane, y + Math.cos(heading) * lane, heading];
}

function drawCurrent(ctx, channel, elapsed) {
  const { segments, length, spacing, speed, spread, color } = channel;
  ctx.strokeStyle = color;
  ctx.beginPath();
  for (let index = 0; index < length / spacing; index++) {
    const position = (index * spacing + elapsed * speed) % length;
    const segment = segments.find(({ end }) => position < end);
    const { x, y, dx, dy, distance, end } = segment;
    const lane = Math.sin(index * 2.4) * spread;
    const local = (position - end + distance) / distance;
    const px = x + dx * local - dy * lane / distance;
    const py = y + dy * local + dx * lane / distance;
    const trail = spread > 10 ? 14 + 8 * Math.sin(index) : 6;
    ctx.moveTo(px, py);
    ctx.lineTo(px - dx * trail / distance, py - dy * trail / distance);
  }
  ctx.stroke();
}

export function startRiver(canvas) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const ctx = canvas.getContext("2d");
  const mask = new Image();
  mask.src = "./assets/river-mask.png?v=sharp-plan";
  let frame = 0;
  let stopped = false;
  let start;
  let drawTraffic = createRiverTraffic(currents, pointOnChannel);

  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    // Match the display density up to the resolution of the masterplan export.
    const pixelWidth = Math.max(1, Math.min(5 * mapWidth, Math.round(width * window.devicePixelRatio)));
    const pixelHeight = Math.max(1, Math.min(5 * mapHeight, Math.round(height * window.devicePixelRatio)));
    if (canvas.width === pixelWidth && canvas.height === pixelHeight) return;
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    ctx.setTransform(pixelWidth / mapWidth, 0, 0, pixelHeight / mapHeight, 0, 0);
    if (reducedMotion.matches && mask.complete && mask.naturalWidth) draw(0, false);
  }

  function draw(elapsed, move) {
    ctx.clearRect(0, 0, mapWidth, mapHeight);
    ctx.globalCompositeOperation = "source-over";
    ctx.lineWidth = 1.3;
    ctx.lineCap = "round";
    if (move) for (const channel of currents) drawCurrent(ctx, channel, elapsed);
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(mask, 0, 0, mapWidth, mapHeight);
    ctx.globalCompositeOperation = "source-over";
    drawTraffic(ctx, elapsed, move);
    drawCityTraffic(ctx, elapsed);
    drawIslandLife(ctx, elapsed);
    drawMapLife(ctx, elapsed);
  }

  function animate(time) {
    if (stopped || reducedMotion.matches) return;
    start ??= time;
    draw((time - start) / 1000, true);
    frame = requestAnimationFrame(animate);
  }

  function updateMotion() {
    cancelAnimationFrame(frame);
    if (stopped || !mask.complete || !mask.naturalWidth) return;
    if (reducedMotion.matches) {
      start = undefined;
      drawTraffic = createRiverTraffic(currents, pointOnChannel);
      draw(0, false);
    } else {
      frame = requestAnimationFrame(animate);
    }
  }

  mask.addEventListener("load", updateMotion);
  reducedMotion.addEventListener("change", updateMotion);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas, { box: "device-pixel-content-box" });
  resize();
  updateMotion();
  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
    reducedMotion.removeEventListener("change", updateMotion);
    mask.removeEventListener("load", updateMotion);
    observer.disconnect();
  };
}
