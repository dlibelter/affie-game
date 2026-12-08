/*
  AFFIE stones: 6 stomp buttons -> the game over USB.

  Wiring (one button per stone):
    each button: one leg to its pin, the other leg to GND (no resistor needed).
    Wired the other way (button to 5V with a 10k pull-down resistor to GND)? Set BUTTONS_TO_5V to 1.
    pin 2 = Player 1 LEFT    pin 3 = Player 1 CENTER    pin 4 = Player 1 RIGHT
    pin 5 = Player 2 LEFT    pin 6 = Player 2 CENTER    pin 7 = Player 2 RIGHT

  What it sends (9600 baud, one line per press, only when a stone is first pressed):
    STONE,0 ... STONE,5

  Test: open Tools > Serial Monitor at 9600 baud and press each stone.
  Then CLOSE the Serial Monitor (only one program can use the port), open the game
  in Chrome or Edge and press P once to pick the Arduino.

  Using pressure sensors (FSRs) or piezos instead of buttons? Set USE_ANALOG to 1,
  wire each sensor to A0..A5 (with a 10k resistor to GND) and tune THRESHOLD by watching
  the numbers printed while DEBUG_ANALOG is 1.
*/

const int USE_ANALOG = 0;          // 0 = buttons on pins 2-7, 1 = sensors on A0-A5
const int BUTTONS_TO_5V = 0;       // 0 = buttons go to GND (default), 1 = buttons go to 5V with pull-down resistors
const int DEBUG_ANALOG = 0;        // 1 = print raw sensor values (turn off for the game)
const int THRESHOLD = 300;         // analog value that counts as a stomp (0-1023)
const unsigned long DEBOUNCE_MS = 60;

const int BUTTON_PINS[6] = {2, 3, 4, 5, 6, 7};
const int ANALOG_PINS[6] = {A0, A1, A2, A3, A4, A5};

bool down[6] = {false, false, false, false, false, false};
bool pressed(int i);
unsigned long lastChange[6] = {0, 0, 0, 0, 0, 0};

void setup() {
  Serial.begin(9600);
  if (!USE_ANALOG) {
    for (int i = 0; i < 6; i++) pinMode(BUTTON_PINS[i], BUTTONS_TO_5V ? INPUT : INPUT_PULLUP);
  }
  Serial.println("AFFIE stones ready");
}

bool pressed(int i) {
  if (USE_ANALOG) return analogRead(ANALOG_PINS[i]) > THRESHOLD;
  if (BUTTONS_TO_5V) return digitalRead(BUTTON_PINS[i]) == HIGH;   // pull-down: pressed = HIGH
  return digitalRead(BUTTON_PINS[i]) == LOW;   // INPUT_PULLUP: pressed = LOW
}

void loop() {
  unsigned long now = millis();
  for (int i = 0; i < 6; i++) {
    bool p = pressed(i);
    if (p != down[i] && now - lastChange[i] > DEBOUNCE_MS) {
      down[i] = p;
      lastChange[i] = now;
      if (p) {
        Serial.print("STONE,");
        Serial.println(i);
      }
    }
  }
  if (USE_ANALOG && DEBUG_ANALOG) {
    static unsigned long lastPrint = 0;
    if (now - lastPrint > 250) {
      lastPrint = now;
      Serial.print("raw");
      for (int i = 0; i < 6; i++) { Serial.print(' '); Serial.print(analogRead(ANALOG_PINS[i])); }
      Serial.println();
    }
  }
}
