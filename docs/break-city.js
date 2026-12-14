import { pixelsPerMetre } from "./break-life.js?v=beach-stations";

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

function stationCutout(ctx, x, y, span, angle, style) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const left = -span / 2;
  const right = span / 2;
  const front = 5.8;
  const back = -5.8;
  const top = 12.8;
  const project = (u, v, height) => [x + u * cos - v * sin, y + u * sin + v * cos - height];
  const face = (color, corners) => fillPolygon(ctx, corners.map((point) => project(...point)), color);

  face("rgba(63, 51, 48, .24)", [[left - 1, front, 0], [right + 1, front, 0],
    [right + 5, front + 3.3, 0], [left + 3, front + 3.3, 0]]);
  face("#e5be9c", [[left - .7, back, 1.5], [right + .7, back, 1.5],
    [right + .7, front + .7, 1.5], [left - .7, front + .7, 1.5]]);
  face("#936252", [[left - .7, front + .7, 0], [right + .7, front + .7, 0],
    [right + .7, front + .7, 1.5], [left - .7, front + .7, 1.5]]);
  face(style.side, [[right, back, 1.5], [right, front, 1.5],
    [right, front, top], [right, back, top]]);
  face(style.frame, [[left, front, 1.5], [right, front, 1.5],
    [right, front, top], [left, front, top]]);

  const bayWidth = (span - 10) / style.bays;
  for (let bay = 0; bay < style.bays; bay++) {
    const start = left + 5 + bay * bayWidth;
    const end = start + bayWidth - .78;
    face(style.glass, [[start, front, 4.2], [end, front, 4.2],
      [end, front, 10.6], [start, front, 10.6]]);
    face(style.reflection, [[start, front, 7.45], [end - 1.08, front, 10.6],
      [end, front, 10.6], [end, front, 9.5], [start, front, 6.2]]);
  }
  face(style.accent, [[left + 1, front, 2.5], [left + 4.15, front, 2.5],
    [left + 4.15, front, 11.4], [left + 1, front, 11.4]]);
  face(style.accent, [[right - 3.3, front, 2.5], [right - .8, front, 2.5],
    [right - .8, front, 11.4], [right - 3.3, front, 11.4]]);

  face(style.roofEdge, [[left - 1.3, front + .35, top - .85], [right + 1, front + .35, top - .85],
    [right + 1, front + .35, top + .65], [left - 1.3, front + .35, top + .65]]);
  face(style.roof, [[left - 1.3, back - .6, top + style.rise], [right + 1, back - .6, top + style.rise],
    [right + 1, front + .35, top + .65], [left - 1.3, front + .35, top + .65]]);
  face("#f0d4b2", [[left - 1.3, front + .35, top + .45], [right + 1, front + .35, top + .45],
    [right + 1, front + .35, top + .85], [left - 1.3, front + .35, top + .85]]);
}

function sunaltaCutout(ctx) {
  // Glass concourse, timber soffit and stepped louvered hall of Calgary's Sunalta station.
  // Reference: https://commons.wikimedia.org/wiki/File:Sunalta_LRT.JPG
  const project = (u, v, h) => [580.2 + u + .28 * v, 408.5 + .018 * u + .5 * v - h];
  const face = (color, corners) => fillPolygon(ctx, corners.map((point) => project(...point)), color);
  const panel = (color, left, right, bottom, top, depth = 4.9) =>
    face(color, [[left, depth, bottom], [right, depth, bottom], [right, depth, top], [left, depth, top]]);

  face("rgba(59, 55, 47, .23)", [[-29.5, 4.6, 0], [29.6, 4.6, 0],
    [34.8, 8, 0], [-24.3, 8, 0]]);
  face("#c6b1a2", [[-28.8, -4.4, 0], [29, -4.4, 0], [29, 6.2, 0], [-28.8, 6.2, 0]]);
  for (const column of [-27, -20, -13, -6]) {
    panel("#f2e8d5", column, column + .94, 0, 7.4);
    panel("#98958a", column + .74, column + 1.08, 0, 7.4);
  }
  panel("#794a37", -29.1, -4.6, 6.2, 9.25);
  panel("#79a3ad", -29.1, -4.6, 9.25, 13.9);
  for (let x = -28.8; x < -6; x += 3.1) {
    face("#d4e4e2", [[x, 4.9, 9.3], [x + .58, 4.9, 9.3], [x + 2, 4.9, 13.9],
      [x + 1.42, 4.9, 13.9]]);
  }
  face("#a7b4b4", [[-29.1, 4.9, 13.9], [-4.6, 4.9, 13.9],
    [-4.6, -4.35, 14.6], [-29.1, -4.35, 14.6]]);

  const left = -5.3;
  const right = 29.2;
  const roof = 23.6;
  face("#65828a", [[right, 4.9, 0], [right, -5, 0], [right, -5, roof], [right, 4.9, roof]]);
  face("#d2dfdc", [[left, 4.9, roof], [right, 4.9, roof], [right, -5, roof], [left, -5, roof]]);
  panel("#476b75", left, right, .6, roof);
  panel("#7396a2", left + .9, right - 1, 4.1, 17.8);
  panel("#a2bbbe", left, right, 20.4, roof);

  // The diagonal lower edge exposes the tall entrance glazing below the louvers.
  const fascia = [[left, 4.9, 13.8], [1, 4.9, 13.8], [17.1, 4.9, 5.5],
    [right, 4.9, 5.5], [right, 4.9, 21.1], [left, 4.9, 21.1]];
  ctx.save();
  face("#a4b7b9", fascia);
  ctx.clip();
  for (let height = 6.2; height < 21; height += 2.05) {
    panel("#51646b", left, right, height, height + .56);
    panel("#e1e7e4", left, right, height + .54, height + .81);
  }
  ctx.restore();
  face("#ecede3", [[left, 4.9, 13.55], [1, 4.9, 13.55], [17.1, 4.9, 5.24],
    [right, 4.9, 5.24], [right, 4.9, 5.8], [17.1, 4.9, 5.8],
    [1, 4.9, 14.11], [left, 4.9, 14.11]]);
  for (let x = left; x < right; x += 4.3) panel("#dfe9e5", x, x + .51, .6, roof);
  panel("#243c58", .4, 12.6, 1.8, 3.65);
  ctx.save();
  ctx.fillStyle = "#f8f5e8";
  ctx.font = "700 1.7px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SUNALTA", ...project(6.5, 4.9, 2.16));
  ctx.restore();
}

function railStations(ctx) {
  stationCutout(ctx, 331.4, 409.6, 34.6, -.31, {
    bays: 4, side: "#755653", frame: "#9a5652", glass: "#6d9b91",
    reflection: "#a9c4ab", accent: "#c87959", roof: "#b76a61", roofEdge: "#814f4b", rise: 5.1,
  });
  sunaltaCutout(ctx);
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
  railStations(ctx);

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
  ctx.scale(10.5 * pixelsPerMetre / 8.25, 4.2 * pixelsPerMetre / 3.2);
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
const beachUmbrellas = [[453, 293.6, "#d87e66"], [478, 301.7, "#b985a7"]];

function leaningBeachUmbrella(ctx) {
  ctx.save();
  ctx.translate(467.5, 301.5);
  ctx.fillStyle = "rgba(93, 63, 55, .24)";
  ctx.beginPath();
  ctx.ellipse(2.9, -.88, 9.1, 2.45, .13, 0, Math.PI * 2);
  ctx.fill();
  dot(ctx, .16, .15, .91, "#b79a72");
  ctx.strokeStyle = "#574144";
  ctx.lineCap = "round";
  ctx.lineWidth = 1.04;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-9.3, -17.4);
  ctx.stroke();
  ctx.strokeStyle = "#f7dbac";
  ctx.lineWidth = .34;
  ctx.beginPath();
  ctx.moveTo(-.18, -.37);
  ctx.lineTo(-9.48, -17.57);
  ctx.stroke();

  const rim = (index) => {
    const angle = index * Math.PI / 4;
    return [-6.1 + 11.3 * Math.cos(angle) + .65 * Math.sin(angle),
      -10.9 + 3.5 * Math.sin(angle) + .82 * Math.cos(angle)];
  };
  const panels = ["#e4685b", "#fff0c9", "#d95253", "#ffe1a4",
    "#bb464c", "#f7d995", "#ba5557", "#ffe8ba"];
  ctx.fillStyle = "#924045";
  ctx.beginPath();
  ctx.ellipse(-6.1, -10.7, 11.3, 3.52, .072, 0, Math.PI * 2);
  ctx.fill();
  for (const index of [4, 5, 6, 7, 0, 1, 2, 3]) {
    const [startX, startY] = rim(index);
    const [middleX, middleY] = rim(index + .5);
    const [endX, endY] = rim(index + 1);
    ctx.fillStyle = panels[index];
    ctx.beginPath();
    ctx.moveTo(-9.3, -17.4);
    ctx.quadraticCurveTo((startX - 9.3) / 2, (startY - 17.4) / 2 - .62, startX, startY);
    ctx.quadraticCurveTo(middleX, middleY + .56, endX, endY);
    ctx.quadraticCurveTo((endX - 9.3) / 2, (endY - 17.4) / 2 - .62, -9.3, -17.4);
    ctx.fill();
  }
  dot(ctx, -9.3, -17.4, .47, "#f4cd8c");
  ctx.restore();
}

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
  ctx.save();
  ctx.translate(567.8, 274.8);
  ctx.rotate(-.39);
  structure(ctx, 0, 0, 15.8, 6.6, 0, "#668984");
  ctx.fillStyle = "#405f60";
  ctx.fillRect(-7.9, 2.15, 15.8, 1.15);
  ctx.fillStyle = "#b8d4ca";
  for (const x of [-6.9, -4.9, -2.9, -.9, 1.1, 3.1, 5.1]) ctx.fillRect(x, 2.36, 1.46, .58);
  ctx.restore();
  ctx.save();
  ctx.translate(569.5, 280.8);
  ctx.rotate(-.39);
  ctx.fillStyle = "#ddc6a2";
  ctx.beginPath();
  ctx.roundRect(-8.65, -2.9, 17.3, 5.8, .73);
  ctx.fill();
  for (const [x, y, color] of [[-6.38, -.58, "#c97760"], [-3.12, .56, "#edc06f"],
    [.22, -.57, "#849d8b"], [3.46, .51, "#c97760"], [6.6, -.48, "#849d8b"]]) {
    dot(ctx, x - .94, y + .17, .24, "#705849");
    dot(ctx, x + .91, y - .18, .24, "#705849");
    dot(ctx, x + .18, y + .26, .82, "rgba(86, 68, 53, .25)");
    dot(ctx, x, y, .79, color);
    dot(ctx, x - .21, y - .18, .27, "#fbecd5");
  }
  ctx.fillStyle = "#82694d";
  ctx.fillRect(-7.5, 1.8, 3, .58);
  ctx.fillRect(4.5, 1.8, 3, .58);
  for (const x of [-7.21, -6.44, -5.64, -4.83, 4.81, 5.61, 6.49, 7.21]) {
    dot(ctx, x, 2.06, .37, "#769169");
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
    structure(ctx, x, y, 2.6, 2.15, angle, color);
    dot(ctx, x, y, .32, "#fff1d6");
  }

  waterfrontCafe(ctx);
  for (const [x, y, color] of beachUmbrellas) {
    dot(ctx, x + .23, y + .3, .9, "rgba(80, 65, 49, .21)");
    dot(ctx, x, y, .86, color);
    dot(ctx, x - .19, y - .19, .27, "#fbecd5");
  }
  for (const [x, y, color] of [[449.8, 295.5, "#b78297"], [458, 295.7, "#d6a14e"],
    [464.6, 298.7, "#a56c63"], [473.3, 300.7, "#7b9390"], [485.4, 304.7, "#a58693"]]) {
    structure(ctx, x, y, 1.16, .6, .22, color);
  }
  structure(ctx, 454.2, 298.4, 2.05, 1.14, .32, "#6c819c");
  structure(ctx, 461.7, 300.3, 2.1, 1.06, .28, "#d29b68");
  dot(ctx, 454, 298.18, .39, "#5a4759");
  dot(ctx, 462, 300.12, .35, "#52797b");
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
  dot(ctx, x + .2, y + .31, .34, "rgba(64, 58, 50, .23)");
  ctx.fillStyle = color;
  ctx.fillRect(x - .3, y - .09, .6, .51 + .18 * Math.sin(time));
  dot(ctx, x, y - .19, .21, "#9c735a");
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
        .25 + index % 3 * .028, palette[(index + row) % palette.length]);
    }
  }
  leaningBeachUmbrella(ctx);
}
