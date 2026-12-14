// Approximate drawing pixels per metre, calibrated against the Bow River shoreline.
export const pixelsPerMetre = .4;
const recreationalScale = 5.1;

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

function hull(ctx, fill, depth) {
  polygon(ctx, [[-7.9, -1.65], [-5, -1.05], [4.8, -1.05], [8, -1.76],
    [5.8, depth], [-5.8, depth]], "#263541");
  polygon(ctx, [[-6.75, -1.28], [-5, -.72], [4.8, -.72], [6.85, -1.32],
    [5.35, depth - .39], [-5.2, depth - .39]], fill);
}

function paddler(ctx, x, shirt) {
  polygon(ctx, [[x - 1.3, -.75], [x + 1.56, -.75], [x + .73, -2.1],
    [x + .24, -3.85], [x - .88, -3.45]], shirt);
  oval(ctx, x + .15, -4.47, .77, .79, "#f2c5a0");
}

function paddle(ctx, x, time, long) {
  ctx.save();
  ctx.translate(x, -1.2);
  ctx.rotate(Math.sin(time) * .67);
  const reach = long ? 4.2 : 3.25;
  stripe(ctx, 0, -reach, 0, reach, "#f8e5c6", .85);
  oval(ctx, 0, -reach, .67, 1.3, "#fff4d5");
  if (long) oval(ctx, 0, reach, .67, 1.3, "#fff4d5");
  ctx.restore();
}

function kayak(ctx, time, color, carried = false) {
  paddler(ctx, -.56, "#394d58");
  hull(ctx, color, .93);
  paddle(ctx, .57, carried ? 1 : time * 5, true);
}

function canoe(ctx, time, color) {
  paddler(ctx, -3.16, "#655571");
  paddler(ctx, 2.07, "#417b75");
  hull(ctx, color, 1.58);
  for (const x of [-2.58, 2.65]) paddle(ctx, x, time * 3.4 + x * .6, false);
}

function raft(ctx, time, color) {
  paddler(ctx, -2.5, "#775578");
  paddler(ctx, 2.25, "#4e6961");
  oval(ctx, 0, -.04, 7.5, 1.73, "#354d58");
  oval(ctx, 0, -.18, 7.08, 1.33, color);
  stripe(ctx, -5.3, .36, 5.3, .36, "#efc28b", .48);
}

function fireboat(ctx) {
  polygon(ctx, [[-7.5, -2.45], [4.9, -2.45], [8.7, -3.28], [7.35, -.36],
    [5.65, 1.25], [-6, 1.25]], "#a23a31");
  polygon(ctx, [[-7.3, -1.5], [5.2, -1.5], [8.2, -2.66], [7.8, -1.5],
    [5.3, -.65], [-7, -.65]], "#ffeed3");
  polygon(ctx, [[-3.95, -2.3], [-3.75, -5.6], [1.25, -5.6], [3.2, -3.9], [3.2, -2.3]], "#d45847");
  polygon(ctx, [[-3.35, -5.09], [1, -5.09], [2.24, -3.9], [-3.35, -3.9]], "#345769");
  stripe(ctx, -1.7, -5.1, -1.7, -3.85, "#e3bfb0", .31);
  stripe(ctx, -3.98, -5.62, 1.32, -5.62, "#ffefe3", .55);
  ctx.fillStyle = "#dfa661";
  ctx.fillRect(-6, -3.23, 1.4, .8);
}

function spray(ctx, time, source, target) {
  const [x, y, angle] = source.pose;
  const nozzleX = source.length * .14;
  const nozzleY = (Math.cos(angle) < 0 ? 1 : -1) * source.length * .23;
  const fromX = x + Math.cos(angle) * nozzleX - Math.sin(angle) * nozzleY;
  const fromY = y + Math.sin(angle) * nozzleX + Math.cos(angle) * nozzleY;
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
  oval(ctx, -6.1, Math.sin(time * 3) * .7, 3.15, 1.35, "#4a3029");
  oval(ctx, -.25, 0, 4.35, 2.85, "#865641");
  oval(ctx, 3.6, 0, 2.05, 1.75, "#704532");
  oval(ctx, 3.1, -1.65, .85, .8, "#583b30");
  oval(ctx, 3.1, 1.65, .85, .8, "#583b30");
  oval(ctx, 5.45, 0, .7, .64, "#312d2e");
}

function ogopogo(ctx, time) {
  const y = Math.sin(time * 2.5) * 1.1;
  oval(ctx, -5.15, y, 2.8, 1.1, "#1c5550");
  oval(ctx, -1.4, -y * .35, 2.95, 1.35, "#206560");
  oval(ctx, 2.6, -y * .65, 2.6, 1.35, "#294945");
  oval(ctx, 5.55, -y * .5, 1.48, .96, "#244641");
  stripe(ctx, 4.85, -.55 - y * .5, 4.4, -1.85 - y * .5, "#294945", .5);
  stripe(ctx, 5.4, -.55 - y * .5, 5.2, -1.67 - y * .5, "#294945", .5);
}

function swimmers(ctx, time) {
  for (const [x, y, phase, facing, hair] of [
    [453.8, 310.8, 0, 1, "#443732"], [465, 314.7, 2.6, -1, "#8a4b38"],
  ]) {
    const bob = Math.sin(time * 1.65 + phase);
    const dive = Math.max(0, 1 - Math.abs((time + phase) % 12 - 10.6) / 1.25);
    ctx.save();
    ctx.translate(x + .85 * Math.sin(time * .46 + phase), y + .52 * bob);
    ctx.scale(3.2 * facing, 3.2);
    ctx.strokeStyle = "rgba(231, 250, 249, .78)";
    ctx.lineWidth = .25;
    ctx.beginPath();
    ctx.ellipse(0, .36, 1.5 + .17 * bob, .58, -.13 * facing, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.rect(-2, -2.6, 4, 2.82);
    ctx.clip();
    ctx.translate(0, .14 * bob + 1.5 * dive);
    oval(ctx, 0, .02, .83, .32, "#d99a76");
    oval(ctx, .13, -.6, .47, .52, "#f0c5a1");
    oval(ctx, .01, -.88, .44, .31, hair);
    oval(ctx, -.32, -.73, .2, .25, hair);
    oval(ctx, .56, -.53, .17, .14, "#f0c5a1");
    if ((time + phase) % 8 < 1.7 && dive < .1) {
      stripe(ctx, .67, .01, .95, -.44, "#e8ae87", .26);
      stripe(ctx, .95, -.44, 1.2 + .17 * Math.sin(time * 7), -.91, "#e8ae87", .23);
    }
    ctx.restore();
    if (dive > .64) {
      oval(ctx, -.36, .2, .15, .13, "#e6f6ef");
      oval(ctx, .42, -.15, .2, .17, "#e6f6ef");
      oval(ctx, .8, -.31, .11, .1, "#e6f6ef");
    }
    ctx.restore();
  }
}

const approachTime = 2.7;
const departureTime = 3.8;
const wakeStrength = new Map([[kayak, .56], [canoe, .48], [raft, .34],
  [fireboat, .83], [beaver, .35], [ogopogo, .64]]);

function flightPose(flight, poses, time) {
  const age = time - flight.start;
  const cargo = flight.pickup ? flight.rider : null;
  const progress = cargo ? (age - approachTime) / departureTime : age / approachTime;
  const [fromX, fromY] = flight.pickup ?? [-19, 123];
  const [toX, toY] = cargo ? [983, fromY - 116] : poses.find(({ rider }) => rider === flight.rider).pose;
  const ease = progress * progress * (3 - 2 * progress);
  return {
    cargo,
    x: fromX + (toX - fromX) * progress,
    y: fromY + (toY - fromY) * ease,
    angle: Math.atan2((toY - fromY) * 6 * progress * (1 - progress), toX - fromX),
    lift: Math.min(1, progress * 14),
  };
}

export function createRiverTraffic([main, south, inner], pointOnChannel) {
  const riders = [
    { draw: kayak, channel: main, length: 4.8 * pixelsPerMetre * recreationalScale, progress: .21, pace: 20, lane: 9, color: "#ff9e4e" },
    { draw: kayak, channel: main, length: 4.1 * pixelsPerMetre * recreationalScale, progress: .23, pace: 16, lane: 14, color: "#f5dd72" },
    { draw: canoe, channel: main, length: 5.4 * pixelsPerMetre * recreationalScale, progress: .052, pace: 15, lane: -10, color: "#f6a165" },
    { draw: canoe, channel: inner, length: 5 * pixelsPerMetre * recreationalScale, progress: .46, pace: 10, lane: .4, color: "#eaa462" },
    { draw: canoe, channel: south, length: 5.2 * pixelsPerMetre * recreationalScale, progress: .088, pace: 11, lane: .5, color: "#f2c274" },
    { draw: raft, channel: south, length: 4.5 * pixelsPerMetre * recreationalScale, progress: .61, pace: 6.4, lane: -.35, color: "#da735c" },
    { draw: fireboat, channel: main, length: 11 * pixelsPerMetre * 5.2, progress: .16, pace: 34, upstreamPace: 27, travel: 1, lane: 1 },
    { draw: beaver, channel: south, length: 1.2 * pixelsPerMetre * 7, progress: .34, pace: 6, lane: -.8 },
    { draw: beaver, channel: main, length: 1.2 * pixelsPerMetre * 7, progress: .55, pace: 5, lane: -15 },
    { draw: ogopogo, channel: main, length: 18 * pixelsPerMetre * 4.5, progress: .63, pace: 12, lane: -5 },
  ];
  let previous = 0;
  let lastFlyby = -1;
  let flight;

  return (ctx, time, move, clipWater) => {
    const dt = Math.min(Math.max(0, time - previous), .1);
    previous = time;
    if (flight && time >= flight.start + approachTime + departureTime) {
      flight.rider.progress = 0;
      flight = null;
    }
    const flyby = Math.floor(time / 231);
    const elapsed = time % 231;
    if (move && flyby !== lastFlyby && elapsed >= 93 && elapsed < 118) {
      const rider = riders.find((candidate) => {
        if (candidate.draw !== kayak) return false;
        const [x] = pointOnChannel(candidate.channel, candidate.progress * candidate.channel.length
          + candidate.pace * approachTime, candidate.lane);
        return (x > 340 && x < 462) || (x > 542 && x < 690);
      });
      if (rider) {
        flight = { rider, start: time, pickup: null };
        lastFlyby = flyby;
      }
    }
    const positions = riders.map((rider) => {
      const { channel, draw, length, pace, lane, color } = rider;
      const margin = draw === fireboat ? length : length * .45;
      const lifted = flight?.rider === rider && time >= flight.start + approachTime;
      if (move && !lifted) {
        const travel = rider.travel ?? 1;
        const front = riders.find((other) => {
          const gap = (other.progress - rider.progress) * channel.length * travel;
          return !(flight?.pickup && other === flight.rider)
            && other.channel === channel && (other.travel ?? 1) === travel
            && Math.abs(other.lane - lane) < 5 && gap > 0 && gap < length * .5 + 12;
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
      if (lifted) {
        flight.pickup ??= pose;
        return { rider, channel, draw, pose, distance, length, visibility: 0 };
      }
      return { rider, channel, draw, pose, distance, length, visibility: visibility * edgeFade };
    });
    if (move) for (const { draw, pose: [x, y, angle], length, visibility } of positions) {
      if (!visibility) continue;
      const scale = length * .66 / 16;
      ctx.save();
      ctx.globalAlpha *= visibility;
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);
      wake(ctx, wakeStrength.get(draw));
      ctx.restore();
    }
    swimmers(ctx, time);
    clipWater();
    for (const { rider: { color }, draw, pose: [x, y, angle], length, visibility } of positions) {
      if (!visibility) continue;
      const scale = length / 16;
      const elevation = draw !== beaver && draw !== ogopogo;
      ctx.save();
      ctx.globalAlpha *= visibility;
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, elevation && Math.cos(angle) < 0 ? -scale : scale);
      draw(ctx, time, color);
      ctx.restore();
    }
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
        .filter(({ gap, range }) => gap < 17 && range < 26)
        .sort((left, right) => left.range - right.range)[0];
      if (nearby && responder.visibility > .65) spray(ctx, time, responder, nearby.pose);
    }
    return flight ? flightPose(flight, positions, time) : null;
  };
}

function bird(ctx, x, y, direction, spanMetres, beat, plumage, minimumSpan) {
  const wingspan = 3;
  const scale = Math.max(spanMetres * pixelsPerMetre, minimumSpan) / (2 * wingspan);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(direction);
  ctx.scale(scale, scale);
  const wing = wingspan * (.58 + .42 * Math.abs(Math.sin(beat)));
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

function geese(ctx, time, minimumSpan) {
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
    bird(ctx, 0, 0, 0, 1.65, beat, "goose", minimumSpan * 1.23);
    for (const [side, length, spacing] of [[-1, left, spread], [1, right, rightSpread]]) {
      for (let rank = 1; rank <= length; rank++) {
        const drift = Math.sin(time * .8 + rank * 1.5 + side) * 1.1;
        const size = .82 + flockVariation(flight, 6 + rank * 2 + side) * .4;
        bird(ctx, -rank * depth + drift, side * rank * spacing + drift,
          drift * .15, 1.65, beat + rank * .9 + side, "goose", minimumSpan * size);
      }
    }
    ctx.restore();
  }
}

const magpieFlocks = [[270, 331, 32, 8, 3, .53], [453, 358, 40, 12, 2, .43],
  [655, 352, 42, 12, 4, .42], [823, 372, 29, 10, 3, .49]];

function magpies(ctx, time, minimumSpan) {
  for (const [flock, [cx, cy, span, rise, count, pace]] of magpieFlocks.entries()) {
    for (let index = 0; index < count; index++) {
      const phase = time * pace + flock * 1.7 + index * .25;
      const reach = span + index * 3;
      const climb = rise + index * 1.8;
      const x = cx + Math.sin(phase) * reach;
      const y = cy + Math.sin(phase * 2) * climb;
      const angle = Math.atan2(2 * climb * Math.cos(phase * 2), reach * Math.cos(phase));
      bird(ctx, x, y, angle, .61, time * 10 + index * 2, "magpie", minimumSpan * (.68 + index * .09));
    }
  }
}

const ravenFlocks = [[239, 152, 32, 16, 4, .18], [742, 165, 39, 18, 7, .22],
  [634, 477, 45, 21, 5, .25]];

function ravens(ctx, time, minimumSpan) {
  for (const [flock, [cx, cy, reach, rise, count, pace]] of ravenFlocks.entries()) {
    for (let index = 0; index < count; index++) {
      const phase = time * pace + flock * 1.72 + index * .45;
      const radius = reach + 7 * Math.sin(index * 2.4);
      const climb = rise + index * 2;
      const x = cx + Math.cos(phase) * radius + 13 * Math.sin(time * .3 + flock);
      const y = cy + Math.sin(phase) * climb;
      const heading = Math.atan2(Math.cos(phase) * climb, -Math.sin(phase) * radius);
      bird(ctx, x, y, heading, 1.21, time * 4.3 + index * 2.1, "raven", minimumSpan * (.87 + index % 3 * .11));
    }
  }
}

const gullFlocks = [[391, 261, 49, 24, 5, .25], [469, 291, 49, 27, 6, .21],
  [553, 277, 58, 32, 5, .23], [643, 281, 53, 26, 4, .18]];

function gulls(ctx, time, minimumSpan) {
  for (const [flock, [cx, cy, radius, reach, count, pace]] of gullFlocks.entries()) {
    for (let index = 0; index < count; index++) {
      const phase = time * pace + index * .61 + flock * 1.25 + .18 * Math.sin(time * .34 + index);
      const span = radius + index * 2.1;
      const x = cx + Math.cos(phase) * span + 7 * Math.sin(time * .19 + index);
      const y = cy + Math.sin(phase) * reach + Math.sin(phase * 2) * 6;
      const angle = Math.atan2(Math.cos(phase) * reach + Math.cos(phase * 2) * 12, -Math.sin(phase) * span);
      const flap = Math.sin(time * 1.7 + index * 1.8 + flock) > .1 ? time * 7.1 + index : 1.5;
      bird(ctx, x, y, angle, 1.16 + (index % 3) * .09, flap, "gull", minimumSpan * (.9 + index % 3 * .13));
    }
  }
}

function pterodactyl(ctx, { x, y, angle }, time, shadow = false) {
  const scale = shadow ? 2.4 : 2.1;
  const shade = "#202e3b";
  ctx.save();
  ctx.translate(x + (shadow ? 23 : 0), y + (shadow ? 34 : 0));
  ctx.rotate(angle + .13 * Math.sin(time * .72));
  ctx.scale(scale, scale);
  if (shadow) {
    ctx.globalAlpha *= .18;
    ctx.filter = "blur(3px)";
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
      stripe(ctx, -2.3, .77, -4.55, 2.5, "#614d48", .78);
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

export function drawMapLife(ctx, time, displayScale = 1, flight = null) {
  const minimumSpan = Math.min(7, 4 / displayScale);
  ctx.save();
  ctx.beginPath();
  ctx.rect(22, 54, 936, 526);
  ctx.clip();
  if (flight) pterodactyl(ctx, flight, time, true);
  geese(ctx, time, minimumSpan);
  magpies(ctx, time, minimumSpan);
  ravens(ctx, time, minimumSpan);
  gulls(ctx, time, minimumSpan);
  if (flight?.cargo) {
    const { cargo, x, y, angle, lift } = flight;
    ctx.save();
    ctx.translate(x - 2.2 * lift, y + 4.6 * lift);
    ctx.rotate(angle);
    ctx.scale(cargo.length / 16, cargo.length / 16);
    kayak(ctx, time, cargo.color, true);
    ctx.restore();
  }
  if (flight) pterodactyl(ctx, flight, time);
  ctx.restore();
}
