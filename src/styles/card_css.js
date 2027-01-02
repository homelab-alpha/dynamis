// CSS of the card (DYNAMIS_CSS).

const DYNAMIS_CSS = `
:host{display:block;container-type:inline-size}
*,*::before,*::after{box-sizing:border-box}
ha-card{display:block;background:var(--surface);color:var(--label);border:0;border-radius:22px;
  --ha-card-border-radius:22px;box-shadow:0 1px 2px rgba(0,0,0,.05),0 6px 20px rgba(0,0,0,.07);overflow:hidden;overflow:clip}
.dynamis{--font:-apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,"Segoe UI",Roboto,sans-serif;--pad:16px;
  --gap:16px;--ease:cubic-bezier(.22,1,.36,1);--hair:1px;--r-card:14px;
  --t-t1:1.75rem;--t-t2:1.375rem;
  --t-t3:1.25rem;--t-head:1.0625rem;--t-sub:.9375rem;
  --t-foot:.8125rem;--t-c1:.75rem;
  --t-total:1.5rem;--t-title:1.1875rem;--t-value:1.0625rem;
  --t-label:.875rem;--t-row:.9375rem;--t-body:1rem;
  --t-when:1.375rem;--t-soc:4.5rem;
  display:flex;flex-direction:column;gap:var(--gap);padding:var(--pad);font-family:var(--font);
  font-size:var(--t-head);line-height:1.3;font-variant-numeric:tabular-nums;background:var(--surface);
  color:var(--label);-webkit-text-size-adjust:100%;transform:translate(var(--sx,0px),var(--sy,0px));
  transition:transform 1.2s ease}
@media (min-resolution:2dppx){.dynamis{--hair:.5px}}
.dynamis[data-mode="regular"]{--pad:20px}
.dynamis[data-mode="wall"]{--pad:0px;--gap:0px;transform:none;
  background:radial-gradient(ellipse 62% 70% at 50% 50%,var(--w-pool),var(--w-rim))}

.r:empty{display:none}
/* The header stays on top while the page scrolls, below the bar of Home Assistant. */
.head{position:sticky;top:calc(var(--header-height,0px) + var(--safe-area-inset-top,0px));z-index:6;display:flex;align-items:center;
  gap:8px 20px;margin:calc(-1 * var(--pad)) calc(-1 * var(--pad)) 0;padding:12px var(--pad);background:var(--surface);
  border-bottom:var(--hair) solid var(--sep)}
[data-preview="true"] .head{position:static}
.brand{display:flex;align-items:center;gap:10px;min-width:0;font-size:var(--t-head);font-weight:600;line-height:1.2}
.brand>span{min-width:0;overflow-wrap:anywhere}
.mark{flex:none;width:38px;height:26px}
.mark .bl{stroke:var(--label)}.mark .bd{fill:var(--green)}
.tabs{display:flex;align-items:center;gap:2px;min-width:0;overflow-x:auto;scrollbar-width:none}
.tabs::-webkit-scrollbar{display:none}
.tabs button{flex:none;min-height:44px;padding:0 13px;border:0;border-radius:12px;background:none;color:var(--label2);
  font:inherit;font-size:var(--t-sub);font-weight:600;cursor:pointer;-webkit-tap-highlight-color:transparent}
.tabs button[aria-current]{background:var(--fill);color:var(--label)}
.tabs button:focus-visible{outline-offset:-2px}
.tabs i{flex:none;width:1px;height:22px;margin:0 8px;background:var(--sep)}
.hs{display:flex;align-items:center;gap:12px;margin-inline-start:auto;font-size:var(--t-sub);white-space:nowrap}
.hs b{font-size:var(--t-t3);font-weight:600}.ht{color:var(--label2)}
.hw{display:inline-flex;align-items:center;gap:6px;min-width:0;font-weight:600;color:var(--orange);white-space:normal}
.hw:empty{display:none}
.lvl{position:relative;flex:none;width:34px;height:18px;padding:2px;border:2px solid var(--label);border-radius:5px}
.lvl::after{content:"";position:absolute;top:4px;inset-inline-end:-5px;width:3px;height:6px;border-radius:0 2px 2px 0;
  background:var(--label)}
.lvl span{display:block;height:100%;border-radius:1px;background:var(--green)}
/* On a narrow card the views stand below the title. */
@container (max-width:980px){
  .head{flex-wrap:wrap}.brand{flex:0 1 auto}
  .tabs{order:3;flex:none;width:calc(100% + 24px);margin-inline:-12px}}
@container (max-width:600px){.head{padding-block:10px 6px}.tabs button{padding:0 11px}.ht{display:none}}
.cap{font-size:var(--t-sub);color:var(--label2)}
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

/* The top of the Dashboard: the charge and the street. */
.soft{color:var(--label2)}
.tile.hero{padding:0;overflow:hidden;
  background:radial-gradient(ellipse 62% 70% at 50% 62%,var(--pool),var(--pool-edge))}
.ht0{display:flex;flex-wrap:wrap;align-items:center;gap:10px 28px;padding:16px 22px 0;
  font-size:var(--t-row)}
.soc{font-size:var(--t-soc);font-weight:600;line-height:.95;letter-spacing:-.045em}
.soc small{margin-inline-start:.12em;font-size:.5em;letter-spacing:0}
.wn{font-size:var(--t-when);font-weight:600;line-height:1.2}
.say{flex:1 1 230px}.say .soft span{white-space:nowrap}
.sky{flex:none;width:44px;height:44px}.sky svg{display:block}
.sky .moon{fill:var(--moon)}
.sky :is(.drop,.haze){fill:none;stroke:var(--c-drop);stroke-width:1.8;stroke-linecap:round}.sky .haze{stroke:var(--c-haze)}
.sky .flake{fill:var(--c-flake)}.sky .bolt{fill:var(--c-bolt)}
.skybox{display:flex;flex:none;align-items:center;gap:10px}
.wx{display:grid;position:relative;line-height:1.25;white-space:nowrap}.wx b{font-size:var(--t-when);font-weight:600}
.cloud{stroke:var(--c-line);stroke-width:.06;paint-order:stroke}
.thin{fill:var(--c-thin)}.gray{fill:var(--c-gray)}.far{fill:var(--c-far)}.dark{fill:var(--c-dark)}
.facts{display:flex;flex-wrap:wrap;gap:10px 34px;text-align:end}
.street{display:block;width:100%;margin:0;padding:0;border:0;background:none;color:inherit;font:inherit}
button.street{cursor:pointer;-webkit-tap-highlight-color:transparent}button.street:focus-visible{outline-offset:-3px}
.street svg{display:block;width:100%;height:auto}
.street text{font-size:13px;fill:var(--label2)}
.street .s-time{font-size:15px;font-weight:600;fill:var(--label);stroke:var(--halo);stroke-width:4px;
  stroke-linejoin:round;paint-order:stroke}
.s-pin{stroke:var(--label);stroke-width:1.5}.s-lines{fill:none;stroke:var(--floor)}
.s-top{fill:var(--b-top)}.s-front{fill:var(--b-front)}.s-side{fill:var(--b-side)}.s-win{fill:var(--window)}
.s-edge{fill:none;stroke:var(--b-edge);stroke-width:1.1;stroke-linejoin:round}
.s-old .s-top{fill:var(--y-top)}.s-old .s-front{fill:var(--y-front)}.s-old .s-side{fill:var(--y-side)}
.s-old .s-edge{stroke:var(--y-edge)}.s-old .s-win{fill:var(--y-window)}
.s-next{opacity:.55}.s-next .s-win{fill:var(--window-next)}
.s-light,.s-glow{fill:none;stroke:var(--lamp);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.s-glow{stroke-width:8;stroke-opacity:.2}.s-now :is(.s-light,.s-glow){stroke:var(--lamp-now)}
@container (min-width:641px) and (max-width:980px){.ht0{gap:10px 26px}.say{flex-basis:165px}
  .facts{flex:1 0 100%;gap:10px 40px;text-align:start}}
@container (max-width:640px){.soc{font-size:3.75rem}.ht0{gap:8px 20px;padding:14px 16px 0}.soc{flex:1}
  .ht0>:is(.sky,.skybox){order:1}.say{flex:1 0 100%;order:2}
  .facts{order:3;flex:1 0 100%;justify-content:space-between;gap:10px 14px;text-align:start}
  .facts .wn{font-size:var(--t-value)}}
/* The weather has a line of its own, so nothing moves when its name gets longer. */
@container (max-width:440px){.ht0>.skybox{flex:1 0 100%}}
@container (max-width:400px){.facts{display:grid;grid-template-columns:repeat(3,auto);gap:8px}
  .facts .soft{font-size:var(--t-foot)}.facts .wn{font-size:var(--t-row)}}

/* The Dashboard: tiles on a grid of twelve columns. */
.dash{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:14px}
#sum:not(:empty)~#main>.dash,#att:not(:empty)~#sum:not(:empty),#att:not(:empty)~#sum:empty~#main>.dash{margin-top:calc(14px - var(--gap))}
/* What stands out: a value in orange with a sign, and the list on the Dashboard */
.odd{color:var(--orange)}.odd .ic{width:1.05em;height:1.05em;margin-inline-end:.25em;vertical-align:-.16em}
.tile.stand{padding-block:14px 6px}.stand h3{display:flex;align-items:center;gap:8px}.stand h3 .ic{width:22px;height:22px;color:var(--orange)}
.stand .row{display:flex;flex-wrap:wrap;align-items:center;gap:0 14px;width:100%;min-height:44px;margin:0;padding:6px 0;
  border:0;background:none;color:inherit;font:inherit;font-size:var(--t-label);text-align:start}
.stand button.row{cursor:pointer}.stand .row+.row{border-top:1px solid var(--sep)}
.stand small{font-size:inherit;color:var(--label2)}.stand .row b{color:var(--orange)}
.tile{grid-column:span 4;min-width:0;padding:18px;border-radius:18px;background:var(--group)}
.tile.half{grid-column:span 6}.tile.whole,.tile.bal{grid-column:1/-1}
.tile h3{margin:0;font-size:var(--t-title);font-weight:600;line-height:1.3;letter-spacing:-.01em}
.bal{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 40px}
.tile h3.tot{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:6px;
  font-size:var(--t-sub);font-weight:400;letter-spacing:0}
.tot b{font-size:var(--t-total);font-weight:600;letter-spacing:-.02em;white-space:nowrap}
.parts{display:grid;gap:2px}
.dash button{margin:0;border:0;background:none;color:inherit;font:inherit;text-align:start;cursor:pointer;
  -webkit-tap-highlight-color:transparent}
.dash .metric{display:block;width:100%;padding:3px 0 7px;font-size:var(--t-label)}
.ml{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.metric b,.row b,.temp b{font-size:var(--t-value);font-weight:600;white-space:nowrap}
.meter{display:block;height:5px;margin-top:4px;border-radius:3px;background:var(--fill);overflow:hidden}
.meter span{display:block;height:100%;border-radius:3px;background:var(--c);transition:width .4s var(--ease)}
.dash .row{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;padding:6px 0;
  font-size:var(--t-sub)}
.row b{margin-inline-start:auto}
.row+.row,.list>.metric+.metric,.list>.metric+.row{border-top:1px solid var(--sep)}
.dash .list>.metric{padding:7px 0 11px;font-size:var(--t-sub)}
.list>:is(.rows,.metric):nth-child(2){margin-top:8px}
.tile h4{margin:12px 0 0;font-size:var(--t-body);font-weight:600}.tile h4 small{font-size:var(--t-label);font-weight:400;
  color:var(--label2)}
.angles{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin:8px 0 0;padding:0;list-style:none;
  font-size:var(--t-foot);text-align:center;color:var(--label2)}
.angles li{padding:7px 0 6px;border-radius:10px}.angles li[aria-current]{background:var(--fill);color:var(--label)}
.angles svg{display:block;width:38px;margin:0 auto 3px}.angles b{display:block;font-size:var(--t-body);color:var(--label)}
.flat{display:flex;align-items:center;gap:10px;margin:10px 0 0;font-size:var(--t-row)}.flat svg{flex:none;width:42px}
.flat b{font-size:var(--t-value)}
.gr{fill:none;stroke:currentColor;stroke-opacity:.45;stroke-width:1.6}
.pa{stroke:var(--solar);stroke-width:4;stroke-linecap:round}
.dot{flex:none;width:11px;height:11px;border-radius:3px;background:var(--c)}
.ph3{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:14px}
.dash .pw{padding:0;font-size:var(--t-sub);white-space:nowrap}
.pb{display:grid;grid-template-columns:minmax(0,132px) minmax(0,1fr);gap:18px}
.half .pb,.whole .pb{grid-template-columns:minmax(0,180px) minmax(0,1fr)}
.cells{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.dash .cell{display:flex;flex-direction:column;align-items:center;gap:6px;padding:0;font-size:var(--t-label)}
.dash .cell>b{white-space:nowrap}
.can{position:relative;width:100%;height:92px;margin-top:6px;border-radius:9px;background:var(--fill)}
.can::before{content:"";position:absolute;top:-6px;left:50%;width:18px;height:5px;margin-left:-9px;
  border-radius:3px 3px 0 0;background:var(--fill)}
.can span{position:absolute;inset:auto 0 0;border-top:3px solid var(--green);border-radius:3px 3px 9px 9px;
  background:var(--charge);transition:height .4s var(--ease)}
.can b{position:absolute;inset:auto 0 9px;font-size:var(--t-sub);font-weight:600;text-align:center;white-space:nowrap}
.temps{display:grid;grid-template-columns:repeat(3,minmax(min-content,1fr));gap:8px;margin-top:14px;padding-top:12px;
  border-top:1px solid var(--sep)}
.dash .temp{display:flex;flex-direction:column;min-height:44px;padding:0;font-size:var(--t-label);line-height:1.25}
.hours{position:relative;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:2px;
  height:92px;margin:10px 0}
.hours::after{content:"";position:absolute;inset-inline:0;top:var(--zero);height:1px;background:var(--sep)}
.hours i{position:relative}
.hours b{position:absolute;inset-inline:0;min-height:1px;border-radius:2px}
.hours .up{bottom:calc(100% - var(--zero) + 1px);background:var(--green)}
.hours .dn{top:calc(var(--zero) + 2px);background:var(--home)}
@container (max-width:980px){.dash .tile{grid-column:span 6}.dash .tile:is(.bal,.lone){grid-column:1/-1}}
@container (max-width:640px){.stand .row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 12px}.stand .row b{grid-area:1/2/3/3}
  .dash{gap:10px}.dash .tile{grid-column:1/-1;padding:16px}
  .bal{grid-template-columns:minmax(0,1fr)}}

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
.tbl.packs .vb,.o-t_calculated .vb,.tbl.mppt td:not(:last-child) .vb,.tbl.mppt tbody th{white-space:nowrap}
.tbl.mppt tbody th{min-width:0}
[data-mode="compact"] .tbl.mppt th,[data-mode="compact"] .tbl.mppt td{padding-inline-end:4px;padding-inline-start:4px}
[data-mode="compact"] .tbl.mppt tr>:first-child{padding-inline-start:14px}
[data-mode="compact"] .tbl.mppt tr>:last-child{padding-inline-end:14px}

/* Traces: the buttons, the list of charts, and the charts */
.dynamis{--bar:calc(var(--header-height,0px) + var(--safe-area-inset-top,0px) + var(--hh,0px))}
[data-view="traces"] .ctl.ctl{position:sticky;width:auto;top:calc(var(--bar) - 1px);z-index:5;margin:calc(-1 * var(--gap)) calc(-1 * var(--pad)) 0;
  padding:12px var(--pad);background:var(--surface);border-bottom:var(--hair) solid var(--sep)}
.when{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;width:100%}
.when .seg button{min-height:36px;padding:0 13px;font-size:var(--t-label)}.when .seg .ic{width:20px;height:20px}
.cap{margin:0;font-size:var(--t-title);font-weight:600}
.dwrap{position:relative;display:inline-flex;align-items:center;gap:2px}
.dwrap button{border:0;font:inherit;color:var(--label);cursor:pointer;-webkit-tap-highlight-color:transparent}
.nav{display:flex;align-items:center;justify-content:center;width:40px;height:40px;padding:0;border-radius:12px;background:none}
.nav .ic,.cbtn .ic{flex:none;width:20px;height:20px}
.nav:disabled{opacity:.3;cursor:default}.nav:active:not(:disabled),.cbtn:active{background:var(--fill2)}
.dwrap .cbtn{display:flex;align-items:center;justify-content:center;gap:8px;min-width:10.5em;min-height:40px;padding:0 12px;border-radius:12px;
  background:var(--fill);font-size:var(--t-row);font-weight:600;line-height:1.2;white-space:nowrap}
.pks{display:flex;gap:6px;width:100%;min-width:0;overflow-x:auto;scrollbar-width:none}
.pk{flex:none;display:inline-flex;align-items:center;gap:7px;min-height:40px;padding:0 13px;border:1px solid var(--sep);
  border-radius:12px;background:none;color:var(--label);font:inherit;font-size:var(--t-label);font-weight:600;cursor:pointer}
.pk[aria-pressed="false"]{opacity:.55}
.moment{margin-inline-start:auto;font-size:var(--t-label);color:var(--label2)}
.cal{display:contents}
.pop{position:absolute;z-index:5;top:calc(100% + 8px);inset-inline-start:0;width:min(386px,calc(100cqw - 2 * var(--pad)));
  max-height:min(72vh,560px);overflow:auto;padding:14px;border-radius:18px;background:var(--surface);
  box-shadow:0 0 0 var(--hair) var(--sep),0 12px 32px rgba(0,0,0,.35)}
.qs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:8px}.qs:empty{display:none}
.dwrap .qb{min-height:44px;padding:0;border:1px solid var(--sep);border-radius:12px;background:none;font-size:var(--t-label);font-weight:600}
.qb small{font-weight:400;font-size:var(--t-foot);color:var(--label2)}
.qb[aria-pressed="true"]{border-color:var(--accent);background:var(--fill)}
.ph{display:flex;align-items:center;justify-content:space-between;margin-bottom:4px}
.ph button{display:flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:12px;background:none}
.dwrap .pt{display:inline-flex;gap:4px;width:auto;padding:0 10px;font-size:var(--t-value);font-weight:600}
.ph .ic{width:18px;height:18px}
.pg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}
.pg.days{grid-template-columns:repeat(7,minmax(0,1fr))}
.pg .wd{padding:4px 0;text-align:center;font-size:var(--t-foot);color:var(--label2)}
.dwrap .pg button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-height:46px;padding:0;
  border-radius:10px;background:color-mix(in srgb,var(--c) var(--v,0%),var(--group));font-size:var(--t-row);font-weight:600;
  line-height:1.15}
.pg:not(.days) button{min-height:56px}
.pg button.inr{box-shadow:inset 0 0 0 1.5px var(--accent)}
.pg .dv{font-size:.75rem;font-weight:400}
.pf{margin-top:10px;font-size:var(--t-foot);color:var(--label2)}
.pop button:disabled{opacity:.35;cursor:default}
.pg button[aria-current]>span:first-child{text-decoration:underline;text-underline-offset:3px}
.pg button[aria-pressed="true"]{box-shadow:inset 0 0 0 2px var(--accent)}
.tr{display:grid;grid-template-columns:216px minmax(0,1fr);gap:20px}.tr.alone{grid-template-columns:minmax(0,1fr)}
.tp{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}.tp+.tp{margin-top:20px}
.tph{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;min-height:44px}.tph .pks{width:auto}
.rail{position:sticky;top:calc(var(--bar) + var(--bh,0px) + 12px);align-self:start;font-size:var(--t-row);
  max-height:calc(100vh - var(--bar) - var(--bh,0px) - 24px);overflow:auto;scrollbar-width:none}
.ri{display:flex;align-items:center}
.rail button{border:0;background:none;color:var(--label2);font:inherit;text-align:start;cursor:pointer;-webkit-tap-highlight-color:transparent}
.rp{display:block;width:100%;min-height:40px;padding:0 10px;border-radius:10px}.rail .rp{font-weight:600}
.rail .rp[aria-expanded="true"]{background:var(--fill);color:var(--label)}
.rj{flex:1;min-width:0;min-height:36px;padding:0 10px 0 24px;border-radius:10px}
.rail .rj[aria-current]{color:var(--label);font-weight:600}.rj:disabled{opacity:.5;cursor:default}
.rc{flex:none;display:flex;align-items:center;justify-content:center;width:32px;height:38px;padding:0}
.rc .ic{width:18px;height:18px;padding:2px;border-radius:5px;stroke-width:3.5;color:transparent;box-shadow:inset 0 0 0 1.5px var(--label2)}
.rc[aria-checked="true"] .ic{background:var(--accent);color:var(--onaccent);box-shadow:none}
.note{display:none;margin:0 0 12px;font-size:var(--t-label);color:var(--label2)}
.note:is([data-note="tr_none"],[data-note="tr_failed"],[data-note="st_loading"]){display:flex}.note .ic{display:none}
.note:is([data-note="tr_none"],[data-note="tr_failed"]){flex-direction:column;gap:8px;padding:28px;border-radius:18px;
  background:var(--group);color:var(--label);font-size:var(--t-title);font-weight:600}
.note[data-note="tr_failed"] .ic{display:block;width:34px;height:34px;color:var(--orange)}
.plot.gone{height:0;overflow:hidden;visibility:hidden}.plot.gone~.hint{display:none}.lg b:not(.odd) .ic{display:none}.lg b.odd{color:var(--orange)}
.hint{margin:12px 0 0;font-size:var(--t-label);color:var(--label2)}
.plot{position:relative;display:grid;grid-template-columns:minmax(0,1fr);gap:12px;transition:opacity .2s}
.plot.busy,.cv.wait{opacity:.45}
.tc,.tp{scroll-margin-top:calc(var(--bar) + var(--bh,0px) + 8px)}
.tc{min-width:0;padding:14px 16px 10px;border-radius:18px;background:var(--group)}
.tc header{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 18px;margin-bottom:6px}
.tc h3{margin:0;font-size:var(--t-title);font-weight:600;line-height:1.3;letter-spacing:-.01em}
.tc h3 small{margin-inline-start:3px;font-size:var(--t-label);font-weight:400;letter-spacing:0;color:var(--label2)}
.tc .wh{display:none}
.lgs{display:flex;flex-wrap:wrap;gap:2px 10px;margin-inline-start:auto}
.lg{display:inline-flex;align-items:center;gap:4px;font-size:var(--t-label);color:var(--label2);white-space:nowrap}
.lg b{font-size:var(--t-row);font-weight:600;color:var(--label)}
.lk-i{flex:none;width:20px;height:10px;fill:none;stroke:var(--c);stroke-width:3}
.kd{flex:none;width:10px;height:10px;border-radius:3px;background:var(--c)}
.cv{direction:ltr;position:relative;min-width:0;border-radius:6px;touch-action:pan-y;-webkit-user-select:none;user-select:none;
  -webkit-tap-highlight-color:transparent}
svg.c{display:block;max-width:100%;overflow:visible}
.ax{fill:var(--label2);font-size:var(--t-foot);font-family:var(--font)}
.lbl{fill:var(--label);font-size:var(--t-foot);font-weight:600;font-family:var(--font)}
.lblbg{fill:var(--group);fill-opacity:.85}
.ex{fill:var(--label);stroke:var(--group);stroke-width:2}
.grid{stroke:var(--sep);stroke-width:.75;fill:none}
.zero{stroke:var(--sep);stroke-width:1.5;fill:none}
.ref{stroke:var(--label);stroke-dasharray:6 5;opacity:.75;fill:none}
.nowline{stroke:var(--accent);stroke-width:1.5;fill:none}
.li{fill:none;stroke-width:2;stroke-linejoin:round;stroke-linecap:butt}
.ru{fill:none;stroke-width:1.5;stroke-dasharray:2 4}
.bo{fill:none;stroke-width:1.5}
.cur{stroke:var(--label);stroke-width:1;fill:none}
svg.c .dot{stroke:var(--group);stroke-width:2}
.lit{fill:var(--label);fill-opacity:.18}
svg.c:not(.on) :is(.cur,.lit,.ds),svg.c.bars .cur,svg.c:not(.bars) .lit{display:none}
svg.c.on :is(.ba,.bo){opacity:.45}svg.c.on .hi :is(.ba,.bo){opacity:1}
.nil{fill:var(--label2)}.sel{fill:var(--accent);opacity:.18}
/* The zoom bar, shaped like the one of Home Assistant. It stays in view while the charts scroll. */
.zb{direction:ltr;position:sticky;bottom:23px;z-index:3;display:flex;align-items:center;gap:8px;margin-top:12px;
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
@container (max-width:980px){.tr{grid-template-columns:minmax(0,1fr);gap:12px}
  .rail{top:calc(var(--bar) + var(--bh,0px) - 1px);z-index:4;display:flex;gap:6px;margin:-12px calc(-1 * var(--pad)) 0;
    padding:8px var(--pad);max-height:none;background:var(--surface)}
  .tc,.tp{scroll-margin-top:calc(var(--bar) + var(--bh,0px) + var(--rh,0px) + 4px)}
  .ri{display:none}
  .rail .rp{flex:none;width:auto;min-height:44px;padding:0 14px;border-radius:12px;background:var(--group);white-space:nowrap}
  .rail .rp[aria-expanded="true"]{background:var(--fill)}}
@container (max-width:640px){[data-view="traces"] .ctl.ctl{position:static}.tc{padding:12px 12px 8px}
  .rail{top:calc(var(--bar) - 1px)}.tc,.tp{scroll-margin-top:calc(var(--bar) + var(--rh,0px) + 4px)}
  .lgs{margin:0;width:100%}.when .seg,.dwrap,.dwrap .cbtn{width:100%}.when .seg[data-g="res"]{flex:1}.when .seg[data-g="chart_style"]{width:106px}
  .dwrap .cbtn{min-width:0}.pop{width:100%}.moment{margin:0;width:100%}
  .at .ab{display:none}.at .wh{display:inline}}
.foot{font-size:var(--t-c1);color:var(--label2)}

/* The wall display. Everything on a wide one has a size in --u, a part of its width. */
.wall{--u:1cqw;position:relative;display:flex;flex-direction:column;overflow:hidden;line-height:1.35;
  height:calc(var(--h) - var(--safe-area-inset-bottom,0px));font-size:max(11px,calc(1.12 * var(--u)))}
ha-card:has([data-mode="wall"]){border-radius:0;--ha-card-border-radius:0}
.wall>*{transform:translate(var(--sx,0px),var(--sy,0px));transition:transform 1.2s ease}
.scene{display:block;flex:1 1 0;min-height:0;width:100%}
${DYNAMIS_CSS_HOME}.scene .floor{fill:none;stroke:var(--w-floor)}
.scene :is(.groove,.glow,.beam,.pulse,.led,.vent,.cross,.lead,.key,.gone){fill:none}
.scene .groove{stroke:var(--w-groove);stroke-width:3}
.scene :is(.glow,.beam){stroke:var(--c)}.scene .glow{stroke-opacity:.16;stroke-linecap:round}.scene .glow.wide{stroke-opacity:.1}.scene .beam{stroke-opacity:.75}
.scene :is(.groove,.glow,.beam){stroke-linejoin:round;transition:stroke-width .8s ease}
.scene .pulse{stroke:#fff;stroke-opacity:.95;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:10 70;stroke-dashoffset:var(--o);
  animation:beam 2.4s steps(var(--n)) infinite}.scene .pulse.tail{stroke-opacity:.34;stroke-dasharray:30 50}
.scene .pulse.long{stroke-opacity:.2;stroke-dasharray:54 26}.scene .port{fill:var(--w-track)}.scene .lights.thin .groove{stroke-width:1.6}
@keyframes beam{from{stroke-dashoffset:var(--o)}to{stroke-dashoffset:calc(var(--o) - 160px)}}
.scene .led{stroke:var(--c);stroke-width:3}.scene .vent{stroke:var(--w-vent);stroke-width:1.5}
.scene .cross{stroke:#fff;stroke-opacity:.75;stroke-width:3;stroke-linecap:round}
.scene .gone{stroke:var(--orange);stroke-width:3.4;stroke-linecap:round}.scene .dead{opacity:.45}
.scene .plate{fill:var(--w-plate)}.scene .hole{fill:var(--w-hole)}.scene .pin{fill:var(--w-pin)}.scene .socket.off{opacity:.38}
.scene .plug{fill:var(--w-plug)}.scene .plug.front{fill:var(--w-plug-front)}
.scene :is(.shade,.gleam){fill:var(--w-lit)}.scene .gleam{opacity:.16}
.scene .branch{stroke:var(--o-branch);stroke-width:2.4}.scene .cable{stroke:var(--o-cable);stroke-width:2}
.scene .pole{stroke:var(--o-pole);stroke-width:3}.scene .iron{stroke:var(--o-iron)}
.scene .lamp{fill:var(--o-beam)}.scene .lamp.rest{fill:var(--o-lamp-off)}.scene .headlight{fill:#ffe9a8;opacity:.16}
.vehicle .b1{fill:color-mix(in oklab,var(--paint) 78%,var(--o-car-top))}.vehicle .b2{fill:color-mix(in oklab,var(--paint) 78%,var(--o-car-front))}
.vehicle .b3{fill:color-mix(in oklab,var(--paint) 66%,var(--o-car-side))}.vehicle .b4{fill:color-mix(in oklab,var(--paint) 90%,var(--o-car-slope))}
.vehicle .edge{stroke:color-mix(in oklab,var(--paint) var(--o-car-edge),var(--w-edge));stroke-width:.8}
.scene .screen{fill:var(--o-screen)}.scene .screen.clear{fill-opacity:.55}.scene .hub{fill:var(--o-hub-light)}
.vehicle .wheel{stroke-width:1}.vehicle .seat{fill:var(--o-seat)}.vehicle .leather .b2{fill:var(--o-leather)}
.vehicle :is(.b1,.b4).box{fill:var(--o-box)}.vehicle .b2.box{fill:var(--o-box-front)}.vehicle .b3.box{fill:var(--o-box-side)}
.vehicle :is(.bar,.seam){fill:none;stroke:var(--o-iron);stroke-width:1.8;stroke-linecap:round}.vehicle .saddle{stroke-width:3.6}
.vehicle .seam{stroke-width:.8;stroke-opacity:.6}.vehicle .stripe{fill:var(--o-stripe)}.vehicle .wake{fill:var(--o-wake)}
.scene .wheel{fill:var(--o-wheel);stroke:var(--o-hub);stroke-width:1.5}.scene .ready{fill:var(--lamp)}
.scene .ready.rest{fill:var(--o-charger-off)}.scene .ready.busy{animation:charge 1.8s ease-in-out infinite}@keyframes charge{50%{opacity:.25}}
.bush{fill:var(--o-bush)}.bush .shine{fill:var(--o-bush-light)}.snowy .bush .shine{fill:var(--o-snow)}
.leaf-spring{fill:var(--o-spring)}.leaf-summer{fill:var(--o-summer)}.leaf-autumn{fill:var(--o-autumn)}
.scene [class^="lawn"]{opacity:.55}.lawn-winter{fill:var(--o-grass-winter)}.lawn-spring{fill:var(--o-grass-spring)}
.lawn-summer{fill:var(--o-grass-summer)}.lawn-autumn{fill:var(--o-grass-autumn)}
.scene .thin .cross{stroke-width:2}
.scene .pane.near{fill:var(--o-near)}.scene .pane.tv{fill:var(--o-tv);animation:tv 5s steps(1) infinite}
@keyframes tv{0%,66%{opacity:1}18%{opacity:.82}31%{opacity:.95}47%{opacity:.76}83%{opacity:.86}}
/* The holidays. Every motion also has a still picture. */
.snowy .b1{fill:var(--o-snow)}.snowy .rf{fill:var(--o-snow-roof)}.snowy .rs{fill:var(--o-snow-side)}
.field{opacity:.16}.flakes{fill:var(--o-flake);fill-opacity:.85}.flakes>*{animation:snow linear infinite}
@keyframes snow{0%{transform:translate(0,var(--up))}
  50%{transform:translate(var(--side),calc((var(--up) + var(--down)) / 2))}100%{transform:translate(0,var(--down))}}
.rocket,.burst{fill:none;stroke-width:2.6;stroke-linecap:round}
.rocket{opacity:0;animation:rocket ease-out infinite}.burst{animation:burst ease-out infinite}
@keyframes rocket{0%{transform:translateY(190px);opacity:0}6%{opacity:.8}24%{transform:none;opacity:.8}
  27%,100%{transform:none;opacity:0}}
@keyframes burst{0%,25%{transform:scale(.08);opacity:0}30%{opacity:.95}55%{transform:none;opacity:.9}
  85%,100%{transform:scale(1.1) translateY(7px);opacity:0}}
.cloth{animation:cloth ease-in-out infinite alternate}
@keyframes cloth{from{transform:skewY(-3deg)}to{transform:skewY(4deg) scaleX(.95)}}
.hare{transform:translate(-62px,-36px);animation:hare linear infinite}
@keyframes hare{0%{transform:translate(20px,12px);opacity:0}8%,90%{opacity:1}
  100%{transform:translate(-160px,-92px);opacity:0}}
.hop{animation:hop ease-out infinite alternate}@keyframes hop{to{transform:translateY(-13px)}}
.bob{animation:bob ease-in-out infinite alternate}@keyframes bob{to{transform:translateY(-3px)}}
.parade{transform:translate(118px,68px);animation:parade linear infinite}
@keyframes parade{0%{transform:none;opacity:0}6%,92%{opacity:1}100%{transform:translate(262px,151px);opacity:0}}
.float{transform:translateY(var(--off));animation:float ease-out infinite}
@keyframes float{0%{transform:translateY(8px) scale(.5);opacity:0}15%{opacity:.95}70%{opacity:.8}
  100%{transform:translateY(-96px) scale(1.1);opacity:0}}
.twinkle{animation:fade ease-in-out infinite alternate}.glowing{animation:glow ease-in-out infinite alternate}
@keyframes fade{to{opacity:.35}}@keyframes glow{to{opacity:.62}}
.beat{animation:beat ease-in-out infinite alternate}@keyframes beat{to{transform:scale(1.3)}}
.smoke{fill:var(--o-smoke);fill-opacity:.35}
.mist{fill:var(--o-mist);fill-opacity:.16;animation:mist ease-in-out infinite alternate}
@keyframes mist{from{transform:translateX(-18px)}to{transform:translateX(22px)}}
.bird{fill:var(--o-bird);stroke:var(--o-bird-line)}.bat{fill:var(--o-bat)}
.glide{animation:glide ease-in-out infinite alternate}
@keyframes glide{0%{transform:translate(-46px,10px)}35%{transform:translate(-8px,-16px)}70%{transform:translate(30px,8px)}
  100%{transform:translate(58px,-12px)}}
.flap{animation:flap ease-in-out infinite alternate}@keyframes flap{to{transform:scaleY(.45)}}
.wag{transform-origin:-12px -18px;animation:wag ease-in-out infinite alternate}
@keyframes wag{from{transform:rotate(-7deg)}to{transform:rotate(9deg)}}
/* The real weather. */
.clouds{fill:var(--o-cloud);opacity:.3}.clouds.storm{opacity:.42}.drift{animation:drift linear infinite}
@keyframes drift{from{transform:translateX(var(--from));opacity:0}14%,86%{opacity:1}to{transform:translateX(var(--to));opacity:0}}
.scene :is(.drops,.stones,.ring,.gust){fill:none;stroke:var(--o-rain);stroke-linecap:round}
.drops{stroke-width:1.4;stroke-opacity:.5;animation:fall linear infinite}
.scene .stones{stroke:var(--o-hail);stroke-width:4.4;stroke-opacity:.8;animation:fall linear infinite}
@keyframes fall{to{transform:translate(var(--sx),var(--sy))}}
.ring{stroke-width:1.2;opacity:.35;animation:ring ease-out infinite}
@keyframes ring{from{transform:scale(.1);opacity:.7}70%,to{transform:scale(1);opacity:0}}
.fog{opacity:.27;animation:mist ease-in-out infinite alternate}
.flash{fill:var(--o-flash);opacity:0;animation:flash linear infinite}@keyframes flash{0%,90%,100%{opacity:0}92%{opacity:.13}}
.strike{fill:var(--o-strike);animation:strike linear infinite}@keyframes strike{0%,90%,100%{opacity:0}91%,95%{opacity:1}}
.scene .gust{stroke:var(--o-gust);stroke-width:1.8;stroke-dasharray:34 166;stroke-dashoffset:-30;opacity:.5;animation:gust ease-in-out infinite}
@keyframes gust{from{stroke-dashoffset:34;opacity:0}20%,70%{opacity:.6}to{stroke-dashoffset:-100;opacity:0}}
.still *,.half .cloth{animation:none!important}
.scene .lead{stroke:var(--label2);stroke-width:1.2}.scene .spot{fill:var(--label2)}
.scene .key{stroke:var(--w-groove);stroke-width:4;stroke-linecap:round}.scene .key.on{stroke:var(--solar)}
.scene text{font-size:15px;fill:var(--label2)}.scene :is(.end text,.end,.watt,.volt){text-anchor:end}
.scene .big{font-size:32px;font-weight:500;letter-spacing:-.03em;fill:var(--label)}
.scene .watt{font-size:16px;font-weight:600;fill:var(--label)}
.scene .say :is(.track,.level){stroke-linecap:round}.scene .idle .big{fill:var(--label2)}
.scene .say.odd :is(.big,text:last-child){fill:var(--orange)}
.scene text.on{font-size:16px;fill:var(--label)}.scene text.on.end{font-size:19px;font-weight:600}
.w-strip{display:grid;grid-template-columns:auto minmax(0,1fr) auto;flex:none;height:calc(9.4 * var(--u));
  border-top:1px solid var(--sep)}
.w-main{display:flex;align-items:center;gap:calc(1.2 * var(--u));min-width:calc(33 * var(--u));white-space:nowrap;
  padding:0 calc(1.3 * var(--u)) 0 calc(1.8 * var(--u))}
.w-soc{font-size:calc(4.5 * var(--u));font-weight:600;line-height:1;letter-spacing:-.05em}
.w-soc small{margin-inline-start:.08em;font-size:.45em;font-weight:500;letter-spacing:0}
.w-when{font-size:calc(1.45 * var(--u));font-weight:600;line-height:1.3;letter-spacing:-.015em}
.w-more{display:flex;flex-direction:column;color:var(--label2)}.w-more .hw{white-space:nowrap}
/* A long name takes room from the others when it does not fit, as in a wide font. */
.lives{display:grid;grid-template-columns:repeat(6,minmax(min-content,1fr))}
.live{display:grid;grid-template-columns:minmax(min-content,1fr);align-content:center;gap:1px;padding:0 calc(.65 * var(--u));
  font-size:max(11px,calc(1.05 * var(--u)));white-space:nowrap;border-inline-start:1px solid var(--sep)}
.live b{font-size:calc(1.5 * var(--u));font-weight:600;letter-spacing:-.02em}
.live svg{display:block;width:100%;height:calc(2.7 * var(--u));margin-top:calc(.35 * var(--u))}
.live path{vector-effect:non-scaling-stroke;fill:none;stroke:var(--c);stroke-width:max(2px,calc(.1 * var(--u)))}
.live .l-area{fill:var(--c);fill-opacity:.16;stroke:none}.live .l-old{stroke:var(--label2);stroke-opacity:.6;stroke-width:max(1.5px,calc(.075 * var(--u)))}
.w-clock{display:flex;flex-direction:column;justify-content:center;gap:calc(.5 * var(--u));padding:0 calc(1.8 * var(--u));
  text-align:end;white-space:nowrap;border-inline-start:1px solid var(--sep)}
.w-time{font-size:calc(4.2 * var(--u));font-weight:300;line-height:1;letter-spacing:-.03em}
.w-time small{margin-inline-start:.25em;font-size:.38em;font-weight:500;letter-spacing:0}.w-clock:has(.w-out){gap:calc(.2 * var(--u))}.w-clock:has(.w-out) .w-time{font-size:calc(3.9 * var(--u))}
.w-date,.w-out{color:var(--label2)}.w-out b{color:var(--label);font-weight:600}
.wall .tile.msg{margin:auto;max-width:60%;background:none;gap:calc(1 * var(--u))}
.wall .tile.msg h3{font-size:calc(3.2 * var(--u))}.wall .msg p{font-size:calc(1.6 * var(--u))}
.wall .msg .ic{width:calc(6 * var(--u));height:calc(6 * var(--u))}
.wall.small{--u:1.75cqw;--v:clamp(.875rem,1.75cqw,3rem);height:auto;min-height:max(100cqw,var(--h) - var(--safe-area-inset-bottom,0px))}
.small .scene{flex:1 0 auto;aspect-ratio:1130/600;overflow:visible}
.small .w-top{position:relative;z-index:1;display:flex;align-items:center;justify-content:space-between;padding-top:calc(1.6 * var(--u))}
.small .w-main{min-width:0}.small .w-clock{border:0}
.w-vals{display:contents}
/* The whole screen: the picture takes the room that the values leave, above them or on their left. */
.small.fit{--l:var(--v);height:calc(var(--h) - var(--safe-area-inset-bottom,0px));min-height:0}
.fit .scene{flex:1 1 0;aspect-ratio:auto;min-height:0}.small.fit .live{font-size:var(--l)}
.side{display:grid;grid-template:"top top" auto "picture values" minmax(0,1fr) "lives values" auto/minmax(0,1fr) calc(21 * var(--v))}
.side .w-top{grid-area:top}.side .scene{grid-area:picture;height:100%}.side .lives{grid-area:lives}
.side .w-vals{grid-area:values;z-index:1;display:flex;flex-direction:column;min-height:0;border-inline-start:1px solid var(--sep)}
.side .vals{flex:4 1 auto;grid-template-columns:repeat(2,minmax(0,1fr))}
.side .vals.packs{flex:1 1 auto;grid-template-columns:repeat(min(3,var(--n)),minmax(0,1fr))}.side .val{justify-content:center;padding-block:.62em}.side .val small{font-size:max(11px,.93em)}.tight .val.row small{display:none}
.side .val.row{flex-wrap:wrap;gap:2px 14px}.side .val.row small{order:2;flex:1 0 100%;text-align:start;text-wrap:wrap}.side .val.row b{order:1}
.vals{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}.vals.packs{grid-template-columns:repeat(var(--n),minmax(0,1fr))}
.small :is(.vals,.lives){gap:1px;padding-top:1px;background:var(--sep)}
.small :is(.val,.live){background:var(--w-rim)}
.val{display:flex;flex-direction:column;gap:1px;min-width:0;padding:.78em 1em;font-size:var(--v);line-height:1.25}
.val .soft{display:flex;align-items:center;gap:max(6px,.4em);white-space:nowrap}
.val i{flex:none;width:.57em;height:.57em;border-radius:.2em;background:var(--c,var(--w-groove))}
.val b{font-size:1.43em;font-weight:600;letter-spacing:-.02em;white-space:nowrap}
.val.row{grid-column:1/-1;flex-direction:row;align-items:center;justify-content:space-between;padding-block:.55em}.val.row small{flex:1;text-align:end;text-wrap:balance}.val.row b{order:1}.val.row{gap:14px}
.val.idle b{color:var(--label2)}.val.odd :is(b,small){color:var(--orange)}
.val small{font-size:.93em;font-weight:400;letter-spacing:0;color:var(--label2)}
.small .lives{grid-template-columns:repeat(6,minmax(0,1fr))}
.small .live{grid-column:span 2;padding:.93em 1.28em .86em;border:0;font-size:var(--v)}
.small .live b{font-size:1.43em}.small .live svg{height:3em;margin-top:.43em}
@container (max-width:560px){.wall.small{--u:2.3cqw}.small .scene text{display:none}
  .small .w-top{flex-wrap:wrap;gap:6px 0;padding-inline:14px}.small .w-main{display:contents}
  .small .w-clock{order:2;margin-inline-start:auto;padding:0}.small .w-say{order:3;flex:1 0 100%;white-space:normal}
  .small .w-more{flex-direction:row;flex-wrap:wrap;gap:0 14px;font-size:var(--t-label)}.small .w-when{font-size:1rem}
  .small :is(.w-date,.w-out){font-size:var(--t-c1)}.vals{grid-template-columns:repeat(2,minmax(0,1fr))}
  .vals.packs .val{align-items:center;padding:10px 6px}.packs .meter{width:100%}
  .small .live{padding:11px 12px}.small .live b,.packs b{font-size:var(--t-value)}}

/* The views API and Help */
.mx th,.mx td{padding-inline:5px}
[data-view="api"] .ctl{justify-content:flex-start}
[data-mode="compact"][data-view="api"] .ctl .seg{display:grid}
.an{max-width:80em;margin:12px 4px 16px;font-size:var(--t-c1);line-height:1.45;color:var(--label2)}
.cps{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px}
.cps button{display:inline-flex;align-items:center;gap:7px;min-height:40px;padding:0 13px;border:1px solid var(--sep);
  border-radius:12px;background:none;color:var(--label);font:inherit;font-size:var(--t-label);font-weight:600;cursor:pointer;-webkit-tap-highlight-color:transparent}
.cps button[aria-checked="true"]{background:var(--fill);border-color:var(--label)}
.cps button:disabled{opacity:.4;cursor:default}
.mk{position:relative;font-weight:600;font-variant-numeric:tabular-nums}
.mk.col{display:inline-block;margin:-3px -7px;padding:1px 6px;border:1px solid;border-radius:6px;color:var(--c)}
.cps .mk.col{margin:0 -4px 0 0}
.k-several,.k-other{--c:var(--several)}.k-absent{--c:var(--absent)}.k-extra{--c:var(--extra)}.k-tested{--c:var(--green)}
[data-mode="compact"] .mx .mk{margin:-2px -4px;padding:1px 4px}
.o-a_t_main{order:1}.o-a_t_cells{order:3}.o-a_t_solar{order:4}.o-a_t_write{order:10}
.nums small{display:block;margin-top:1px;font-size:var(--t-c2,11px);font-weight:400;color:var(--label2);white-space:normal}
.nums .ky{padding-block:7px;color:var(--label);font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.nums td{vertical-align:top}.nums td.dim{padding-block:7px}
[data-mode="compact"] .mx table{font-size:11px}[data-mode="compact"] .mx th,[data-mode="compact"] .mx td{padding-inline:3px}
[data-mode="compact"] .mx tbody th{min-width:0}[data-mode="compact"] .mx tr>:first-child{padding-inline-start:10px}
[data-mode="compact"] .mx tr>:last-child{padding-inline-end:10px}
.words .an{margin:0 4px 8px}
.words tbody tr:first-child>*{border-top:0}
.words.tbl th{width:33%;min-width:0;padding-block:8px;color:var(--label);font-weight:600;vertical-align:top;white-space:normal}
[data-mode="compact"] .words.tbl th{width:39%}
.words.tbl td{padding-block:8px;color:var(--label2);font-weight:400;text-align:start;vertical-align:top;overflow-wrap:anywhere}
.words td .mk{display:table;margin:0 0 5px;color:var(--label)}.words td .mk.col{margin:-1px 0 5px;color:var(--c)}
.help .tbl.tbl{order:0}
.tile.msg{display:flex;flex-direction:column;align-items:flex-start;gap:8px;max-width:640px;padding:28px}
.msg .ic{width:44px;height:44px;margin:-6px 0 -2px -3px;color:var(--orange)}.tile.msg h3{font-size:24px}
.msg p{margin:0;font-size:var(--t-body);line-height:1.45;overflow-wrap:anywhere}
.btn{min-height:44px;margin:10px 0 0;padding:0 16px;border:0;border-radius:12px;background:var(--fill);color:var(--label);
  font:inherit;font-size:var(--t-label);font-weight:600;cursor:pointer}
.load{display:grid;grid-template-columns:7fr 5fr;gap:14px}
.load i{height:150px;border-radius:18px;background:var(--group);animation:wait 1.6s ease-in-out infinite}
.load i:nth-child(-n+2){height:330px}@keyframes wait{50%{opacity:.45}}
.status{display:flex;flex-direction:column;align-items:center;gap:6px;padding:32px 16px;text-align:center}
.status .sd{max-width:46em;font-size:var(--t-foot);color:var(--label2);overflow-wrap:anywhere}
${DYNAMIS_CSS_CTL}
@media (pointer:coarse){.vb{min-width:44px;min-height:44px}.cps button{min-height:44px}.flt{min-height:44px}.flt input{font-size:16px}
  .when .seg button,.pk,.cbtn{min-height:44px}.nav{width:44px;height:44px}.zx{width:44px;height:44px}.zt{height:32px;border-radius:16px}.zr{border-radius:16px}.zh{top:4px}}
@media (hover:hover) and (pointer:fine){.dash button:hover b{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px}
  .can b,.hours b{text-decoration:none}button.vb:hover{text-decoration:underline}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important;animation:none!important}}
@media (prefers-contrast:more){.dynamis{--sep:var(--label2);--label2:var(--label)}.tile,.tw
  {box-shadow:inset 0 0 0 1px var(--label2)}}
@media (forced-colors:active){.tabs button[aria-current]{border:2px solid Highlight}.tile,.tw,.meter,.can{border:1px solid CanvasText}.mk.col{outline:1px solid CanvasText}
  .cps button{border:1px solid ButtonText}.cps button[aria-checked="true"]{border:2px solid Highlight}.meter span,.can span,.hours b,.dot,.street,.sky,.angles,svg.c,.lk-i
  {forced-color-adjust:none}}
`;
