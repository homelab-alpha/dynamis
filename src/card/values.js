// Reads the sensors. Mixed into DynamisCard (see card/assemble.js).

class DynamisCardValues {
  _id(name) {
    return this._config.entity_prefix + name;
  }

  /** The sensor of a value that the card calculates, or `other` while that sensor does not exist. */
  _sensorOr(name, other) {
    return this._hass.states[this._id(name)] ? name : other;
  }

  /**
   * State of a sensor as text, or null. A sensor that became unavailable keeps its last value for DYNAMIS_HOLD_MS,
   * because the battery sometimes misses one request.
   */
  _txt(name) {
    const id = this._id(name);
    this._used.add(id);
    const st = this._hass && this._hass.states && this._hass.states[id];
    if (!st) return null;
    if (!["unavailable", "unknown", "", "None"].includes(st.state)) {
      this._good[id] = st.state;
      return st.state;
    }
    const age = Date.now() - Date.parse(st.last_changed);
    if (st.state === "unavailable" && this._good[id] !== undefined && age < DYNAMIS_HOLD_MS) {
      this._held = true;
      return this._good[id];
    }
    delete this._good[id];
    return null;
  }

  /** State of a sensor as a number, or null. */
  _val(name) {
    const t = this._txt(name);
    if (t === null || t.trim() === "") return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  }

  /**
   * The solar panels on the roof, one `{ name, w, volt, wide }` for each sensor of `roof_entities`, with the power in
   * W. Null is a value that is not known, and `wide` is whether there is a sensor of the voltage. Some inverters use a
   * little power at night, which counts as 0.
   */
  _roofPowers() {
    return this._config.roof_entities.map(dynamisEntry).map(({ id, name, voltage }) => {
      const w = this._other(id, DYNAMIS_WATT, "W");
      const volt = voltage ? this._other(voltage, DYNAMIS_VOLT, "V") : null;
      return {
        name: dynamisInverter(name, this._lang()),
        w: w === null ? null : Math.max(0, w),
        volt,
        wide: !!voltage,
      };
    });
  }

  /**
   * The value of a sensor of another integration, or null. `units` has the factor of each unit, and `unit` is the usual
   * one.
   */
  _other(id, units, unit) {
    this._used.add(id);
    const st = this._hass && this._hass.states && this._hass.states[id];
    if (!st || st.state.trim() === "") return null;
    const v = Number(st.state) * units[(st.attributes || {}).unit_of_measurement || unit];
    return Number.isFinite(v) ? v : null;
  }

  /**
   * Whether the battery has solar inputs (MPPT). The SolidFlex 2000 ECO has none, and then its own sensor says 0.
   * Without that sensor, a battery that reports nothing for all its inputs has none.
   */
  _hasInputs() {
    const count = this._val("number_of_solar_inputs");
    if (count !== null) return count > 0;
    const known = (n) => ["power", "voltage", "event"].some((field) => this._txt(`mppt_${n}_${field}`) !== null);
    return [1, 2, 3, 4].some(known) || this._val("battery_power") === null;
  }

  /** The power of all panels on the roof together, or null while no sensor has a value. */
  _roofPower() {
    return this._sum(...this._roofPowers().map(({ w }) => w));
  }

  /** Name of the sensor of a pack; index 0 is the main unit. */
  _packName(i, field) {
    return `${i ? `battery_pack_${i}` : "master_battery"}_${field}`;
  }

  /**
   * The packs next to the main unit. Automatic: the packs that report a charge and a voltage above zero, because a
   * pack that is not there has no value or only zeros.
   */
  _packs() {
    const own = String(this._config.packs);
    const all = [1, 2, 3, 4, 5];
    if (own !== "auto") return [0, ...all.slice(0, Number(own))];
    // Without an answer of the battery there are no values, so the packs that have sensors count.
    if (this._status() === "off")
      return [0, ...all.filter((i) => this._hass.states[this._id(this._packName(i, "soc"))])];
    const there = (i) => this._val(this._packName(i, "soc")) !== null && this._val(this._packName(i, "voltage")) > 0;
    return [0, ...all.filter(there)];
  }

  /**
   * Time of the last change of the sensors that the card shows. Home Assistant only tells when a value changed, not
   * when it was read again, so an idle battery can have an old time.
   */
  _updated() {
    let t = 0;
    for (const id of this._used) {
      const st = this._hass.states[id];
      // The weather and the panels on the roof are not about the battery.
      const others = this._config.roof_entities.map(dynamisEntry).flatMap((roof) => [roof.id, roof.voltage]);
      if ([this._config.weather_entity, ...others].includes(id)) continue;
      if (!st || st.state === "unavailable") continue;
      t = Math.max(t, Date.parse(st.last_updated) || 0);
    }
    return t ? new Date(t) : null;
  }

  /** loading | none (no such sensors) | off (all unavailable) | ok */
  _status() {
    if (!this._hass || !this._hass.states) return "loading";
    const main = ["battery_operating_state", "battery_soc_total", "battery_power"];
    if (!main.some((n) => this._hass.states[this._id(n)])) {
      main.forEach((n) => this._used.add(this._id(n)));
      return "none";
    }
    return main.map((n) => this._txt(n)).some((v) => v !== null) ? "ok" : "off";
  }
}
