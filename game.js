(() => {
  const cfg = window.ORBITRUSH_CONFIG || {};
  const $ = (id) => document.getElementById(id);

  const canvas = $("gameCanvas");
  const ctx = canvas.getContext("2d");

  const SKINS = [
    { id: "cyan", color: "#38bdf8", glow: "#0ea5e9", vip: false },
    { id: "gold", color: "#f59e0b", glow: "#fbbf24", vip: true },
    { id: "crimson", color: "#f43f5e", glow: "#fb7185", vip: true },
    { id: "emerald", color: "#10b981", glow: "#34d399", vip: true },
  ];

  const state = {
    running: false,
    score: 0,
    best: Number(localStorage.getItem("orbitrush_best_v1") || 0),
    coins: Number(localStorage.getItem("orbitrush_coins_v1") || 0),
    isVip: localStorage.getItem("orbitrush_vip_v1") === "true",
    skinId: localStorage.getItem("orbitrush_skin_v1") || "cyan",
    soundOn: true,
    player: { x: 240, y: 550, r: 16, targetX: 240, shield: 0 },
    obstacles: [],
    pickups: [],
    particles: [],
    stars: Array.from({ length: 45 }, () => ({
      x: Math.random() * 480,
      y: Math.random() * 640,
      s: 1 + Math.random() * 2,
      v: 0.6 + Math.random() * 1.5,
    })),
    keys: { left: false, right: false },
    speed: 3.4,
    frame: 0,
    rafId: null,
  };

  // Web Audio API synth sound effects (zero external files)
  let audioCtx = null;
  function playTone(freq, dur, type = "sine", vol = 0.08) {
    if (!state.soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur);
    } catch {}
  }

  function applyConfig() {
    if (cfg.vipPriceDisplay) $("vipPriceText").textContent = cfg.vipPriceDisplay;
    if (cfg.paymentLink) $("vipPayLink").href = cfg.paymentLink;
    if (cfg.ownerUpiId) $("vipUpiId").textContent = cfg.ownerUpiId;

    if (cfg.ads && cfg.ads.enabled && !state.isVip) {
      $("adBanner").style.display = "flex";
      $("adText").textContent = cfg.ads.sponsorText || "Ad Space";
      $("adLink").textContent = cfg.ads.sponsorCta || "Learn More →";
      $("adLink").href = cfg.ads.sponsorUrl || "#";
    } else {
      $("adBanner").style.display = "none";
    }
  }

  function updateVipUI() {
    $("vipBadge").style.display = state.isVip ? "inline-block" : "none";
    $("openVipBtn").style.display = state.isVip ? "none" : "inline-block";
    if (state.isVip) $("adBanner").style.display = "none";
    renderSkins();
  }

  function renderSkins() {
    const container = $("skinDots");
    container.innerHTML = "";
    SKINS.forEach((s) => {
      const locked = s.vip && !state.isVip;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `skin-dot ${state.skinId === s.id ? "active" : ""} ${locked ? "locked" : ""}`;
      btn.style.background = s.color;
      btn.title = locked ? "VIP Skin (Click to unlock)" : s.id.toUpperCase();
      btn.addEventListener("click", () => {
        if (locked) {
          $("vipModal").style.display = "grid";
          return;
        }
        state.skinId = s.id;
        localStorage.setItem("orbitrush_skin_v1", s.id);
        renderSkins();
      });
      container.appendChild(btn);
    });
  }

  function updateHud() {
    $("scoreVal").textContent = Math.floor(state.score);
    $("bestVal").textContent = Math.floor(state.best);
    $("coinsVal").textContent = state.coins;
  }

  function spawnParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1 + Math.random() * 3.5;
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 24 + Math.random() * 14,
        color,
      });
    }
  }

  function startGame() {
    state.running = true;
    state.score = 0;
    state.speed = 3.5;
    state.frame = 0;
    state.obstacles = [];
    state.pickups = [];
    state.particles = [];
    state.player.x = 240;
    state.player.targetX = 240;
    state.player.shield = 0;
    $("menuOverlay").style.display = "none";
    $("shareMsg").textContent = "";
    updateHud();
    playTone(520, 0.12, "triangle");
    loop();
  }

  function gameOver() {
    state.running = false;
    cancelAnimationFrame(state.rafId);
    playTone(150, 0.35, "sawtooth", 0.1);

    const final = Math.floor(state.score);
    if (final > state.best) {
      state.best = final;
      localStorage.setItem("orbitrush_best_v1", state.best);
    }
    localStorage.setItem("orbitrush_coins_v1", state.coins);
    updateHud();

    $("overlayBadge").textContent = "GAME OVER";
    $("overlayTitle").textContent = final >= state.best && final > 0 ? "New High Score!" : "Nice Run!";
    $("overlayDesc").textContent = "Tap Play Now to beat your record or challenge a friend.";
    $("scoreSummary").style.display = "grid";
    $("finalScore").textContent = final;
    $("finalBest").textContent = state.best;
    $("startBtn").textContent = "Play Again";
    $("shareBtn").style.display = "block";
    $("menuOverlay").style.display = "grid";
  }

  function step() {
    state.frame++;
    state.score += 0.15;
    state.speed = 3.5 + Math.min(5.5, state.score / 180);

    // Keyboard movement
    if (state.keys.left) state.player.targetX -= 7;
    if (state.keys.right) state.player.targetX += 7;
    state.player.targetX = Math.max(24, Math.min(456, state.player.targetX));
    state.player.x += (state.player.targetX - state.player.x) * 0.25;
    if (state.player.shield > 0) state.player.shield--;

    // Spawn obstacles
    const spawnEvery = Math.max(16, Math.floor(38 - state.speed * 2.2));
    if (state.frame % spawnEvery === 0) {
      const w = 36 + Math.random() * 58;
      state.obstacles.push({
        x: Math.random() * (480 - w),
        y: -30,
        w,
        h: 18,
      });
    }

    // Spawn coins & shields
    if (state.frame % 48 === 0) {
      const isShield = Math.random() < 0.14;
      state.pickups.push({
        x: 24 + Math.random() * 432,
        y: -20,
        r: 11,
        type: isShield ? "shield" : "coin",
      });
    }

    // Update obstacles
    for (let i = state.obstacles.length - 1; i >= 0; i--) {
      const o = state.obstacles[i];
      o.y += state.speed;

      // Circle-rect collision
      const cx = Math.max(o.x, Math.min(state.player.x, o.x + o.w));
      const cy = Math.max(o.y, Math.min(state.player.y, o.y + o.h));
      const dx = state.player.x - cx;
      const dy = state.player.y - cy;
      if (dx * dx + dy * dy < state.player.r * state.player.r) {
        if (state.player.shield > 0) {
          state.player.shield = 0;
          state.obstacles.splice(i, 1);
          spawnParticles(cx, cy, "#38bdf8", 16);
          playTone(300, 0.15, "square");
          continue;
        } else {
          spawnParticles(state.player.x, state.player.y, "#f43f5e", 24);
          draw();
          gameOver();
          return;
        }
      }
      if (o.y > 670) state.obstacles.splice(i, 1);
    }

    // Update pickups
    for (let i = state.pickups.length - 1; i >= 0; i--) {
      const p = state.pickups[i];
      p.y += state.speed * 0.9;
      const dx = state.player.x - p.x;
      const dy = state.player.y - p.y;
      if (dx * dx + dy * dy < (state.player.r + p.r) ** 2) {
        if (p.type === "coin") {
          state.coins += 1;
          state.score += 15;
          spawnParticles(p.x, p.y, "#f59e0b", 10);
          playTone(880, 0.08, "sine");
        } else {
          state.player.shield = 300;
          spawnParticles(p.x, p.y, "#38bdf8", 14);
          playTone(660, 0.16, "triangle");
        }
        state.pickups.splice(i, 1);
        continue;
      }
      if (p.y > 670) state.pickups.splice(i, 1);
    }

    // Particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.life--;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    updateHud();
  }

  function draw() {
    ctx.fillStyle = "#060913";
    ctx.fillRect(0, 0, 480, 640);

    // Stars
    ctx.fillStyle = "rgba(148,163,184,0.45)";
    state.stars.forEach((st) => {
      st.y += st.v * (state.running ? 1.5 : 0.4);
      if (st.y > 640) {
        st.y = 0;
        st.x = Math.random() * 480;
      }
      ctx.fillRect(st.x, st.y, st.s, st.s);
    });

    // Pickups
    state.pickups.forEach((p) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.type === "coin" ? "#f59e0b" : "#38bdf8";
      ctx.fill();
      ctx.fillStyle = "#060913";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(p.type === "coin" ? "₹" : "S", p.x, p.y + 1);
    });

    // Obstacles
    state.obstacles.forEach((o) => {
      ctx.fillStyle = "#f43f5e";
      ctx.shadowColor = "#f43f5e";
      ctx.shadowBlur = 12;
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.shadowBlur = 0;
    });

    // Player ship
    const skin = SKINS.find((s) => s.id === state.skinId) || SKINS[0];
    ctx.save();
    ctx.translate(state.player.x, state.player.y);
    if (state.player.shield > 0) {
      ctx.beginPath();
      ctx.arc(0, 0, state.player.r + 7, 0, Math.PI * 2);
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.shadowColor = skin.glow;
    ctx.shadowBlur = 16;
    ctx.fillStyle = skin.color;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(15, 14);
    ctx.lineTo(0, 8);
    ctx.lineTo(-15, 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Particles
    state.particles.forEach((pt) => {
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = Math.max(0, pt.life / 35);
      ctx.fillRect(pt.x, pt.y, 3, 3);
    });
    ctx.globalAlpha = 1;
  }

  function loop() {
    if (!state.running) return;
    step();
    draw();
    state.rafId = requestAnimationFrame(loop);
  }

  // Controls
  function bindControls() {
    window.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") state.keys.left = true;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") state.keys.right = true;
    });
    window.addEventListener("keyup", (e) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") state.keys.left = false;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") state.keys.right = false;
    });

    function movePointer(clientX) {
      const rect = canvas.getBoundingClientRect();
      const relX = ((clientX - rect.left) / rect.width) * 480;
      state.player.targetX = Math.max(24, Math.min(456, relX));
    }

    canvas.addEventListener("mousemove", (e) => {
      if (state.running) movePointer(e.clientX);
    });
    canvas.addEventListener("touchmove", (e) => {
      if (state.running && e.touches[0]) {
        e.preventDefault();
        movePointer(e.touches[0].clientX);
      }
    }, { passive: false });
    canvas.addEventListener("touchstart", (e) => {
      if (state.running && e.touches[0]) movePointer(e.touches[0].clientX);
    });

    $("startBtn").addEventListener("click", startGame);
    $("soundBtn").addEventListener("click", () => {
      state.soundOn = !state.soundOn;
      $("soundBtn").textContent = state.soundOn ? "🔊" : "🔇";
    });

    $("shareBtn").addEventListener("click", () => {
      const msg = `I scored ${Math.floor(state.score)} in OrbitRush! Can you beat me? Play free: ${window.location.href}`;
      if (navigator.clipboard) navigator.clipboard.writeText(msg);
      $("shareMsg").textContent = "Score link copied! Paste in WhatsApp/Instagram to challenge friends.";
    });

    // VIP Modal
    $("openVipBtn").addEventListener("click", () => ($("vipModal").style.display = "grid"));
    $("closeVipModal").addEventListener("click", () => ($("vipModal").style.display = "none"));
    $("activateVipBtn").addEventListener("click", () => {
      const key = $("vipKeyInput").value.trim().toUpperCase();
      const valid = (cfg.validVipKeys || []).map((k) => k.toUpperCase());
      if (valid.includes(key)) {
        state.isVip = true;
        localStorage.setItem("orbitrush_vip_v1", "true");
        updateVipUI();
        $("vipKeyMsg").style.color = "#4ade80";
        $("vipKeyMsg").textContent = "VIP unlocked! All skins & ad-free mode enabled.";
        setTimeout(() => ($("vipModal").style.display = "none"), 900);
      } else {
        $("vipKeyMsg").style.color = "#f43f5e";
        $("vipKeyMsg").textContent = "Invalid key. Complete payment above to receive your key.";
      }
    });
  }

  window.addEventListener("DOMContentLoaded", () => {
    applyConfig();
    updateVipUI();
    updateHud();
    bindControls();
    draw();
  });
})();
