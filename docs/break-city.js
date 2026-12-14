import { pixelsPerMetre } from "./break-life.js?v=river-life";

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
const southbound = [[77.6, 253], [78.8, 271], [81.5, 283], [88.3, 300], [95.4, 318],
  [101.7, 334], [108.1, 351], [113.5, 365], [118.6, 378], [123.5, 392], [129, 406],
  [136.1, 421], [144.8, 438], [153, 454]];
const northbound = [[191.2, 454], [184.1, 443], [173.8, 430], [159.4, 415], [149.6, 405],
  [140.9, 395], [134, 385], [129.9, 378], [125.4, 368], [118.5, 351], [111.9, 334],
  [105.6, 318], [98.3, 300], [91.5, 283], [86.4, 271], [80.8, 253]];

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

const services = [service([...upperTrack].reverse(), [579, 331], 10.5), service(lowerTrack, [331, 579], 9)];
const bridgeSouth = route(southbound);
const bridgeNorth = route(northbound);
const southDepartures = [0, 15, 28, 41, 54, 67, 80, 93];
const trainScale = 4.2;
const roadVehicleScale = 4.6;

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

function trainCar(ctx, path, distance, cab) {
  if (distance < 0 || distance > path.length) return;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, distance / 5, (path.length - distance) / 5);
  const [x,y,direction] = poseAt(path,distance,4.5), c = Math.cos(direction), s = Math.sin(direction),
    side = c < 0 ? -.72 : .72,
    at = (u,v,h)=>[x+trainScale*(u*c-v*s),y+trainScale*(u*s+v*c-h)],
    facet = (ink,corners)=>fillPolygon(ctx,corners.map(point=>at(...point)),ink);
  for (const axle of [-2.9,2.9]) {
    const tyre = at(axle,side,.12);
    dot(ctx,...tyre,.48*trainScale,"#223741");
    dot(ctx,...tyre,.18*trainScale,"#9baab5");
  }
  facet("#175387",[[-4.45,side,.27],[4.45,side,.27],[4.45,side,1.61],[-4.45,side,1.61]]);
  facet("#17416a",[[4.45,-side,.27],[4.45,side,.27],[4.45,side,1.61],[4.45,-side,1.61]]);
  facet("#b7d8e3",[[-4.45,-side,1.61],[4.45,-side,1.61],[4.45,side,1.61],[-4.45,side,1.61]]);
  facet("#f5c150",[[-4.45,side,.43],[4.45,side,.43],[4.45,side,.64],[-4.45,side,.64]]);
  for (const pane of [-3.5,-1.85,-.2,1.45,3.1])
    facet("#8ecde4",[[pane,side,.87],[pane+1,side,.87],[pane+1,side,1.39],[pane,side,1.39]]);
  if (cab) {
    facet("#e5f2e9",[[4.46,-side*.66,.92],[4.46,side*.66,.92],[4.46,side*.66,1.4],[4.46,-side*.66,1.4]]);
    for (const lamp of [-.48,.48]) dot(ctx,...at(4.46,lamp,.60),.17*trainScale,"#fff5a5");
  }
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
  const roof = "#7d2a2a";
  fillPolygon(ctx, [[316, 409.7], [343.9, 400.7], [346.7, 409.1], [318.7, 418.1]], roof);
  fillPolygon(ctx, [[552.1, 401.8], [589.2, 402.3], [589.2, 399.7], [605.3, 399.8],
    [605.3, 402.7], [609.3, 402.8], [609.2, 409.3], [605.2, 409.2], [605.2, 411.8],
    [589, 411.6], [589, 408.8], [552, 408.3]], roof);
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
  const [x, y, direction] = poseAt(path, distance, 5);
  ctx.save();
  ctx.globalAlpha *= Math.min(1, distance / 8, (path.length - distance) / 8);
  ctx.translate(x, y);
  ctx.rotate(direction);
  ctx.scale(4.8 * pixelsPerMetre * roadVehicleScale / 5.3, 1.9 * pixelsPerMetre * roadVehicleScale / 2.56);
  fillPolygon(ctx, [[-2.65, -.67], [-2.15, -1.28], [2.12, -1.28], [2.65, -.64],
    [2.65, .72], [2.17, 1.28], [-2.28, 1.28], [-2.65, .71]], "#3b4345");
  fillPolygon(ctx, [[-2.4, -.71], [-2, -1.1], [2, -1.1], [2.4, -.66],
    [2.32, .52], [-2.38, .52]], color);
  ctx.fillStyle = "#59767c";
  ctx.fillRect(.6, -.9, .69, 1.42);
  ctx.fillRect(-1.3, -.88, .39, 1.34);
  for (const side of [-1, 1]) {
    dot(ctx, 2.3, side * .64, .21, "#fbe4a5");
    dot(ctx, -2.35, side * .66, .19, "#f07664");
  }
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
  // The eastern road deck sits above both rail tracks.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 980, 634);
  ctx.moveTo(733.78, 178.675);
  ctx.lineTo(741.316, 178.675);
  ctx.lineTo(749.715, 455.325);
  ctx.lineTo(742.712, 455.325);
  ctx.closePath();
  ctx.clip("evenodd");
  for (const train of services) {
    const middle = trainDistance(train, time);
    if (middle === null) continue;
    for (const offset of [-9.2, 0, 9.2]) trainCar(ctx, train.path, middle + offset * trainScale, offset > 0);
  }
  ctx.restore();
  stationRoofs(ctx);

  roadVehicle(ctx, bridgeNorth, ((time + 4) % 27) * 25, time, "#718485");
  roadVehicle(ctx, bridgeNorth, ((time + 14) % 27) * 21, time, "#957854");
  const cycle = time % 103;
  // Leave a gap in the southbound schedule for the chase.
  for (const [index, departure] of southDepartures.entries()) {
    roadVehicle(ctx, bridgeSouth, (cycle - departure) * 24, time, index % 2 ? "#856147" : "#576e7c");
  }
  const chase = (cycle - 7) * 39;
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
  const shadow = Math.min(.9, height * .18);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = "rgba(69, 70, 52, .2)";
  ctx.fillRect(-width / 2 + shadow, -height / 2 + shadow, width, height);
  ctx.fillStyle = color;
  ctx.fillRect(-width / 2, -height / 2, width, height);
  ctx.fillStyle = "rgba(255, 252, 227, .46)";
  ctx.fillRect(-width / 2, -height / 2, width, Math.min(.85, height * .2));
  ctx.restore();
}

function truck(ctx, x, y, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(6.6 * pixelsPerMetre / 8.25, 2.6 * pixelsPerMetre / 3.2);
  structure(ctx, 0, 0, 7, 3.2, 0, color);
  ctx.fillStyle = "#e9efe7";
  ctx.fillRect(2.7, -1.35, 2.05, 2.7);
  ctx.fillStyle = "#687c7b";
  ctx.fillRect(4, -.94, .6, 1.88);
  ctx.fillStyle = "#f7e7c6";
  ctx.fillRect(-1.95, 1.25, 3.2, 1);
  ctx.restore();
}

const palette = ["#476b70", "#b45e49", "#57475e", "#587249", "#925955", "#6e7357", "#b08a48"];
const foodTrucks = [[425, 268.6, .08, "#d67c55"], [435.5, 269, .09, "#6b9b8d"], [446, 270, .11, "#bd6374"]];
const tents = [[430, 274.8, .1, "#d0a253"], [440, 276, .1, "#c47069"], [450, 276, .16, "#8e7aa0"],
  [477, 274.2, -.08, "#d09254"], [484, 274, -.07, "#c48564"], [491, 273.6, -.1, "#75a292"]];
const beachUmbrellas = [[453, 293.6, "#d87e66"], [460.5, 290.7, "#71999b"],
  [469, 295.7, "#d9a354"], [478, 301.7, "#b985a7"]];

function festivalStage(ctx, x, y, time) {
  const at = (u, v, h) => [x + .67 * (.92 * u - .64 * v), y + .67 * (.18 * u + .32 * v - .52 * h)],
    plane = (ink,corners)=>fillPolygon(ctx,corners.map(point=>at(...point)),ink),
    block = (left,right,back,front,bottom,top,inks)=>{
      plane(inks[0],[[left,front,bottom],[right,front,bottom],[right,front,top],[left,front,top]]);
      plane(inks[1],[[right,back,bottom],[right,front,bottom],[right,front,top],[right,back,top]]);
      plane(inks[2],[[left,back,top],[right,back,top],[right,front,top],[left,front,top]]);
    };
  plane("rgba(54,42,57,.18)",[[-19,-12,0],[23,-12,0],[23,12,0],[-19,12,0]]);
  block(-20,20,-10,11,0,3,["#46354d","#33283c","#c98f78"]);
  block(-17,17,-8,-7,3,22,["#654975","#41344e","#825d99"]);
  for (const u of [-19,18.1]) {
    block(u,u+.9,-8,-7,3,25,["#3a3349","#251c34","#9275a4"]);
    block(u,u+.9,8,9,3,25,["#56465e","#34233e","#9275a4"]);
  }
  block(-20.8,-17.5,7.2,10.1,3,11.4,["#282237","#3e2f4e","#655775"]);
  block(17.5,20.8,7.2,10.1,3,11.4,["#282237","#3e2f4e","#655775"]);
  block(-8,8,-2,2,3,6.8,["#743e64","#483248","#dfa989"]);
  for (const [u,color] of [[-8,"#ffc181"],[-3,"#f48f92"],[3,"#ecc1e5"],[8,"#9fd3d4"]]) {
    ctx.save();
    ctx.globalAlpha *= .66+.26*Math.sin(time*2.1+u);
    plane(color,[[u-1,7.5,24],[u+1,7.5,24],[u+3.2,3,3],[u-3.2,3,3]]);
    ctx.restore();
  }
  for (const [u,v,coat] of [[-6,2,"#f3a9b0"],[.2,3,"#deb967"],[6,1.2,"#9dccc4"]]) {
    const [px,py] = at(u,v,3);
    ctx.fillStyle = coat;
    ctx.fillRect(px-.8,py-2.2,1.6,2.2);
    dot(ctx,px,py-2.73,.57,"#ffe2bd");
  }
  block(-22,22,-11,10.5,24,27,["#a44f75","#553665","#d889a8"]);
  plane("#edab9e",[[-22,9.7,27],[22,9.7,27],[22,10.5,27],[-22,10.5,27]]);
}

function waterfrontCafe(ctx) {
  structure(ctx, 567.8, 275.8, 9.6, 4.4, -.39, "#668984");
  ctx.save();
  ctx.translate(569.5, 280.8);
  ctx.rotate(-.39);
  ctx.fillStyle = "#ddc6a2";
  ctx.beginPath();
  ctx.roundRect(-6, -2, 12, 4, .55);
  ctx.fill();
  for (const [x, y, color] of [[-4.45, -.32, "#c97760"], [-1.65, .34, "#edc06f"],
    [1.18, -.37, "#849d8b"], [4.05, .29, "#c97760"]]) {
    dot(ctx, x - .68, y + .14, .18, "#705849");
    dot(ctx, x + .67, y - .12, .18, "#705849");
    dot(ctx, x + .12, y + .19, .59, "rgba(86, 68, 53, .25)");
    dot(ctx, x, y, .55, color);
    dot(ctx, x - .15, y - .14, .19, "#fbecd5");
  }
  ctx.fillStyle = "#82694d";
  ctx.fillRect(-5.3, 1.22, 2.1, .48);
  ctx.fillRect(3.3, 1.22, 2.1, .48);
  for (const x of [-5.04, -4.43, -3.82, -3.51, 3.57, 4.08, 4.7, 5.14]) {
    dot(ctx, x, 1.42, .28, "#769169");
  }
  ctx.restore();
}

function paintIsland(ctx, time) {
  // The sand follows the inside of the slow southern bend, below the island's winding path.
  fillPolygon(ctx, [[444.8, 295.1], [449.4, 289.6], [458.8, 283.6], [466.8, 283.3],
    [470.8, 287], [474.5, 294.4], [480.3, 298.7], [487.9, 300], [494.1, 305.7],
    [490.6, 309.3], [483.5, 307.4], [472, 304.7], [461.2, 302.3], [453.3, 300.5],
    [447.2, 298.3]], "#f5e6c9");
  ctx.strokeStyle = "#e6bd87";
  ctx.lineWidth = .85;
  ctx.beginPath();
  ctx.moveTo(445.6, 295.7);
  ctx.bezierCurveTo(457, 301.5, 478, 303.1, 490.3, 308.3);
  ctx.stroke();

  festivalStage(ctx, 529, 282, time);
  for (const [x, y, angle, color] of foodTrucks) truck(ctx, x, y, angle, color);
  for (const [x, y, angle, color] of tents) {
    structure(ctx, x, y, 1.6, 1.4, angle, color);
    dot(ctx, x, y, .22, "#fff1d6");
  }

  waterfrontCafe(ctx);
  for (const [x, y, color] of beachUmbrellas) {
    dot(ctx, x + .15, y + .2, .58, "rgba(80, 65, 49, .21)");
    dot(ctx, x, y, .54, color);
    dot(ctx, x - .12, y - .12, .18, "#fbecd5");
  }
  for (const [x, y, color] of [[449.8, 295.5, "#b78297"], [458, 295.7, "#d6a14e"],
    [464.6, 298.7, "#a56c63"], [473.3, 300.7, "#7b9390"], [485.4, 304.7, "#a58693"]]) {
    structure(ctx, x, y, .76, .4, .22, color);
  }
  structure(ctx, 455.7, 299.3, 1.35, .66, .32, "#6c819c");
  structure(ctx, 463.9, 301.4, 1.33, .65, .28, "#d29b68");
  dot(ctx, 455.55, 299.08, .25, "#5a4759");
  dot(ctx, 464.14, 301.28, .22, "#52797b");
}

function scatter(x, y, width, height, count, tilt, step) {
  return Array.from({ length: count }, (_, index) => {
    const dx = ((index * .61803398875) % 1 - .5) * width;
    const dy = ((index * .41421356237) % 1 - .5) * height;
    return { x: x + dx, y: y + dy + dx * tilt, step, phase: index * 2.39, color: palette[index % palette.length] };
  });
}

const visitors = [
  ...scatter(461, 292.7, 17, 5.6, 17, .16, .48),
  ...scatter(480, 302, 16, 4, 15, .27, .48),
  ...scatter(437, 275.1, 24, 5, 18, .15, .42),
  ...scatter(484, 279.4, 18, 4, 11, -.18, .42),
];
const audience = scatter(528, 293.2, 33, 7, 78, -.12, .5);
const promenades = [
  { count: 44, points: [[420, 261.5], [444, 262.5], [473, 267.1], [487, 267], [503, 265.5],
    [529, 262.5], [550, 261], [572, 264], [598, 266]] },
  { count: 29, points: [[445, 289.5], [457, 281], [466, 278], [472, 282], [477, 292], [482, 296],
    [491, 293.5], [498, 282], [503.5, 268], [506, 292], [508, 307]] },
  { count: 15, points: [[426, 262], [424, 270.5], [431, 279.5], [441, 282], [449, 280], [456, 267]] },
  { count: 16, points: [[452, 288], [451, 294], [461, 296], [473, 301], [483, 304.5],
    [491, 303.5], [498, 297]] },
  { count: 20, points: [[576, 264.5], [555, 267], [544, 272], [542, 280], [549, 285],
    [555, 286], [560.6, 284.5]] },
].map(({ count, points }) => ({ count, path: route(points) }));

function person(ctx, x, y, time, color) {
  dot(ctx, x + .14, y + .22, .24, "rgba(64, 58, 50, .23)");
  ctx.fillStyle = color;
  ctx.fillRect(x - .21, y - .06, .42, .36 + .13 * Math.sin(time));
  dot(ctx, x, y - .13, .15, "#9c735a");
}

function audienceMember(ctx, x, y, time, color) {
  const bounce = Math.sin(time) * .16;
  dot(ctx, x + .26, y + .14, .41, "rgba(64, 58, 50, .24)");
  fillPolygon(ctx, [[x - .26, y], [x + .24, y - .08], [x + .08, y - .92 + bounce],
    [x - .54, y - .76 + bounce]], color);
  dot(ctx, x - .29, y - 1.09 + bounce, .27, "#ad7f64");
}

export function drawIslandLife(ctx, time) {
  paintIsland(ctx, time);
  for (const { x, y, step, phase, color } of audience) {
    audienceMember(ctx, x + Math.sin(time * 1.45 + phase) * step,
      y + Math.sin(time * 1.19 + phase) * step, time * 4.4 + phase, color);
  }
  for (const { x, y, step, phase, color } of visitors) {
    person(ctx, x + Math.sin(time * 1.45 + phase) * step,
      y + Math.sin(time * 1.19 + phase) * step, time * 4.4 + phase, color);
  }
  for (const [row, { count, path }] of promenades.entries()) {
    const circuit = path.length * 2;
    for (let index = 0; index < count; index++) {
      const pace = 1.9 + (index * .618 % 1) * 1.6;
      const start = circuit * (index + (index * .414 % 1)) / count + row * 13;
      const progress = (time * pace + start) % circuit;
      const outgoing = progress <= path.length;
      const [x, y, facing] = poseAt(path, outgoing ? progress : circuit - progress);
      const lane = (outgoing ? 1 : -1) * (1.05 + index % 3 * .4);
      dot(ctx, x - Math.sin(facing) * lane, y + Math.cos(facing) * lane,
        .18 + index % 3 * .024, palette[(index + row) % palette.length]);
    }
  }
}
