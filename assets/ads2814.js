// src/shared/ads2814.ts
function adSource(read, active = () => true) {
  let stopped = false, revision = "", image, card;
  let until = 0, timer = 0;
  const tick = async () => {
    if (stopped) return;
    let delay = 15e3;
    try {
      if (!active()) {
        card = void 0;
        delay = 3e3;
        return;
      }
      const start = performance.now(), next = await read(revision);
      if (stopped) return;
      if (!next?.company || !(next.ms > 0 && next.ms <= 9e4)) {
        card = void 0;
        delay = Math.max(2, Math.min(30, next?.wait || 20)) * 1e3;
        return;
      }
      if (revision !== (next.revision || "")) {
        image = void 0;
        revision = "";
        if (next.image?.startsWith("data:image/webp;base64,") && next.image.length <= 48e4) {
          const img = new Image();
          img.src = next.image;
          await img.decode();
          if (stopped || img.width > 1920 || img.height > 1080) return;
          revision = next.revision || "";
          image = img;
        }
      }
      card = next;
      until = start + next.ms;
      delay = Math.min(3e3, Math.max(500, next.ms));
    } catch {
      card = void 0;
    } finally {
      if (!stopped) timer = window.setTimeout(tick, delay);
    }
  };
  void tick();
  return { close() {
    stopped = true;
    clearTimeout(timer);
    image = card = void 0;
  }, draw(c) {
    if (stopped || !card || performance.now() >= until || !active()) return;
    const { width: w, height: h } = c.canvas, unit = Math.min(w, h);
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#100c20");
    g.addColorStop(1, "#41266a");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    if (image) {
      const f = Math.min(w / image.width, h * 0.72 / image.height);
      c.drawImage(image, (w - image.width * f) / 2, (h - image.height * f) / 2, image.width * f, image.height * f);
    }
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#ffbe85";
    c.font = "bold " + unit * 0.037 + "px Arial";
    c.fillText("REKLAMA   /   " + card.company, w / 2, h * 0.075, w * 0.9);
    c.fillStyle = "#fff";
    c.font = "bold " + unit * (image ? 0.043 : 0.071) + "px Arial";
    c.fillText(card.caption || card.company, w / 2, h * (image ? 0.93 : 0.5), w * 0.92);
    c.restore();
  } };
}

// portal/ads2814.js
import { apiOrigin, publishable } from "/assets/connect-client-tPBgaxlO.js?v=2.7.8";
var token = location.hash.slice(1);
var canvas = document.querySelector("canvas");
var ctx = canvas.getContext("2d");
if (token === "demo" || /^[a-f0-9]{64}$/.test(token)) {
  let draw2 = function() {
    if (canvas.width !== innerWidth || canvas.height !== innerHeight) {
      canvas.width = innerWidth;
      canvas.height = innerHeight;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    player.draw(ctx);
  };
  draw = draw2;
  const player = adSource(async (revision) => {
    if (token === "demo") return { company: "Przyk\u0142ad DaCrew", caption: "Test \u017Ar\xF3d\u0142a OBS", ms: 8e3 };
    const r = await fetch(apiOrigin + "/rest/v1/rpc/dc_ads2814", { method: "POST", headers: { apikey: publishable, "content-type": "application/json" }, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(6e3), body: JSON.stringify({ p: { op: "ads2814obs", token, revision } }) });
    if (!r.ok) throw Error();
    return r.json();
  });
  const timer = setInterval(draw2, 100);
  addEventListener("pagehide", () => {
    clearInterval(timer);
    player.close();
  });
}
var draw;
