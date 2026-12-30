// Calculates what the card shows from the sensors. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardModel {
  /** Adds the values that are known; null when none is known. */
  _sum(...v) {
    const known = v.filter((x) => x !== null);
    return known.length ? known.reduce((a, b) => a + b, 0) : null;
  }

  /** Adds the values; null when one is missing, because the total would be too low. */
  _total(list) {
    return list.length && list.every((x) => x !== null) ? this._sum(...list) : null;
  }

  _model() {
    const v = (n) => this._val(n);
    const m = {};
    m.soc = v("battery_soc_high_precision");
    m.socDec = 1;
    if (m.soc === null) {
      m.soc = v("battery_soc_total");
      m.socDec = 0;
    }
    m.capacity = v("battery_capacity");
    m.reserve = v("backup_reserve_soc");
    m.stored = m.capacity !== null && m.soc !== null ? (m.capacity * m.soc) / 100 : null;
    m.usable = m.stored !== null && m.reserve !== null ? (m.capacity * Math.max(0, m.soc - m.reserve)) / 100 : null;

    // The battery reports charging as a negative power.
    const raw = v("battery_power");
    m.power = raw === null ? null : Math.abs(raw);
    m.charge = raw === null ? null : Math.max(0, -raw);
    m.discharge = raw === null ? null : Math.max(0, raw);
    // The power decides the state, as it does for the arrows: with little sun the battery reports "Standby" while it
    // charges. Without the power, the state that the battery reports.
    const said = { Charging: "charging", Discharging: "discharging" }[this._txt("battery_operating_state")];
    m.state = raw === null ? said || "standby" : !this._flows(raw) ? "standby" : raw < 0 ? "charging" : "discharging";
    m.pv = v("pv_output");
    m.acIn = v("ac_input");
    m.acOut = v("ac_output");
    m.bypass = v("bypass_power");

    // Power through the inverter, positive from the AC side to the DC side.
    const all = (...x) => x.every((y) => y !== null);
    m.dcFlow = all(raw, m.pv) ? m.charge - m.discharge - m.pv : null;
    m.acFlow = all(m.acIn, m.acOut) ? m.acIn - m.acOut : null;
    const loss = all(raw, m.pv, m.acIn, m.acOut) ? m.pv + m.acIn + raw - m.acOut : null;
    // The values are not measured at the same moment, so a small negative result has no meaning.
    m.loss = loss !== null && loss >= 0 ? loss : null;
    m.efficiency = this._efficiency(m);
    this._trackPower(raw);
    const end = this._end(m);
    // The nearest full minute, because the card shows no seconds.
    m.end = end === null ? null : Math.round(end / 60000) * 60000;
    m.minutes = end === null ? null : Math.max(1, Math.round((end - Date.now()) / 60000));

    m.mppt = [1, 2, 3, 4].map((n) => ({
      n,
      power: v(`mppt_${n}_power`),
      voltage: v(`mppt_${n}_voltage`),
      current: v(`mppt_${n}_current`),
      temperature: v(`mppt_${n}_temperature`),
      event: this._txt(`mppt_${n}_event`),
    }));
    m.packs = this._packs().map((i) => {
      const f = (field) => v(this._packName(i, field));
      const voltage = f("voltage");
      const current = f("current");
      return {
        i,
        soc: f("soc"),
        voltage,
        current,
        power: voltage !== null && current !== null ? voltage * current : null,
        temperature: f("temperature"),
        cells: [f("cell_1_voltage"), f("cell_2_voltage")],
        cycles: f("charge_cycle"),
        heating: this._txt(this._packName(i, "electric_heating_state")),
      };
    });

    const ratio = (a, b) => (a !== null && b !== null && b > 0 ? (a / b) * 100 : null);
    m.roundDc = ratio(v("battery_discharging_total_kwh"), v("battery_charging_total_kwh"));
    m.roundAc = ratio(v("ac_output_total_kwh"), v("ac_input_total_kwh"));
    return m;
  }

  /** Events that need attention: every event of the inverter, and the events of the system that limit or stop it. */
  _warning() {
    const inv = this._txt("inverter_event");
    if (inv && inv !== "No Events") return inv;
    const sys = this._txt("system_event");
    return ["Inverter Fault", "Current Limiting", "Shutting Down", "Powered Off"].includes(sys) ? sys : null;
  }
}
