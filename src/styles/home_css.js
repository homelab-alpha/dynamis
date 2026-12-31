// Styles of a home (DYNAMIS_CSS_HOME), for the wall display and for its picture in the visual editor.

const DYNAMIS_CSS_HOME = `
.scene path{stroke-linejoin:round}
.scene .b1{fill:var(--w-top)}.scene .b2{fill:var(--w-front)}.scene .b3{fill:var(--w-side)}
.scene .edge{fill:none;stroke:var(--w-edge);stroke-width:1.2}
.scene .pane{fill:var(--w-pane)}.scene .pane.on{fill:var(--w-lit)}
.scene .rf{fill:var(--o-roof)}.scene .rs{fill:var(--o-roof-side)}
.scene :is(.rail,.wave,.branch,.cable,.pole,.iron){fill:none;stroke-linecap:round}
.scene .rail{stroke:var(--o-rail);stroke-width:1.2}.scene .wave{stroke:var(--o-wave);stroke-width:1.6;opacity:.8}
.scene .pool{fill:var(--o-pool)}.scene .water{fill:var(--o-water)}
.scene .shadow{fill:#000;opacity:.3}.scene .dim{fill:#000;fill-opacity:.2}
`;
