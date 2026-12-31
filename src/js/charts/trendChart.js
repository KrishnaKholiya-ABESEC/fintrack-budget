/**
 * HiDPI Canvas cumulative daily spending line & area sparkline chart.
 */

import { formatCurrency } from '../formatters.js';

function getThemeColors() {
  const styles = getComputedStyle(document.documentElement);
  return {
    line: styles.getPropertyValue('--color-primary').trim() || '#4f46e5',
    grid: styles.getPropertyValue('--chart-grid').trim() || '#e2e8f0',
    label: styles.getPropertyValue('--chart-label').trim() || '#64748b',
    text: styles.getPropertyValue('--text-primary').trim() || '#0f172a'
  };
}

export function renderTrendChart(canvas, trendPoints, currency) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const rect = canvas.parentElement.getBoundingClientRect();
  const width = Math.max(260, Math.round(rect.width || 480));
  const height = Math.max(180, Math.round(rect.height || 220));
  const dpr = window.devicePixelRatio || 1;

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const pad = { top: 20, right: 16, bottom: 28, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxY = Math.max(1, ...trendPoints.map((p) => p.cumulative || 0)) * 1.1;
  const count = Math.max(1, trendPoints.length - 1);

  const xAt = (idx) => pad.left + (idx / count) * plotW;
  const yAt = (val) => pad.top + plotH - (val / maxY) * plotH;

  function draw(hoverIdx = -1) {
    const theme = getThemeColors();
    ctx.clearRect(0, 0, width, height);

    // Gridlines
    const ticks = 3;
    ctx.font = '500 11px Inter, -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let i = 0; i <= ticks; i += 1) {
      const value = (maxY / ticks) * i;
      const y = yAt(value);
      ctx.beginPath();
      ctx.strokeStyle = theme.grid;
      ctx.lineWidth = 1;
      ctx.moveTo(pad.left, Math.round(y) + 0.5);
      ctx.lineTo(width - pad.right, Math.round(y) + 0.5);
      ctx.stroke();

      ctx.fillStyle = theme.label;
      ctx.fillText(
        formatCurrency(value, currency, { compact: true }),
        pad.left - 8,
        y
      );
    }

    if (trendPoints.length === 0) return;

    // Area gradient fill
    const gradient = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
    gradient.addColorStop(0, 'rgba(79, 70, 229, 0.24)');
    gradient.addColorStop(1, 'rgba(79, 70, 229, 0.0)');

    ctx.beginPath();
    trendPoints.forEach((point, i) => {
      const x = xAt(i);
      const y = yAt(point.cumulative);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.lineTo(xAt(trendPoints.length - 1), pad.top + plotH);
    ctx.lineTo(xAt(0), pad.top + plotH);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    // Line stroke
    ctx.beginPath();
    trendPoints.forEach((point, i) => {
      const x = xAt(i);
      const y = yAt(point.cumulative);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();

    // Sparse X-axis day markers
    ctx.fillStyle = theme.label;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const step = Math.max(1, Math.floor(trendPoints.length / 6));
    trendPoints.forEach((point, i) => {
      if (i === 0 || i === trendPoints.length - 1 || i % step === 0) {
        ctx.fillText(`D${point.day}`, xAt(i), pad.top + plotH + 8);
      }
    });

    // Hover marker & readout
    if (hoverIdx >= 0 && trendPoints[hoverIdx]) {
      const point = trendPoints[hoverIdx];
      const hx = xAt(hoverIdx);
      const hy = yAt(point.cumulative);

      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = theme.line;
      ctx.lineWidth = 1;
      ctx.moveTo(hx, pad.top);
      ctx.lineTo(hx, pad.top + plotH);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(hx, hy, 5, 0, Math.PI * 2);
      ctx.fillStyle = theme.line;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      const label = `Day ${point.day}: ${formatCurrency(point.cumulative, currency, { compact: true })}`;
      ctx.font = '600 11px Inter, -apple-system, sans-serif';
      const boxW = ctx.measureText(label).width + 16;
      const boxX = Math.max(
        pad.left,
        Math.min(width - pad.right - boxW, hx - boxW / 2)
      );
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(boxX, 4, boxW, 22);
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, boxX + 8, 15);
    }
  }

  draw(-1);

  canvas.onmousemove = (event) => {
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    if (x < pad.left || x > width - pad.right) {
      draw(-1);
      return;
    }
    const ratio = (x - pad.left) / plotW;
    const idx = Math.max(
      0,
      Math.min(trendPoints.length - 1, Math.round(ratio * count))
    );
    draw(idx);
  };

  canvas.onmouseleave = () => draw(-1);
}
