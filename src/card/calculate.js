// The values that the battery does not report, such as the time that remains. Mixed into DynamisCard (see
// card/assemble.js).

class DynamisCardCalculate {
  /**
   * The moment at which the battery is full or at the reserve, or null. The power is measured at the battery, after the
   * loss of the inverter, so that loss must not count again.
   */
  _end(m) {
    if (m.state === "standby") return null;
    const full = m.stored === null ? null : Math.max(0, m.capacity - m.stored);
    const kwh = m.state === "charging" ? full : m.usable;
    return kwh > 0 ? this._endAt(kwh, [m.state, m.capacity, m.reserve].join()) : null;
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
   * (custom_components/dynamis/calculated.py). The card reads those sensors, except for the end time and the usable
   * energy, which it shows in its own language, and the conversion loss, of which the sensor is off by default. Keep
   * those calculations the same as in the integration.
   */
  _calculated(m) {
    const performance = this._val("solar_panels_performance");
    const days = this._val("battery_lifespan_remaining_days");
    return {
      // The sensor of the battery always reports 0%.
      depth_of_discharge: m.soc === null ? null : 100 - m.soc,
      battery_usable_energy_status: this._energyStatus(m),
      battery_time_remaining_historical_data: m.minutes,
      battery_completion_time: m.end === null ? "–" : this._moment(new Date(m.end)),
      // Without the installed power of the panels the sensor has no value, so the row stays away.
      solar_panels_performance: performance === null ? undefined : performance,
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
