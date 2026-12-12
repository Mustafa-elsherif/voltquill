import { convert, readLine, units, simulated, csv } from "./meter.js";
const el = (id) => document.getElementById(id);
const modes = [...el("modes").children];
let mode = 0,
  held = false,
  serial = false,
  rows = [],
  tick = 0,
  reader,
  last = 0;
const format = (n) =>
  n === null ? "OL" : mode === 2 ? n.toFixed(0) : n.toFixed(2);
function draw() {
  const recent = rows.slice(-100),
    valid = recent.filter((x) => x.value !== null).map((x) => x.value);
  const row = rows.at(-1);
  el("reading").textContent = row ? format(row.value) : "—";
  el("unit").textContent = units[mode];
  el("adc").textContent = "ADC " + (row?.code?.toFixed(1) ?? "—");
  el("save").disabled = !rows.length;
  const lo = Math.min(...valid),
    hi = Math.max(...valid);
  el("bounds").textContent = valid.length
    ? "Min " + format(lo) + " / Max " + format(hi)
    : "No valid samples";
  let d = "",
    start = true;
  recent.forEach(({ value }, i) => {
    if (value === null) {
      start = true;
      return;
    }
    const y = hi === lo ? 78 : 146 - (136 * (value - lo)) / (hi - lo);
    d +=
      (start ? "M" : "L") +
      (2 + (516 * i) / Math.max(1, recent.length - 1)) +
      " " +
      y +
      " ";
    start = false;
  });
  el("signal").setAttribute("d", d);
}
function capture(code) {
  if (held) return;
  last = performance.now();
  rows.push({
    time: new Date().toISOString(),
    code,
    value: convert(mode, code),
  });
  if (rows.length > 1000) rows.shift();
  el("state").textContent = "Running";
  draw();
}
function simulate() {
  if (!serial && !held)
    capture(simulated(mode, tick++, Number(el("level").value)));
}
function reset() {
  rows = [];
  tick = 0;
  held = false;
  last = 0;
  el("source").textContent = serial ? "Serial · unverified" : "Simulation";
  el("hold").textContent = "Hold";
  el("level").disabled = serial;
  el("state").textContent = serial ? "Waiting" : "Running";
  el("connect").textContent = serial ? "Disconnect" : "Connect serial";
  draw();
  simulate();
}
modes.forEach(
  (b, i) =>
    (b.onclick = () => {
      if (mode === i) return;
      mode = i;
      modes.forEach((m) => m.setAttribute("aria-pressed", m === b));
      el("level").min = mode === 1 ? 335 : 70;
      el("level").max = mode === 1 ? 688 : 940;
      el("level").value = [480, 540, 512][mode];
      reset();
    }),
);
el("hold").onclick = () => {
  held = !held;
  el("hold").textContent = held ? "Resume" : "Hold";
  el("state").textContent = held ? "Held" : serial ? "Waiting" : "Running";
  el("level").disabled = held || serial;
};
el("save").onclick = () => {
  const source = serial ? "serial" : "simulation";
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([csv(rows, mode, source)], { type: "text/csv" }),
  );
  a.download = "voltquill-" + source + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
const connect = el("connect"),
  note = el("note");
if (!navigator.serial) {
  connect.disabled = true;
  note.textContent = "Web Serial unavailable. Simulation is ready.";
} else
  note.textContent =
    "Use a trusted VQ1 device only. Changing source or mode clears readings.";
connect.onclick = async () => {
  connect.disabled = true;
  if (serial) {
    await reader.cancel().catch(() => {});
    return;
  }
  let port,
    opened = false;
  try {
    port = await navigator.serial.requestPort();
    await port.open({ baudRate: 115200 });
    opened = true;
    reader = port.readable.getReader();
    serial = true;
    reset();
    note.textContent = "Listening for VQ1 frames. Save before disconnecting.";
    connect.disabled = false;
    let line = "",
      overflow = false;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      for (const byte of value) {
        if (byte === 10) {
          const frame = !overflow && readLine(line);
          if (frame) capture(frame[mode]);
          line = "";
          overflow = false;
        } else if (line.length < 48) line += String.fromCharCode(byte);
        else overflow = true;
      }
    }
    note.textContent = "Disconnected. Simulation resumed.";
  } catch {
    note.textContent = "Serial unavailable or cancelled. Simulation is active.";
  } finally {
    connect.disabled = true;
    reader?.releaseLock();
    reader = null;
    if (opened)
      await port.close().catch(() => {
        note.textContent = "Port close failed. Check the device.";
      });
    if (serial) {
      serial = false;
      reset();
    }
    connect.disabled = false;
  }
};
setInterval(() => {
  simulate();
  if (serial && !held && performance.now() - last > 1600) {
    el("state").textContent = "No recent data";
    el("reading").textContent = "—";
    el("adc").textContent = "ADC —";
  }
}, 250);
reset();
document.body.dataset.ready = "";
