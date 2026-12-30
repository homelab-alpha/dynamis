// The values that the battery does not report: averages, efficiencies, and times. Mixed into DynamisCard (see
// card/assemble.js).

class DynamisCardCalculate {
  /** Average of the values that are known; null when none is known. */
  _average(list) {
    const known = list.filter((x) => x !== null);
    return known.length ? this._sum(...known) / known.length : null;
  }

  /**
   * How much of the power that goes in comes out, in %; null when the battery waits. While the battery charges, the
   * power into the battery counts as output.
   */
  _efficiency(m) {
    const into = this._sum(m.pv, m.acIn);
    if (into === null || m.power === null) return null;
    let [a, b] = [null, null];
    if (m.state === "charging") [a, b] = [m.power, into];
    if (m.state === "discharging") [a, b] = [m.acOut, into + m.discharge];
    return a > 0 && b > 0 ? Math.min(100, (a / b) * 100) : null;
  }

  /**
   * The moment at which the battery is full or at the reserve, or null. The power is measured at the battery, after the
   * loss of the inverter, so that loss must not count again. Without the values for that, the charging time that the
   * battery reports. Its discharging time runs until 0 %, not until the reserve, so it is no replacement.
   */
  _end(m) {
    if (m.state === "standby") return null;
    const charging = m.state === "charging";
    if (m.stored !== null && (charging || m.usable !== null)) {
      const kwh = charging ? Math.max(0, m.capacity - m.stored) : m.usable;
      const end = kwh > 0 ? this._endAt(kwh, [m.state, m.capacity, m.reserve].join()) : null;
      if (end !== null || !charging) return end;
    }
    const own = charging ? this._val("battery_remaining_charging_time") : null;
    return own ? Date.now() + own * 60000 : null;
  }

  /** The usable energy, or what is wrong when the charge is low. */
  _energyStatus(m) {
    if (m.soc === null) return "–";
    const low = DYNAMIS_CHARGE_STATUS.find(([limit]) => m.soc <= limit);
    if (low) return this._t(low[1]);
    if (m.reserve !== null && m.soc <= m.reserve) return this._t("e_reserve");
    if (m.soc >= 100) return this._t("e_full");
    return m.usable === null ? "–" : `${this._num(m.usable, 2)} kWh`;
  }

  /**
   * The rows of the table with calculated values. The names are those of the calculated sensors of the integration
   * (custom_components/dynamis/calculated.py), so the card can open their history. Keep both calculations the same.
   */
  _calculated(m) {
    const field = (name) => m.packs.map((p) => this._val(this._packName(p.i, name)));
    const cells = m.packs.flatMap((p) => p.cells);
    const currents = m.packs.map((p) => p.current);
    const cell = this._average(cells);
    const current = this._average(currents);
    // Only the solar inputs with panels count.
    const installed = (x) => Number(this._config[`solar_power_${x.n}`]);
    const used = m.mppt.filter((x) => installed(x) > 0);
    const solar = used.reduce((sum, x) => sum + installed(x), 0);
    const power = this._total(used.map((x) => x.power));
    const cycles = m.packs[0].cycles;
    const days = cycles === null ? null : Math.max(0, Math.trunc(this._config.battery_cycles - cycles));
    return {
      battery_usable_energy_status: this._energyStatus(m),
      battery_time_remaining_historical_data: m.minutes,
      battery_completion_time: m.end === null ? "–" : this._moment(new Date(m.end)),
      battery_power_average: cell === null || current === null ? null : cell * current,
      battery_packs_voltage: this._total(cells),
      battery_packs_voltage_average: this._average(m.packs.map((p) => p.voltage)),
      battery_cells_voltage_average: cell,
      battery_packs_current: this._total(currents),
      battery_packs_current_average: current,
      battery_packs_soc_average: this._average(m.packs.map((p) => p.soc)),
      battery_packs_temperature_average: this._average(m.packs.map((p) => p.temperature)),
      battery_packs_temperature_mos_average: this._average(field("temperature_mos")),
      battery_packs_electric_heating_temperature_average: this._average(field("electric_heating_temperature")),
      mppt_temperature_average: this._average(m.mppt.map((x) => x.temperature)),
      // Without the installed power of the panels there is nothing to compare with, so the row stays away.
      solar_panels_performance: solar > 0 ? (power === null ? null : (power / solar) * 100) : undefined,
      inverter_efficiency: m.efficiency,
      dc_round_trip_efficiency: m.roundDc,
      ac_round_trip_efficiency: m.roundAc,
      conversion_loss: m.loss,
      battery_lifespan_remaining_days: days,
      battery_estimated_end_date:
        days === null ? "–" : this._day(new Date(this._midnight(this._inDays(days)) + 12 * DYNAMIS_HOUR_MS)),
    };
  }
}
