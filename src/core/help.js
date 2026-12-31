// The words that the tab Help explains. The texts are in src/i18n/<language>/card.js: `x_` is an explanation.

/**
 * The two columns of the tab Help. A table is its title and its rows. A row is the word, its explanation, and for a
 * color of the tab API its state. A word is the same translation that the other tabs show, so both stay the same.
 */
const DYNAMIS_HELP = [
  [
    [
      "dashboard",
      [
        ["x_n_street", "x_street"],
        ["x_n_angle", "x_angle"],
      ],
    ],
    [
      "t_packs",
      [
        ["main_unit", "x_main_unit"],
        ["r_battery_soc_total", "x_charge"],
        ["p_soh", "x_health"],
        ["r_master_battery_dod", "x_dod"],
        ["ready", "x_ready"],
        ["p_current", "x_current"],
        ["x_n_cells", "x_cells"],
        ["p_temperature", "x_temperature"],
        ["p_temperature_mos", "x_mosfet"],
        ["p_charge_cycle", "x_cycles"],
        ["p_electric_heating_temperature", "x_heating"],
      ],
    ],
    [
      "t_mppt",
      [
        ["x_n_mppt", "x_mppt"],
        ["h_event", "x_event"],
      ],
    ],
    [
      "t_calculated",
      [
        ["r_conversion_loss", "x_loss"],
        ["r_inverter_efficiency", "x_efficiency"],
        ["r_dc_round_trip_efficiency", "x_round_dc"],
        ["r_ac_round_trip_efficiency", "x_round_ac"],
        ["r_battery_lifespan_remaining_days", "x_life"],
      ],
    ],
    [
      "x_t_firmware",
      [
        ["x_n_bms", "x_bms"],
        ["x_n_dcdc", "x_dcdc"],
        ["x_n_pcs", "x_pcs"],
        ["x_n_ems", "x_ems"],
      ],
    ],
  ],
  [
    [
      "t_grid",
      [
        ["r_inverter_apparant_power", "x_apparent"],
        ["r_inverter_reactive_power", "x_reactive"],
        ["r_inverter_power_factor", "x_factor"],
        ["r_transformer_temperature", "x_transformer"],
        ["r_p1_meter_connection_status", "x_p1"],
      ],
    ],
    [
      "x_t_bypass",
      [
        ["t_bypass", "x_bypass"],
        ["r_backup_reserve_soc", "x_reserve"],
        ["x_n_stop", "x_stop"],
      ],
    ],
    [
      "x_t_keys",
      [
        ["key", "x_key"],
        ["a_http", "x_http"],
        ["x_n_other", "x_other"],
        ["a_tested", "x_tested"],
        ["a_docs", "x_docs"],
        ["a_register", "x_register"],
        ["a_point", "x_point"],
        ["a_bk", "x_bk"],
      ],
    ],
    [
      "x_t_api",
      [
        ["x_n_none", "x_same", "same"],
        ["x_n_orange", "x_several", "several"],
        ["x_n_purple", "x_absent", "absent"],
        ["x_n_blue", "x_extra", "extra"],
        ["x_n_green", "x_green", "tested"],
      ],
    ],
    ["x_t_data", [["x_n_orange", "x_odd"]]],
  ],
];
