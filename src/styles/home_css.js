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
.scene :is(.track,.level,.lattice,.leg,.mast,.wire,.slats){fill:none}
.scene :is(.track,.level){stroke-width:4;stroke:var(--w-track)}.scene .level{stroke:var(--lamp)}
.tiny :is(.track,.level){stroke-width:2}
.scene .glass{fill:var(--w-glass);stroke:var(--w-frame);stroke-width:2}.scene .glass.on{fill:var(--w-sun)}
.scene .lattice{stroke:#fff;stroke-opacity:.28;stroke-width:1.2}.scene .leg{stroke:var(--w-leg);stroke-width:3}
.scene .thin .glass{stroke-width:1.2}.scene .thin .leg{stroke-width:1.5}
.scene .mast{stroke:var(--w-mast);stroke-width:2;stroke-linecap:round}
.scene .mast.fine{stroke-width:1;stroke-opacity:.8}
.scene .wire{stroke:var(--w-mast);stroke-width:.8}.scene .behind{opacity:.5}.behind .mast{stroke-width:1.5}
.behind .mast.fine{stroke-width:.7}
.scene .tube{fill:var(--w-tube)}.scene .tube.dark{fill:var(--w-tube-dark)}
.scene .base{fill:var(--w-groove);opacity:.6}.scene .base.on{fill:var(--c);opacity:.45}
.scene .door{fill:var(--w-door);stroke:var(--w-door-edge);stroke-width:.8}
.scene .slats{stroke:var(--w-slats);stroke-width:1.3}
.scene .sign{fill:#ffd60a;stroke:#1c1c1e;stroke-width:.7}.scene .bolt{fill:#1c1c1e}
.scene .shadow{fill:#000;opacity:.3}.scene .dim{fill:#000;fill-opacity:.2}
`;
