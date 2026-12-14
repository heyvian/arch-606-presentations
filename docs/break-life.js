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

function hull(ctx, fill) {
  oval(ctx, -.2, 0, 7.8, 2.6, "#263541");
  oval(ctx, 0, 0, 7.2, 1.9, fill);
}

function paddle(ctx, x, time, long) {
  ctx.save();
  ctx.translate(x, 0);
  ctx.rotate(Math.sin(time) * .67);
  const reach = long ? 4.2 : 3.25;
  stripe(ctx, 0, -reach, 0, reach, "#f8e5c6", .85);
  oval(ctx, 0, -reach, .67, 1.3, "#fff4d5");
  if (long) oval(ctx, 0, reach, .67, 1.3, "#fff4d5");
  ctx.restore();
}

function kayak(ctx, time, color) {
  wake(ctx, .56);
  hull(ctx, color);
  oval(ctx, -.4, 0, 1.85, 1.25, "#22343d");
  oval(ctx, .6, 0, .64, .64, "#ffe0b7");
  paddle(ctx, -.35, time * 5, true);
}

function canoe(ctx, time, color) {
  wake(ctx, .48);
  hull(ctx, color);
  oval(ctx, -.1, 0, 5.15, 1.34, "#45372d");
  for (const x of [-2.45, 2.05]) {
    oval(ctx, x, 0, 1, .87, "#f4d5a3");
    paddle(ctx, x, time * 3.4 + x * .6, false);
  }
}

function fireboat(ctx) {
  wake(ctx, .83);
  polygon(ctx, [[-7, -2.8], [2.6, -2.9], [7.5, -1.25], [8.7, 0], [7.5, 1.25], [2.6, 2.9], [-7, 2.8]], "#9f392f");
  polygon(ctx, [[-6.4, -2.05], [2.6, -2.05], [7.5, 0], [2.6, 2.05], [-6.4, 2.05]], "#ffefd7");
  ctx.fillStyle = "#bf4937";
  ctx.fillRect(-3.15, -1.76, 4.3, 3.52);
  ctx.fillStyle = "#476a76";
  ctx.fillRect(.6, -1.45, .83, 2.9);
  ctx.fillStyle = "#dfa661";
  ctx.fillRect(-5.75, -.94, 1.63, 1.88);
  oval(ctx, 4, 0, .71, .64, "#896a51");
}

function spray(ctx, time, source, target) {
  const [x, y, angle] = source;
  const fromX = x + Math.cos(angle) * 4.75;
  const fromY = y + Math.sin(angle) * 4.75;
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

export function createRiverTraffic([main, south, inner], pointOnChannel) {
  const riders = [
    { draw: kayak, channel: main, length: 13, progress: .21, pace: 20, lane: 10, color: "#ff9e4e" },
    { draw: kayak, channel: main, length: 11, progress: .23, pace: 16, lane: 17, color: "#f5dd72" },
    { draw: canoe, channel: main, length: 16, progress: .41, pace: 15, lane: -14, color: "#f6a165" },
    { draw: canoe, channel: inner, length: 14, progress: .52, pace: 10, lane: 1, color: "#eaa462" },
    { draw: fireboat, channel: main, length: 19, progress: .16, pace: 34, lane: 1 },
    { draw: beaver, channel: south, length: 8, progress: .34, pace: 6, lane: -1.7 },
    { draw: beaver, channel: main, length: 8, progress: .55, pace: 5, lane: 21 },
    { draw: ogopogo, channel: main, length: 28, progress: .63, pace: 12, lane: -5 },
  ];
  let previous = 0;

  return (ctx, time, move) => {
    const dt = Math.min(Math.max(0, time - previous), .1);
    previous = time;
    const positions = riders.map((rider) => {
      const { channel, draw, length, pace, lane, color } = rider;
      const distance = rider.progress * channel.length;
      const margin = length;
      if (move) {
        const front = riders.find((other) => {
          const gap = (other.progress - rider.progress) * channel.length;
          return other.channel === channel && Math.abs(other.lane - lane) < 5 && gap > 0 && gap < length + 12;
        });
        const adjustedPace = front ? Math.min(pace, front.pace * .85) : pace;
        const speed = adjustedPace * (1 + .15 * Math.sin(time * 1.4 + lane));
        rider.speed ??= pace;
        rider.speed += (speed - rider.speed) * (1 - Math.exp(-1.8 * dt));
        rider.progress = (rider.progress + dt * rider.speed / channel.length) % 1;
      }
      const visibility = draw === ogopogo ? Math.max(0, Math.cos((time - 2) / 2.6)) ** 2 : 1;
      const edgeFade = Math.min(1, distance / margin, (channel.length - distance) / margin);
      const sway = Math.sin(time * .85 + lane) * (channel === main ? 2.6 : .65);
      const pose = pointOnChannel(channel, distance, lane + sway);
      const [x, y, direction] = pose;
      ctx.save();
      ctx.globalAlpha *= visibility * edgeFade;
      ctx.translate(x, y);
      ctx.rotate(direction);
      ctx.scale(length / 16, length / 16);
      draw(ctx, time, color);
      ctx.restore();
      return { channel, draw, pose, distance, visibility: visibility * edgeFade };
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
      if (nearby && responder.visibility > .65) spray(ctx, time, responder.pose, nearby.pose);
    }
  };
}

function bird(ctx, x, y, direction, wingspan, beat, plumage) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(direction);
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

function geese(ctx, time, origin, phase, speed, direction, slant, count) {
  const progress = (phase + time * speed) % 790;
  const y = 317 + direction * (progress - 395);
  const x = origin + (y - 317) * slant + 14 * Math.sin(y / 97);
  const heading = Math.atan2(direction, direction * (slant + 14 / 97 * Math.cos(y / 97)));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  for (let index = 0; index < count; index++) {
    const rank = Math.ceil(index / 2);
    const side = index % 2 ? -1 : 1;
    const drift = Math.sin(time * .8 + index) * 1.1;
    bird(ctx, -rank * 7.1 + drift, side * rank * 4.7 + drift, drift * .025, 3.4, time * 5.4 + index * .9, "goose");
  }
  ctx.restore();
}

function bankBirds(ctx, time) {
  for (let index = 0; index < 5; index++) {
    const phase = (time * (.53 + index * .055) + 1.7 * index) % (Math.PI * 2);
    const reach = 24 + index * 7;
    const x = 275 + index * 82 + Math.sin(phase) * reach;
    const y = 334 + index * 26 + Math.sin(phase * 2) * 8;
    const angle = Math.atan2(16 * Math.cos(phase * 2), reach * Math.cos(phase));
    bird(ctx, x, y, angle, 2.5, time * 10 + index * 2, "magpie");
  }
}

function ravens(ctx, time) {
  for (let index = 0; index < 7; index++) {
    const phase = time * .22 + index * .45;
    const radius = 39 + 7 * Math.sin(index * 2.4);
    const x = 742 + Math.cos(phase) * radius + 13 * Math.sin(time * .3);
    const y = 165 + Math.sin(phase) * (18 + index * 2);
    const heading = Math.atan2(Math.cos(phase) * (18 + index * 2), -Math.sin(phase) * radius);
    bird(ctx, x, y, heading, 3.25, time * 4.3 + index * 2.1, "raven");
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
      bird(ctx, x, y, angle, 2.55 + (index % 3) * .22, flap, "gull");
    }
  }
}

function pterodactyl(ctx, x, y, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(.12 + .14 * Math.sin(time * .72));
  const reach = .87 + .13 * Math.cos(time * 4);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(1, side * reach);
    // Bent forelimb, a long wing finger, and a continuous membrane down to the hip.
    ctx.fillStyle = "#937161";
    ctx.beginPath();
    ctx.moveTo(1.9, .9);
    ctx.quadraticCurveTo(3.75, 3.5, 3.05, 6.2);
    ctx.quadraticCurveTo(2.65, 9.65, -2.2, 13.5);
    ctx.quadraticCurveTo(-.55, 8.4, -4.1, 2.7);
    ctx.lineTo(-3.35, .74);
    ctx.closePath();
    ctx.fill();
    stripe(ctx, 1.9, .9, 3.05, 6.2, "#614d48", .82);
    stripe(ctx, 3.05, 6.2, -2.2, 13.5, "#614d48", .76);
    stripe(ctx, -2.3, .77, -4.55, 2.5, "#614d48", .78);
    ctx.restore();
  }
  polygon(ctx, [[-4.5, 0], [-1.8, -1.34], [1.6, -1.13], [4.5, -.68], [6.4, -.88],
    [10.5, 0], [6.4, .88], [4.5, .68], [1.6, 1.13], [-1.8, 1.34]], "#694e45");
  polygon(ctx, [[6.2, -.72], [2.3, -1.68], [4.3, .16], [6.3, .6]], "#bc785e");
  stripe(ctx, 7.2, .1, 10.25, 0, "#d09a75", .5);
  ctx.restore();
}

export function drawMapLife(ctx, time) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(22, 54, 936, 526);
  ctx.clip();
  geese(ctx, time, 250, 221, 21, 1, .25, 9);
  geese(ctx, time, 550, 256, 17, -1, -.17, 7);
  geese(ctx, time, 815, 445, 24, 1, .21, 7);
  bankBirds(ctx, time);
  ravens(ctx, time);
  gulls(ctx, time);

  const visit = (time % 231 - 93) / 8.5;
  if (visit >= 0 && visit < 1) {
    pterodactyl(ctx, visit * 1050 - 24, 119 + 60 * Math.sin(visit * 1.45), time);
  }
  ctx.restore();
}
