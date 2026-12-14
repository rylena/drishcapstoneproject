// Classic ESP32. GPIO34 requires a voltage-conditioned MQ-3 analog signal.
// Verify the ADC input voltage against your board specifications.
void setup() {
  Serial.begin(115200);
  analogReadResolution(12);
}
void loop() {
  Serial.println(analogRead(34));
  delay(250);
}
