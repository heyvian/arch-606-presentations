// Approximate drawing pixels per metre, calibrated against the Bow River shoreline.
export const pixelsPerMetre = .4;
// The activity on the break slide is illustrated at an exaggerated scale.
// Its positions and trajectories still use the masterplan coordinates.
export const activityScale = 3;

function oval(ctx, x, y, width, height, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, width, height, 0, 0, Math.PI * 2);
  ctx.fill();
}

function polygon(ctx, vertices, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(...vertices[0]);
  for (const point of vertices.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fill();
}

function stripe(ctx, x1, y1, x2, y2, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function wake(ctx, strength) {
  ctx.save();
  ctx.globalAlpha *= strength;
  ctx.strokeStyle = "#b9ebee";
  ctx.lineWidth = .85;
  ctx.beginPath();
  ctx.moveTo(-5, -1);
  ctx.quadraticCurveTo(-10, -1, -15, -4.5);
  ctx.moveTo(-5, 1);
  ctx.quadraticCurveTo(-10, 1, -15, 4.5);
  ctx.stroke();
  ctx.restore();
}

function hull(ctx, fill, rise) {
  // The hull sits on the route's waterline at y=0.
  polygon(ctx,[[-8,-rise*.71],[-5.9,-rise],[5.8,-rise],[8,-rise*.85],[5.9,.7],[-6,.66]],"#263541");
  polygon(ctx,[[-7.25,-rise*.63],[-5.7,-rise+.36],[5.56,-rise+.36],[7.2,-rise*.76],[5.64,.13],[-5.65,.08]],fill);
  stripe(ctx, -6, .68, 6, .68, "#b9ebee", .38);
}

function paddler(ctx, x, time, color, long) {
  polygon(ctx,[[x-1.3,-1.1],[x-.92,-3.5],[x+.29,-3.57],[x+1.3,-1.1]],color);
  oval(ctx,x-.31,-4.02,.66,.73,"#ffe0b7");
  ctx.save();
  ctx.translate(x+.42, -2.0);
  ctx.rotate(.46 + Math.sin(time)*.58);
  const reach = long ? 3.45 : 2.85;
  stripe(ctx, 0, -reach, 0, reach, "#f8e5c6", .44);
  oval(ctx, 0, reach, .46, .9, "#fff4d5");
  if (long) oval(ctx, 0, -reach, .46, .9, "#fff4d5");
  ctx.restore();
}

function kayak(ctx, time, color) {
  paddler(ctx, -.35, time*5, "#f65e44", true);
  hull(ctx, color, 1.35);
}

function canoe(ctx, time, color) {
  for (const x of [-3.1,2.65]) paddler(ctx,x,time*3.4+x*.6,"#38869a",false);
  hull(ctx, color, 2);
}

function fireboat(ctx, time) {
  polygon(ctx,[[-7.5,-2.45],[4.9,-2.45],[8.7,-3.28],[7.35,-.36],[5.65,1.25],[-6,1.25]],"#a23a31");
  polygon(ctx,[[-7.3,-1.5],[5.2,-1.5],[8.2,-2.66],[7.8,-1.5],[5.3,-.65],[-7,-.65]],"#ffeed3");
  polygon(ctx,[[-3.95,-2.3],[-3.75,-5.6],[1.25,-5.6],[3.2,-3.9],[3.2,-2.3]],"#d45847");
  polygon(ctx,[[-3.35,-5.09],[1,-5.09],[2.24,-3.9],[-3.35,-3.9]],"#345769");
  stripe(ctx,-1.7,-5.1,-1.7,-3.85,"#e3bfb0",.31);
  stripe(ctx,-3.98,-5.62,1.32,-5.62,"#ffefe3",.55);
  stripe(ctx,-.7,-5.9,.72,-5.9,Math.floor(time*7)%2 ? "#ffccb9" : "#b24743",.52);
  ctx.fillStyle = "#dfa661";
  ctx.fillRect(-6,-3.23,1.4,.8);
  stripe(ctx,-6,-3.23,-4.95,-3.23,"#ffe2a1",.23);
}

function spray(ctx, time, source, target) {
  const [x, y, angle] = source.pose;
  const fromX = x + (Math.cos(angle) < 0 ? -1 : 1) * source.length * .14;
  const fromY = y - source.length * .23;
  const [toX, toY] = target;
  const dx = toX - fromX;
  const dy = toY - fromY;
  const reach = Math.hypot(dx, dy) + 3.8;
  const spread = Math.min(7, reach * .36);
  ctx.save();
  ctx.globalAlpha *= Math.min(1, (24 - Math.hypot(toX - x, toY - y)) / 5);
  ctx.translate(fromX, fromY);
  ctx.rotate(Math.atan2(dy, dx));
  const mist = ctx.createLinearGradient(0, 0, reach, 0);
  mist.addColorStop(0, "rgba(216, 247, 250, .8)");
  mist.addColorStop(.63, "rgba(216, 247, 250, .46)");
  mist.addColorStop(1, "rgba(216, 247, 250, .06)");
  ctx.fillStyle = mist;
  ctx.beginPath();
  ctx.moveTo(0, -.45);
  ctx.quadraticCurveTo(reach * .48, -spread * .72, reach - 1.2, -spread);
  ctx.quadraticCurveTo(reach + 1.8, 0, reach - 1.2, spread);
  ctx.quadraticCurveTo(reach * .48, spread * .72, 0, .45);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(225, 249, 250, .78)";
  ctx.lineWidth = .55;
  ctx.beginPath();
  for (const side of [-.72, -.28, .23, .65]) {
    const bend = side * spread;
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(reach * .46, bend * .61, reach - 3, bend);
  }
  ctx.stroke();
  for (let index = 0; index < 20; index++) {
    const t = (time * 4.6 + index * .618) % 1;
    const drift = Math.sin(index * 8.2) * (t * spread + .35);
    oval(ctx, reach * t, drift, .64 - t * .3, .46, "rgba(248, 255, 253, .87)");
  }
  ctx.restore();
}

function beaver(ctx, time) {
  wake(ctx, .35);
  oval(ctx, -6.1, Math.sin(time * 3) * .7, 3.15, 1.35, "#4a3029");
  oval(ctx, -.25, 0, 4.35, 2.85, "#865641");
  oval(ctx, 3.6, 0, 2.05, 1.75, "#704532");
  oval(ctx, 3.1, -1.65, .85, .8, "#583b30");
  oval(ctx, 3.1, 1.65, .85, .8, "#583b30");
  oval(ctx, 5.45, 0, .7, .64, "#312d2e");
}

function ogopogo(ctx, time) {
  wake(ctx, .64);
  const y = Math.sin(time * 2.5) * 1.1;
  oval(ctx, -5.15, y, 2.8, 1.1, "#1c5550");
  oval(ctx, -1.4, -y * .35, 2.95, 1.35, "#206560");
  oval(ctx, 2.6, -y * .65, 2.6, 1.35, "#294945");
  oval(ctx, 5.55, -y * .5, 1.48, .96, "#244641");
  stripe(ctx, 4.85, -.55 - y * .5, 4.4, -1.85 - y * .5, "#294945", .5);
  stripe(ctx, 5.4, -.55 - y * .5, 5.2, -1.67 - y * .5, "#294945", .5);
}

const boatStyles = new Map([
  [kayak, { size: 4.5, wake: .56 }],
  [canoe, { size: 4.5, wake: .48 }],
  [fireboat, { size: 5.2, wake: .83 }],
]);

export function createRiverTraffic([main, south, inner], pointOnChannel) {
  const riders = [
    { draw: kayak, channel: main, length: 4.8 * pixelsPerMetre, progress: .21, pace: 20, lane: 10, color: "#ff9e4e" },
    { draw: kayak, channel: main, length: 4.1 * pixelsPerMetre, progress: .23, pace: 16, lane: 17, color: "#f5dd72" },
    { draw: canoe, channel: main, length: 5.4 * pixelsPerMetre, progress: .41, pace: 15, lane: -14, color: "#f6a165" },
    { draw: canoe, channel: inner, length: 5 * pixelsPerMetre, progress: .52, pace: 10, lane: 1, color: "#eaa462" },
    { draw: fireboat, channel: main, length: 11 * pixelsPerMetre, progress: .16, pace: 34, upstreamPace: 27, travel: 1, lane: 1 },
    { draw: beaver, channel: south, length: 1.2 * pixelsPerMetre, progress: .34, pace: 6, lane: -1.7 },
    { draw: beaver, channel: main, length: 1.2 * pixelsPerMetre, progress: .55, pace: 5, lane: 21 },
    { draw: ogopogo, channel: main, length: 18 * pixelsPerMetre, progress: .63, pace: 12, lane: -5 },
  ];
  let previous = 0;

  return (ctx, time, move) => {
    const dt = Math.min(Math.max(0, time - previous), .1);
    previous = time;
    const positions = riders.map((rider) => {
      const { channel, draw, length, pace, lane, color } = rider;
      const margin = draw === fireboat ? length * 4 : length;
      if (move) {
        const travel = rider.travel ?? 1;
        const front = riders.find((other) => {
          const gap = (other.progress - rider.progress) * channel.length * travel;
          return other.channel === channel && (other.travel ?? 1) === travel
            && Math.abs(other.lane - lane) < 5 && gap > 0 && gap < length + 12;
        });
        const cruisePace = travel < 0 ? rider.upstreamPace : pace;
        const adjustedPace = front ? Math.min(cruisePace, front.pace * .85) : cruisePace;
        const speed = adjustedPace * (1 + .15 * Math.sin(time * 1.4 + lane));
        rider.speed ??= pace;
        rider.speed += (speed - rider.speed) * (1 - Math.exp(-1.8 * dt));
        const next = rider.progress + travel * dt * rider.speed / channel.length;
        if (draw === fireboat && (next >= 1 || next < 0)) {
          // Turn around at the map edge while the fireboat is faded out.
          rider.travel = -travel;
          rider.progress = next >= 1 ? 2 - next : -next;
        } else {
          rider.progress = next % 1;
        }
      }
      const distance = rider.progress * channel.length;
      const visibility = draw === ogopogo ? Math.max(0, Math.cos((time - 2) / 2.6)) ** 2 : 1;
      const edgeFade = Math.min(1, distance / margin, (channel.length - distance) / margin);
      const sway = Math.sin(time * .85 + lane) * (channel === main ? 2.6 : .65);
      const [x, y, downstreamHeading] = pointOnChannel(channel, distance, lane + sway);
      const direction = rider.travel === -1 ? downstreamHeading + Math.PI : downstreamHeading;
      const pose = [x, y, direction];
      ctx.save();
      ctx.globalAlpha *= visibility * edgeFade;
      ctx.translate(x, y);
      const boat = boatStyles.get(draw);
      const size = boat?.size ?? (draw === beaver ? 7 : 4.5);
      const scale = length * size / 16;
      if (boat) {
        ctx.save();
        ctx.rotate(direction);
        ctx.scale(length * activityScale / 16, length * activityScale / 16);
        wake(ctx, boat.wake);
        ctx.restore();
        // Keep the side elevation upright while the route and wake turn in plan.
        ctx.scale(Math.cos(direction) < 0 ? -1 : 1,1);
      } else ctx.rotate(direction);
      ctx.scale(scale, scale);
      draw(ctx, time, color);
      ctx.restore();
      return { channel, draw, pose, distance, length:scale*16, visibility: visibility * edgeFade };
    });
    if (move) {
      const responder = positions.find(({ draw }) => draw === fireboat);
      const nearby = positions
        .filter(({ channel, draw, visibility }) =>
          channel === responder.channel && visibility > .65 && (draw === kayak || draw === canoe))
        .map(({ pose, distance }) => ({
          pose,
          gap: Math.abs(distance - responder.distance),
          range: Math.hypot(pose[0] - responder.pose[0], pose[1] - responder.pose[1]),
        }))
        .filter(({ gap, range }) => gap < 17 && range < 24)
        .sort((left, right) => left.range - right.range)[0];
      if (nearby && responder.visibility > .65) spray(ctx, time, responder, nearby.pose);
    }
  };
}

function bird(ctx, x, y, direction, spanMetres, beat, plumage) {
  const wingspan = 3;
  const scale = spanMetres * pixelsPerMetre * activityScale / (2 * wingspan);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(direction);
  ctx.scale(scale, scale);
  const wing = wingspan * (.38 + .62 * Math.abs(Math.sin(beat)));
  const sweep = -.4 * wingspan + Math.cos(beat) * .22 * wingspan;
  const tail = plumage === "magpie" ? -.78 * wingspan : -.43 * wingspan;
  const colors = { goose: "#625949", magpie: "#233241", raven: "#2d343d", gull: "#f9f5e9" };
  if (plumage === "gull") {
    ctx.strokeStyle = "rgba(63, 72, 73, .33)";
    ctx.lineWidth = .88;
    ctx.beginPath();
    ctx.moveTo(sweep - .14, -wing + .34);
    ctx.lineTo(.13 * wingspan, .45);
    ctx.lineTo(sweep - .14, wing + .34);
    ctx.stroke();
  }
  polygon(ctx, [[tail, 0], [-.19 * wingspan, -.16 * wingspan], [sweep, -wing], [.16 * wingspan, -.21 * wingspan],
    [.48 * wingspan, 0], [.16 * wingspan, .21 * wingspan], [sweep, wing], [-.19 * wingspan, .16 * wingspan]], colors[plumage]);
  if (plumage === "magpie") {
    stripe(ctx, -.13 * wingspan, -.65 * wing, 0, -.25 * wing, "#eef3ef", .65);
    stripe(ctx, -.13 * wingspan, .65 * wing, 0, .25 * wing, "#eef3ef", .65);
  } else if (plumage === "goose") {
    oval(ctx, .25 * wingspan, 0, .45, .38, "#e8dfc8");
  } else if (plumage === "gull") {
    for (const side of [-1, 1]) {
      stripe(ctx, sweep + .26, side * wing * .74, sweep, side * wing, "#5d696b", .67);
    }
  }
  ctx.restore();
}

const gooseRoutes = [
  { origin: 250, phase: 221, speed: 21, direction: 1, slant: .25 },
  { origin: 550, phase: 256, speed: 17, direction: -1, slant: -.17 },
  { origin: 815, phase: 445, speed: 24, direction: 1, slant: .21 },
];

function flockVariation(flight, feature) {
  const value = Math.sin((flight + 1) * 12.9898 + feature * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

function geese(ctx, time) {
  for (const [route, { origin, phase, speed, direction, slant }] of gooseRoutes.entries()) {
    const travelled = phase + time * speed;
    const flight = Math.floor(travelled / 790) * gooseRoutes.length + route;
    const y = 317 + direction * (travelled % 790 - 395);
    const x = origin + (y - 317) * slant + 14 * Math.sin(y / 97);
    const heading = Math.atan2(direction, direction * (slant + 14 / 97 * Math.cos(y / 97)));
    const left = 2 + Math.floor(flockVariation(flight, 0) * 6);
    const symmetric = flockVariation(flight, 1) < .48;
    const right = symmetric ? left : 1 + (left + Math.floor(flockVariation(flight, 2) * 6)) % 7;
    const depth = 5.6 + flockVariation(flight, 3) * 3.1;
    const spread = 3.5 + flockVariation(flight, 4) * 2.5;
    const rightSpread = symmetric ? spread : spread * (.72 + flockVariation(flight, 5) * .65);
    const beat = time * 5.4 + route;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    bird(ctx, 0, 0, 0, 1.65, beat, "goose");
    for (const [side, length, spacing] of [[-1, left, spread], [1, right, rightSpread]]) {
      for (let rank = 1; rank <= length; rank++) {
        const drift = Math.sin(time * .8 + rank * 1.5 + side) * 1.1;
        bird(ctx, -rank * depth + drift, side * rank * spacing + drift,
          drift * .025, 1.65, beat + rank * .9 + side, "goose");
      }
    }
    ctx.restore();
  }
}

const magpieFlocks = [[270, 331, 32, 8, 3, .53], [453, 358, 40, 12, 2, .43],
  [655, 352, 42, 12, 4, .42], [823, 372, 29, 10, 3, .49]];

function magpies(ctx, time) {
  for (const [flock, [cx, cy, span, rise, count, pace]] of magpieFlocks.entries()) {
    for (let index = 0; index < count; index++) {
      const phase = time * pace + flock * 1.7 + index * .25;
      const reach = span + index * 3;
      const climb = rise + index * 1.8;
      const x = cx + Math.sin(phase) * reach;
      const y = cy + Math.sin(phase * 2) * climb;
      const angle = Math.atan2(2 * climb * Math.cos(phase * 2), reach * Math.cos(phase));
      bird(ctx, x, y, angle, .61, time * 10 + index * 2, "magpie");
    }
  }
}

const ravenFlocks = [[239, 152, 32, 16, 4, .18], [742, 165, 39, 18, 7, .22],
  [634, 477, 45, 21, 5, .25]];

function ravens(ctx, time) {
  for (const [flock, [cx, cy, reach, rise, count, pace]] of ravenFlocks.entries()) {
    for (let index = 0; index < count; index++) {
      const phase = time * pace + flock * 1.72 + index * .45;
      const radius = reach + 7 * Math.sin(index * 2.4);
      const climb = rise + index * 2;
      const x = cx + Math.cos(phase) * radius + 13 * Math.sin(time * .3 + flock);
      const y = cy + Math.sin(phase) * climb;
      const heading = Math.atan2(Math.cos(phase) * climb, -Math.sin(phase) * radius);
      bird(ctx, x, y, heading, 1.21, time * 4.3 + index * 2.1, "raven");
    }
  }
}

const gullFlocks = [[391, 261, 49, 24, 5, .25], [469, 291, 49, 27, 6, .21],
  [553, 277, 58, 32, 5, .23], [643, 281, 53, 26, 4, .18]];

function gulls(ctx, time) {
  for (const [flock, [cx, cy, radius, reach, count, pace]] of gullFlocks.entries()) {
    for (let index = 0; index < count; index++) {
      const phase = time * pace + index * .61 + flock * 1.25 + .18 * Math.sin(time * .34 + index);
      const span = radius + index * 2.1;
      const x = cx + Math.cos(phase) * span + 7 * Math.sin(time * .19 + index);
      const y = cy + Math.sin(phase) * reach + Math.sin(phase * 2) * 6;
      const angle = Math.atan2(Math.cos(phase) * reach + Math.cos(phase * 2) * 12, -Math.sin(phase) * span);
      const flap = Math.sin(time * 1.7 + index * 1.8 + flock) > .1 ? time * 7.1 + index : 1.5;
      bird(ctx, x, y, angle, 1.16 + (index % 3) * .09, flap, "gull");
    }
  }
}

function pterodactyl(ctx, x, y, time, shadow = false) {
  const scale = shadow ? 4.6 : 3.7, shade = "#202e3b";
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(.12 + .14 * Math.sin(time * .72));
  ctx.scale(scale, scale);
  if (shadow) {
    ctx.globalAlpha *= .17;
    ctx.filter = "blur(4px)";
  }
  const reach = .87 + .13 * Math.cos(time * 4);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(1, side * reach);
    // Bent forelimb, a long wing finger, and a continuous membrane down to the hip.
    ctx.fillStyle = shadow ? shade : "#937161";
    ctx.beginPath();
    ctx.moveTo(1.9, .9);
    ctx.quadraticCurveTo(3.75, 3.5, 3.05, 6.2);
    ctx.quadraticCurveTo(2.65, 9.65, -2.2, 13.5);
    ctx.quadraticCurveTo(-.55, 8.4, -4.1, 2.7);
    ctx.lineTo(-3.35, .74);
    ctx.closePath();
    ctx.fill();
    if (!shadow) {
      stripe(ctx, 1.9, .9, 3.05, 6.2, "#614d48", .82);
      stripe(ctx, 3.05, 6.2, -2.2, 13.5, "#614d48", .76);
    }
    ctx.restore();
  }
  polygon(ctx, [[-4.5, 0], [-1.8, -1.34], [1.6, -1.13], [4.5, -.68], [6.4, -.88],
    [10.5, 0], [6.4, .88], [4.5, .68], [1.6, 1.13], [-1.8, 1.34]], shadow ? shade : "#694e45");
  if (!shadow) {
    polygon(ctx, [[6.2, -.72], [2.3, -1.68], [4.3, .16], [6.3, .6]], "#bc785e");
    stripe(ctx, 7.2, .1, 10.25, 0, "#d09a75", .5);
  }
  ctx.restore();
}

export function drawMapLife(ctx, time) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(22, 54, 936, 526);
  ctx.clip();
  const elapsed = time % 231 - 93;
  const duration = 8.5;
  const shadowLead = 2.4;
  const shadow = (elapsed + shadowLead) / duration;
  const visit = elapsed / duration;
  const flightX = progress => -85 + progress * 1150;
  const flightY = progress => 211 + 29 * Math.sin(progress * 1.75);
  if (shadow >= 0 && shadow < 1)
    pterodactyl(ctx, flightX(shadow), flightY(shadow) + 94, time + shadowLead, true);
  geese(ctx, time);
  magpies(ctx, time);
  ravens(ctx, time);
  gulls(ctx, time);

  if (visit >= 0 && visit < 1) pterodactyl(ctx, flightX(visit), flightY(visit), time);
  ctx.restore();
}
