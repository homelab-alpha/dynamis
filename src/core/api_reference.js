// The numbers in the documentation of Indevolt, for the tab API. The card itself uses only the keys
// in core/shared.js. All numbers were compared with the documentation by script on December 31, 2026:
// https://docs.indevolt.com, "Open data".

/**
 * A row of `packs` (main unit and pack 1 to 5) and `inputs` (MPPT 1 to 4): the translation, the numbers, the name at
 * Indevolt with the type for Modbus, and the unit. A row of `lists`: the translation, the numbers as text, the name,
 * the unit, and for Modbus the access: `R` to read, `RW` to read and write. `write` only changes the battery.
 */
const DYNAMIS_API = {
  // The HTTP API. MQTT has the same numbers.
  http: {
    packs: [
      ["p_soc", [9000, 9016, 9035, 9054, 9149, 9202], "Batt SOC"],
      ["p_soh", [9002, 9018, 9037, 9056, 9151, 9204], "SoH"],
      ["p_voltage", [9004, 9020, 9039, 9058, 9153, 9206], "V"],
      ["p_current", [9013, 19173, 19174, 19175, 19176, 19177], "A"],
      ["a_current_second_key", [null, null, null, null, null, 9267], "A"],
      ["p_cell_1_voltage", [9009, 9021, 9040, 9059, 9154, 9219], "Batt Cell1 V"],
      ["p_cell_2_voltage", [9011, 9023, 9042, 9061, 9156, 9222], "Batt Cell2 V"],
      ["p_temperature", [9012, 9030, 9049, 9068, 9163, 9216], "Batt Temp"],
      ["a_coldest_cell", [null, 9028, 9047, 9066, 9161, 9214], "CellTmpMin", "°C"],
      ["r_battery_operating_state", [9079, 9095, 9111, 9127, 9143, 9278], "DC/DC state"],
      ["p_electric_heating_state", [9080, 9096, 9112, 9128, 9144, 9279], "electric heating state"],
      ["p_electric_heating_temperature", [9081, 9097, 9113, 9129, 9145, 9280], "electric heating temperature"],
      ["p_electric_heating_power", [9082, 9098, 9114, 9130, 9146, 9281], "electric heating power"],
      ["p_charge_cycle", [9003, 9019, 9038, 9057, 9152, 9205], "NCyc"],
      ["p_bms_firmware_version", [1109, 1137, 1139, 1141, 1143, 1099], "BMS version"],
      ["p_dc_dc_firmware_version", [1120, 1136, 1138, 1140, 1142, 1098], "MPPT / DCDC version"],
      ["r_device_serial_number", [9008, 9032, 9051, 9070, 9165, 9218], "SN"],
    ],
    inputs: [
      ["p_voltage", [1600, 1601, 1602, 1603], "DCV"],
      ["p_current", [1632, 1633, 1634, 1635], "DCA"],
      ["p_power", [1664, 1665, 1666, 1667], "DCW"],
      ["r_battery_operating_state", [26910, 26911, 26912, 26913], "DCSt"],
      ["a_state_old_key", [7119, 7124, 7126, 7127], "DCSt"],
      ["h_event", [8138, 8102, 8132, 8133], "DCEvt"],
    ],
    lists: {
      t_battery: [
        ["r_battery_operating_state", "6001", "BatteryState", ""],
        ["r_battery_power", "6000", "BatteryPower", "W"],
        ["r_battery_soc_total", "6002", "Battery SOC Total", "%"],
        ["r_battery_soc_high_precision", "9405", "Total SOC", "%"],
        ["r_battery_capacity", "142", "Rated Capacity", "kWh"],
        ["a_charging_time", "11019", "ChargeLeftTime", "min"],
        ["a_discharging_time", "11020", "DischargeLeftTime", "min"],
        ["a_highest_charging_power", "114", "Maximum charge power", "W"],
        ["a_highest_discharging_power", "115", "Maximum discharge power", "W"],
        ["a_highest_number_of_strings", "6010", "Maximum number of strings", ""],
      ],
      t_energy: [
        ["r_battery_charging_daily_kwh", "6004", "Day_B Charge Energy", "kWh"],
        ["r_battery_discharging_daily_kwh", "6005", "Day_B disCharge Energy", "kWh"],
        ["r_pv_generation_daily_kwh", "1502", "WH", "kWh"],
        ["r_battery_charging_total_kwh", "6006", "B Charge Energy", "kWh"],
        ["r_battery_discharging_total_kwh", "6007", "B disCharge Energy", "kWh"],
        ["r_pv_generation_total_kwh", "1505", "Cumulative Production", "Wh"],
        ["r_ac_input_total_kwh", "2107", "ActInWh", "kWh"],
        ["a_ac_input_energy", "11007", "AC_WH_input", "Wh"],
        ["r_ac_output_total_kwh", "2104", "Total AC Output Energy", "kWh"],
        ["a_on_grid_output_today", "11036", "Day On_Grid output energy", "Wh"],
        ["a_off_grid_output_today", "11037", "Day Off_Grid output energy", "Wh"],
        ["a_off_grid_output_total", "2105", "Total off-grid bypass output energy", "kWh"],
      ],
      a_t_solar: [
        ["r_battery_power", "1501", "Total DC Output Power", "W"],
        ["a_power_second_key", "8500", "PV total power", ""],
        ["r_number_of_solar_inputs", "120", "Maximum MPPT Channels", ""],
        ["a_rated_power", "11031", "MPPT rated power", "W"],
      ],
      t_grid: [
        ["r_grid_voltage", "2600", "Grid voltage", "V"],
        ["r_grid_frequency", "2612", "Grid voltage", "Hz"],
        ["r_ac_input", "2101", "Total AC Input Power", "W"],
        ["r_ac_output", "2108", "Total AC Output Power", "W"],
        ["a_ac_output_second_key", "2278", "ACOutW", "W"],
        ["a_home_use", "5000", "HomeUseW", "W"],
        ["r_inverter_power", "2275", "INV input power", "W"],
        ["a_inverter_current", "2086", "AphA", "A"],
        ["a_inverter_voltage", "2083", "PhVphA", "V"],
        ["r_inverter_frequency", "2095", "Hz", "Hz"],
        ["r_inverter_apparant_power", "2098", "VA", "VA"],
        ["r_inverter_reactive_power", "2097", "VAr", "var"],
        ["r_inverter_power_factor", "2099", "PF", ""],
        ["r_inverter_event", "8100", "Evt1", ""],
        ["r_p1_meter_connection_status", "7120", "MeterState", ""],
        ["r_p1_meter_power", "11016", "MeterPu", "W"],
        ["a_rated_output", "4", "Rated output power", "W"],
        ["a_highest_active_power", "614", "Maximum active power", "W"],
        ["a_on_grid_rated_power", "11032", "On Grid rated power", "W"],
        ["a_off_grid_rated_voltage", "11028", "Off Grid rated voltage", "V"],
        ["a_off_grid_rated_frequency", "11029", "Off Grid rated frequency", "Hz"],
        ["a_off_grid_rated_power", "11030", "Off Grid rated power", "W"],
      ],
      t_bypass: [
        ["r_bypass_status", "680", "Bypass enable", ""],
        ["a_key_load", "64100", "key load enable", ""],
        ["r_bypass_operating_mode", "11039", "Bypass mode", ""],
        ["r_bypass_power", "667", "Bypass power", "W"],
        ["r_bypass_output_daily_wh", "9285", "Day - AC OUT discharge energy", "Wh"],
        ["r_bypass_output_total_wh", "9284", "AC OUT discharge energy", "Wh"],
        ["r_master_battery_bypass_input_daily_wh", "11035", "Day Microinverter generation energy", "Wh"],
        ["r_master_battery_bypass_input_total_wh", "11034", "Microinverter generation energy", "Wh"],
      ],
      t_limits: [
        ["r_backup_reserve_soc", "6105", "BackUpSoc", "%"],
        ["r_maximum_ac_output_limit", "11011", "AC max discharge power", "W"],
        ["r_grid_feed_in_power_limit", "11010", "FeedBack Power", "W"],
        ["r_inverter_input_power_limit", "11009", "ACchargeSpeed", "W"],
        ["r_grid_charging_status", "2618", "GridChargeEnable", ""],
        ["r_light_status_indicator", "7171", "LED light strip enable", ""],
        ["r_battery_calibration_interval", "8646", "Force Full Charge Interval", "d"],
        ["r_battery_calibration_start_time", "8647", "Force Full Charge Start Time", ""],
        ["a_calibration_power", "2802", "Forced AC charge power", "W"],
        ["a_standby_timeout", "632", "Standby timeout", ""],
        ["a_deep_sleep_start", "35001", "Deep Sleep start Time hour-min", ""],
        ["a_deep_sleep_end", "35002", "Deep Sleep stop Time hour-min", ""],
      ],
      t_system: [
        ["r_operating_mode", "7101", "SystemMode", ""],
        ["r_system_event", "11006", "St", ""],
        ["r_cluster_role", "606", "Master-slave identification", ""],
        ["r_cluster_type", "669", "system Parallel Type", ""],
        ["a_real_time_command", "6107", "Realtime Control Order", ""],
        ["a_real_time_power", "6109", "Realtime Control Power", "W"],
        ["a_real_time_end_charge", "6108", "Realtime Control end SOC", "%"],
        ["a_load_points_1_to_48", "26000–26047", "Load point", "W"],
        ["a_clock", "11008", "Time year-month", ""],
        ["r_master_battery_ems_firmware_version", "1118", "EMS Version", ""],
        ["r_master_battery_pcs_firmware_version", "1119", "Inverter Version", ""],
        ["a_firmware_modbus", "1127", "Modbus Version", ""],
        ["r_device_serial_number", "0", "Device SN", ""],
      ],
    },
    write: [
      ["r_backup_reserve_soc", "6505", "BackUpSoc", "%"],
      ["r_maximum_ac_output_limit", "1147", "Max AC Output Power Setting", ""],
      ["r_grid_feed_in_power_limit", "11010, 1146", "FeedBack Power", ""],
      ["r_inverter_input_power_limit", "11009, 1138", "ACchargeSpeed", ""],
      ["r_grid_charging_status", "2618, 1143", "GridChargeEnable", ""],
      ["a_backup_charge", "1142", "Backup SOC Setting", ""],
      ["r_p1_meter_power", "15203, 15204", "MeterPu", ""],
      ["a_smart_socket", "18000", "SmartSocketState", ""],
      ["a_smart_socket_power", "18001", "SmartSocketP", ""],
      ["a_deep_sleep_start_and_end", "35001, 35002", "Deep Sleep Time", ""],
      ["r_light_status_indicator", "35005, 7265", "LED light strip enable", ""],
      ["r_bypass_status", "7266", "Bypass Setting", ""],
      ["a_calibration", "8646, 8647, 2802", "Force Full Charge", ""],
      ["r_operating_mode", "4, 47005", "SystemMode, Mode Setting", ""],
      ["a_real_time_control", "47015–47017", "State, Power, SOC Setting", ""],
      ["a_load", "1", "Load Setting", ""],
      ["a_load_points_1_to_48", "12197–12244", "Load point", ""],
    ],
  },
  modbus: {
    packs: [
      ["p_soc", [7593, 7594, 7595, 7596, 7597, 7598], "Pack SOC, uint16, × 0.1"],
      ["p_soh", [6007, 6119, 6231, 6343, 6455, 6730], "SoH, uint16"],
      ["p_voltage", [6010, 6122, 6234, 6346, 6458, 6733], "V, uint16, × 0.01"],
      ["p_current", [6108, 6220, 6332, 6444, 6556, 6831], "A, int16, × 0.01"],
      ["a_coldest_cell", [6018, 6130, 6242, 6354, 6466, 6741], "CellTmpMin, int16", "°C"],
      ["r_battery_operating_state", [6588, 6620, 6652, 6684, 6716, 6860], "DC/DC state, uint16"],
      ["p_electric_heating_state", [6593, 6625, 6657, 6689, 6721, 6865], "electric heating state, enum16"],
      ["p_electric_heating_temperature", [6594, 6626, 6658, 6690, 6722, 6866], "electric heating temperature, int16"],
      ["p_electric_heating_power", [6595, 6627, 6659, 6691, 6723, 6867], "electric heating power, uint16"],
      ["p_charge_cycle", [6008, 6120, 6232, 6344, 6456, 6731], "NCyc, uint32"],
      ["p_bms_firmware_version", [71, 93, 95, 97, 99, 10001], "BMS version, uint16"],
      ["p_dc_dc_firmware_version", [73, 92, 94, 96, 98, 10000], "MPPT / DCDC version, uint16"],
      ["r_device_serial_number", [6022, 6134, 6246, 6358, 6470, 6745], "SN, string"],
    ],
    inputs: [
      ["p_voltage", [2220, 2240, 2261, 2281], "DCV, uint16, × 0.1"],
      ["p_current", [2219, 2239, 2260, 2280], "DCA, uint16, × 0.01"],
      ["p_power", [2221, 2241, 2262, 2282], "DCW, uint16"],
      ["r_battery_operating_state", [null, 2247, 2268, 2288], "DCSt, enum16"],
      ["h_event", [2228, 2248, 2269, 2289], "DCEvt, bitfield32"],
    ],
    lists: {
      t_battery: [
        ["r_battery_operating_state", "6563", "BatteryState, enum16", "", "R"],
        ["r_battery_power", "6564", "BatteryPower, int16", "W", "R"],
        ["r_battery_soc_high_precision", "7599", "Total SOC, uint16, × 0.1", "%", "R"],
        ["r_battery_capacity", "89", "Rated Capacity, uint16", "Wh", "R"],
        ["a_charging_time", "1282", "ChargeLeftTime, uint16", "min", "R"],
        ["a_discharging_time", "1283", "DischargeLeftTime, uint16", "min", "R"],
        ["a_highest_charging_power", "90", "Maximum charge power, uint16", "W", "R"],
        ["a_highest_discharging_power", "91", "Maximum discharge power, uint16", "W", "R"],
        ["a_highest_number_of_strings", "80", "Maximum number of strings, uint16", "", "R"],
        ["a_time_since_full", "7600", "no fully charge time, uint16", "h", "R"],
      ],
      t_energy: [
        ["r_battery_charging_daily_kwh", "7519", "Day_B Charge Energy, uint32", "Wh", "R"],
        ["r_battery_discharging_daily_kwh", "7521", "Day_B disCharge Energy, uint32", "Wh", "R"],
        ["r_pv_generation_daily_kwh", "124", "WH, acc32", "Wh", "R"],
        ["r_battery_charging_total_kwh", "1269", "B Charge Energy, uint32", "Wh", "R"],
        ["r_battery_discharging_total_kwh", "1271", "B disCharge Energy, uint32", "Wh", "R"],
        ["r_pv_generation_total_kwh", "7512", "PVtWh, acc32", "Wh", "R"],
        ["r_ac_input_total_kwh", "7510", "ActInWh, acc32", "Wh", "R"],
        ["a_ac_input_energy", "170", "AC_WH_input, acc32", "Wh", "R"],
        ["a_on_grid_output_today", "7549", "Day On_Grid output energy, uint32", "Wh", "R"],
        ["a_off_grid_output_today", "7551", "Day Off_Grid output energy, uint32", "Wh", "R"],
      ],
      a_t_solar: [
        ["r_battery_power", "2250", "PV total power, uint16", "W", "R"],
        ["r_number_of_solar_inputs", "78", "Maximum MPPT Channels, uint16", "", "R"],
        ["a_rated_power", "7540", "MPPT rated power, uint16", "W", "R"],
      ],
      t_grid: [
        ["r_grid_voltage", "7591", "Grid voltage, uint16, × 0.1", "V", "R"],
        ["r_grid_frequency", "7592", "Grid voltage, uint16, × 0.01", "Hz", "R"],
        ["r_ac_output", "1284", "ACOutW, uint16", "W", "R"],
        ["a_home_use", "154", "HomeUseW, int16", "W", "R"],
        ["r_inverter_power", "174", "INV input power, int16", "W", "R"],
        ["a_inverter_current", "103", "AphA, uint16, × 0.1", "A", "R"],
        ["a_inverter_voltage", "110", "PhVphA, uint16, × 0.1", "V", "R"],
        ["r_inverter_frequency", "116", "Hz, uint16, × 0.01", "Hz", "R"],
        ["r_inverter_apparant_power", "118", "VA, int16", "VA", "R"],
        ["r_inverter_reactive_power", "120", "VAr, int16", "var", "R"],
        ["r_inverter_power_factor", "122", "PF, int16, × 0.001", "", "R"],
        ["r_inverter_event", "140", "Evt1, bitfield32", "", "R"],
        ["r_p1_meter_connection_status", "1246", "MeterState, uint16", "", "RW"],
        ["r_p1_meter_power", "1247", "MeterPu, int32", "W", "RW"],
        ["a_rated_output", "81", "Rated output power, uint16", "W", "R"],
        ["a_highest_active_power", "83", "Maximum active power, uint16", "W", "R"],
        ["a_on_grid_rated_power", "7541", "On Grid rated power, uint16", "W", "R"],
        ["a_off_grid_rated_voltage", "7537", "Off Grid rated voltage, uint16", "V", "R"],
        ["a_off_grid_rated_frequency", "7538", "Off Grid rated frequency, uint16", "Hz", "R"],
        ["a_off_grid_rated_power", "7539", "Off Grid rated power, uint16", "W", "R"],
        ["a_grid_standard", "7240", "Grid standard code, uint16", "", "RW"],
      ],
      t_bypass: [
        ["r_bypass_status", "7266", "Bypass enable, uint16", "", "RW"],
        ["a_key_load", "7267", "key load enable, uint16", "", "RW"],
        ["r_bypass_operating_mode", "7554", "Bypass mode, uint16", "", "R"],
        ["r_bypass_power", "7553", "Bypass power, int16", "W", "R"],
        ["r_bypass_output_daily_wh", "198", "Day - AC OUT discharge energy, uint32", "Wh", "R"],
        ["r_bypass_output_total_wh", "196", "AC OUT discharge energy, uint32", "Wh", "R"],
        ["r_master_battery_bypass_input_daily_wh", "7547", "Day Microinverter generation energy, uint32", "Wh", "R"],
        ["r_master_battery_bypass_input_total_wh", "7545", "Microinverter generation energy, uint32", "Wh", "R"],
        ["a_smart_socket", "7238", "SmartSocketState, uint16", "", "RW"],
        ["a_smart_socket_power", "7239", "SmartSocketP, uint16", "W", "RW"],
      ],
      t_limits: [
        ["r_backup_reserve_soc", "1142", "BackUpSoc, uint16", "%", "RW"],
        ["a_off_grid_reserve", "1154", "OffGrid BackUpSoc, uint16", "%", "RW"],
        ["r_maximum_ac_output_limit", "1147", "AC max discharge power, uint16", "W", "RW"],
        ["r_grid_feed_in_power_limit", "1146", "FeedBack Power, uint16", "W", "RW"],
        ["r_inverter_input_power_limit", "1138", "ACchargeSpeed, uint16", "W", "RW"],
        ["r_grid_charging_status", "1143", "GridChargeEnable, enum16", "", "RW"],
        ["r_light_status_indicator", "7265", "LED light strip enable, uint16", "", "RW"],
        ["r_battery_calibration_interval", "7268", "Force Full Charge Interval, uint16", "", "RW"],
        ["r_battery_calibration_start_time", "7269", "Force Full Charge Start Time, uint16", "", "RW"],
        ["a_calibration_power", "7270", "Forced AC charge power, uint16", "", "RW"],
        ["a_full_charge_calibration", "7271", "Full charge calibration, uint16", "", "RW"],
        ["a_counter_current_charging", "7272", "CounterCurrentCharge, uint16", "", "RW"],
        ["a_standby_timeout", "1140", "Standby timeout, uint16", "h", "RW"],
        ["a_deep_sleep_start", "1155", "Deep Sleep start Time, uint16", "", "RW"],
        ["a_deep_sleep_end", "1156", "Deep Sleep stop Time, uint16", "", "RW"],
      ],
      t_system: [
        ["r_operating_mode", "1144", "SystemMode, enum16", "", "RW"],
        ["a_system_state", "138", "St, enum16", "", "R"],
        ["a_cloud_connection", "7075", "Platform connection state, enum16", "", "RW"],
        ["a_cluster_mode", "7241", "system Parallel mode, uint16", "", "RW"],
        ["r_cluster_type", "7242", "system Parallel Type, uint16", "", "RW"],
        ["a_real_time_command", "1150", "Realtime Control Order, enum16", "", "RW"],
        ["a_real_time_power", "1151", "Realtime Control Power, uint16", "W", "RW"],
        ["a_real_time_end_charge", "1152", "Realtime Control end SOC, uint16", "%", "RW"],
        ["a_load_points_1_to_48", "7080–7127", "Load point 1 to 48, uint16", "W", "RW"],
        ["a_own_periods_1_to_24", "7300–7419", "User-defined Period 1 to 24, 5 registers per period", "", "RW"],
        ["a_clock", "1132–1134", "Time, uint16", "", "RW"],
        ["r_master_battery_ems_firmware_version", "70", "EMS Version, uint16", "", "R"],
        ["r_master_battery_pcs_firmware_version", "72", "Inverter Version, uint16", "", "R"],
        ["a_firmware_modbus", "7534", "Modbus Version, uint16", "", "R"],
        ["a_module_reset", "7560", "CMS module reset req, uint16", "", "R"],
        ["a_shutdowns", "7586", "System shutdown count, uint16", "", "R"],
      ],
    },
  },
  // The HTTP API of the BK1600 and the BK1600 Ultra, for reference only: Dynamis does not support them.
  bk: {
    packs: [],
    inputs: [
      ["p_voltage", [1600, 1601, null, null], "DC input voltage"],
      ["p_current", [1632, 1633, null, null], "DC input current"],
      ["p_power", [1664, 1665, null, null], "DC input power"],
      ["r_battery_operating_state", [26910, 26911, 26912, 26913], "PV operating status"],
    ],
    lists: {
      t_battery: [
        ["r_battery_operating_state", "6001", "Charging or discharging state", ""],
        ["r_battery_power", "6000", "Battery power", "W"],
        ["r_battery_soc_total", "6002", "Total battery SoC", "%"],
        ["r_battery_capacity", "142", "Rated capacity", "kWh"],
        ["p_temperature", "7620", "Battery temperature", ""],
      ],
      a_t_cells: [
        ["p_cell_1_voltage", "10112", "Cell voltage 1", ""],
        ["p_cell_2_voltage", "10113", "Cell voltage 2", ""],
        ["a_cells_3_to_11", "10114–10122", "Cell voltage 3 to 11", "V"],
      ],
      t_energy: [
        ["r_battery_charging_daily_kwh", "6004", "Daily charge energy", "kWh"],
        ["r_battery_discharging_daily_kwh", "6005", "Daily discharge energy", "kWh"],
        ["r_pv_generation_daily_kwh", "1502", "Daily production", "kWh"],
        ["r_battery_charging_total_kwh", "6006", "Total charge energy", "kWh"],
        ["r_battery_discharging_total_kwh", "6007", "Total discharge energy", "kWh"],
        ["r_pv_generation_total_kwh", "1505", "Cumulative production", "Wh"],
        ["r_ac_input_total_kwh", "2107", "Total AC input energy", "kWh"],
      ],
      a_t_solar: [["r_battery_power", "1501", "Total DC output power", "W"]],
      t_grid: [
        ["r_ac_input", "2101", "Total AC input power", "W"],
        ["r_ac_output", "2108", "Total AC output power", "W"],
        ["r_p1_meter_connection_status", "7120", "Meter connection status", ""],
        ["r_p1_meter_power", "21028", "Meter power", "W"],
      ],
      t_bypass: [
        ["r_bypass_status", "680", "Bypass", ""],
        ["r_bypass_operating_mode", "7170", "Bypass mode", ""],
        ["r_bypass_power", "667", "Bypass power, not on the BK1600", "W"],
      ],
      t_limits: [
        ["r_backup_reserve_soc", "6105", "Backup SoC", "%"],
        ["r_maximum_ac_output_limit", "4", "Maximum AC output power", "W"],
        ["r_grid_feed_in_power_limit", "2617", "Feed-in power limit", "W"],
        ["r_inverter_input_power_limit", "2619", "Maximum AC input power", "W"],
        ["r_grid_charging_status", "2618", "Grid charging", ""],
      ],
      t_system: [
        ["r_operating_mode", "7101", "Operating mode", ""],
        ["r_master_battery_ems_firmware_version", "1118", "BK1600Series EMS", ""],
        ["r_master_battery_pcs_firmware_version", "1119", "BK1600Series PCS", ""],
        ["p_bms_firmware_version", "1107", "BK1600Series BMS", ""],
        ["a_firmware_mppt", "311", "BK1600Series MPPT", ""],
        ["r_device_serial_number", "0", "Device SN", ""],
      ],
    },
    write: [
      ["r_operating_mode", "47005", "Mode setting", ""],
      ["a_real_time_command", "47015", "State setting", ""],
      ["a_real_time_power", "47016", "Power setting, 50–1200", "W"],
      ["a_real_time_end_charge", "47017", "SoC setting, 5–100", "%"],
    ],
  },
  // The topics of MQTT: the translation, the topic, and the direction.
  topics: [
    ["a_topic_data", "/test/subtopic", "a_from_battery"],
    ["a_topic_control", "/test/subtopic/control", "a_to_battery"],
    ["a_topic_ack", "/test/subtopic/control_ack", "a_from_battery"],
  ],
};

/** Tested keys for which the documentation has a second key with the same value: the tested key, and the other one. */
const DYNAMIS_API_SECOND = { 1501: 8500, 2107: 11007, 2108: 2278, 19177: 9267 };

/**
 * Tested keys that the maintainer confirmed as correct, although the documentation has a second key or does not have
 * them. They have no color, and the view Help lists them: the translation, and the keys.
 */
const DYNAMIS_API_CONFIRMED = [
  ["p_temperature_mos", [11042, 9085, 9101, 9117, 9133, 9270]],
  ["r_transformer_temperature", [11005]],
  ["a_t_solar", [1501]],
  ["r_ac_output", [2108]],
  ["r_ac_input_total_kwh", [2107]],
  ["x_n_pack_5", [19177]],
];

/**
 * Keys with other codes than the documentation has, for a note in the view Help: the translation, the keys, the codes
 * in the documentation, and the codes of the battery with their state. The sensors use the codes of the battery.
 */
const DYNAMIS_API_CODES = [
  ["x_n_pack_5_state", 9278, "0, 1, 2", { 1000: "Standby", 1001: "Charging", 1002: "Discharging", 1003: "Protection" }],
  ["x_n_pack_5_heating", 9279, "0, 1", { 1000: "OFF", 1001: "ON" }],
  ["x_n_input_state", "26910–26913", "1000–1011", { 1: "Powered Off", 4: "Running", 7: "Standby", 8: "Fault" }],
];

/**
 * How a sensor of Dynamis compares with the documentation, for each interface in the order of the buttons. `same`,
 * `several`, and `absent` are tested keys: in the documentation, with a second key there, or not there. `other` is
 * another key than that of the SolidFlex 2000, and `extra` has no sensor in Dynamis.
 */
const DYNAMIS_API_STATES = {
  http: ["same", "several", "absent", "extra"],
  modbus: ["tested", "untested", "absent", "extra"],
  mqtt: ["tested", "over_http", "absent", "extra"],
  bk: ["tested", "untested", "other", "absent", "extra"],
};

/** The states with a color of their own. */
const DYNAMIS_API_COLORS = ["several", "other", "absent", "extra", "tested"];

/** Numbers that were tested with a real battery over Modbus or MQTT, or with a BK1600. Add a number after a test. */
const DYNAMIS_API_TESTED = { modbus: [], mqtt: [], bk: [] };

/** A sensor that has no number in an interface. */
const DYNAMIS_API_NONE = "none";

/** Sensors with another translation in the lists of Modbus or the BK1600. */
const DYNAMIS_API_ALIAS = {
  modbus: {
    p_state: "r_battery_operating_state",
    p_serial_number: "r_device_serial_number",
    r_system_event: "a_system_state",
    r_battery_calibration_ac_charging_power_limit: "a_calibration_power",
    r_off_grid_bypass_output_daily_wh: "a_off_grid_output_today",
  },
  bk: { p_dc_dc_firmware_version: "a_firmware_mppt" },
};

/**
 * The calls of the HTTP API and the messages of MQTT: the title, and rows with a word and its explanation. A text that
 * starts with `a_` is a translation. The calls are the same for the BK1600.
 */
const DYNAMIS_API_CALLS = [
  [
    "Indevolt.GetData",
    [
      ["a_use", "a_c_get"],
      ["a_request", 'POST /rpc/Indevolt.GetData?config={"t":[1664,1665]}'],
      ["t", "a_c_get_t"],
      ["a_answer", '{"1664":100,"1665":251}'],
    ],
  ],
  [
    "Indevolt.SetData",
    [
      ["a_use", "a_c_set"],
      ["a_request", 'POST /rpc/Indevolt.SetData?config={"f":16,"t":47005,"v":[4]}'],
      ["f", "a_c_set_f"],
      ["t", "a_c_set_t"],
      ["v", "a_c_set_v"],
      ["a_answer", '{"result":true}'],
    ],
  ],
  [
    "Sys.GetConfig",
    [
      ["a_use", "a_c_config"],
      ["a_request", "GET /rpc/Sys.GetConfig"],
      ["hostname", "a_c_config_name"],
      ["type", "a_c_config_type"],
      ["sn, mac", "a_c_config_sn"],
      ["fw, f_ver, p_ver", "a_c_config_fw"],
      ["timezone, time, time_stamp", "a_c_config_time"],
      ["run_time", "a_c_config_run"],
    ],
  ],
  [
    "WiFi.GetStatus",
    [
      ["a_use", "a_c_wifi"],
      ["a_request", "GET /rpc/WiFi.GetStatus"],
      ["src", "a_c_wifi_src"],
      ["sta_ip", "a_c_wifi_ip"],
      ["ssid", "a_c_wifi_ssid"],
      ["rssi", "a_c_wifi_rssi"],
    ],
  ],
];
const DYNAMIS_API_MESSAGES = [
  [
    "a_topic_data",
    [
      ["gateway_data", "a_m_gateway"],
      ["battery_data", "a_m_battery"],
      ["inv_data", "a_m_inverter"],
      ["subdevice_info", "a_m_devices"],
      ["subdevice_data", "a_m_device_data"],
    ],
  ],
  [
    "a_topic_control",
    [
      ["GW_SN", "a_m_gateway_sn"],
      ["dataType", "a_m_type"],
      ["SN1", "a_m_sn"],
      ["groupNum", "a_m_count"],
      ["groupID", "a_m_id"],
      ["commandString", "a_m_command"],
    ],
  ],
  [
    "a_topic_ack",
    [
      ["groupID", "a_m_id"],
      ["result", "a_m_result"],
      ["commandResponse", "a_m_response"],
    ],
  ],
];
