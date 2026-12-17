# DewGuard — Scientific Foundations, Model Assumptions & Limitations

This document records the physical formulas, rule-based model assumptions, sensor tolerances, and known limitations validated in Phase 11 (`backend/tests/test_scientific_validation.py`).

---

## 1. Dew-Point Calculation (Indoor Guard)

- **Formula:** Magnus-Tetens approximation over liquid water (`backend/indoor_engine/dewpoint.py`):
  $$\gamma(T, RH) = \ln\left(\frac{RH}{100}\right) + \frac{a \cdot T}{b + T}, \quad T_d = \frac{b \cdot \gamma}{a - \gamma}$$
  with standard coefficients $a = 17.625$ and $b = 243.04^\circ\text{C}$.
- **Validation:** Checked against published meteorological/ASHRAE reference points from $0^\circ\text{C}$ to $30^\circ\text{C}$ and $50\%$–$85\%$ RH within $\pm 0.25^\circ\text{C}$.
- **Boundary Guard:** Relative humidity at $0\%$ is clamped to $1.0\%$ inside the logarithm so `calculate_dew_point_c` never raises a math domain error.

---

## 2. Crop Guard Assumptions & Limitations

1. **2m Shelter Air vs. Leaf Surface Temperature:**
   - Standard weather forecasts (including Open-Meteo `temperature_2m`) report air temperature at 2 metres above ground, **not** crop-leaf or bud surface temperature.
   - On calm, clear nights, outgoing longwave radiation commonly cools exposed plant surfaces below 2m air temperature. DewGuard explicitly returns `air_temp_not_leaf_temp_notice` whenever `crop_surface_temperature_c` is absent.
2. **Dew-Point Spread Context:**
   - `dew_point_difference_c = temperature_2m_c - dew_point_2m_c`. A smaller spread indicates air is closer to saturation, but does not independently prove dew deposition without surface cooling context.
3. **Uncalibrated 0–100 Rule Bands:**
   - Scores (`0–24 Low`, `25–49 Moderate`, `50–74 High`, `75–100 Critical`) are transparent heuristic decision-support indices. **They are not calibrated statistical probabilities.**
4. **Crop-Specific Sensitivity:**
   - Vulnerability distinguishes species (`wheat`, `apple`, `potato`, `tomato`, `mustard`, `grape`) and `growth_stage` (`bud_break`, `flowering`, `vegetative`, etc.). Unlisted crop names fall back to general stage-weighted sensitivity with explicit disclosure.

---

## 3. Indoor Guard Assumptions & Limitations

1. **Surface-to-Dew-Point Margin:**
   - `condensation_margin_c = surface_temperature_c - indoor_dew_point_c`.
   - Values $\le 0^\circ\text{C}$ indicate active surface condensation potential; margins in $(0, 1.5]^\circ\text{C}$ are flagged **High** to account for typical $\pm 0.5^\circ\text{C}$–$1.0^\circ\text{C}$ thermistor/IR probe uncertainty and nighttime surface cooling.
   - High indoor humidity paired with warm surfaces (e.g., $+3.9^\circ\text{C}$ margin) correctly reports **Low** condensation risk.
2. **Missing Surface Probe Handling:**
   - When `surface_temperature_c` is `None`, `surface_measurement_available` is `false`, `confidence` drops to `low`, `data_quality` becomes `partial`, and limitations explicitly state that cold perimeter windows/corners cannot be confirmed.
3. **Mould-Conducive Conditions vs. Mould Detection:**
   - DewGuard **does not detect or prove biological mould**.
   - Single short spikes (e.g., cooking or showering) are classified as `short_humidity_spike` and prevented from triggering High/Critical mould-conducive alarms.
   - Only multi-interval sustained/repeated $\ge 70\%$ RH across history triggers `moderate_moisture_persistence` or `repeated_elevated_humidity`.

---

## 4. Blueprint Section 14.3 Validation Matrix

| Scenario | Verified Module | Automated Test |
| --- | --- | --- |
| Cold, clear agricultural night with light wind | `risk_engine` | `test_scenario_1_and_3_cold_clear_and_below_freezing_agricultural_nights` |
| Humid night comfortably above freezing | `risk_engine` | `test_scenario_2_humid_night_comfortably_above_freezing` |
| Near-freezing and below-freezing conditions | `risk_engine` | `test_scenario_1_and_3_cold_clear_and_below_freezing_agricultural_nights` |
| Missing crop-surface temperature | `risk_engine` | `test_scenario_4_missing_crop_surface_temp_disclosed` |
| Indoor high humidity with warm surfaces | `indoor_engine` | `test_scenario_5_and_6_indoor_warm_surface_vs_cold_window` |
| Indoor cold window close to indoor dew point | `indoor_engine` | `test_scenario_5_and_6_indoor_warm_surface_vs_cold_window` |
| One short humidity spike | `indoor_engine` | `test_scenario_7_and_8_short_spike_vs_multi_day_elevated_humidity` |
| Repeated elevated humidity over several days | `indoor_engine` | `test_scenario_7_and_8_short_spike_vs_multi_day_elevated_humidity` |
