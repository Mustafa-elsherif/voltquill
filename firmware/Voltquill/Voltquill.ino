// Voltquill, Arduino Uno R3. Only digitized sensor outputs are sampled.
// Never attach test leads or an unknown source directly to a GPIO pin.
#include <Arduino.h>

const uint8_t channels[] = {A0, A1, A2};

void setup() {
  Serial.begin(115200);
}

void loop() {
  uint16_t sums[3] = {};
  uint8_t clipped = 0;
  for (uint8_t sample = 0; sample < 10; ++sample) {
    for (uint8_t channel = 0; channel < 3; ++channel) {
      analogRead(channels[channel]);  // discard after switching ADC input
      const int code = analogRead(channels[channel]);
      if (code == 0 || code == 1023) clipped |= 1 << channel;
      sums[channel] += code;
    }
    delay(10);
  }

  Serial.print(F("VQ1"));
  for (uint8_t channel = 0; channel < 3; ++channel) {
    Serial.print(',');
    Serial.print(sums[channel]);
  }
  Serial.print(',');
  Serial.println(clipped);
  delay(140);
}
