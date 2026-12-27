// Styles of the controls that the card and its editor share (DYNAMIS_CSS_CTL).

/** Shared control styles (segmented control, switch, stepper); used by the card and its editor. */
const DYNAMIS_CSS_CTL = `
.seg{position:relative;display:inline-grid;grid-auto-flow:column;grid-auto-columns:1fr;padding:2px;border-radius:10px;
  background:var(--fill)}
.seg .th{position:absolute;inset-block:2px;inset-inline-start:2px;width:calc((100% - 4px) / var(--n,1));
  border-radius:8px;background:var(--thumb);box-shadow:0 1px 3px rgba(0,0,0,.22),0 0 0 .5px rgba(0,0,0,.06);
  transform:translateX(calc(var(--i,0) * 100%));transition:transform .3s var(--ease,cubic-bezier(.22,1,.36,1))}
.seg.none .th{opacity:0}
.seg:dir(rtl) .th{transform:translateX(calc(var(--i,0) * -100%))}
.seg button{position:relative;z-index:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;
  min-width:44px;min-height:32px;padding:0 12px;border:0;border-radius:8px;background:transparent;
  color:var(--label2);font:inherit;font-size:var(--t-foot,13px);font-weight:500;white-space:nowrap;cursor:pointer;
  transition:color .2s,opacity .1s;-webkit-tap-highlight-color:transparent}
.seg button[aria-checked="true"]{color:var(--label);font-weight:600}
.seg button[aria-disabled="true"]{opacity:.4;cursor:default}
.seg button:active:not([aria-disabled="true"]){opacity:.6}
.seg .ic{width:18px;height:18px}
.sw{position:relative;display:inline-flex;align-items:center;gap:10px;min-height:44px;padding:0;border:0;
  background:transparent;color:var(--label);font:inherit;font-size:var(--t-sub,15px);cursor:pointer;
  -webkit-tap-highlight-color:transparent}
.sw .swl{color:var(--label2)}
.sw .track{position:relative;flex:none;width:51px;height:31px;border-radius:16px;background:var(--fill2);
  transition:background-color .25s}
.sw .k{position:absolute;top:2px;inset-inline-start:2px;width:27px;height:27px;border-radius:50%;background:#fff;
  box-shadow:0 3px 8px rgba(0,0,0,.15),0 1px 1px rgba(0,0,0,.16),0 3px 1px rgba(0,0,0,.1);
  transition:transform .25s var(--ease,cubic-bezier(.22,1,.36,1)),width .2s}
.sw[aria-checked="true"] .track{background:#34c759}
.sw[aria-checked="true"] .k{transform:translateX(20px)}
.sw:dir(rtl)[aria-checked="true"] .k{transform:translateX(-20px)}
.sw:active .k{width:33px}
.sw .mark{position:absolute;top:50%;width:2px;height:10px;margin-top:-5px;border-radius:1px;background:#fff;
  inset-inline-start:13px;opacity:0;transition:opacity .25s}
.sw[aria-checked="true"] .mark{opacity:1}
.step{display:inline-flex;align-items:center;padding:2px;border-radius:999px;background:var(--fill)}
.step .stv{min-width:32px;text-align:center;color:var(--label);font-size:var(--t-sub,15px);font-weight:600;
  font-variant-numeric:tabular-nums}
.step button{position:relative;display:inline-flex;align-items:center;justify-content:center;width:40px;
  min-height:32px;padding:0;border:0;border-radius:999px;background:transparent;color:var(--label);cursor:pointer;
  transition:background-color .15s,opacity .15s}
.step button:active:not(:disabled){background:var(--fill2)}
.step button:disabled{opacity:.3;cursor:default}
.step .ic{width:18px;height:18px}
.ic{width:1.25em;height:1.25em;flex:none;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;
  stroke-linejoin:round}
button:focus-visible,[tabindex]:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--accent);
  outline-offset:2px}
@media (pointer:coarse){.seg button,.step button{min-height:44px}}
@media (hover:hover) and (pointer:fine){.seg button:hover:not([aria-checked="true"]):not([aria-disabled="true"])
  {color:var(--label)}.step button:hover:not(:disabled){background:var(--fill2)}}
@media (forced-colors:active){.seg .th{background:Canvas;border:2px solid Highlight;box-shadow:none}
  .seg button[aria-checked="true"]{color:ButtonText}.sw .track{border:1px solid ButtonText}
  .sw[aria-checked="true"] .track{background:Highlight}.sw .k{background:ButtonText}
  button:focus-visible,[tabindex]:focus-visible{outline-color:Highlight}}
@media (prefers-contrast:more){.seg,.step{box-shadow:inset 0 0 0 1px var(--label2)}
  .seg .th{box-shadow:0 0 0 1.5px var(--label)}}
`;
