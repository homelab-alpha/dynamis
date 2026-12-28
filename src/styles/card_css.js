// CSS of the card (DYNAMIS_CSS).

const DYNAMIS_CSS = `
:host{display:block;container-type:inline-size}
*,*::before,*::after{box-sizing:border-box}
ha-card{display:block;background:var(--surface);color:var(--label);border:0;border-radius:22px;
  --ha-card-border-radius:22px;box-shadow:0 1px 2px rgba(0,0,0,.05),0 6px 20px rgba(0,0,0,.07);overflow:hidden;overflow:clip}
.dynamis{--font:-apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,"Segoe UI",Roboto,sans-serif;--pad:16px;
  --s:1;--gap:16px;--ease:cubic-bezier(.22,1,.36,1);--hair:1px;--r-card:14px;
  --t-large:calc(2.125rem * var(--s));--t-t1:calc(1.75rem * var(--s));--t-t2:calc(1.375rem * var(--s));
  --t-t3:calc(1.25rem * var(--s));--t-head:calc(1.0625rem * var(--s));--t-sub:calc(.9375rem * var(--s));
  --t-foot:calc(.8125rem * var(--s));--t-c1:calc(.75rem * var(--s));
  display:flex;flex-direction:column;gap:var(--gap);padding:var(--pad);font-family:var(--font);
  font-size:var(--t-head);line-height:1.3;font-variant-numeric:tabular-nums;background:var(--surface);
  color:var(--label);-webkit-text-size-adjust:100%;transform:translate(var(--sx,0px),var(--sy,0px));
  transition:transform 1.2s ease}
@media (min-resolution:2dppx){.dynamis{--hair:.5px}}
.dynamis[data-mode="regular"]{--pad:20px}
.dynamis[data-mode="large"]{--s:1.25;--pad:28px;--gap:24px}
.dynamis[data-mode="kiosk"]{--s:1.5;--pad:32px;--gap:28px}

/* Large and kiosk: the summary and the tiles stand next to the diagram. */
.dynamis[data-side="true"]{display:grid;gap:var(--gap) 32px;grid-template-columns:minmax(0,5fr) minmax(0,13fr);
  grid-template-rows:auto auto auto 1fr auto;
  grid-template-areas:"head head" "sum ctl" "sum main" "stats main" "foot foot"}
.dynamis[data-side="true"]:has(>.ctl:empty){grid-template-rows:auto auto 1fr auto;
  grid-template-areas:"head head" "sum main" "stats main" "foot foot"}
[data-side="true"]>.head{grid-area:head}[data-side="true"]>.sum{grid-area:sum}[data-side="true"]>.ctl{grid-area:ctl}
[data-side="true"]>.main{grid-area:main;display:grid}[data-side="true"]>.stats{grid-area:stats;display:grid}
[data-side="true"]>.foot{grid-area:foot}

/* Large and kiosk, the traces: the summary is one row next to the title, and the charts have the full width. */
.dynamis[data-band="true"]{display:grid;gap:var(--gap) 32px;grid-template-columns:auto minmax(0,1fr)}
[data-band="true"]>.r{grid-column:1/-1}
[data-band="true"]>.head{grid-column:1}[data-band="true"]>.head:not(:empty)+.sum{grid-column:2}
[data-band="true"]>.sum:not(:empty){display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;
  gap:4px calc(16px * var(--s))}
[data-band="true"]>.sum .cap{display:none}
[data-band="true"]>.sum .price,[data-band="true"]>.sum .chips{margin:0}
[data-band="true"]>.sum .big{font-size:calc(2.75rem * var(--s))}
.r:empty{display:none}
.t-green{--c:var(--green)}.t-solar{--c:var(--solar)}.t-grid{--c:var(--grid)}.t-home{--c:var(--home)}
.t-mute{--c:var(--label3)}
.ttl{display:flex;align-items:center;gap:12px;min-width:0}
.logo{flex:none;display:inline-flex;align-items:center;justify-content:center;width:calc(48px * var(--s));
  height:calc(48px * var(--s));padding:calc(7px * var(--s));border-radius:calc(11px * var(--s));background:var(--fill)}
.logo .mark{width:100%;height:auto;display:block}
.logo .bl{stroke:var(--label)}.logo .bd{fill:#34c759}
[data-scheme=dark] .logo .bd{fill:#30d158}
.tt{min-width:0}
.tt-t{font-size:var(--t-t3);font-weight:600;letter-spacing:-.01em;line-height:1.2;overflow-wrap:anywhere}
.tt-s{margin-top:2px;font-size:var(--t-sub);line-height:1.3;color:var(--label2)}
.cap{font-size:var(--t-sub);color:var(--label2)}
.price{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 10px;margin-top:2px}
.big{font-size:var(--t-large);font-weight:600;line-height:1.05;letter-spacing:-.02em}
[data-mode="large"] .big{font-size:clamp(3.5rem,7cqi,6rem)}
[data-mode="kiosk"] .big{font-size:clamp(4.5rem,9cqi,8rem)}
.unit{font-size:var(--t-foot);color:var(--label2)}
.chips{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-top:10px}
.badge{display:inline-flex;align-items:center;gap:4px;min-height:calc(28px * var(--s));
  padding:0 calc(10px * var(--s));border-radius:calc(14px * var(--s));
  font-size:var(--t-foot);font-weight:600;color:var(--c);background:var(--fill);
  background:color-mix(in srgb,var(--c) 12%,transparent)}
.badge .ic{width:calc(16px * var(--s));height:calc(16px * var(--s))}
.b-charging{--c:var(--green)}.b-discharging{--c:var(--home)}.b-standby{--c:var(--label2)}.b-warn{--c:var(--orange)}
.ctl{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 12px}
.tools{display:flex;flex-wrap:wrap;align-items:center;gap:10px 12px;margin-inline-start:auto}
.tools:empty{display:none}
.flt{display:flex;align-items:center;gap:8px;min-height:36px;padding:0 12px;border-radius:10px;background:var(--fill);
  color:var(--label2)}
.flt .ic{width:18px;height:18px}
.flt input{flex:1;min-width:0;width:210px;padding:6px 0;border:0;background:none;color:var(--label);font:inherit;
  font-size:var(--t-sub);outline:none;appearance:none;-webkit-appearance:none}
.flt input::placeholder{color:var(--label2);opacity:1}
.flt:focus-within{box-shadow:inset 0 0 0 2px var(--accent)}
[data-mode="compact"] .ctl,[data-mode="compact"] .tools{flex-direction:column;align-items:stretch;width:100%}
[data-mode="compact"] .tools{flex-direction:column-reverse}

/* Tiles and parts of the diagrams are buttons that open the history of a sensor. */
.stat,.node{display:flex;flex-direction:column;justify-content:space-between;min-width:0;min-height:44px;margin:0;
  border:0;border-radius:var(--r-card);background:var(--group);color:var(--label);font:inherit;text-align:start;
  cursor:pointer;-webkit-tap-highlight-color:transparent;transition:background-color .15s}
.stat{gap:10px;padding:calc(14px * var(--s)) calc(16px * var(--s))}
.stat>span{display:block}
.stat .sl{display:flex;align-items:center;gap:6px;font-size:var(--t-foot);font-weight:600;color:var(--label2)}
.sic{display:inline-flex;flex:none;color:var(--c)}
.sic .ic{width:calc(18px * var(--s));height:calc(18px * var(--s))}
.sv{display:block;font-size:var(--t-t1);font-weight:600;line-height:1.15;letter-spacing:-.01em;overflow-wrap:anywhere}
.su{margin-inline-start:4px;font-size:var(--t-foot);font-weight:400;letter-spacing:0;color:var(--label2)}
.sx{display:block;margin-top:2px;font-size:var(--t-c1);line-height:1.35;color:var(--label2)}
.sgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.dynamis:not([data-mode="compact"]) .sgrid.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
.dynamis:not([data-mode="compact"]) .sgrid.n6{grid-template-columns:repeat(3,minmax(0,1fr))}
.dynamis[data-flow="wide"]:not([data-mode="compact"]) .sgrid.n6{grid-template-columns:repeat(6,minmax(0,1fr))}
.sgrid.n6 .sv{font-size:var(--t-t2)}
[data-flow="wide"] .sgrid.n6 .stat{padding:14px}
.dynamis[data-side="true"]>.stats>.sgrid.sgrid.sgrid{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:1fr}
.bar{display:block;flex:1;height:calc(12px * var(--s));border-radius:calc(6px * var(--s));overflow:hidden;background:var(--fill2)}
.bar>span{display:block;height:100%;background:var(--green);transition:width .4s var(--ease)}
.bat .bar{flex:none;width:100%;height:calc(28px * var(--s));border-radius:8px}
[data-side="true"] .std .sv{font-size:calc(2.125rem * var(--s))}
[data-side="true"] .std .bat .sv{font-size:calc(2.75rem * var(--s))}
[data-side="true"] .bat .bar{height:calc(48px * var(--s));border-radius:calc(10px * var(--s))}
.kvs{display:grid!important;gap:4px}
.kv{display:flex;justify-content:space-between;gap:8px;font-size:var(--t-foot);color:var(--label2)}
.kv b{font-weight:600;color:var(--label)}

/* Diagrams: a line fills the cell between two parts. */
.nl{display:flex;align-items:stretch;min-width:0;flex:1}
.nl>.stat,.nl>.node{flex:1}
.lk{--h:3px;position:relative;display:flex;align-items:center;justify-content:center;flex:none;color:var(--c)}
.ll{color:var(--label);font-size:var(--t-foot);font-weight:600;line-height:1.2;white-space:nowrap}
.ln{position:absolute;display:block}
[data-flow="wide"] .ln{inset-inline:2px;top:50%;height:var(--h);margin-top:calc(var(--h) / -2);background:var(--c);
  border-radius:2px}
[data-flow="wide"] .ln::after{content:"";position:absolute;top:50%;width:0;height:0;margin-top:-6px;
  border:6px solid transparent}
[data-flow="wide"] [data-d="r"] .ln{right:8px}[data-flow="wide"] [data-d="l"] .ln{left:8px}
[data-flow="wide"] [data-d="r"] .ln::after{right:-6px;border-left:9px solid var(--c);border-right:0}
[data-flow="wide"] [data-d="l"] .ln::after{left:-6px;border-right:9px solid var(--c);border-left:0}
[data-flow="wide"] [data-d=""] .ln{height:0;background:none;border-top:2px dashed var(--label3);border-radius:0}
[data-flow="wide"] [data-d=""] .ln::after{content:none}
[data-flow="wide"] .ll{position:absolute;bottom:calc(50% + 8px)}
.std,.sch{direction:ltr;display:grid;align-items:stretch}
.std{grid-template-columns:minmax(0,1.05fr) minmax(0,1fr) minmax(0,1.05fr)}
.std .lk{width:max(48px,30%)}
.std .side{display:flex;flex-direction:column;justify-content:center;gap:12px}
.std .side:not(.two) .nl{flex:none}
.sch{grid-template-columns:minmax(0,1fr) 6px minmax(0,1.62fr) 6px minmax(0,1fr);padding-top:calc(22px * var(--s))}
.sch .side,.sch .mid{display:flex;flex-direction:column;gap:16px;min-width:0}
.sch .side .lk{width:min(30%,calc(84px * var(--s)))}.sch .mid .lk{width:min(19%,calc(84px * var(--s)))}
[data-side="true"] .sch .side .lk{width:min(24%,calc(84px * var(--s)))}
.sch .mid .nl:first-child{flex:none}
.void{visibility:hidden}
.bus{position:relative;border-radius:3px;background:var(--label2)}
.bn{position:absolute;bottom:calc(100% + 4px);left:50%;transform:translateX(-50%);font-size:var(--t-c1);
  color:var(--label2);white-space:nowrap}
.node{gap:calc(8px * var(--s));padding:calc(12px * var(--s)) calc(14px * var(--s))}
.nh{display:flex;align-items:center;gap:6px;font-size:var(--t-foot);font-weight:600;color:var(--label2)}
.nn{flex:1;min-width:0;overflow-wrap:anywhere}
.nh b{font-size:var(--t-head);font-weight:600;color:var(--label);white-space:nowrap}
.node.off .nh b{color:var(--label2)}
.nr{display:flex;flex-direction:column;gap:4px}
.rw{display:flex;justify-content:space-between;gap:8px;font-size:var(--t-c1);line-height:1.35;color:var(--label2)}
.rw>span:last-child:not(:first-child){text-align:end;white-space:nowrap}
.pk{display:grid;grid-template-columns:3.4em minmax(0,1fr) 2.9em;align-items:center;gap:4px 8px;margin-bottom:4px;
  font-size:var(--t-foot)}
.pk b{font-weight:600;text-align:end;white-space:nowrap}
.pk .pd{grid-column:2 / -1}
.hr{border-top:var(--hair) solid var(--sep);margin:2px 0 4px}
.col{display:flex;flex-direction:column;min-width:0}
.gap{gap:12px}
.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
[data-flow="tall"] .lk{height:40px;gap:14px}
[data-flow="tall"] .ln{position:relative;order:-1;width:3px;height:22px;border-radius:2px;background:var(--c)}
[data-flow="tall"] .ln::after{content:"";position:absolute;left:50%;width:10px;height:10px;margin-left:-5px;
  border:solid var(--c);border-width:0 3px 3px 0;border-radius:1px}
[data-flow="tall"] [data-d="d"] .ln::after{bottom:1px;transform:rotate(45deg)}
[data-flow="tall"] [data-d="u"] .ln::after{top:1px;transform:rotate(225deg)}
[data-flow="tall"] [data-d=""] .ln{width:0;background:none;border-left:2px dashed var(--label3);border-radius:0}
[data-flow="tall"] [data-d=""] .ln::after{content:none}
[data-d=""] .ll{color:var(--label2);font-weight:400}

/* Data view */
.tables{display:grid;grid-template-columns:minmax(0,1fr);gap:20px;align-items:start}
[data-flow="wide"] .tables:not(.one){grid-template-columns:repeat(2,minmax(0,1fr))}
.tables>div{display:grid;gap:20px;min-width:0}
/* One column: the two halves become one list, in the order of importance. */
[data-flow="tall"] .tables>div{display:contents}
.o-t_packs{order:1}.o-t_mppt{order:2}.o-t_battery{order:3}.o-t_energy{order:4}.o-t_grid{order:5}.o-t_limits{order:6}
.o-t_bypass{order:7}.o-t_system{order:8}.o-t_calculated{order:9}
.tbl{min-width:0}
.tbl header{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:0 4px 8px}
.tbl .tt{margin:0;font-size:var(--t-sub);font-weight:600;line-height:1.3}
.tbl .ts{font-size:var(--t-c1);color:var(--label2)}
.tw{overflow-x:auto;border-radius:var(--r-card);background:var(--group)}
.tbl table{width:100%;border-collapse:separate;border-spacing:0;font-size:var(--t-foot);line-height:1.35}
.tbl th,.tbl td{padding:0 6px;text-align:end;border-top:var(--hair) solid var(--sep);font-weight:500}
.tbl thead th,.tbl thead td{padding-block:8px;border-top:0;color:var(--label2);font-size:var(--t-c1);white-space:nowrap}
.tbl tbody th{padding-block:7px;text-align:start;color:var(--label2);min-width:7.5em}
.tbl tr>:first-child{padding-inline-start:14px}.tbl tr>:last-child{padding-inline-end:14px}
.tbl .dim{color:var(--label2);white-space:nowrap}
.vb{min-height:32px;margin:0;padding:0;border:0;background:none;color:var(--label);font:inherit;font-weight:600;
  text-align:end;-webkit-tap-highlight-color:transparent}
button.vb{cursor:pointer}span.vb{display:inline-flex;align-items:center;justify-content:flex-end}
.vb.odd{color:var(--orange)}
.tbl.packs .vb,.o-t_calculated .vb,.tbl.mppt td:not(:last-child) .vb,.tbl.mppt tbody th{white-space:nowrap}
.tbl.mppt tbody th{min-width:0}
[data-mode="compact"] .tbl.mppt th,[data-mode="compact"] .tbl.mppt td{padding-inline-end:4px;padding-inline-start:4px}
[data-mode="compact"] .tbl.mppt tr>:first-child{padding-inline-start:14px}
[data-mode="compact"] .tbl.mppt tr>:last-child{padding-inline-end:14px}

/* Traces: the date, the period, and the charts */
.when{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 12px;width:100%}
.dwrap{position:relative;display:inline-flex;align-items:center;gap:8px}
.dstep{display:inline-flex;align-items:center;padding:2px;border-radius:10px;background:var(--fill)}
.dstep button{border:0;border-radius:8px;background:none;color:var(--label);font:inherit;cursor:pointer;
  -webkit-tap-highlight-color:transparent}
.dstep .nav{display:inline-flex;align-items:center;justify-content:center;width:44px;height:32px}
.dstep .dlabel{min-width:96px;height:32px;padding:0 8px;font-size:var(--t-foot);font-weight:600;white-space:nowrap}
.dstep button:disabled{opacity:.3;cursor:default}
.dstep button:active:not(:disabled),.cbtn:active{background:var(--fill2)}
.cbtn{flex:none;display:flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;border:0;
  border-radius:10px;background:var(--fill);color:var(--label);cursor:pointer;-webkit-tap-highlight-color:transparent}
.dstep .ic,.cbtn .ic{width:18px;height:18px}
.cal{display:contents}
.pop{position:absolute;z-index:5;top:calc(100% + 8px);inset-inline-start:0;width:min(560px,calc(100vw - 32px));
  max-height:min(72vh,560px);overflow:auto;padding:12px;border-radius:16px;background:var(--surface);
  box-shadow:0 0 0 var(--hair) var(--sep),0 12px 32px rgba(0,0,0,.35)}
.pbody{display:grid;grid-template-columns:176px minmax(0,1fr);gap:12px;align-items:start}
.prng{padding:3px 8px 3px 3px;border-inline-end:var(--hair) solid var(--sep)}
.rg+.rg{margin-top:8px;padding-top:8px;border-top:var(--hair) solid var(--sep)}
.rb{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:36px;padding:0 10px;
  border:0;border-radius:8px;background:none;color:var(--label);font:inherit;font-size:var(--t-sub);text-align:start;
  cursor:pointer}
.rb .ic{width:18px;height:18px}
.rb[aria-pressed="true"]{color:var(--accent);font-weight:600}
.rq .sh{padding:2px 10px 6px;font-size:var(--t-c1);color:var(--label2)}
.qs{display:grid;grid-template-columns:repeat(var(--n,4),minmax(0,1fr));padding:2px;margin:0 2px;border-radius:9px;
  background:var(--fill)}
.qb{min-height:32px;border:0;border-radius:7px;background:none;color:var(--label2);font:inherit;font-size:var(--t-foot);
  font-weight:500;cursor:pointer}
.qb[aria-pressed="true"]{background:var(--thumb);color:var(--label);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.22)}
@container (max-width:620px){
  .pop{width:min(344px,calc(100vw - 32px))}
  .pbody{grid-template-columns:minmax(0,1fr)}
  .prng{display:flex;gap:6px;padding:3px 3px 10px;border-inline-end:0;border-bottom:var(--hair) solid var(--sep);
    overflow-x:auto;scrollbar-width:none}
  .rg{display:contents}
  .rb{flex:none;width:auto;padding:0 14px;border-radius:999px;background:var(--fill);font-size:var(--t-foot);
    white-space:nowrap}
  .rb .ic,.rq .sh{display:none}
  .qs{display:contents}
  .qb{flex:none;min-height:36px;padding:0 14px;border-radius:999px;background:var(--fill);color:var(--label);
    white-space:nowrap}
  .rb[aria-pressed="true"],.qb[aria-pressed="true"]{background:color-mix(in srgb,var(--accent) 12%,transparent);
    color:var(--accent);box-shadow:none}
}
.ph{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}
.ph button{display:flex;align-items:center;justify-content:center;width:44px;height:44px;border:0;border-radius:10px;
  background:none;color:var(--label);cursor:pointer}
.ph .pt{display:inline-flex;gap:4px;width:auto;padding:0 10px;font:inherit;font-size:var(--t-sub);font-weight:600}
.ph .ic{width:18px;height:18px}
.pg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}
.pg.days{grid-template-columns:repeat(7,minmax(0,1fr))}
.pg .wd{padding:4px 0;text-align:center;font-size:var(--t-c1);color:var(--label2)}
.pg button{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;
  min-height:44px;padding:0;border:0;border-radius:10px;overflow:hidden;background:var(--group);color:var(--label);
  font:inherit;font-size:var(--t-foot);cursor:pointer}
.pg:not(.days) button{min-height:56px;font-size:var(--t-sub)}
.pg button.inr{box-shadow:inset 0 0 0 1px var(--accent);background:color-mix(in srgb,var(--accent) 22%,var(--group))}
.pg .dv{font-size:calc(.6875rem * var(--s));color:var(--label2)}
.pg .inr .dv{color:var(--label)}
.pg .hb{position:absolute;inset-inline:0;bottom:0;height:4px;background:color-mix(in srgb,var(--c) var(--v),transparent)}
.pf{margin-top:10px;font-size:var(--t-c1);color:var(--label2)}
.pg button:disabled{opacity:.35;cursor:default}
.pg button[aria-current]>span:first-child{font-weight:700;text-decoration:underline;text-underline-offset:3px}
.pg button[aria-pressed="true"]{box-shadow:inset 0 0 0 2px var(--accent)}
[data-mode="compact"] .dwrap,[data-mode="compact"] .dstep{flex:1}
[data-mode="compact"] .dstep .dlabel{flex:1;min-width:0}
[data-mode="compact"] .pop{width:100%}
[data-mode="compact"] .when>.tools{display:grid;grid-auto-columns:auto;grid-template-columns:minmax(0,1fr)}
[data-mode="compact"] .when>.tools>.seg+.seg{grid-row:1;grid-column:2}
.tm{display:flex;flex-wrap:wrap;align-items:center;gap:2px 12px;margin-bottom:12px}
.tm .note{font-size:var(--t-foot);color:var(--label2)}
.plot{direction:ltr;position:relative;display:grid;grid-template-columns:minmax(0,1fr);gap:calc(12px * var(--s));touch-action:pan-y;
  -webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;transition:opacity .2s}
.plot.busy{opacity:.45}
/* All tiles are as high as the highest one. The mode kiosk has no room for that; there only the charts are equal. */
.dynamis:not([data-mode="kiosk"]) .plot{grid-auto-rows:1fr}
.tc{display:flex;flex-direction:column}.tc>.cv{margin-top:auto}
.tc{min-width:0;padding:calc(14px * var(--s));border-radius:calc(16px * var(--s));background:var(--group)}
.tc header{display:flex;flex-wrap:wrap;align-items:flex-end;gap:2px calc(28px * var(--s));margin-bottom:4px}
.tc .vn,.tc .vv{margin:0}
.vn{font-size:var(--t-foot);font-weight:600;line-height:1.3;color:var(--label2)}
.vv{font-size:var(--t-foot);line-height:1.2;color:var(--label2);white-space:nowrap}
.vv b{font-size:calc(26px * var(--s));font-weight:700;letter-spacing:-.01em;color:var(--label)}
.wh{margin-inline-start:auto;font-size:var(--t-foot);line-height:1.3;color:var(--label2);white-space:nowrap}
.lgs{display:flex;flex-wrap:wrap;align-items:center;gap:2px 16px}
.lg{display:inline-flex;align-items:center;gap:5px;font-size:var(--t-foot);line-height:1.5;color:var(--label2);
  white-space:nowrap}
.lg b{font-size:var(--t-sub);font-weight:700;color:var(--label)}
[data-mode="compact"] .tc header{column-gap:18px}[data-mode="compact"] .lgs{column-gap:12px}
/* A wall display has little height, so there a name and its value stand on one line. */
:is([data-mode="large"],[data-mode="kiosk"]) .plot{gap:calc(6px * var(--s))}
:is([data-mode="large"],[data-mode="kiosk"]) .tc{padding:calc(5px * var(--s)) calc(10px * var(--s))}
:is([data-mode="large"],[data-mode="kiosk"]) .tc header{align-items:baseline;column-gap:calc(18px * var(--s));margin:0}
:is([data-mode="large"],[data-mode="kiosk"]) .va{display:flex;align-items:baseline;gap:calc(6px * var(--s))}
:is([data-mode="large"],[data-mode="kiosk"]) .vv b{font-size:calc(17px * var(--s))}
.lk-i{flex:none;width:calc(18px * var(--s));height:calc(9px * var(--s));fill:none;stroke:var(--c);stroke-width:2.5}
.lk-i rect{fill:var(--c);stroke:none}
[data-style="bars"] .bx path,[data-style="line"] .bx rect{display:none}
.cv{position:relative;min-width:0}
svg.c{display:block;max-width:100%;overflow:visible}
.ax{fill:var(--label2);font-size:var(--t-c1);font-family:var(--font)}
.lbl{fill:var(--label);font-size:var(--t-c1);font-weight:600;font-family:var(--font)}
.lblbg{fill:var(--group);fill-opacity:.85}
.ex{fill:var(--label);stroke:var(--group);stroke-width:2}
.grid{stroke:var(--sep);stroke-width:var(--hair);fill:none}
.zero{stroke:var(--label2);stroke-width:1;fill:none}
.ref{stroke:var(--label);stroke-dasharray:5 4;opacity:.75;fill:none}
.nowline{stroke:var(--accent);stroke-width:1.5;fill:none}
.nowpill{fill:var(--accent)}
.nowtxt{fill:var(--onaccent);font-size:var(--t-c1);font-weight:600;font-family:var(--font)}
.li{fill:none;stroke-width:calc(var(--lw,2.25px) * var(--s));stroke-linejoin:round;stroke-linecap:round}
.bo{fill:none;stroke-width:1.5}
.li.th{stroke-width:calc(1.5px * var(--s));stroke-opacity:.7}
.cur{stroke:var(--label);stroke-width:1.5;stroke-opacity:.7;fill:none}
.dot{stroke:var(--group);stroke-width:2}
.lit{fill:var(--label);fill-opacity:.18}
svg.c:not(.on) :is(.cur,.lit),svg.c.bars .cur,svg.c:not(.bars) .lit,svg.c:not(.end) .ds{display:none}
svg.c.on :is(.ba,.bo){opacity:.45}svg.c.on .hi :is(.ba,.bo){opacity:1}
.sel{fill:var(--accent);opacity:.18}
/* The zoom bar, shaped like the one of Home Assistant. It stays in view while the charts scroll. */
.zb{direction:ltr;position:sticky;bottom:8px;z-index:3;display:flex;align-items:center;gap:8px;margin-top:12px;
  padding:6px 12px 6px 6px;border-radius:16px;background:var(--surface);
  box-shadow:0 0 0 var(--hair) var(--sep),0 6px 20px rgba(0,0,0,.28)}
.zb.off{position:absolute;bottom:0;inset-inline:0;clip-path:inset(50%);pointer-events:none}
.zx{flex:none;display:flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;border:0;
  border-radius:10px;background:none;color:var(--accent);cursor:pointer}
.zx:disabled{opacity:.3}
.zx .ic{width:18px;height:18px}
.zt{position:relative;flex:1;min-width:0;height:24px;border-radius:12px;background:var(--fill2);touch-action:none;
  cursor:pointer;-webkit-user-select:none;user-select:none}
.zr{position:absolute;inset-block:0;border-radius:12px;background:var(--label3);cursor:grab}
.zr:active{cursor:grabbing}
.zh{position:absolute;top:0;display:flex;align-items:center;justify-content:center;width:24px;height:24px;
  border-radius:12px;color:var(--surface);cursor:ew-resize}
.zh .ic{width:18px;height:18px;stroke-width:2.5}
.sr{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.traces{position:relative;min-width:0}
.foot{font-size:var(--t-c1);color:var(--label2)}

/* The tab API, and the tab Help */
/* The moving thumb needs buttons of the same width; without it, the chosen button has the background itself. */
[data-narrow="true"] [data-g="view"]{display:grid;grid-auto-columns:auto}[data-narrow="true"] [data-g="view"] .th{display:none}
[data-narrow="true"] [data-g="view"] button{min-width:0;padding:0 4px}
[data-narrow="true"] [data-g="view"] button[aria-checked="true"]{background:var(--thumb);
  box-shadow:0 1px 3px rgba(0,0,0,.22),0 0 0 .5px rgba(0,0,0,.06)}
.mx th,.mx td{padding-inline:5px}
.ah{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 12px}
[data-mode="compact"] .ah{flex-direction:column;align-items:stretch}[data-mode="compact"] .ah .seg{display:grid}
.an{max-width:80em;margin:12px 4px 16px;font-size:var(--t-c1);line-height:1.45;color:var(--label2)}
.cps{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px}
.cps button{display:inline-flex;align-items:center;gap:7px;min-height:34px;padding:0 13px;border:0;border-radius:22px;
  background:var(--fill);color:var(--label);font:inherit;font-size:var(--t-foot);cursor:pointer;-webkit-tap-highlight-color:transparent}
.cps button[aria-checked="true"]{background:var(--fill2);box-shadow:inset 0 0 0 1.5px var(--label2)}
.cps button:disabled{opacity:.5;cursor:default}
.mk{position:relative;font-weight:600;font-variant-numeric:tabular-nums}
.mk:not(.k-all,.k-same){display:inline-block;margin:-3px -7px;padding:2px 7px;border-radius:6px;color:var(--c);
  background:color-mix(in srgb,var(--c) 17%,transparent)}
[data-scheme="dark"] .mk:not(.k-all,.k-same){background:color-mix(in srgb,var(--c) 28%,#000);
  box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--c) 45%,transparent)}
.cps .mk:not(.k-all,.k-same){margin:0 -5px 0 0;padding:1px 6px}
.k-several{--c:var(--several)}.k-wrong{--c:var(--wrong)}.k-absent{--c:var(--absent)}.k-extra{--c:var(--extra)}
[data-mode="compact"] .mx .mk{margin:-2px -4px;padding:1px 4px}
.o-a_t_topics{margin-bottom:20px}.o-a_t_solar{order:4}.o-a_t_bypass{order:7}.o-a_t_write{order:10}
.nums small{display:block;margin-top:1px;font-size:var(--t-c2,11px);font-weight:400;color:var(--label2);white-space:normal}
.nums .ky{padding-block:7px;color:var(--label);font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.nums td.dim{white-space:normal}.nums .mono{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:var(--t-c1)}.nums .mono small{font-family:var(--font,inherit)}
[data-mode="compact"] .mx table{font-size:11px}[data-mode="compact"] .mx th,[data-mode="compact"] .mx td{padding-inline:3px}
[data-mode="compact"] .mx tbody th{min-width:0}[data-mode="compact"] .mx tr>:first-child{padding-inline-start:10px}
[data-mode="compact"] .mx tr>:last-child{padding-inline-end:10px}
.help .an{margin-top:0}.help .tbl .an{margin-bottom:8px}
.help .tbl.tbl{order:0}
.help tbody tr:first-child>*{border-top:0}
.help .tbl th{width:33%;min-width:0;padding-block:8px;color:var(--label);font-weight:600;vertical-align:top;
  white-space:normal}
[data-mode="compact"] .help .tbl th{width:39%}
.help .tbl td{padding-block:8px;color:var(--label2);font-weight:400;text-align:start;vertical-align:top}
.help td .mk{display:table;margin:0 0 5px;color:var(--label)}.help td .mk:not(.k-same){margin:-1px 0 5px;color:var(--c)}
.status{display:flex;flex-direction:column;align-items:center;gap:6px;padding:32px 16px;text-align:center}
.status .ic{width:34px;height:34px;margin-bottom:6px;color:var(--label2)}
.status .st{font-size:var(--t-head);font-weight:600}
.status .sd{max-width:46em;font-size:var(--t-foot);color:var(--label2);overflow-wrap:anywhere}
${DYNAMIS_CSS_CTL}
@media (pointer:coarse){.vb{min-width:44px;min-height:44px}.cps button{min-height:44px}.flt{min-height:44px}.flt input{font-size:16px}
  .dstep .nav,.dstep .dlabel{height:44px}.cbtn{width:48px;height:48px}.rb,.qb{min-height:44px;min-width:44px}.zx{width:44px;height:44px}.zt{height:32px;border-radius:16px}.zr{border-radius:16px}.zh{top:4px}}
@media (hover:hover) and (pointer:fine){.stat:hover,.node:hover{background:color-mix(in srgb,var(--group) 92%,var(--label))}
  button.vb:hover{text-decoration:underline}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important}}
@media (prefers-contrast:more){.dynamis{--sep:var(--label2);--label2:var(--label)}.stat,.node,.tw
  {box-shadow:inset 0 0 0 1px var(--label2)}}
@media (forced-colors:active){[data-narrow="true"] [data-g="view"] button[aria-checked="true"]{border:2px solid Highlight}.stat,.node,.tw,.bar,.badge{border:1px solid CanvasText}.mk:not(.k-all,.k-same){outline:1px solid CanvasText}
  .cps button{border:1px solid ButtonText}.cps button[aria-checked="true"]{border:2px solid Highlight}.bar>span,.ln,.bus,svg.c,.lk-i
  {forced-color-adjust:none}}
`;
