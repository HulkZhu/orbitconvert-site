const groups = [
  "PNG JPG WebP HEIC GIF BMP TIFF SVG",
  "PDF DOCX TXT PPTX XLSX Pages Numbers KEY",
  "DNG CR2 CR3 CRW NEF NRW ARW SRF SR2 RAF RW2 ORF PEF SRW RAW RWL 3FR FFF IIQ KDC DCR MOS X3F",
  "WAV MP3 FLAC M4A AIFF",
  "MOV MP4 M4V",
  "RAR"
].map(formats => formats.split(" "));
const sectors = [...document.querySelectorAll(".sector")];
const source = document.querySelector("#source");
const english = document.documentElement.lang === "en";
const aliases = {JPG:"JPG / JPEG", HEIC:"HEIC / HEIF", TIFF:"TIFF / TIF"};
let active = 0;

function showOutputs() {
  const input = source.value;
  let targets;
  switch (active) {
    case 2: targets = "JPG PNG HEIC TIFF WebP BMP PDF".split(" "); break;
    case 3: targets = [...groups[3], "ALAC"]; break;
    case 4: targets = groups[4]; break;
    case 5: targets = [english ? "Extract files" : "解压文件"]; break;
    default:
      targets = "PNG JPG WebP HEIC GIF BMP TIFF PDF DOCX".split(" ");
      if (active === 1) targets.push("TXT");
      if (input === "Numbers") targets.push("XLSX");
      if (input === "KEY") targets.push("PPTX");
  }
  document.querySelector("#outputs").replaceChildren(...targets
    .filter(format => format !== input || input === "M4A")
    .map(format => {
      const badge = document.createElement("span");
      badge.textContent = format;
      return badge;
    }));
}

function selectGroup(index) {
  active = index;
  sectors.forEach((sector, i) => sector.setAttribute("aria-pressed", String(i === index)));
  drawWheel();
  source.replaceChildren(...groups[index].map(format => new Option(aliases[format] || format, format)));
  showOutputs();
}

const canvas = document.querySelector(".dial canvas");
const ctx = canvas.getContext("2d");
const step = Math.PI * 2 / sectors.length;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
let hover = -1;
let amounts = sectors.map(() => 0);
let frame = 0;

// The native wheel uses a 440-point, bottom-left coordinate system.
function sectorPath(index, amount) {
  const angle = Math.PI / 2 + index * step;
  const start = angle - step / 2, end = angle + step / 2;
  const outer = 185 + 4 * amount, inner = 78 - 3 * amount;
  const gap = 5, corner = 15;
  const os = start + Math.asin(gap / outer), oe = end - Math.asin(gap / outer);
  const ins = start + Math.asin(gap / inner), ine = end - Math.asin(gap / inner);
  const ot = Math.sqrt(outer ** 2 - gap ** 2), it = Math.sqrt(inner ** 2 - gap ** 2);
  const a = corner / outer, b = corner / inner;
  function edge(r, t, offset = 0) {
    return [220 + r*Math.cos(t) - offset*Math.sin(t), 220 - r*Math.sin(t) - offset*Math.cos(t)];
  }
  const path = new Path2D();
  path.arc(220,220,outer,-os-a,-oe+a,true);
  path.quadraticCurveTo(...edge(outer,oe), ...edge(ot-corner,end,-gap));
  path.lineTo(...edge(it+corner,end,-gap));
  path.quadraticCurveTo(...edge(inner,ine), ...edge(inner,ine-b));
  path.arc(220,220,inner,-ine+b,-ins-b);
  path.quadraticCurveTo(...edge(inner,ins), ...edge(it+corner,start,gap));
  path.lineTo(...edge(ot-corner,start,gap));
  path.quadraticCurveTo(...edge(outer,os), ...edge(outer,os+a));
  path.closePath();
  return path;
}

function drawWheel() {
  const pixels = Math.round(canvas.clientWidth * devicePixelRatio);
  if (!pixels) return;
  if (canvas.width !== pixels || canvas.height !== pixels) canvas.width = canvas.height = pixels;
  ctx.setTransform(pixels/440,0,0,pixels/440,0,0);
  ctx.clearRect(0,0,440,440);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const [i,button] of sectors.entries()) {
    const amount = amounts[i], path = sectorPath(i,amount);
    const angle = Math.PI/2 + i*step;
    ctx.fillStyle = 'rgb('+[149+18*amount,101+12*amount,157+18*amount].join(' ')+')';
    ctx.fill(path);
    ctx.strokeStyle = 'rgba(255,255,255,' + (.6+.35*amount) + ')';
    ctx.lineWidth = 1+1.5*amount;
    ctx.stroke(path);
    ctx.fillStyle = "white";
    ctx.font = '600 '+(17+2*amount)+'px -apple-system,system-ui,sans-serif';
    ctx.fillText(button.textContent,220+134*Math.cos(angle),220-134*Math.sin(angle));
  }
  const hub = ctx.createLinearGradient(0,192,0,248);
  hub.addColorStop(0,"#a477ab"); hub.addColorStop(.2,"#95659d"); hub.addColorStop(1,"#96679e");
  ctx.fillStyle = hub;
  ctx.beginPath(); ctx.roundRect(155,192,130,56,28); ctx.fill();
  ctx.font = '700 23px -apple-system,system-ui,sans-serif';
  ctx.fillStyle = "white"; ctx.fillText(sectors[active].textContent,220,220,125);
}

function setHover(next) {
  if (next === hover) return;
  hover = next;
  canvas.style.cursor = next < 0 ? "default" : "pointer";
  cancelAnimationFrame(frame);
  const from = amounts.slice(), start = performance.now();
  function animate(now) {
    const t = reduceMotion.matches ? 1 : Math.min(1,(now-start)/180);
    const ease = t*t*(3-2*t);
    amounts = from.map((value,i) => value + (Number(i===next)-value)*ease);
    drawWheel();
    if (t < 1) frame = requestAnimationFrame(animate);
  }
  frame = requestAnimationFrame(animate);
}

function hit(event) {
  const box = canvas.getBoundingClientRect();
  const x = (event.clientX-box.left)*canvas.width/box.width;
  const y = (event.clientY-box.top)*canvas.height/box.height;
  if (hover >= 0 && ctx.isPointInPath(sectorPath(hover,1),x,y)) return hover;
  return sectors.findIndex((_,i) => ctx.isPointInPath(sectorPath(i,0),x,y));
}
canvas.addEventListener("pointermove", event => setHover(hit(event)));
canvas.addEventListener("pointerleave", () => setHover(-1));
canvas.addEventListener("click", event => {
  if (event.target !== canvas) return;
  const i = hit(event);
  if (i >= 0) selectGroup(i);
});
sectors.forEach((button,i) => {
  button.onfocus = () => setHover(i);
  button.onblur = () => setHover(-1);
  button.onclick = () => selectGroup(i);
});
source.addEventListener("change",showOutputs);
new ResizeObserver(drawWheel).observe(canvas);
selectGroup(0);
