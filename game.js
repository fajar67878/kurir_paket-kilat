/* ════════════════════════════════════════════════════════════════════════════
   Paket Kilat Simulator — game.js
   Logika game penuh: canvas map, kurir, paket, skor, turbo, UI
   ════════════════════════════════════════════════════════════════════════════ */

"use strict";

// ─── Konstanta ────────────────────────────────────────────────────────────────
const LOCATIONS = [
  { name: "Gudang Kilat",    rx: 0.50, ry: 0.50, icon: "🏭", isBase: true,  color: "#1D9E75" },
  { name: "Jl. Sudirman 12", rx: 0.12, ry: 0.18, icon: "🏢", isBase: false, color: "#378ADD" },
  { name: "Kos Pak Budi",    rx: 0.82, ry: 0.12, icon: "🏠", isBase: false, color: "#378ADD" },
  { name: "Toko Bu Sari",    rx: 0.88, ry: 0.65, icon: "🏪", isBase: false, color: "#378ADD" },
  { name: "Kantor Pusat",    rx: 0.18, ry: 0.80, icon: "🏛", isBase: false, color: "#378ADD" },
  { name: "Apotek Sehat",    rx: 0.65, ry: 0.88, icon: "💊", isBase: false, color: "#378ADD" },
  { name: "RS Harapan",      rx: 0.08, ry: 0.50, icon: "🏥", isBase: false, color: "#E24B4A" },
  { name: "Mal Central",     rx: 0.73, ry: 0.35, icon: "🛍", isBase: false, color: "#BA7517" },
];

const ORDER_TYPES = [
  { type: "kilat",   label: "KILAT KHUSUS", pay: 35000, timeLimit: 14, pts: 500,
    color: "#E24B4A", lt: "#FCEBEB", badgeText: "#A32D2D" },
  { type: "express", label: "EXPRESS",       pay: 20000, timeLimit: 24, pts: 200,
    color: "#BA7517", lt: "#FAEEDA", badgeText: "#854F0B" },
  { type: "reguler", label: "REGULER",       pay:  8000, timeLimit: 38, pts:  50,
    color: "#378ADD", lt: "#E6F1FB", badgeText: "#185FA5" },
];

const PACKAGE_NAMES = [
  "Kue Ultah 🎂","Obat Penting 💊","Dokumen 📄","Laptop 💻",
  "Baju Lebaran 👗","Sepatu Nike 👟","Makanan Panas 🍱",
  "Bunga 🌸","Parfum 🧴","Buku Kuliah 📚",
];

const COLORS = {
  mapBg:     "#E6E4DC",
  road:      "#C8C6BE",
  roadInner: "#F5F4F0",
  base:      "#1D9E75",
  baseDk:    "#085041",
  white:     "#FFFFFF",
  dark:      "#2C2C2A",
  gray:      "#88877F",
  grayLt:    "#F1EFE8",
  shadow:    "#B4B2A9",
  turbo:     "#EF9F27",
  green:     "#0F6E56",
  red:       "#E24B4A",
  amber:     "#BA7517",
};

// ─── Canvas Setup ─────────────────────────────────────────────────────────────
const canvas = document.getElementById("map-canvas");
const ctx    = canvas.getContext("2d");

function resizeCanvas() {
  const wrap = canvas.parentElement;
  // Jika layar masih display:none, clientWidth = 0 — pakai fallback window
  const w = wrap.clientWidth  > 0 ? wrap.clientWidth  : window.innerWidth  - 260;
  const h = wrap.clientHeight > 0 ? wrap.clientHeight : window.innerHeight - 80;
  canvas.width  = w;
  canvas.height = h;
}

window.addEventListener("resize", () => {
  resizeCanvas();
  if (G) drawFrame();
});

// ─── State Global ─────────────────────────────────────────────────────────────
let G = null;
let animFrameId = null;

function newGameState() {
  return {
    score:     0,
    money:     0,
    delivered: 0,
    total:     0,
    gameTime:  60,
    courier: {
      rx: 0.50, ry: 0.50,
      tx: 0.50, ty: 0.50,
      speed: 0.0025,
      moving: false,
      carrying: false,
    },
    orders:    [],
    selected:  null,
    turboUses: 3,
    turboActive: false,
    turboEnd:  0,
    particles: [],
    msgTimer:  0,
    spawnTimer: 0,
    spawnInterval: 3500,
    lastTick:  performance.now(),
    lastSecond: performance.now(),
    orderId:   0,
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function rp(n) {
  return "Rp" + Math.round(n).toLocaleString("id-ID");
}
function rand(a, b) { return a + Math.random() * (b - a); }

// ─── Spawn Paket ──────────────────────────────────────────────────────────────
function spawnOrder() {
  if (!G || G.orders.length >= 4) return;
  const destIdx  = 1 + Math.floor(Math.random() * (LOCATIONS.length - 1));
  const roll     = Math.random();
  const typeInfo = roll < 0.22 ? ORDER_TYPES[0] : roll < 0.55 ? ORDER_TYPES[1] : ORDER_TYPES[2];
  const pkg      = PACKAGE_NAMES[Math.floor(Math.random() * PACKAGE_NAMES.length)];

  G.orderId++;
  G.orders.push({
    id:         G.orderId,
    destIdx,
    type:       typeInfo.type,
    label:      typeInfo.label,
    pay:        typeInfo.pay,
    pts:        typeInfo.pts,
    timeLimit:  typeInfo.timeLimit,
    color:      typeInfo.color,
    lt:         typeInfo.lt,
    badgeText:  typeInfo.badgeText,
    name:       pkg,
    startTime:  Date.now(),
    delivering: false,
  });
  G.total++;
  renderOrders();
  updateHUD();
}

function remaining(o) {
  return Math.max(0, o.timeLimit - (Date.now() - o.startTime) / 1000);
}

// ─── Pesan Status ─────────────────────────────────────────────────────────────
function showMsg(text, type, duration) {
  duration = duration || 4000;
  const el = document.getElementById("map-message");
  el.textContent = text;
  el.className   = type || "";
  if (G) G.msgTimer = Date.now() + duration;
}

function clearMsgIfExpired() {
  if (G && G.msgTimer && Date.now() > G.msgTimer) {
    const el = document.getElementById("map-message");
    el.textContent = "Klik paket lalu klik Antar Paket";
    el.className   = "";
    G.msgTimer = 0;
  }
}

// ─── HUD ──────────────────────────────────────────────────────────────────────
function updateHUD() {
  if (!G) return;
  document.getElementById("hud-score").textContent     = G.score.toLocaleString("id-ID");
  document.getElementById("hud-delivered").textContent = G.delivered + "/" + G.total;
  document.getElementById("hud-money").textContent     = rp(G.money);
  const tEl = document.getElementById("hud-time");
  tEl.textContent = G.gameTime + "s";
  tEl.className   = "hud-val" + (G.gameTime <= 10 ? " danger" : "");
  document.getElementById("hud-turbo").textContent = G.turboUses + "x ⚡";
}

// ─── Order Panel ──────────────────────────────────────────────────────────────
function renderOrders() {
  const list = document.getElementById("order-list");
  list.innerHTML = "";

  if (!G || G.orders.length === 0) {
    list.innerHTML = '<div class="empty-orders">Menunggu paket...</div>';
    document.getElementById("btn-deliver").disabled = true;
    return;
  }

  G.orders.forEach(function(o, i) {
    const rem    = remaining(o);
    const pct    = rem / o.timeLimit;
    const dest   = LOCATIONS[o.destIdx];
    const isSel  = G.selected && G.selected.id === o.id;
    const barClr = pct > 0.5 ? "#1D9E75" : pct > 0.25 ? "#EF9F27" : "#E24B4A";

    const card = document.createElement("div");
    card.className = "order-card" + (isSel ? " selected" : "");
    card.dataset.id = o.id;
    card.innerHTML =
      '<div class="order-accent" style="background:' + o.color + '"></div>' +
      '<div class="order-num">' + (i + 1) + '</div>' +
      '<div class="order-name">' + o.name + '</div>' +
      '<div class="order-dest">' + dest.icon + ' ' + dest.name + '</div>' +
      '<div class="order-meta">' +
        '<span class="badge" style="background:' + o.lt + ';color:' + o.badgeText + '">' + o.label + '</span>' +
        '<span class="order-pay">' + rp(o.pay) + '</span>' +
      '</div>' +
      '<div class="order-time" style="font-size:0.68rem;color:' + barClr + ';padding-left:8px;margin-top:2px">' + Math.ceil(rem) + 's</div>' +
      '<div class="timer-track">' +
        '<div class="timer-fill" style="width:' + (pct * 100) + '%;background:' + barClr + '"></div>' +
      '</div>';

    card.addEventListener("click", function() { selectOrder(o); });
    list.appendChild(card);
  });

  document.getElementById("btn-deliver").disabled =
    !G.selected || G.courier.moving;
}

// ─── Pilih Paket ──────────────────────────────────────────────────────────────
function selectOrder(o) {
  if (!G || G.courier.moving) return;
  G.selected = o;
  const dest = LOCATIONS[o.destIdx];
  showMsg("📦 Dipilih: " + o.name + " → " + dest.name, "info");
  renderOrders();
}

function selectOrderByIndex(i) {
  if (!G || !G.orders[i]) return;
  selectOrder(G.orders[i]);
}

// ─── Antar Paket ──────────────────────────────────────────────────────────────
function deliverSelected() {
  if (!G || !G.selected || G.courier.moving) return;
  const dest = LOCATIONS[G.selected.destIdx];
  G.courier.tx = dest.rx;
  G.courier.ty = dest.ry;
  G.courier.moving   = true;
  G.courier.carrying = true;
  G.selected.delivering = true;
  showMsg("🛵 Meluncur ke " + dest.name + "...", "info");
  document.getElementById("btn-deliver").disabled = true;
  renderOrders();
}

// ─── Tiba di Tujuan ───────────────────────────────────────────────────────────
function onArrived() {
  if (!G || !G.selected) return;
  const o     = G.selected;
  const pct   = remaining(o) / o.timeLimit;
  const bonus = pct > 0.6 ? Math.round(o.pay * 0.5) : 0;
  const earned = o.pay + bonus;
  const dest   = LOCATIONS[o.destIdx];

  G.score     += earned + o.pts;
  G.money     += earned;
  G.delivered++;

  var msg = "✓ Terkirim ke " + dest.name + "! +" + rp(earned);
  if (bonus) msg += " (bonus cepat!)";
  showMsg(msg, "good", 3500);

  G.orders  = G.orders.filter(function(x) { return x.id !== o.id; });
  G.selected = null;
  G.courier.carrying = false;
  G.courier.moving   = false;

  updateHUD();
  renderOrders();
}

// ─── Lewati Paket ─────────────────────────────────────────────────────────────
function skipOrder() {
  if (!G) return;
  if (!G.selected) {
    showMsg("Pilih paket dulu!", "bad");
    var el = document.getElementById("side-panel");
    el.classList.remove("shake");
    void el.offsetWidth;
    el.classList.add("shake");
    return;
  }
  G.orders   = G.orders.filter(function(x) { return x.id !== G.selected.id; });
  G.selected = null;
  G.courier.carrying = false;
  showMsg("Paket dilewati.", "");
  renderOrders();
  updateHUD();
}

// ─── Turbo ────────────────────────────────────────────────────────────────────
function activateTurbo() {
  if (!G) return;
  if (G.turboUses <= 0) { showMsg("Turbo habis!", "bad"); return; }
  G.turboUses--;
  G.turboActive = true;
  G.turboEnd    = Date.now() + 5000;
  document.getElementById("btn-turbo").classList.add("active");
  showMsg("⚡ TURBO AKTIF! 5 detik!", "turbo", 5000);
  updateHUD();
}

// ─── Game Over ────────────────────────────────────────────────────────────────
function triggerGameOver() {
  cancelAnimationFrame(animFrameId);
  const grades = [
    { min: 150000, emoji: "🏆", text: "Kurir Legendaris!" },
    { min: 80000,  emoji: "⭐⭐⭐", text: "Kurir Profesional" },
    { min: 40000,  emoji: "⭐⭐", text: "Kurir Handal" },
    { min: 0,      emoji: "⭐",  text: "Kurir Pemula" },
  ];
  const grade = grades.find(function(g) { return G.money >= g.min; });
  document.getElementById("go-score").textContent     = G.score.toLocaleString("id-ID");
  document.getElementById("go-money").textContent     = rp(G.money);
  document.getElementById("go-delivered").textContent = G.delivered + " dari " + G.total + " paket";
  document.getElementById("go-grade").innerHTML =
    '<span style="font-size:1.8rem">' + grade.emoji + '</span><br>' +
    '<span style="font-size:0.9rem;color:#88877F">' + grade.text + '</span>';
  showScreen("gameover");
}

// ─── Update Logic ─────────────────────────────────────────────────────────────
function updateGame(now) {
  if (!G) return;
  const ts = Date.now();

  // Waktu per detik
  if (now - G.lastSecond >= 1000) {
    G.gameTime--;
    G.lastSecond = now;
    updateHUD();
    if (G.gameTime <= 0) { triggerGameOver(); return; }
  }

  // Turbo timeout
  if (G.turboActive && ts > G.turboEnd) {
    G.turboActive = false;
    document.getElementById("btn-turbo").classList.remove("active");
  }

  // Gerak kurir
  const c   = G.courier;
  const spd = (G.turboActive ? 3 : 1) * c.speed;
  if (c.moving) {
    const dx   = c.tx - c.rx;
    const dy   = c.ty - c.ry;
    const dist = Math.hypot(dx, dy);
    if (dist < spd * 1.5) {
      c.rx = c.tx; c.ry = c.ty;
      c.moving = false;
      onArrived();
    } else {
      c.rx += (dx / dist) * spd;
      c.ry += (dy / dist) * spd;
      if (G.turboActive) {
        G.particles.push({
          x: c.rx * canvas.width,
          y: c.ry * canvas.height,
          vx: rand(-1.5, 1.5),
          vy: rand(-1.5, 1.5),
          life: 1.0,
          r: rand(4, 8),
        });
      }
    }
  }

  // Update partikel
  G.particles = G.particles.filter(function(p) {
    p.x   += p.vx;
    p.y   += p.vy;
    p.life -= 0.06;
    return p.life > 0;
  });

  // Spawn paket baru
  if (now - G.spawnTimer > G.spawnInterval) {
    spawnOrder();
    G.spawnTimer = now;
  }

  // Hapus paket kadaluarsa
  const before = G.orders.length;
  G.orders = G.orders.filter(function(o) {
    if (!o.delivering && remaining(o) <= 0) {
      if (G.selected && G.selected.id === o.id) {
        G.selected = null;
        G.courier.carrying = false;
      }
      return false;
    }
    return true;
  });
  if (G.orders.length < before) {
    showMsg("⏰ " + (before - G.orders.length) + " paket kadaluarsa!", "bad");
    renderOrders();
  }

  G.lastTick = now;
  clearMsgIfExpired();
}

// ─── Draw Canvas ─────────────────────────────────────────────────────────────
function drawFrame() {
  if (!G) return;
  const W = canvas.width, H = canvas.height;
  if (W === 0 || H === 0) return;

  ctx.clearRect(0, 0, W, H);

  // Background map
  ctx.fillStyle = COLORS.mapBg;
  ctx.fillRect(0, 0, W, H);

  const base = LOCATIONS[0];
  const bx = base.rx * W, by = base.ry * H;

  // Jalan
  LOCATIONS.slice(1).forEach(function(loc) {
    const lx = loc.rx * W, ly = loc.ry * H;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(lx, ly);
    ctx.strokeStyle = COLORS.road; ctx.lineWidth = 18; ctx.lineCap = "round";
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(lx, ly);
    ctx.strokeStyle = COLORS.roadInner; ctx.lineWidth = 6;
    ctx.stroke();
  });

  // Partikel turbo
  G.particles.forEach(function(p) {
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * p.life, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(239,159,39," + (p.life * 0.7) + ")";
    ctx.fill();
  });

  // Lokasi
  LOCATIONS.forEach(function(loc, i) {
    const lx = loc.rx * W, ly = loc.ry * H;
    const r  = loc.isBase ? 22 : 16;

    // Ring jika ada paket menuju sini
    if (!loc.isBase && G.orders.some(function(o) { return o.destIdx === i && !o.delivering; })) {
      ctx.beginPath(); ctx.arc(lx, ly, r + 7, 0, Math.PI * 2);
      ctx.strokeStyle = loc.color + "55"; ctx.lineWidth = 3; ctx.stroke();
    }

    ctx.beginPath(); ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.fillStyle   = loc.isBase ? COLORS.base : COLORS.white; ctx.fill();
    ctx.strokeStyle = loc.color; ctx.lineWidth = loc.isBase ? 3 : 1.5; ctx.stroke();

    ctx.font = (loc.isBase ? 18 : 14) + "px 'Segoe UI Emoji', Arial, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = loc.isBase ? COLORS.white : COLORS.dark;
    ctx.fillText(loc.icon, lx, ly);

    ctx.font = "11px 'Segoe UI', Arial, sans-serif";
    ctx.fillStyle = COLORS.dark;
    ctx.fillText(loc.name.split(" ")[0], lx, ly + r + 10);
  });

  // Kurir
  const c  = G.courier;
  const cx = c.rx * W, cy = c.ry * H;

  // Bayangan
  ctx.beginPath();
  ctx.ellipse(cx, cy + 13, 14, 5, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.15)"; ctx.fill();

  // Lingkaran
  ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.baseDk; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.base; ctx.fill();

  ctx.font = "13px 'Segoe UI Emoji', Arial, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.white;
  ctx.fillText("🛵", cx, cy);

  if (c.carrying) {
    ctx.beginPath(); ctx.arc(cx + 12, cy - 17, 9, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.base; ctx.fill();
    ctx.font = "9px 'Segoe UI Emoji', Arial, sans-serif";
    ctx.fillText("📦", cx + 12, cy - 17);
  }
}

// ─── Game Loop ────────────────────────────────────────────────────────────────
function gameLoop(now) {
  updateGame(now);
  drawFrame();
  renderOrders();
  animFrameId = requestAnimationFrame(gameLoop);
}

// ─── Screen Switch ────────────────────────────────────────────────────────────
function showScreen(name) {
  document.querySelectorAll(".screen").forEach(function(s) {
    s.classList.remove("active");
  });
  document.getElementById("screen-" + name).classList.add("active");
}

// ─── Mulai Game ───────────────────────────────────────────────────────────────
function startGame() {
  cancelAnimationFrame(animFrameId);

  // Tampilkan layar game DULU agar canvas punya dimensi nyata
  showScreen("game");
  document.getElementById("btn-turbo").classList.remove("active");

  // Tunggu 1 frame render layout sebelum ukur canvas
  requestAnimationFrame(function() {
    requestAnimationFrame(function() {
      G = newGameState();

      resizeCanvas();
      updateHUD();
      renderOrders();
      showMsg("Klik paket lalu klik Antar Paket", "");

      // 2 paket awal langsung muncul
      spawnOrder();
      spawnOrder();

      animFrameId = requestAnimationFrame(gameLoop);
    });
  });
}

// ─── Event Listeners ──────────────────────────────────────────────────────────
document.getElementById("btn-menu-start").addEventListener("click", startGame);
document.getElementById("btn-restart").addEventListener("click", startGame);
document.getElementById("btn-to-menu").addEventListener("click", function() {
  cancelAnimationFrame(animFrameId);
  showScreen("menu");
});
document.getElementById("btn-deliver").addEventListener("click", deliverSelected);
document.getElementById("btn-skip").addEventListener("click", skipOrder);
document.getElementById("btn-turbo").addEventListener("click", activateTurbo);

document.addEventListener("keydown", function(e) {
  if (document.getElementById("screen-game").classList.contains("active")) {
    if (e.key === "1") selectOrderByIndex(0);
    if (e.key === "2") selectOrderByIndex(1);
    if (e.key === "3") selectOrderByIndex(2);
    if (e.key === "4") selectOrderByIndex(3);
    if (e.key === "Enter") deliverSelected();
    if (e.key.toLowerCase() === "s") skipOrder();
    if (e.key.toLowerCase() === "t") activateTurbo();
  }
  if (document.getElementById("screen-menu").classList.contains("active")) {
    if (e.key === " " || e.key === "Enter") startGame();
  }
  if (document.getElementById("screen-gameover").classList.contains("active")) {
    if (e.key === " " || e.key === "Enter") startGame();
  }
});

window.addEventListener("resize", function() {
  resizeCanvas();
  if (G) drawFrame();
});

// Tampilkan menu awal
showScreen("menu");
