const fmt2 = (n) => Number(n).toFixed(2);

const el = (id) => document.getElementById(id);

const state = {
  tab: "agg",
  keys: ["Model A", "Model B", "Model C", "Index"],
  colors: ["#111827", "#2563eb", "#16a34a", "#a3a3a3"]
};

function rnd(seed){
  let x = (seed >>> 0) + 0x9e3779b9;
  x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
  return (x >>> 0) / 4294967295;
}

async function fetchSnapshot(tab){
  const now = new Date();
  const t = (now.getTime()/2000)|0;

  const baseMap = {agg:100, tsla:250, ndx:16000, nvda:520, msft:410};
  const base = baseMap[tab] ?? 100;

  const tickers = [
    {sym:"TSLA", icon:"./assets/tsla.svg", base:baseMap.tsla},
    {sym:"NDX",  icon:"./assets/ndx.svg",  base:baseMap.ndx},
    {sym:"NVDA", icon:"./assets/nvda.svg", base:baseMap.nvda},
    {sym:"MSFT", icon:"./assets/msft.svg", base:baseMap.msft},
  ].map((x,i)=>{
    const j = (rnd(t+i+1)-0.5) * x.base * 0.01;
    const chg = (rnd(t+i+21)-0.5) * x.base * 0.004;
    const px = x.base + j + chg;
    return {...x, px, chg};
  });

  const points = 140;
  const walk = (start, vol, drift, salt) => {
    let v = start;
    const out = [];
    for(let i=0;i<points;i++){
      const eps = (rnd(t + i*31 + salt)-0.5);
      v = v * (1 + drift + eps * vol);
      out.push(v);
    }
    return out;
  };

  const idx = walk(base, 0.0022, 0.0002, 11);
  const m1  = walk(base*1.01, 0.0035, 0.00028, 21);
  const m2  = walk(base*0.995,0.0032, 0.00025, 31);
  const m3  = walk(base*1.005,0.0030, 0.00022, 41);

  const series = [
    {name:"Model A", y: normalize(m1, base)},
    {name:"Model B", y: normalize(m2, base)},
    {name:"Model C", y: normalize(m3, base)},
    {name:"Index",   y: normalize(idx, base)},
  ];

  const leaderboard = [
    scoreRow("Model A", series[0].y),
    scoreRow("Model B", series[1].y),
    scoreRow("Model C", series[2].y),
  ].sort((a,b)=>b.ret-a.ret).map((r,i)=>({...r, rank:i+1}));

  const stream = makeStream(now, leaderboard, tickers, t);

  return {updatedAt: now.toLocaleString(), tickers, series, leaderboard, stream};
}

function normalize(arr, base){
  return arr.map(v => (v/base - 1) * 100);
}

function scoreRow(name, y){
  const ret = y[y.length-1];
  const diffs = [];
  for(let i=1;i<y.length;i++) diffs.push(y[i]-y[i-1]);
  const mean = diffs.reduce((a,b)=>a+b,0)/diffs.length;
  const varr = diffs.reduce((a,b)=>a+(b-mean)*(b-mean),0)/diffs.length;
  const std = Math.sqrt(varr);
  const sharpe = std === 0 ? 0 : (mean/std) * Math.sqrt(252);
  return {name, ret, sharpe};
}

function makeStream(now, lb, tickers, t){
  const verbs = ["BUY","SELL","HOLD","REBAL","HEDGE"];
  const syms = tickers.map(x=>x.sym);
  const models = lb.map(x=>x.name);

  const out = [];
  for(let i=0;i<18;i++){
    const ts = new Date(now.getTime() - i*12000).toLocaleTimeString();
    const m = models[i % models.length];
    const v = verbs[(i + Math.floor(rnd(t+i)*10)) % verbs.length];
    const s = syms[(i + Math.floor(rnd(t+i+7)*10)) % syms.length];
    const q = 5 + Math.floor(rnd(t+i+3)*95);
    const px = tickers[i % tickers.length].px * (0.995 + rnd(t+i+9)*0.01);
    out.push({ts, lvl: (v==="BUY"||v==="SELL") ? "ok" : "tag", text:`${m}  ${v}  ${s}  qty=${q}  px=${fmt2(px)}`});
  }
  return out;
}

function renderTickers(tickers){
  const root = el("ticker");
  root.innerHTML = "";
  tickers.forEach(t=>{
    const prev = t.px - t.chg;
    const pct = prev === 0 ? 0 : (t.chg/prev)*100;
    const up = pct >= 0;
    const d = document.createElement("div");
    d.className = "tick";
    d.innerHTML = `
      <div class="tick-left">
        <img class="tick-ico" src="${t.icon}" alt="${t.sym}" />
        <div class="tick-sym">${t.sym}</div>
      </div>
      <div style="display:flex;align-items:center;gap:10px">
        <div class="tick-px">$${fmt2(t.px)}</div>
        <div class="tick-chg ${up?"up":"dn"}">${up?"+":""}${fmt2(pct)}%</div>
      </div>`;
    root.appendChild(d);
  });
}

function renderLegend(){
  const root = el("legend");
  root.innerHTML = "";
  state.keys.forEach((k,i)=>{
    const d = document.createElement("div");
    d.className = "leg";
    d.innerHTML = `<span class="sw" style="background:${state.colors[i]}"></span>${k}`;
    root.appendChild(d);
  });
}

function renderLeaderboard(rows){
  const body = el("lb");
  body.innerHTML = "";
  rows.forEach(r=>{
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${r.rank}</td><td>${r.name}</td><td class="r">${fmt2(r.ret)}%</td><td class="r">${fmt2(r.sharpe)}</td>`;
    body.appendChild(tr);
  });
}

function renderStream(lines){
  const box = el("streamBox");
  box.innerHTML = "";
  lines.forEach(ln=>{
    const div = document.createElement("div");
    div.className = "ln";
    div.innerHTML = `<span class="ts">[${ln.ts}]</span> <span class="${ln.lvl}">${ln.text}</span>`;
    box.appendChild(div);
  });
}

function renderChart(series){
  const svg = el("chart");
  svg.innerHTML = "";

  const W=1200,H=420,pL=54,pR=16,pT=16,pB=34;
  const iW=W-pL-pR,iH=H-pT-pB;
  let min=Infinity,max=-Infinity;
  series.forEach(s=>s.y.forEach(v=>{if(v<min)min=v; if(v>max)max=v;}));
  const span = Math.max(1e-6, max-min);
  min -= span*0.08; max += span*0.08;

  const n = series[0].y.length;
  const xTo = (i)=>pL + (i/(n-1))*iW;
  const yTo = (v)=>pT + (1-(v-min)/(max-min))*iH;

  // grid
  for(let g=0; g<=6; g++){
    const y = pT + (g/6)*iH;
    svg.appendChild(line(pL,y,W-pR,y,"#eaeaea","1"));
  }
  // baseline
  svg.appendChild(line(pL,yTo(0),W-pR,yTo(0),"#cfcfcf","1.2","4 4"));

  // series
  series.forEach((s,si)=>{
    const p = document.createElementNS("http://www.w3.org/2000/svg","path");
    const d = s.y.map((v,i)=>`${i===0?"M":"L"} ${xTo(i)} ${yTo(v)}`).join(" ");
    p.setAttribute("d", d);
    p.setAttribute("fill","none");
    p.setAttribute("stroke", state.colors[si] || "#111");
    p.setAttribute("stroke-width", si===3 ? "2" : "2.4");
    p.setAttribute("opacity", si===3 ? "0.7" : "0.95");
    p.setAttribute("stroke-linecap","round");
    p.setAttribute("stroke-linejoin","round");
    svg.appendChild(p);
  });
}

function line(x1,y1,x2,y2,stroke,w,dash){
  const l = document.createElementNS("http://www.w3.org/2000/svg","line");
  l.setAttribute("x1",x1); l.setAttribute("y1",y1);
  l.setAttribute("x2",x2); l.setAttribute("y2",y2);
  l.setAttribute("stroke",stroke); l.setAttribute("stroke-width",w);
  if(dash) l.setAttribute("stroke-dasharray",dash);
  return l;
}

function bind(){
  const dd = document.querySelector(".dd");
  el("ddBtn").addEventListener("click", (e)=>{
    e.preventDefault();
    const open = dd.classList.toggle("open");
    el("ddBtn").setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("click",(e)=>{ if(!dd.contains(e.target)){ dd.classList.remove("open"); el("ddBtn").setAttribute("aria-expanded","false"); }});

  el("burger").addEventListener("click", ()=>{
    const b = el("burger");
    const expanded = b.getAttribute("aria-expanded")==="true";
    b.setAttribute("aria-expanded", String(!expanded));
    el("mobile").hidden = expanded;
  });

  document.querySelectorAll(".tab").forEach(btn=>{
    btn.addEventListener("click", async ()=>{
      document.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));
      btn.classList.add("active");
      document.querySelectorAll(".tab").forEach(x=>x.setAttribute("aria-selected", x===btn ? "true":"false"));
      state.tab = btn.dataset.tab;
      el("chartTitle").textContent = btn.textContent.trim();
      await refresh();
    });
  });
}

async function refresh(){
  const snap = await fetchSnapshot(state.tab);
  el("updatedAt").textContent = snap.updatedAt;
  renderTickers(snap.tickers);
  renderLegend();
  renderChart(snap.series);
  renderLeaderboard(snap.leaderboard);
  renderStream(snap.stream);
}

(async function main(){
  el("year").textContent = new Date().getFullYear();
  bind();
  await refresh();
  setInterval(refresh, 2000);
})();
