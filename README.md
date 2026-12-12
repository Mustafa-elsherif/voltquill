<img src="docs/visuals/logo.svg" width="290" alt="Voltquill">

# Voltquill

[Open the instrument](https://mustafa-elsherif.github.io/voltquill/) · [Download releases](https://github.com/Mustafa-elsherif/voltquill/releases)

A browser instrument for studying how ten-bit ADC readings become voltage, current and resistance. Start with a simulated waveform. A compatible serial device can replace the simulation for an entire capture.

![Voltquill showing the simulated voltage channel and auto-scaled trace](assets/1440.png)

[Phone layout](assets/390.png) · [Uno firmware](firmware/Voltquill/Voltquill.ino) · [Conversion functions](web/meter.js)

**Educational prototype.** No physical calibration, safety rating or hardware validation. Never use this with mains, energized circuits or unknown sources. Do not attach probes directly to microcontroller pins. All displayed ranges are mathematical. Use simulation when hardware suitability is uncertain.

## Capture a trace

<img src="docs/visuals/workflow.svg" width="480" alt="Choose a source and channel, change the simulated signal, hold capture, then save a source-labelled CSV.">

The simulator varies an ADC code around the slider setting every 250 ms. The graph stretches up to 100 samples across its width and rescales vertically. Short runs and held captures have different time spans. CSV timestamps record browser receipt time. Export includes the latest 1,000 samples. Save before changing mode or disconnecting. Both actions clear the buffer.

## Inside the instrument

<img src="docs/visuals/architecture.svg" width="480" alt="An Uno averages by sending ten-sample sums to a read-only browser client that converts one selected channel. Simulation substitutes synthetic codes.">

The original sketch combined ESP8266 networking with three analog inputs and a nominal 5 V reference. That pin and reference combination needs a different board or external conversion hardware. The replacement targets the [Arduino Uno R3](https://docs.arduino.cc/hardware/uno-rev3). It moves the original 16×2 LCD and D5 mode control functions into the browser. No Wi-Fi credentials, HTTP collector or background simulation can enter a serial session.

### What the equations imply

![Conceptual divider with a four-to-one resistor ratio feeding A0, ACS712 output feeding A1 and an unknown above a ten-kilohm reference feeding A2](docs/visuals/inputs.svg)

The original repository contained no verified schematic. This drawing describes ideal signal paths inferred from the formulas. Component ratings, input protection, conditioning, isolation, sensor supply and layout are unspecified. It is insufficient for construction.

Let *c* be the mean of ten codes, and *u = 5c / 1023* the endpoint-scaled pin voltage in volts. Each input discards one conversion after channel selection. A rail hit in any retained sample invalidates that channel for the frame.

| Input | Conversion | Interpretation |
|---|---|---|
| A0 | 5u V | Nominal 5:1 divider, approximately 24.4 mV per raw step |
| A1 | (u − 2.5) / 0.185 A | Signed ACS712 assumption, approximately 26.4 mA per step. Values outside ±5 A display OL |
| A2 | 10,000 × (5 − u) / u Ω | Unknown above the reference resistor. Resolution degrades near zero pin voltage |

At mean code 511.5 the ideal outputs are 12.50 V, 0 A and 10,000 Ω. These are software test vectors. The 25 V full-scale extrapolation is **not a safe input rating**. Averaging helps with random noise but cannot correct offset, gain, temperature drift, ADC reference variation or divider tolerance. Calibration requires independent reference measurements of those constants. Deviation from a moving average cannot establish accuracy.

## Serial contract

A trusted device emits newline-terminated ASCII at 115200 baud. For example, `VQ1,5115,5115,5115,0` contains three integer sums (0–10230) and a clipping mask (bits 0–2 correspond to A0–A2). The reader handles partial lines and discards oversized and malformed frames. After 1.6 seconds without fresh data the running display clears. The application requests a port only on user action and sends no serial commands. Frame validation cannot authenticate hardware.

[Web Serial](https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API) needs a supported browser, permission and a secure context such as HTTPS or localhost. Simulation works without that API. CSV stays local. Hosting receives ordinary static asset requests.

## Reproduce and test

With Node 24, run `npm ci --ignore-scripts`, `npm run check`, `npm test`, `npm run build` and `npm run serve`. Visit http://127.0.0.1:4173/. Run `npm run browser` with Edge on Windows or install Chromium using `npx playwright install --with-deps chromium` on Linux. GitHub Actions tests the instrument and deploys only `dist/` to Pages.

With the Arduino AVR core installed, compile using `arduino-cli compile --fqbn arduino:avr:uno firmware/Voltquill`. The sketch was compiled and linked locally against AVR core 1.8.8 with avr-g++ 7.3.0. Tests cover conversions, overload, frame parsing, CSV, five viewport widths and a mocked serial session. No board was flashed or measured.

## Original project credits

Elsewedy University of Technology – Polytechnic of Egypt, supervised by Prof. Dalia Elsheakh. The [original submission](https://github.com/Mustafa-elsherif/voltquill/tree/4fec7ede41044ff6c77c45e5e9589708a69f759d) credits Mustafa Nabil (software lead), Omar Ahmed (software assistance), Khaled Abdelkhaleq and Yousef Mohamed (hardware and circuit design), Maryem Shazly and Farah Othman (3D design), Amr Khaled and Mohamed Mostafa (integration). The historical log had no reliable source labels and is excluded from evaluation.

Maintained by [Mustafa ElSherif](https://github.com/Mustafa-elsherif) · [MIT](LICENSE)
