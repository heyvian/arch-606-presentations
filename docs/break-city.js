// The two rail centerlines and the Crowchild approaches are traced from the masterplan.
const upperTrack = [[22, 575], [70, 561], [120, 539], [170, 511.4], [220, 480.8],
  [245, 464.5], [270, 445.8], [295, 426.2], [320, 411.2], [345, 403], [370, 400.8],
  [545, 403.2], [620, 404.2], [670, 405], [690, 404.7], [705, 402.7], [720, 398.5],
  [735, 391.8], [750, 382.5], [765, 369], [795, 334.8], [810, 318.2], [825, 306.7],
  [840, 299.2], [855, 294.5], [900, 281.8], [925, 274.7], [941, 271.8], [958, 270.8]];
const lowerTrack = [[22, 579], [70, 565.3], [120, 543.8], [170, 515.8], [220, 484.8],
  [245, 468.8], [270, 450.3], [295, 430.7], [320, 414.8], [345, 406.7], [370, 404.3],
  [545, 406.7], [620, 407.7], [670, 408.5], [690, 408.2], [705, 406.2], [720, 402.2],
  [735, 395.8], [750, 386.8], [765, 374], [795, 340.2], [810, 323.2], [825, 310.8],
  [840, 303.2], [855, 298.2], [900, 285.5], [925, 278.5], [941, 275.4], [958, 274.2]];
const southbound = [[76.4, 249], [79, 272], [85, 290], [97, 320], [109, 350],
  [118, 376], [126, 398], [136, 420], [146, 440], [159, 465], [169, 486]];
const northbound = [[195, 460], [184, 441], [169, 423], [153, 407], [140, 393],
  [130, 372], [121, 349], [109, 319], [97, 289], [89, 269], [79, 242]];

function route(points) {
  let length = 0;
  const segments = points.slice(1).map(([x, y], index) => {
    const [fromX, fromY] = points[index];
    const dx = x - fromX;
    const dy = y - fromY;
    const size = Math.hypot(dx, dy);
    const segment = { x: fromX, y: fromY, dx, dy, size, start: length };
    length += size;
    return segment;
  });
  return { segments, length };
}

function pointAt(path, distance) {
  const along = Math.max(0, Math.min(path.length, distance));
  const part = path.segments.find(({ start, size }) => along < start + size) ?? path.segments.at(-1);
  const amount = (along - part.start) / part.size;
  return [part.x + part.dx * amount, part.y + part.dy * amount];
}

function poseAt(path, distance, span = 3) {
  const [x, y] = pointAt(path, distance);
  const [beforeX, beforeY] = pointAt(path, distance - span);
  const [afterX, afterY] = pointAt(path, distance + span);
  return [x, y, Math.atan2(afterY - beforeY, afterX - beforeX)];
}

function distanceAtX(path, x) {
  const part = path.segments.find(({ x: start, dx }) =>
    x >= Math.min(start, start + dx) && x <= Math.max(start, start + dx));
  return part.start + (x - part.x) * part.size / part.dx;
}

function service(points, stations, offset) {
  const path = route(points);
  const stops = [0, ...stations.map((x) => distanceAtX(path, x)), path.length];
  const legs = stops.slice(1).map((end, index) => {
    const start = stops[index];
    const duration = (end - start) / 23 + 2;
    return { start, end, duration, dwell: index < stations.length ? 4.7 : 0 };
  });
  const period = legs.reduce((sum, leg) => sum + leg.duration + leg.dwell, 7);
  return { path, legs, period, offset };
}

const services = [service(upperTrack, [331, 579], 9), service([...lowerTrack].reverse(), [579, 331], 10.5)];
const bridgeSouth = route(southbound);
const bridgeNorth = route(northbound);

function trainDistance(train, time) {
  let elapsed = (time + train.offset) % train.period;
  for (const { start, end, duration, dwell } of train.legs) {
    if (elapsed < duration) {
      // Accelerate and brake over two seconds on either side of each platform.
      if (elapsed < 2) return start + 23 * elapsed ** 2 / 4;
      if (elapsed > duration - 2) return end - 23 * (duration - elapsed) ** 2 / 4;
      return start + 23 * (elapsed - 1);
    }
    if (elapsed < duration + dwell) return end;
    elapsed -= duration + dwell;
  }
  return null;
}

function trainCar(ctx, path, distance, lead) {
  if (distance < 0 || distance > path.length) return;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, distance / 7, (path.length - distance) / 7);
  const [x, y, direction] = poseAt(path, distance, 6);
  ctx.translate(x, y);
  ctx.rotate(direction);
  ctx.fillStyle = "#47474a";
  ctx.fillRect(-6.4, -1.83, 12.8, 3.66);
  ctx.fillStyle = "#f5f2e9";
  ctx.fillRect(-6, -1.47, 12, 2.94);
  ctx.fillStyle = "#ad3e32";
  ctx.fillRect(-5.8, .73, 11.6, .67);
  ctx.fillStyle = "#69858b";
  for (let index = 0; index < 5; index++) ctx.fillRect(-5 + index * 2, -.73, 1.3, .95);
  if (lead) ctx.fillRect(4.75, -1.05, 1, 1.9);
  ctx.restore();
}

function fillPolygon(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fill();
}

function stationRoofs(ctx) {
  const tint = "rgba(132, 51, 48, .59)";
  fillPolygon(ctx, [[316.5, 410], [343.7, 401.1], [346.1, 409], [319, 417.6]], tint);
  fillPolygon(ctx, [[552.4, 402.2], [589.4, 402.7], [589.5, 400.1], [604.9, 400.3],
    [604.9, 403], [608.9, 403.1], [608.8, 409], [604.9, 408.8], [604.8, 411.4],
    [589.4, 411.2], [589.4, 408.5], [552.4, 408]], tint);
  ctx.strokeStyle = "rgba(255, 213, 174, .57)";
  ctx.lineWidth = .7;
  ctx.beginPath();
  ctx.moveTo(317.7, 411.2);
  ctx.lineTo(343.5, 402.8);
  ctx.moveTo(553.4, 403.3);
  ctx.lineTo(588.7, 403.9);
  ctx.moveTo(590.8, 401.2);
  ctx.lineTo(603.8, 401.4);
  ctx.stroke();
}

function roadVehicle(ctx, path, distance, time, color, police = false) {
  if (distance < 0 || distance > path.length) return;
  const [x, y, direction] = poseAt(path, distance);
  ctx.save();
  ctx.globalAlpha *= Math.min(1, distance / 8, (path.length - distance) / 8);
  ctx.translate(x, y);
  ctx.rotate(direction);
  ctx.fillStyle = "#3b4345";
  ctx.fillRect(-2.65, -1.28, 5.3, 2.56);
  ctx.fillStyle = color;
  ctx.fillRect(-2.4, -1.05, 4.8, 2.1);
  ctx.fillStyle = "#59767c";
  ctx.fillRect(.72, -.89, .72, 1.78);
  if (police) {
    // Alternate the emergency lights on the roof while the cruiser follows the same lane.
    const flash = Math.floor(time * 8) % 2;
    ctx.fillStyle = flash ? "#f05c52" : "#90475b";
    ctx.fillRect(-.37, -.86, .8, .78);
    ctx.fillStyle = flash ? "#48709c" : "#76b7fb";
    ctx.fillRect(-.37, .08, .8, .78);
  }
  ctx.restore();
}

export function drawCityTraffic(ctx, time) {
  for (const train of services) {
    const middle = trainDistance(train, time);
    if (middle === null) continue;
    for (const offset of [-13.4, 0, 13.4]) trainCar(ctx, train.path, middle + offset, offset > 0);
  }
  stationRoofs(ctx);

  roadVehicle(ctx, bridgeNorth, ((time + 4) % 27) * 25, time, "#718485");
  roadVehicle(ctx, bridgeNorth, ((time + 14) % 27) * 21, time, "#957854");
  const chase = (time % 103 - 7) * 39;
  roadVehicle(ctx, bridgeSouth, chase, time, "#713f63");
  roadVehicle(ctx, bridgeSouth, chase - 15, time, "#f6f3ec", true);
}

function dot(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function structure(ctx, x, y, width, height, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = "rgba(69, 70, 52, .2)";
  ctx.fillRect(-width / 2 + .9, -height / 2 + .9, width, height);
  ctx.fillStyle = color;
  ctx.fillRect(-width / 2, -height / 2, width, height);
  ctx.fillStyle = "rgba(255, 252, 227, .46)";
  ctx.fillRect(-width / 2, -height / 2, width, .85);
  ctx.restore();
}

function truck(ctx, x, y, angle, color) {
  structure(ctx, x, y, 7, 3.2, angle, color);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = "#e9efe7";
  ctx.fillRect(2.7, -1.35, 2.05, 2.7);
  ctx.fillStyle = "#687c7b";
  ctx.fillRect(4, -.94, .6, 1.88);
  ctx.fillStyle = "#f7e7c6";
  ctx.fillRect(-1.95, 1.25, 3.2, 1);
  ctx.restore();
}

const palette = ["#476b70", "#b45e49", "#57475e", "#587249", "#925955", "#6e7357", "#b08a48"];
const stalls = [[463, 351, .31, "#d67c55"], [472, 354, .33, "#6b9b8d"], [492, 360, .26, "#bd6374"]];
const tents = [[449, 349, .3, "#d0a253"], [456, 351, .3, "#c47069"], [501, 361.6, .22, "#8e7aa0"],
  [508, 363, .2, "#d09254"], [649, 285, .35, "#c48564"], [656, 289, .36, "#75a292"],
  [663, 292, .36, "#d0ac60"]];
const umbrellas = [[328, 258, "#d87e66"], [339, 260, "#71999b"], [352, 259, "#d9a354"],
  [364, 261, "#b985a7"], [572, 370, "#d87963"], [578, 370, "#d6a352"], [584, 370, "#79a093"]];

function paintIsland(ctx) {
  // The beach follows the north shore, with a deck overlooking the south channel.
  fillPolygon(ctx, [[301, 256], [316, 251.8], [333, 248.5], [355, 248.8], [374, 249.2],
    [387, 253.2], [382, 263.3], [360, 265.4], [336, 264.8], [319, 263.5]], "#f5e6c9");
  ctx.strokeStyle = "#e6bd87";
  ctx.lineWidth = .85;
  ctx.beginPath();
  ctx.moveTo(306, 256);
  ctx.quadraticCurveTo(342, 250, 384, 255);
  ctx.stroke();

  structure(ctx, 400, 323, 14, 8.5, -.3, "#79556d");
  structure(ctx, 394, 320.6, 2.3, 2.4, -.3, "#494653");
  structure(ctx, 405.5, 317.5, 2.3, 2.4, -.3, "#494653");
  structure(ctx, 400.5, 325.6, 9.5, 2.6, -.3, "#e4b67d");
  for (const [x, y, angle, color] of stalls) truck(ctx, x, y, angle, color);
  for (const [x, y, angle, color] of tents) {
    structure(ctx, x, y, 4.6, 3.9, angle, color);
    dot(ctx, x, y, .55, "#fff1d6");
  }

  structure(ctx, 578, 374.4, 20, 8.7, .035, "#b9966b");
  structure(ctx, 578, 362.8, 14, 7, .035, "#668984");
  ctx.fillStyle = "#e9d8a9";
  for (let x = 569; x <= 587; x += 1.7) ctx.fillRect(x, 372.4, .36, 5);
  for (const [x, y, color] of umbrellas) {
    dot(ctx, x + .48, y + .7, 1.9, "rgba(80, 65, 49, .21)");
    dot(ctx, x, y, 1.8, color);
    dot(ctx, x - .38, y - .38, .56, "#fbecd5");
  }
  for (const [x, y, color] of [[321, 259, "#b78297"], [334, 263, "#d6a14e"],
    [347, 262, "#a56c63"], [358, 262, "#7b9390"], [374, 259, "#a58693"]]) {
    structure(ctx, x, y, 1.9, 1, .38, color);
  }
}

function scatter(x, y, width, height, count, tilt, step) {
  return Array.from({ length: count }, (_, index) => {
    const dx = ((index * .61803398875) % 1 - .5) * width;
    const dy = ((index * .41421356237) % 1 - .5) * height;
    return { x: x + dx, y: y + dy + dx * tilt, step, phase: index * 2.39, color: palette[index % palette.length] };
  });
}

const visitors = [
  ...scatter(404, 335, 24, 11, 55, -.23, .66),
  ...scatter(350, 257.6, 58, 6.4, 29, .044, .52),
  ...scatter(459, 343, 30, 5, 15, .28, .42),
  ...scatter(499, 354, 20, 5, 9, .28, .42),
  ...scatter(578, 374, 14, 4, 12, .07, .29),
  ...scatter(655, 286, 19, 3, 11, .51, .42),
];
const promenades = [
  route([[306, 278], [331, 275], [353, 273], [366, 283], [378, 299], [389, 315], [403, 333]]),
  route([[407, 339], [428, 349], [457, 358], [484, 366], [510, 370], [553, 371], [573, 368]]),
  route([[648, 274], [670, 275], [695, 275], [723, 276], [750, 275], [773, 270]]),
];

function person(ctx, x, y, time, color) {
  dot(ctx, x + .36, y + .55, .59, "rgba(64, 58, 50, .23)");
  ctx.fillStyle = color;
  ctx.fillRect(x - .52, y - .16, 1.04, .9 + .33 * Math.sin(time));
  dot(ctx, x, y - .33, .38, "#9c735a");
}

export function createIslandLife(width, height) {
  const facilities = document.createElement("canvas");
  facilities.width = width;
  facilities.height = height;
  paintIsland(facilities.getContext("2d"));

  return (ctx, time) => {
    ctx.drawImage(facilities, 0, 0);
    for (const { x, y, step, phase, color } of visitors) {
      person(ctx, x + Math.sin(time * 1.45 + phase) * step,
        y + Math.sin(time * 1.19 + phase) * step, time * 4.4 + phase, color);
    }
    for (const [row, walk] of promenades.entries()) {
      for (let index = 0; index < 9; index++) {
        const progress = (time * (1.85 + index * .13) + index * 19 + row * 13) % (walk.length * 2);
        const along = progress <= walk.length ? progress : walk.length * 2 - progress;
        const [x, y, facing] = poseAt(walk, along);
        const lane = progress <= walk.length ? 1.5 : -1.5;
        person(ctx, x - Math.sin(facing) * lane, y + Math.cos(facing) * lane,
          time * 7 + index, palette[(index + row) % palette.length]);
      }
    }
  };
}
