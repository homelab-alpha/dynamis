// Calculates what the card shows from the sensors. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardModel {
  /** True when this power is a flow and not only noise. */
  _flows(w) {
    return w !== null && Math.abs(w) >= DYNAMIS_IDLE_W;
  }

  /** Adds the values that are known; null when none is known. */
  _sum(...v) {
    const known = v.filter((x) => x !== null);
    return known.length ? known.reduce((a, b) => a + b, 0) : null;
  }

  /** Adds the values; null when one is missing, because the total would be too low. */
  _total(list) {
    return list.length && list.every((x) => x !== null) ? this._sum(...list) : null;
  }

  /**
   * The way of the power between the grid, the home, and the battery. Everything goes through the home, because the
   * battery is connected to the power of the home: the sun and the grid feed the home first, and then the battery. Only
   * what the home and the battery do not take goes to the grid.
   * - `meter` is the power of the smart meter, or null without one. It is positive while power comes from the grid, and
   *   negative while it goes back.
   * - `home` is the power from the grid to the home, or back to it (negative). Without a meter, only the power that
   *   goes on to the battery is known.
   * - `line` is the power from the battery to the home, or from the home to the battery (negative). `sun` is whether
   *   most of that comes from the sun.
   * - `use` is what the home uses, or null when it is not known.
   */
  _net(m) {
    const connected = this._txt("p1_meter_connection_status") !== "Disconnected" && !this._bypass(m).cut;
    const meter = connected ? this._val("p1_meter_power") : null;
    const take = m.acIn || 0;
    const line = m.home === null ? (take ? -take : null) : m.home - take;
    if (meter === null) return { meter, home: take, line, sun: false, use: null };
    const own = this._config.roof_entities.length ? this._roofPower() : 0;
    // Less than nothing means that there is another source, such as solar panels without a sensor.
    const use = m.home === null || m.acIn === null || own === null ? null : meter + own + m.home - m.acIn;
    return {
      meter,
      home: Math.abs(meter) < DYNAMIS_METER_W ? 0 : meter,
      line,
      // What the battery takes and does not come from the grid, comes from the sun.
      sun: take - Math.max(0, meter) > take / 2,
      use: use !== null && use >= 0 ? use : null,
    };
  }

  _model() {
    const v = (n) => this._val(n);
    const m = {};
    m.soc = v("battery_soc_high_precision");
    m.socDec = 2;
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
    // A battery without solar inputs has no panels, so they count as 0 and do not show.
    const inputs = this._hasInputs();
    m.pv = inputs ? v("pv_output") : 0;
    m.acIn = v("ac_input");
    m.acOut = v("ac_output");
    m.bypass = v("bypass_power");
    // The AC output also has the power of a device on the bypass (measured with a battery), so the home gets the rest.
    // With a microinverter the bypass is no output.
    const { micro, w } = this._bypass(m);
    m.device = m.acOut === null ? null : micro ? 0 : Math.min(w || 0, Math.max(0, m.acOut));
    m.home = m.acOut === null ? null : m.acOut - m.device;

    m.net = this._net(m);

    const all = (...x) => x.every((y) => y !== null);
    const loss = all(raw, m.pv, m.acIn, m.acOut) ? m.pv + m.acIn + raw - m.acOut : null;
    // The values are not measured at the same moment, so a small negative result has no meaning.
    m.loss = loss !== null && loss >= 0 ? loss : null;
    this._trackPower(raw);
    const end = this._end(m);
    // The nearest full minute, because the card shows no seconds.
    m.end = end === null ? null : Math.round(end / 60000) * 60000;
    m.minutes = end === null ? null : Math.max(1, Math.round((end - Date.now()) / 60000));

    m.mppt = (inputs ? [1, 2, 3, 4] : []).map((n) => ({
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
        soh: f("soh"),
        voltage,
        current,
        power: voltage !== null && current !== null ? voltage * current : null,
        temperature: f("temperature"),
        mos: f("temperature_mos"),
        heater: f("electric_heating_temperature"),
        cells: [f("cell_1_voltage"), f("cell_2_voltage")],
        cycles: f("charge_cycle"),
      };
    });

    // The integration calculates these.
    m.efficiency = v("inverter_efficiency");
    m.roundDc = v("dc_round_trip_efficiency");
    m.roundAc = v("ac_round_trip_efficiency");
    return m;
  }
}
