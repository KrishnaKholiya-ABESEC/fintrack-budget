/**
 * HiDPI (DPR-aware) Canvas donut chart for category expense breakdown.
 * Renders cleanly offline with zero charting libraries.
 */

import { escapeHtml, formatCurrency, formatPercent } from '../formatters.js';

function getThemeColors() {
  const styles = getComputedStyle(document.documentElement);
  return {
    textPrimary: styles.getPropertyValue('--text-primary').trim() || '#0f172a',
    textMuted: styles.getPropertyValue('--text-muted').trim() || '#64748b',
    surface: styles.getPropertyValue('--bg-surface').trim() || '#ffffff',
    border: styles.getPropertyValue('--border-color').trim() || '#e2e8f0'
  };
}

/**
 * Render the donut chart onto `canvas` and populate `legendContainer`.
 * Supports pointer hover to highlight individual slices and preview their total.
 */
export function renderDonutChart(canvas, legendContainer, breakdown, currency) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const rect = canvas.parentElement.getBoundingClientRect();
  const size = Math.max(160, Math.min(rect.width || 210, rect.height || 210));
  const dpr = window.devicePixelRatio || 1;

  canvas.width = Math.round(size * dpr);
  canvas.height = Math.round(size * dpr);
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const total = breakdown.reduce((sum, item) => sum + item.amount, 0);
  const segments = [];
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.44;
  const innerR = size * 0.29;
  const thickness = outerR - innerR;
  const midR = innerR + thickness / 2;

  function draw(activeIndex = -1) {
    const theme = getThemeColors();
    ctx.clearRect(0, 0, size, size);

    if (total <= 0 || breakdown.length === 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, midR, 0, Math.PI * 2);
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = thickness;
      ctx.stroke();

      ctx.fillStyle = theme.textMuted;
      ctx.font = '600 12px Inter, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('No spend yet', cx, cy);
      return;
    }

    segments.length = 0;
    const gap = breakdown.length > 1 ? 0.025 : 0;
    let angle = -Math.PI / 2;

    breakdown.forEach((item, index) => {
      const slice = (item.amount / total) * Math.PI * 2;
      const start = angle + gap / 2;
      const end = angle + Math.max(slice - gap / 2, gap);
      segments.push({ start: angle, end: angle + slice, item, index });

      const isActive = index === activeIndex;
      ctx.beginPath();
      ctx.arc(cx, cy, isActive ? midR + 3 : midR, start, end);
      ctx.strokeStyle = item.color;
      ctx.lineWidth = isActive ? thickness + 5 : thickness;
      ctx.lineCap = 'butt';
      ctx.globalAlpha = activeIndex === -1 || isActive ? 1 : 0.42;
      ctx.stroke();
      ctx.globalAlpha = 1;

      angle += slice;
    });

    // Center summary readout
    const focused = activeIndex >= 0 ? breakdown[activeIndex] : null;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = theme.textMuted;
    ctx.font = '600 11px Inter, -apple-system, sans-serif';
    ctx.fillText(
      focused ? truncateLabel(focused.label, 14) : 'Total Spent',
      cx,
      cy - 11
    );

    ctx.fillStyle = theme.textPrimary;
    ctx.font = '700 15px Inter, -apple-system, sans-serif';
    ctx.fillText(
      formatCurrency(focused ? focused.amount : total, currency, { compact: true }),
      cx,
      cy + 8
    );

    if (focused) {
      ctx.fillStyle = focused.color;
      ctx.font = '600 11px Inter, -apple-system, sans-serif';
      ctx.fillText(formatPercent(focused.share, 1), cx, cy + 25);
    }
  }

  draw(-1);

  // Interactive hover handler (replaced cleanly on re-render)
  canvas.onmousemove = (event) => {
    if (total <= 0) return;
    const bounds = canvas.getBoundingClientRect();
    const dx = event.clientX - bounds.left - cx;
    const dy = event.clientY - bounds.top - cy;
    const dist = Math.hypot(dx, dy);

    if (dist < innerR - 6 || dist > outerR + 8) {
      draw(-1);
      canvas.style.cursor = 'default';
      return;
    }

    let theta = Math.atan2(dy, dx);
    if (theta < -Math.PI / 2) theta += Math.PI * 2;
    const match = segments.find((seg) => theta >= seg.start && theta <= seg.end);
    canvas.style.cursor = match ? 'pointer' : 'default';
    draw(match ? match.index : -1);
  };

  canvas.onmouseleave = () => {
    draw(-1);
    canvas.style.cursor = 'default';
  };

  if (legendContainer) {
    if (breakdown.length === 0) {
      legendContainer.innerHTML =
        '<p class="field-help">Add expenses in this month to see category distribution.</p>';
      return;
    }

    const visible = breakdown.slice(0, 6);
    legendContainer.innerHTML = visible
      .map(
        (item) => `
        <div class="donut-legend-row">
          <span class="donut-swatch" style="background:${escapeHtml(item.color)}"></span>
          <span class="donut-label" title="${escapeHtml(item.label)}">${escapeHtml(item.label)} (${formatPercent(item.share, 0)})</span>
          <span class="donut-amount">${escapeHtml(formatCurrency(item.amount, currency, { compact: true }))}</span>
        </div>
      `
      )
      .join('');
  }
}

function truncateLabel(text, max) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}
