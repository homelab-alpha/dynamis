// CSS of the visual editor (DYNAMIS_EDITOR_CSS).

const DYNAMIS_EDITOR_CSS = `${DYNAMIS_CSS_HOME}${DYNAMIS_CSS_CTL}
:host{display:block}
*,*::before,*::after{box-sizing:border-box}
.ed{--ease:cubic-bezier(.22,1,.36,1);--t-foot:.875rem;--t-sub:.9375rem;container-type:inline-size;padding:4px 0 8px;
  color:var(--label);font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,"Segoe UI",Roboto,sans-serif;
  font-size:var(--t-sub);line-height:1.35;-webkit-text-size-adjust:100%}
.ed button{-webkit-tap-highlight-color:transparent}
header{display:flex;align-items:center;gap:12px;margin-bottom:14px}
h2{flex:1;margin:0;font-size:1.25rem;font-weight:600}h2[tabindex]:focus-visible{outline:none}
.back{display:flex;align-items:center;justify-content:center;width:44px;height:44px;padding:0;border:0;
  border-radius:12px;
  background:var(--fill);color:var(--label);cursor:pointer}
.back:dir(rtl) .ic,.link:dir(rtl)>.ic:last-child{transform:scaleX(-1)}
.find{display:flex;align-items:center;gap:8px;min-height:44px;margin-bottom:14px;padding:0 12px;border-radius:12px;
  background:var(--fill);color:var(--label2)}
.find input{flex:1;min-width:0;height:44px;padding:0;border:0;background:none;color:var(--label);font:inherit;
  font-size:1rem;outline:none}
.find input::placeholder{color:var(--label2);opacity:1}.find:focus-within{box-shadow:inset 0 0 0 2px var(--accent)}
.group{margin-bottom:18px}.group h3{margin:0 4px 7px;font-size:var(--t-sub);font-weight:600}
.list h4{margin:0;padding:14px 0 2px;font-size:var(--t-sub);font-weight:600;color:var(--label2)}
.list{padding:0 14px;border-radius:16px;background:var(--group)}.list.list>*+*{border-top:1px solid var(--sep)}
.none{margin:8px 4px 20px;color:var(--label2)}
.link{display:flex;align-items:center;gap:13px;width:100%;min-height:62px;padding:9px 0;border:0;background:none;
  color:inherit;
  font:inherit;font-size:1rem;font-weight:600;text-align:start;cursor:pointer}
.link>.ic{width:24px;height:24px;color:var(--label2)}.link>.ic:last-child{width:18px;height:18px}
.link>span{flex:1;min-width:0}
.link small{display:block;font-size:.8125rem;font-weight:400;color:var(--label2)}
.link em{flex:none;padding:3px 9px;border-radius:9px;background:var(--fill);font-size:.8125rem;font-weight:500;
  font-style:normal}
.er{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px;padding:9px 0}
.er.wide{flex-direction:column;align-items:stretch;gap:8px;padding:10px 0 12px}.er.child{margin-inline-start:14px}
.lb{flex:1;display:flex;flex-direction:column;gap:2px;min-width:0}
.lb .t{display:flex;justify-content:space-between;gap:12px;line-height:1.3}.lb b{font-weight:600;white-space:nowrap}
.lb .d{font-size:.8125rem;line-height:1.35;color:var(--label2)}.lb .d:empty{display:none}.er.bad .d{color:var(--orange)}
.er :is(input[type="text"],select){width:100%;min-height:44px;padding:0 12px;
  border:1px solid color-mix(in srgb,var(--label2) 45%,transparent);border-radius:12px;
  background:none;color:var(--label);font:inherit;font-size:1rem}
.er input[aria-invalid="true"]{border:2px solid var(--orange)}
.er :is(input,select):focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.nf{flex:none;display:flex;align-items:center;gap:6px}
.er .nf input{width:88px;text-align:end;font-variant-numeric:tabular-nums}
.nf .u{width:1.5em;color:var(--label2)}
.sl{position:relative}.er .sl select{appearance:none;-webkit-appearance:none;padding-inline-end:34px;text-align:start;
  text-overflow:ellipsis;cursor:pointer}
.sl .ic{position:absolute;inset-inline-end:11px;top:50%;width:16px;height:16px;margin-top:-8px;color:var(--label2);
  pointer-events:none}
.ents{display:grid;gap:14px}.ent{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:6px}
.ent>:nth-child(n+3){grid-column:1}
.off{flex:none;display:flex;align-items:center;justify-content:center;width:44px;height:44px;margin-inline-end:-8px;
  padding:0;border:0;
  border-radius:10px;background:none;color:var(--label2);cursor:pointer}.off .ic{width:18px;height:18px}
.gone{margin:8px 0 0;color:var(--orange);font-size:var(--t-foot);line-height:1.35}
.er input[type="range"]{width:100%;height:36px;margin:0;accent-color:var(--accent);cursor:pointer}
.ed .seg{width:100%;padding:3px;border-radius:12px}
.ed .seg .th{inset-block:3px;inset-inline-start:3px;width:calc((100% - 6px) / var(--n));border-radius:9px}
.ed .seg button{min-width:0;min-height:38px;padding:0 4px;font-size:var(--t-foot);line-height:1.2;white-space:normal}
.seg.free{grid-auto-columns:auto}.seg.free .th{display:none}
.ed .seg.free button{padding:0 8px}.seg.free button[aria-checked="true"]{background:var(--thumb);
  box-shadow:0 1px 3px rgba(0,0,0,.22)}
.pics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.pics.two.two{grid-template-columns:repeat(2,minmax(0,1fr))}
.pics button{display:flex;flex-direction:column;gap:6px;padding:0;border:0;border-radius:12px;background:none;
  color:var(--label);
  font:inherit;font-size:.8125rem;line-height:1.25;text-align:center;cursor:pointer}
.pics .scene{display:block;width:100%;height:auto;border:2px solid transparent;border-radius:12px;
  background:radial-gradient(120% 100% at 50% 40%,var(--w-pool),var(--w-rim))}
.pics button>span{padding:0 2px 4px;hyphens:auto;overflow-wrap:anywhere}
.pics button[aria-checked="true"]{font-weight:600}.pics button[aria-checked="true"] .scene{border-color:var(--accent)}
.all{display:flex;gap:18px}.all button{min-height:44px;padding:0;border:0;background:none;color:var(--accent);
  font:inherit;font-weight:600;cursor:pointer}
.big{width:100%;min-height:44px;padding:0 16px;border:0;border-radius:12px;background:var(--fill);color:var(--label);
  font:inherit;font-size:var(--t-foot);font-weight:600;cursor:pointer}
.foot{padding:4px 16px 0;text-align:center;font-size:.75rem;color:var(--label2)}
@container (max-width:340px){.ed .seg button{padding:0 1px;font-size:.75rem}}
@container (min-width:560px){.pics{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media (pointer:coarse){.ed .seg button{min-height:44px}}
@media (prefers-contrast:more){.list.list>*+*{border-top-color:var(--label2)}
  .list{box-shadow:inset 0 0 0 1px var(--label2)}}
@media (forced-colors:active){.seg.free button[aria-checked="true"],.pics button[aria-checked="true"]{
  outline:2px solid Highlight}
  .list,.back,.big,.find{border:1px solid CanvasText}}
`;
