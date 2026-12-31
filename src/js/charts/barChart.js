/**
 * HiDPI Canvas grouped bar chart comparing monthly income vs. expenses.
 * Includes gridlines, rounded bar tops, and interactive column hover tooltips.
 */

import { formatCurrency } from '../formatters.js';

function getThemeColors() {
  const styles = getComputedStyle(document.documentElement);
  return {
    income: styles.getPropertyValue('--color-income').trim() || '#059669',
    expense: styles.getPropertyValue('--color-expense').trim() || '#e11d48',
    grid: styles.getPropertyValue('--chart-grid').trim() || '#e2e8f0',
    label: styles.getPropertyValue('--chart-label').trim() || '#64748b',
    surface: styles.getPropertyValue('--bg-surface').trim() || '#ffffff',
    text: styles.getPropertyValue('--text-primary').trim() || '#0f172a'
  };
}

function drawRoundedTopBar(ctx, x, y, width, height, radius) {
  if (height <= 0) return;
  const r = Math.min(radius, width / 2, height);
  ctx.beginPath();
  ctx.moveTo(x, y + height);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height);
  ctx.closePath();
  ctx.fill();
}

export function renderCashflowBarChart(canvas, series, currency) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const rect = canvas.parentElement.getBoundingClientRect();
  const width = Math.max(280, Math.round(rect.width || 560));
  const height = Math.max(200, Math.round(rect.height || 260));
  const dpr = window.devicePixelRatio || 1;

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const pad = { top: 20, right: 16, bottom: 34, left: 58 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxVal = Math.max(
    1,
    ...series.flatMap((d) => [d.income || 0, d.expense || 0])
  );
  const niceMax = niceCeiling(maxVal);
  const ticks = 4;
  const groupW = plotW / Math.max(1, series.length);
  const barW = Math.min(24, Math.max(8, (groupW * 0.62) / 2));
  const barGap = Math.max(3, barW * 0.25);

  function draw(hoverIdx = -1) {
    const theme = getThemeColors();
    ctx.clearRect(0, 0, width, height);

    // Horizontal gridlines & Y-axis labels
    ctx.font = '500 11px Inter, -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let i = 0; i <= ticks; i += 1) {
      const value = (niceMax / ticks) * i;
      const y = pad.top + plotH - (value / niceMax) * plotH;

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

    // Bars & X-axis labels
    series.forEach((point, i) => {
      const centerX = pad.left + groupW * i + groupW / 2;

      if (i === hoverIdx) {
        ctx.fillStyle = 'rgba(99, 102, 241, 0.08)';
        ctx.fillRect(
          pad.left + groupW * i + 2,
          pad.top,
          groupW - 4,
          plotH
        );
      }

      const incomeH = (point.income / niceMax) * plotH;
      const expenseH = (point.expense / niceMax) * plotH;
      const totalPairW = barW * 2 + barGap;
      const startX = centerX - totalPairW / 2;

      ctx.fillStyle = theme.income;
      drawRoundedTopBar(ctx, startX, pad.top + plotH - incomeH, barW, incomeH, 4);

      ctx.fillStyle = theme.expense;
      drawRoundedTopBar(
        ctx,
        startX + barW + barGap,
        pad.top + plotH - expenseH,
        barW,
        expenseH,
        4
      );

      ctx.fillStyle = i === hoverIdx ? theme.text : theme.label;
      ctx.font = i === hoverIdx
        ? '700 11px Inter, -apple-system, sans-serif'
        : '500 11px Inter, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(point.label, centerX, pad.top + plotH + 10);
    });

    // Tooltip card on hover
    if (hoverIdx >= 0 && series[hoverIdx]) {
      const d = series[hoverIdx];
      const text1 = `${d.label}  |  In: ${formatCurrency(d.income, currency, { compact: true })}`;
      const text2 = `Out: ${formatCurrency(d.expense, currency, { compact: true })}  |  Net: ${formatCurrency(d.net, currency, { compact: true, showSign: true })}`;
      ctx.font = '600 11px Inter, -apple-system, sans-serif';
      const boxW = Math.max(ctx.measureText(text1).width, ctx.measureText(text2).width) + 20;
      const boxH = 42;
      const rawX = pad.left + groupW * hoverIdx + groupW / 2 - boxW / 2;
      const boxX = Math.max(pad.left, Math.min(width - pad.right - boxW, rawX));
      const boxY = 6;

      ctx.fillStyle = '#0f172a';
      roundRect(ctx, boxX, boxY, boxW, boxH, 7);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(text1, boxX + 10, boxY + 8);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(text2, boxX + 10, boxY + 23);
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
    const idx = Math.min(
      series.length - 1,
      Math.max(0, Math.floor((x - pad.left) / groupW))
    );
    draw(idx);
  };

  canvas.onmouseleave = () => draw(-1);
}

function niceCeiling(value) {
  if (value <= 10) return 10;
  const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
  const normalized = value / magnitude;
  if (normalized <= 1.2) return 1.2 * magnitude;
  if (normalized <= 2) return 2 * magnitude;
  if (normalized <= 5) return 5 * magnitude;
  return 10 * magnitude;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
