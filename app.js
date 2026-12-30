/* Decider by SWC
   Pure JS animations and majority vote across multiple randomisers.
*/

// Helpers
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));

// Crypto random boolean
const cryptoBool = () => {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return Boolean(arr[0] & 1);
};

// State
const state = {
  A: "",
  B: "",
  tallyA: 0,
  tallyB: 0,
};

function setChoices(a, b){
  state.A = a.trim();
  state.B = b.trim();
  localStorage.setItem("deciderChoices", JSON.stringify({A: state.A, B: state.B}));
  updateLabels();
}

function updateLabels(){
  $("#scoreA").textContent = `A: ${state.tallyA} ${state.A ? "(" + state.A + ")" : ""}`;
  $("#scoreB").textContent = `B: ${state.tallyB} ${state.B ? "(" + state.B + ")" : ""}`;
}

function resetScores(){
  state.tallyA = 0;
  state.tallyB = 0;
  updateLabels();
  $("#finalVerdict").textContent = "Run one or run all and the majority wins";
  $("#explain").textContent = "Animations will cast votes for A or B";
  $$(".card .result").forEach(o => o.textContent = "Ready");
}

// Restore saved
(function restore(){
  try{
    const saved = JSON.parse(localStorage.getItem("deciderChoices") || "{}");
    if(saved.A) $("#choiceA").value = saved.A;
    if(saved.B) $("#choiceB").value = saved.B;
    setChoices($("#choiceA").value || "", $("#choiceB").value || "");
  }catch(e){}
})();

// URL share support
(function hydrateFromURL(){
  const params = new URLSearchParams(location.search);
  const a = params.get("a");
  const b = params.get("b");
  if(a || b){
    $("#choiceA").value = a || "";
    $("#choiceB").value = b || "";
    setChoices($("#choiceA").value, $("#choiceB").value);
  }
})();

// Form wiring
$("#choiceForm").addEventListener("submit", e => {
  e.preventDefault();
});
$("#choiceA").addEventListener("change", () => setChoices($("#choiceA").value, $("#choiceB").value));
$("#choiceB").addEventListener("change", () => setChoices($("#choiceA").value, $("#choiceB").value));
$("#choiceA").addEventListener("keydown", e => { if(e.key === "Enter"){ e.preventDefault(); runAll(); } });
$("#choiceB").addEventListener("keydown", e => { if(e.key === "Enter"){ e.preventDefault(); runAll(); } });

$("#runAll").addEventListener("click", runAll);
$("#clear").addEventListener("click", () => {
  $("#choiceA").value = "";
  $("#choiceB").value = "";
  setChoices("", "");
  resetScores();
});
$("#share").addEventListener("click", () => {
  const u = new URL(location.href);
  u.searchParams.set("a", state.A);
  u.searchParams.set("b", state.B);
  navigator.clipboard.writeText(u.toString());
  flashExplain("Link copied to clipboard");
});

function flashExplain(text){
  $("#explain").textContent = text;
  setTimeout(() => { $("#explain").textContent = "Animations will cast votes for A or B"; }, 1800);
}

// Voting
function vote(winner, elOut){
  if(!state.A || !state.B){
    elOut.textContent = "Set both choices first";
    return null;
  }
  if(winner === "A"){ state.tallyA++; elOut.textContent = `Vote: ${state.A}`; }
  if(winner === "B"){ state.tallyB++; elOut.textContent = `Vote: ${state.B}`; }
  updateLabels();
  showVerdict();
  return winner;
}

function showVerdict(){
  const total = state.tallyA + state.tallyB;
  if(total === 0) return;
  let verdict, reason;
  if(state.tallyA > state.tallyB){
    verdict = state.A || "A";
    reason = `${state.tallyA} vs ${state.tallyB}`;
  }else if(state.tallyB > state.tallyA){
    verdict = state.B || "B";
    reason = `${state.tallyB} vs ${state.tallyA}`;
  }else{
    verdict = "Tie, run again";
    reason = "equal votes";
  }
  $("#finalVerdict").textContent = `Verdict: ${verdict}`;
  $("#explain").textContent = `Result by majority ${reason}`;
}

// Run all
async function runAll(){
  if ($("#runAll").disabled) return;
  const controls = document.querySelectorAll("#runAll, .runOne, #clear, #choiceA, #choiceB");
  controls.forEach(control => control.disabled = true);
  try {
    resetScores();
    for (const run of [runCoin, runBottle, runDice, runWheel, runBall, runCards]) await run();
  } finally {
    controls.forEach(control => control.disabled = false);
  }
}

// Coin canvas flip
const coinCanvas = $("#coinCanvas");
const coinCtx = coinCanvas.getContext("2d");
function drawCoin(progress, heads){
  const w = coinCanvas.width, h = coinCanvas.height;
  coinCtx.clearRect(0,0,w,h);
  coinCtx.save();
  coinCtx.translate(w/2, h/2);
  const angle = progress * Math.PI * 4;
  const scaleY = Math.abs(Math.cos(angle));
  const radius = 70;
  // Coin base
  coinCtx.beginPath();
  coinCtx.ellipse(0,0,radius, radius*scaleY, 0, 0, Math.PI*2);
  const grad = coinCtx.createLinearGradient(-radius, -radius, radius, radius);
  grad.addColorStop(0, "rgba(125,249,255,0.9)");
  grad.addColorStop(1, "rgba(255,137,249,0.9)");
  coinCtx.fillStyle = grad;
  coinCtx.fill();
  // Text
  coinCtx.scale(1, scaleY > 0.15 ? 1 : 0.15);
  coinCtx.fillStyle = "rgba(10,20,30,0.9)";
  coinCtx.font = "bold 28px Outfit";
  coinCtx.textAlign = "center";
  coinCtx.textBaseline = "middle";
  coinCtx.fillText(scaleY < 0.5 ? (heads ? "A" : "B") : (heads ? "A" : "B"), 0, 0);
  coinCtx.restore();
}
function runCoin(){
  return new Promise(resolve => {
    const out = document.querySelector('[data-mode="coin"] .result');
    let start = performance.now();
    const heads = cryptoBool(); // true maps to A
    function anim(t){
      const p = Math.min(1, (t - start) / 900);
      drawCoin(p, heads);
      if(p < 1){ requestAnimationFrame(anim); } else {
        const win = heads ? "A" : "B";
        vote(win, out);
        resolve(win);
      }
    }
    requestAnimationFrame(anim);
  });
}

// Bottle spin
function runBottle(){
  return new Promise(resolve => {
    const el = $("#bottle");
    const out = document.querySelector('[data-mode="bottle"] .result');
    const turns = 3 + Math.floor(Math.random()*4);
    const endDeg = turns*360 + Math.floor(Math.random()*360);
    el.style.transition = "transform 1.2s cubic-bezier(.2,.8,.2,1)";
    el.style.transform = `rotate(${endDeg}deg)`;
    el.ontransitionend = () => {
      el.ontransitionend = null;
      const normalised = ((endDeg % 360) + 360) % 360;
      // 0 to 179 => A, 180 to 359 => B
      const win = normalised < 180 ? "A" : "B";
      vote(win, out);
      resolve(win);
    };
  });
}

// Dice roll 1 to 6. Odd A, Even B.
function runDice(){
  return new Promise(resolve => {
    const el = $("#dice");
    const rx = 360 * (1+Math.floor(Math.random()*2));
    const ry = 360 * (1+Math.floor(Math.random()*2));
    el.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
    setTimeout(() => {
      const val = 1 + Math.floor(Math.random()*6);
      const win = val % 2 === 1 ? "A" : "B";
      const out = document.querySelector('[data-mode="dice"] .result');
      out.textContent = `Rolled ${val}`;
      vote(win, out);
      resolve(win);
    }, 900);
  });
}

// Wheel split into two arcs
const wheelCanvas = $("#wheelCanvas");
const wctx = wheelCanvas.getContext("2d");
function drawWheel(angle){
  const w = wheelCanvas.width, h = wheelCanvas.height;
  const r = 90;
  wctx.clearRect(0,0,w,h);
  wctx.save();
  wctx.translate(w/2, h/2);
  // A slice
  wctx.beginPath();
  wctx.moveTo(0,0);
  wctx.arc(0,0,r,0,Math.PI, false);
  const ga = wctx.createLinearGradient(-r,-r,r,r);
  ga.addColorStop(0,"rgba(125,249,255,0.9)");
  ga.addColorStop(1,"rgba(255,137,249,0.6)");
  wctx.fillStyle = ga; wctx.fill();
  // B slice
  wctx.beginPath();
  wctx.moveTo(0,0);
  wctx.arc(0,0,r,Math.PI,Math.PI*2,false);
  const gb = wctx.createLinearGradient(-r,r,r,-r);
  gb.addColorStop(0,"rgba(255,137,249,0.9)");
  gb.addColorStop(1,"rgba(125,249,255,0.6)");
  wctx.fillStyle = gb; wctx.fill();
  // Needle
  wctx.rotate(angle);
  wctx.fillStyle = "#e7ecff";
  wctx.beginPath();
  wctx.moveTo(0,-r-6); wctx.lineTo(6,-r+14); wctx.lineTo(-6,-r+14); wctx.closePath(); wctx.fill();
  wctx.restore();
}
function runWheel(){
  return new Promise(resolve => {
    const out = document.querySelector('[data-mode="wheel"] .result');
    let start = performance.now();
    const duration = 1100;
    const endAngle = Math.random()*Math.PI*6 + Math.PI*2;
    function anim(t){
      const p = Math.min(1, (t - start) / duration);
      const ease = 1 - Math.pow(1-p, 3);
      drawWheel(ease * endAngle);
      if(p < 1){ requestAnimationFrame(anim); } else {
        const a = endAngle % (Math.PI*2);
        // Top needle points to angle, map angle to slice
        // If angle in [0, PI) choose A, else B
        const win = a < Math.PI ? "A" : "B";
        vote(win, out);
        resolve(win);
      }
    }
    requestAnimationFrame(anim);
  });
}

// Bouncing ball, left A, right B
const ballCanvas = $("#ballCanvas");
const bctx = ballCanvas.getContext("2d");
function runBall(){
  return new Promise(resolve => {
    const out = document.querySelector('[data-mode="ball"] .result');
    const w = ballCanvas.width, h = ballCanvas.height;
    let x = w/2, y = 20, vx = (Math.random()*2-1)*3, vy = 0, gravity = 0.3, bounce = 0.8, frames = 0;
    function step(){
      frames++;
      vy += gravity;
      x += vx;
      y += vy;
      if(y > h-12){ y = h-12; vy = -vy * bounce; }
      if(x < 12 || x > w-12){ vx = -vx }
      // draw
      bctx.clearRect(0,0,w,h);
      // divider
      bctx.strokeStyle = "rgba(255,255,255,0.25)";
      bctx.beginPath();
      bctx.moveTo(w/2,0); bctx.lineTo(w/2,h); bctx.stroke();
      // ball
      const grad = bctx.createRadialGradient(x-4,y-4,4,x,y,14);
      grad.addColorStop(0, "rgba(255,255,255,0.9)");
      grad.addColorStop(1, "rgba(125,249,255,0.5)");
      bctx.fillStyle = grad;
      bctx.beginPath();
      bctx.arc(x,y,12,0,Math.PI*2);
      bctx.fill();
      if(frames < 200){ requestAnimationFrame(step); }
      else {
        const win = x < w/2 ? "A" : "B";
        vote(win, out);
        resolve(win);
      }
    }
    step();
  });
}

// Cards draw: two cards face down, flip one that wins
function runCards(){
  return new Promise(resolve => {
    const stage = $("#cardsStage");
    const out = document.querySelector('[data-mode="cards"] .result');
    const cards = stage.querySelectorAll(".card-back");
    cards.forEach(c => c.style.transform = "translateY(0) rotate(0)");
    setTimeout(() => {
      const pickA = cryptoBool();
      // animate spread
      cards[0].style.transform = "translateY(-10px) rotate(-8deg)";
      cards[1].style.transform = "translateY(10px) rotate(8deg)";
      setTimeout(() => {
        const win = pickA ? "A" : "B";
        out.textContent = `Picked ${win}`;
        vote(win, out);
        // emphasise chosen card
        const idx = pickA ? 0 : 1;
        cards[idx].style.transform = "translateY(-18px) scale(1.06)";
        resolve(win);
      }, 600);
    }, 80);
  });
}

// Wire per card buttons
$$(".card").forEach(card => {
  const btn = card.querySelector(".runOne");
  const mode = card.dataset.mode;
  btn.addEventListener("click", async () => {
    if(!state.A || !state.B){
      card.querySelector(".result").textContent = "Set choices first";
      return;
    }
    switch(mode){
      case "coin": await runCoin(); break;
      case "bottle": await runBottle(); break;
      case "dice": await runDice(); break;
      case "wheel": await runWheel(); break;
      case "ball": await runBall(); break;
      case "cards": await runCards(); break;
    }
  });
});

// First draws for canvases
drawCoin(0, true);
drawWheel(0);
bctx.clearRect(0,0,ballCanvas.width, ballCanvas.height);
