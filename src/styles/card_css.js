// CSS of the card (DYNAMIS_CSS).

const DYNAMIS_CSS = `
:host{display:block}
*,*::before,*::after{box-sizing:border-box}
ha-card{display:block;background:var(--surface);color:var(--label);border:0;border-radius:22px;
  --ha-card-border-radius:22px;box-shadow:0 1px 2px rgba(0,0,0,.05),0 6px 20px rgba(0,0,0,.07);overflow:hidden}
.dynamis{--font:-apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,"Segoe UI",Roboto,sans-serif;--pad:16px;
  --gap:16px;--ease:cubic-bezier(.22,1,.36,1);--hair:1px;--r-card:14px;--t-large:2.125rem;--t-t1:1.75rem;
  --t-t2:1.375rem;--t-t3:1.25rem;--t-head:1.0625rem;--t-sub:.9375rem;--t-foot:.8125rem;--t-c1:.75rem;
  display:flex;flex-direction:column;gap:var(--gap);padding:var(--pad);font-family:var(--font);
  font-size:var(--t-head);line-height:1.3;font-variant-numeric:tabular-nums;background:var(--surface);
  color:var(--label);-webkit-text-size-adjust:100%}
@media (min-resolution:2dppx){.dynamis{--hair:.5px}}
.dynamis[data-mode="regular"]{--pad:20px}
.r:empty{display:none}
.t-green{--c:var(--green)}.t-solar{--c:var(--solar)}.t-grid{--c:var(--grid)}.t-home{--c:var(--home)}
.t-mute{--c:var(--label3)}
.ttl{display:flex;align-items:center;gap:12px;min-width:0}
.logo{flex:none;display:inline-flex;align-items:center;justify-content:center;width:48px;height:48px;padding:7px;
  border-radius:11px;background:var(--fill)}
.logo .mark{width:100%;height:auto;display:block}
.logo .bl{stroke:var(--label)}.logo .bd{fill:#34c759}
[data-scheme=dark] .logo .bd{fill:#30d158}
.tt{min-width:0}
.tt-t{font-size:var(--t-t3);font-weight:600;letter-spacing:-.01em;line-height:1.2;overflow-wrap:anywhere}
.tt-s{margin-top:2px;font-size:var(--t-sub);line-height:1.3;color:var(--label2)}
.cap{font-size:var(--t-sub);color:var(--label2)}
.price{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 10px;margin-top:2px}
.big{font-size:var(--t-large);font-weight:600;line-height:1.05;letter-spacing:-.02em}
.unit{font-size:var(--t-foot);color:var(--label2)}
.chips{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-top:10px}
.badge{display:inline-flex;align-items:center;gap:4px;min-height:28px;padding:0 10px;border-radius:14px;
  font-size:var(--t-foot);font-weight:600;color:var(--c);background:var(--fill);
  background:color-mix(in srgb,var(--c) 12%,transparent)}
.badge .ic{width:16px;height:16px}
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
.stat{gap:10px;padding:14px 16px}
.stat>span{display:block}
.stat .sl{display:flex;align-items:center;gap:6px;font-size:var(--t-foot);font-weight:600;color:var(--label2)}
.sic{display:inline-flex;flex:none;color:var(--c)}
.sic .ic{width:18px;height:18px}
.sv{display:block;font-size:var(--t-t1);font-weight:600;line-height:1.15;letter-spacing:-.01em;overflow-wrap:anywhere}
.su{margin-inline-start:4px;font-size:var(--t-foot);font-weight:400;letter-spacing:0;color:var(--label2)}
.sx{display:block;margin-top:2px;font-size:var(--t-c1);line-height:1.35;color:var(--label2)}
.sgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
[data-mode="regular"] .sgrid.n4{grid-template-columns:repeat(4,minmax(0,1fr))}
[data-mode="regular"] .sgrid.n6{grid-template-columns:repeat(3,minmax(0,1fr))}
[data-flow="wide"] .sgrid.n6{grid-template-columns:repeat(6,minmax(0,1fr))}
.sgrid.n6 .sv{font-size:var(--t-t2)}
[data-flow="wide"] .sgrid.n6 .stat{padding:14px}
.bar{display:block;flex:1;height:12px;border-radius:6px;overflow:hidden;background:var(--fill2)}
.bar>span{display:block;height:100%;background:var(--green);transition:width .4s var(--ease)}
.bat .bar{flex:none;width:100%;height:28px;border-radius:8px}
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
.sch{grid-template-columns:minmax(0,1fr) 6px minmax(0,1.62fr) 6px minmax(0,1fr);padding-top:22px}
.sch .side,.sch .mid{display:flex;flex-direction:column;gap:16px;min-width:0}
.sch .side .lk{width:min(30%,84px)}.sch .mid .lk{width:min(19%,84px)}
.sch .mid .nl:first-child{flex:none}
.void{visibility:hidden}
.bus{position:relative;border-radius:3px;background:var(--label2)}
.bn{position:absolute;bottom:calc(100% + 4px);left:50%;transform:translateX(-50%);font-size:var(--t-c1);
  color:var(--label2);white-space:nowrap}
.node{gap:8px;padding:12px 14px}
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
.foot{display:flex;font-size:var(--t-c1);color:var(--label2)}
.status{display:flex;flex-direction:column;align-items:center;gap:6px;padding:32px 16px;text-align:center}
.status .ic{width:34px;height:34px;margin-bottom:6px;color:var(--label2)}
.status .st{font-size:var(--t-head);font-weight:600}
.status .sd{max-width:46em;font-size:var(--t-foot);color:var(--label2);overflow-wrap:anywhere}
${DYNAMIS_CSS_CTL}
@media (pointer:coarse){.vb{min-width:44px;min-height:44px}.flt{min-height:44px}.flt input{font-size:16px}}
@media (hover:hover) and (pointer:fine){.stat:hover,.node:hover{background:color-mix(in srgb,var(--group) 92%,var(--label))}
  button.vb:hover{text-decoration:underline}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important}}
@media (prefers-contrast:more){.dynamis{--sep:var(--label2);--label2:var(--label)}.stat,.node,.tw
  {box-shadow:inset 0 0 0 1px var(--label2)}}
@media (forced-colors:active){.stat,.node,.tw,.bar,.badge{border:1px solid CanvasText}.bar>span,.ln,.bus
  {forced-color-adjust:none}}
`;
