/** Saha çiziminde hava: zeminin tonu ile yağmur, kar ve rüzgâr izleri. Yalnız görünümdür. */

const RAIN = 46;
const SNOW = 38;
const GUSTS = 9;

/** Sırasıyla dağılan, tekrarlanabilir 0..1 sayısı (altın oran adımı): izler her karede aynı yerden başlar. */
const spread = (i: number, step: number) => (i * step) % 1;

/** `weather`: `CatalogView.weathers` adı; `ms`: geçen süre (hareketsiz çizimde sabit). */
export function drawWeather(ctx: CanvasRenderingContext2D, w: number, h: number, weather: string, ms: number): void {
  if (weather === 'clear' || weather === '') return;
  const t = ms / 1000;
  ctx.save();
  if (weather === 'rain') {
    ctx.fillStyle = 'rgba(30,58,95,0.22)';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(191,219,254,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < RAIN; i++) {
      const y = ((spread(i, 0.618) + t * (1.1 + spread(i, 0.37) * 0.5)) % 1) * (h + 16) - 8;
      const x = spread(i, 0.731) * (w + 20) - y * 0.12;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 1.4, y + 9);
    }
    ctx.stroke();
  } else if (weather === 'snow') {
    ctx.fillStyle = 'rgba(226,232,240,0.2)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < SNOW; i++) {
      const y = ((spread(i, 0.618) + t * (0.1 + spread(i, 0.37) * 0.08)) % 1) * h;
      const x = (spread(i, 0.731) * w + Math.sin(t + i) * 5 + w) % w;
      ctx.beginPath();
      ctx.arc(x, y, 0.9 + spread(i, 0.29) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (weather === 'heat') {
    ctx.fillStyle = 'rgba(251,146,60,0.13)';
    ctx.fillRect(0, 0, w, h);
  } else if (weather === 'wind') {
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < GUSTS; i++) {
      const x = ((spread(i, 0.618) + t * (0.45 + spread(i, 0.37) * 0.3)) % 1) * (w + 80) - 60;
      const y = spread(i, 0.731) * (h - 20) + 10;
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 18, y - 4, x + 38, y + 1);
    }
    ctx.stroke();
  }
  ctx.restore();
}
