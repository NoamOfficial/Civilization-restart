const express = require('express');
const http = require('http');
const { createCanvas, loadImage } = require('canvas');
const socketIo = require('socket.io');
const fs = require('fs');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

const width = 1000, height = 600;
const canvas = createCanvas(width, height);
const ctx = canvas.getContext('2d');

let territories = {
  1: { x: 100, y: 100, w: 200, h: 150, owner: null, defense: 1, economy: 1 },
  2: { x: 350, y: 100, w: 200, h: 150, owner: null, defense: 1, economy: 1 }
};

app.use(express.static('public'));

// Send updated territories to clients
function broadcastUpdate() {
  io.emit('update', territories);
  redrawCanvas();
}

function redrawCanvas() {
  loadImage('world-map.png').then(img => {
    ctx.drawImage(img, 0, 0, width, height);
    for (const t of Object.values(territories)) {
      if (t.owner) {
        ctx.fillStyle = t.color || 'gray';
        ctx.globalAlpha = 0.5;
        ctx.fillRect(t.x, t.y, t.w, t.h);
        ctx.globalAlpha = 1;
      }
    }
    const out = fs.createWriteStream('map-updated.png');
    canvas.createPNGStream().pipe(out);
  });
}

io.on('connection', socket => {
  console.log('Player connected:', socket.id);
  socket.emit('update', territories);

  socket.on('action', data => {
    const { type, civName, color, territoryId, targetId } = data;

    const t = territories[territoryId];
    const target = targetId ? territories[targetId] : null;

    if (!t) return;

    switch(type) {
      case 'invade':
        if (t.owner === civName && target && target.owner !== civName && Math.random()*target.defense < t.economy) {
          target.owner = civName;
          target.color = color;
        }
        break;
      case 'defend':
        if (t.owner === civName) t.defense += 1;
        break;
      case 'economy':
        if (t.owner === civName) t.economy += 1;
        break;
      case 'revolt':
        if (target && Math.random() > 0.5) target.owner = civName;
        break;
    }

    broadcastUpdate();
  });
});

server.listen(3000, () => console.log('Server running on port 3000'));
