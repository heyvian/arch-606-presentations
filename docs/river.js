import { createRiverTraffic, drawMapLife } from "./break-life.js?v=beach-stations";
import { drawIslandLife, drawCityTraffic } from "./break-city.js?v=beach-stations";

// Coordinates follow the waterways in the supplied masterplan, from west to east.
const MAIN_CHANNEL = [[19, 287], [43, 298], [84, 305], [125, 307], [165, 299],
  [205, 282], [228, 271], [250, 255], [280, 239], [310, 231], [359, 228],
  [400, 228], [449, 231], [500, 234], [555, 234], [610, 237], [675, 235],
  [732, 234], [770, 228], [800, 217], [829, 207], [851, 195], [878, 168],
  [905, 151], [932, 134], [960, 121]];
const SOUTH_CHANNEL = [[144, 324], [165, 333], [182, 338], [205, 346], [226, 352],
  [251, 360], [280, 367], [311, 372], [336, 376], [371, 379], [400, 381],
  [435, 383], [470, 385], [505, 386], [541, 388], [575, 390], [605, 392],
  [626, 391], [650, 385], [670, 373], [699, 359], [719, 351], [737, 341],
  [756, 328], [780, 309], [801, 293], [815, 280], [827, 262], [839, 245], [851, 230]];
const INNER_CHANNEL = [[390, 238], [401, 248], [410, 261], [425, 288],
  [436, 303], [447, 311], [469, 319], [484, 319], [503, 318], [518, 315],
  [538, 307], [555, 301], [574, 295], [586, 289], [596, 281], [606, 273],
  [618, 265], [630, 259], [641, 249]];
const BACKWATER = [[579, 296], [590, 297], [603, 299], [624, 301], [644, 303],
  [660, 307], [679, 314], [688, 322], [696, 330], [707, 339], [720, 344],
  [735, 347], [745, 352], [755, 364], [765, 374], [780, 378], [805, 376],
  [827, 376], [850, 374], [860, 378]];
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

function lanePoint(channel, position, lane) {
  const [x, y] = channelPoint(channel, position);
  const [beforeX, beforeY] = channelPoint(channel, position - 6);
  const [afterX, afterY] = channelPoint(channel, position + 6);
  const heading = Math.atan2(afterY - beforeY, afterX - beforeX);
  return [x - Math.sin(heading) * lane, y + Math.cos(heading) * lane];
}

function pointOnChannel(channel, position, lane) {
  const [x, y] = lanePoint(channel, position, lane);
  const [beforeX, beforeY] = lanePoint(channel, position - 4, lane);
  const [afterX, afterY] = lanePoint(channel, position + 4, lane);
  return [x, y, Math.atan2(afterY - beforeY, afterX - beforeX)];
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
  const bridgeMask = new Image();
  mask.src = "./assets/river-mask.png?v=sharp-plan";
  bridgeMask.src = "./assets/river-bridge-mask.png";
  let frame = 0;
  let stopped = false;
  let start;
  let displayScale = 1;
  let drawTraffic = createRiverTraffic(currents, pointOnChannel);
  const masksLoaded = () => mask.complete && mask.naturalWidth && bridgeMask.complete && bridgeMask.naturalWidth;

  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    displayScale = Math.max(.1, Math.min(width / mapWidth, height / mapHeight));
    // Match the display density up to the resolution of the masterplan export.
    const pixelWidth = Math.max(1, Math.min(5 * mapWidth, Math.round(width * window.devicePixelRatio)));
    const pixelHeight = Math.max(1, Math.min(5 * mapHeight, Math.round(height * window.devicePixelRatio)));
    if (canvas.width === pixelWidth && canvas.height === pixelHeight) return;
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    ctx.setTransform(pixelWidth / mapWidth, 0, 0, pixelHeight / mapHeight, 0, 0);
    if (reducedMotion.matches && masksLoaded()) draw(0, false);
  }

  function clipWater() {
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(mask, 0, 0, mapWidth, mapHeight);
    ctx.globalCompositeOperation = "source-over";
  }

  function draw(elapsed, move) {
    ctx.clearRect(0, 0, mapWidth, mapHeight);
    ctx.globalCompositeOperation = "source-over";
    ctx.lineWidth = 1.3;
    ctx.lineCap = "round";
    if (move) for (const channel of currents) drawCurrent(ctx, channel, elapsed);
    const flight = drawTraffic(ctx, elapsed, move, clipWater);
    ctx.globalCompositeOperation = "destination-out";
    ctx.drawImage(bridgeMask, 0, 0, mapWidth, mapHeight);
    ctx.globalCompositeOperation = "source-over";
    drawCityTraffic(ctx, elapsed);
    drawIslandLife(ctx, elapsed);
    drawMapLife(ctx, elapsed, displayScale, flight);
  }

  function animate(time) {
    if (stopped || reducedMotion.matches) return;
    start ??= time;
    draw((time - start) / 1000, true);
    frame = requestAnimationFrame(animate);
  }

  function updateMotion() {
    cancelAnimationFrame(frame);
    if (stopped || !masksLoaded()) return;
    if (reducedMotion.matches) {
      start = undefined;
      drawTraffic = createRiverTraffic(currents, pointOnChannel);
      draw(0, false);
    } else {
      frame = requestAnimationFrame(animate);
    }
  }

  mask.addEventListener("load", updateMotion);
  bridgeMask.addEventListener("load", updateMotion);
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
    bridgeMask.removeEventListener("load", updateMotion);
    observer.disconnect();
  };
}
