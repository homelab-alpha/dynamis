// Inline icons in the SF Symbols style (DYNAMIS_ICONS), the brand mark, and dynamisIcon.

/** Original inline icons: 24 px grid, 1.75 stroke, round caps and joins. */
const DYNAMIS_ICONS = {
  close: '<path d="M7 7l10 10M17 7L7 17"/>',
  flat: '<path d="M5 12h14"/>',
  left: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  right: '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
  down: '<path d="M5.5 9.5 12 16l6.5-6.5"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="3.5"/><path d="M8 3.5v4M16 3.5v4M4 10.5h16"/>',
  check: '<path d="M5 12.5 10 17.5 19 7"/>',
  restore: '<path d="M4.5 12a7.5 7.5 0 1 0 2.3-5.4"/><path d="M4.5 4.5v4.2h4.2"/>',
  grip: '<path d="M9.5 6v.1M9.5 12v.1M9.5 18v.1M14.5 6v.1M14.5 12v.1M14.5 18v.1"/>',
  bars: '<path d="M6 20v-8M12 20V5M18 20v-5"/>',
  lines: '<path d="m3.5 17 6-6.5 4 4 7-8"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15.5 15.5 5 5"/>',
  warn:
    '<path d="M12 4 3 19.5h18z" style="fill:currentColor"/>' +
    '<path d="M12 10v4.5M12 17.2v.1" style="stroke:var(--on,var(--group))"/>',
  no_battery: '<rect x="2.5" y="6" width="17" height="12" rx="3"/><path d="M22 10.5v3M8.5 9.5l5 5M13.5 9.5l-5 5"/>',
};

/** An icon as inline SVG; decorative, so hidden for screen readers. */
function dynamisIcon(name) {
  return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${DYNAMIS_ICONS[name] || ""}</svg>`;
}

/** The brand mark: a battery with one dot, see .github/branding/brand_guide.md. */
const DYNAMIS_MARK =
  `<svg class="mark" viewBox="14 9 72 46" aria-hidden="true"><path class="bl" fill="none" stroke-width="5.5" ` +
  `stroke-linecap="round" stroke-linejoin="round" d="M19 14H71V50H19ZM81 27V37M31 32H41"/>` +
  `<circle class="bd" cx="56" cy="32" r="7.5"/></svg>`;
