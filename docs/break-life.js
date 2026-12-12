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

function boat(ctx) {
  wake(ctx, .83);
  polygon(ctx, [[-7, -2.8], [2.6, -2.9], [7.5, -1.25], [8.7, 0], [7.5, 1.25], [2.6, 2.9], [-7, 2.8]], "#233b4b");
  polygon(ctx, [[-6.4, -2.05], [2.6, -2.05], [7.5, 0], [2.6, 2.05], [-6.4, 2.05]], "#ffefd7");
  ctx.fillStyle = "#5a8fa4";
  ctx.fillRect(-.3, -1.8, 2.4, 3.6);
  ctx.fillStyle = "#d96652";
  ctx.fillRect(-6.2, -1.25, 2.4, 2.5);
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
    { draw: boat, channel: main, length: 21, progress: .78, pace: 28, lane: 5 },
    { draw: beaver, channel: south, length: 8, progress: .34, pace: 6, lane: -1.7 },
    { draw: beaver, channel: main, length: 8, progress: .55, pace: 5, lane: 21 },
    { draw: ogopogo, channel: main, length: 28, progress: .63, pace: 12, lane: -5 },
  ];
  let previous = 0;

  return (ctx, time, move) => {
    const dt = Math.min(Math.max(0, time - previous), .1);
    previous = time;
    for (const rider of riders) {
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
      const [x, y, direction] = pointOnChannel(channel, distance, lane + sway);
      ctx.save();
      ctx.globalAlpha *= visibility * edgeFade;
      ctx.translate(x, y);
      ctx.rotate(direction);
      ctx.scale(length / 16, length / 16);
      draw(ctx, time, color);
      ctx.restore();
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
  const colors = { goose: "#625949", magpie: "#233241", raven: "#2d343d", pterosaur: "#685e64" };
  polygon(ctx, [[tail, 0], [-.19 * wingspan, -.16 * wingspan], [sweep, -wing], [.16 * wingspan, -.21 * wingspan],
    [.48 * wingspan, 0], [.16 * wingspan, .21 * wingspan], [sweep, wing], [-.19 * wingspan, .16 * wingspan]], colors[plumage]);
  if (plumage === "magpie") {
    stripe(ctx, -.13 * wingspan, -.65 * wing, 0, -.25 * wing, "#eef3ef", .65);
    stripe(ctx, -.13 * wingspan, .65 * wing, 0, .25 * wing, "#eef3ef", .65);
  } else if (plumage === "goose") {
    oval(ctx, .25 * wingspan, 0, .45, .38, "#e8dfc8");
  } else if (plumage === "pterosaur") {
    polygon(ctx, [[.13 * wingspan, 0], [.37 * wingspan, -.17 * wingspan], [.66 * wingspan, 0]], "#514852");
  }
  ctx.restore();
}

function geese(ctx, time) {
  const x = (155 + time * 21) % 1070 - 42;
  const y = 169 + 26 * Math.sin(x / 172) - x * .036;
  const heading = Math.atan(.151 * Math.cos(x / 172) - .036);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  for (let index = 0; index < 9; index++) {
    const rank = Math.ceil(index / 2);
    const side = index % 2 ? -1 : 1;
    const drift = Math.sin(time * .8 + index) * 1.1;
    bird(ctx, -rank * 7.1 + drift, side * rank * 4.7 + drift, drift * .025, 3.4, time * 5.4 + index * .9, "goose");
  }
  ctx.restore();
}

function bankBirds(ctx, time) {
  for (let index = 0; index < 2; index++) {
    const phase = (time * (.53 + index * .055) + 1.7 * index) % (Math.PI * 2);
    const reach = 24 + index * 7;
    const x = 275 + index * 82 + Math.sin(phase) * reach;
    const y = 334 + index * 26 + Math.sin(phase * 2) * 8;
    const angle = Math.atan2(16 * Math.cos(phase * 2), reach * Math.cos(phase));
    bird(ctx, x, y, angle, 2.5, time * 10 + index * 2, "magpie");
  }
}

function ravens(ctx, time) {
  for (let index = 0; index < 5; index++) {
    const phase = time * .22 + index * .45;
    const radius = 39 + 7 * Math.sin(index * 2.4);
    const x = 742 + Math.cos(phase) * radius + 13 * Math.sin(time * .3);
    const y = 165 + Math.sin(phase) * (18 + index * 2);
    const heading = Math.atan2(Math.cos(phase) * (18 + index * 2), -Math.sin(phase) * radius);
    bird(ctx, x, y, heading, 3.25, time * 4.3 + index * 2.1, "raven");
  }
}

const bridge = [[75, 239], [80, 286], [91, 327], [107, 364], [130, 407], [160, 452]];

function car(ctx, time, progress, police) {
  if (progress < 0 || progress >= 1) return;
  const offset = progress * (bridge.length - 1);
  const index = Math.floor(offset);
  const [fromX, fromY] = bridge[index];
  const [toX, toY] = bridge[index + 1];
  const step = offset - index;
  ctx.save();
  ctx.translate(fromX + (toX - fromX) * step + 2.5, fromY + (toY - fromY) * step);
  ctx.rotate(Math.atan2(toY - fromY, toX - fromX));
  oval(ctx, 0, 0, 2.85, 1.25, police ? "#f9f8f3" : "#4e364f");
  if (police) {
    const flash = Math.floor(time * 7) % 2;
    oval(ctx, 0, -.78, .55, .48, flash ? "#ec6d5f" : "#794b66");
    oval(ctx, 0, .78, .55, .48, flash ? "#537bb5" : "#83b7f5");
  }
  ctx.restore();
}

export function drawMapLife(ctx, time) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(22, 54, 936, 526);
  ctx.clip();
  geese(ctx, time);
  bankBirds(ctx, time);
  ravens(ctx, time);

  const transit = (time % 111 - 19) / 6.4;
  car(ctx, time, transit, false);
  car(ctx, time, transit - .14, true);

  const visit = (time % 231 - 93) / 8.5;
  if (visit >= 0 && visit < 1) {
    bird(ctx, visit * 1050 - 24, 119 + 60 * Math.sin(visit * 1.45), .1, 8.5, time * 1.8, "pterosaur");
  }
  ctx.restore();
}
