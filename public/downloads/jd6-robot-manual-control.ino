/*
  JD6 pick-and-place robot: manual control
  Junior Design (MEGR 3156), UNC Charlotte, spring 2026. Team 6.

  Homes the robot on power-up, then drives each joint from two joysticks.
  One stick's push switch opens and closes the gripper; the other prints a
  position snapshot (step counts, servo angles, gripper state and the block's
  color) to the serial monitor at 9600 baud. Those snapshots set the
  positions in the autonomous sketch.

  Pins (Arduino Uno R3)
    Joystick 1: X A0 -> linear axis (NEMA 23), Y A2 -> shoulder RA1 (NEMA 17)
    Joystick 2: X A3 -> wrist RA3 servo, Y A1 -> elbow RA2 servo
    Push switches: gripper toggle D7, position snapshot D13 (INPUT_PULLUP)
    NEMA 17 via TB6600: PUL D8, DIR D9; NEMA 23 via TB6600: PUL D12, DIR D11
    RA2 elbow servo D3, RA3 wrist servo D5, gripper servo D6
    Home microswitches: linear axis D4, RA1 D2 (INPUT_PULLUP)
    REV Color Sensor V3 (APDS-9151): I2C on SDA/SCL, address 0x52

  Libraries: AccelStepper, Servo, Wire
*/
#include <AccelStepper.h>
#include <Servo.h>
#include <Wire.h>
#include <math.h>

// NEMA 17: PUL=8, DIR=9
AccelStepper nema17(AccelStepper::DRIVER, 8, 9);

// NEMA 23: PUL=12, DIR=11
AccelStepper nema23(AccelStepper::DRIVER, 12, 11);

// RA2 Servo (Joystick 2 Y axis) - PWM pin 3
Servo ra2Servo;
#define RA2_SERVO_PIN     3
#define RA2_SERVO_MIN     10
#define RA2_SERVO_MAX     200
#define RA2_SERVO_CENTER  110
#define MIN_US            722
#define MAX_US            2502

// RA3 Servo (Joystick 2 X axis) - PWM pin 5
Servo ra3Servo;
#define RA3_SERVO_PIN     5
#define RA3_SERVO_MIN     10
#define RA3_SERVO_MAX     170
#define RA3_SERVO_CENTER  70

// Micro Servo (Button controlled) - PWM pin 6
Servo microServo;
#define MICRO_SERVO_PIN     6
#define MICRO_SERVO_OPEN    0
#define MICRO_SERVO_CLOSED  180

// Gripper Button - Pin 7
#define GRIPPER_BTN_PIN   7

// Joystick Switch (position snapshot) - Pin 13
#define SNAPSHOT_BTN_PIN  13
bool lastSnapshotPressed = false;
unsigned long lastSnapshotTime = 0;
#define SNAPSHOT_DELAY 300

// Homing switch pins
#define HOME_NEMA23_PIN   4   // NEMA 23 home switch
#define HOME_NEMA17_PIN   2   // NEMA 17 home switch

// Homing speeds (very slow)
#define NEMA23_HOME_SPEED  1000.0
#define NEMA17_HOME_SPEED  -150.0

// Servo home positions
#define RA2_SERVO_HOME    30
#define RA3_SERVO_HOME    100

// Joystick 1
#define VRX1  A0
#define VRY1  A2

// Joystick 2
#define VRX2  A3
#define VRY2  A1

#define DEAD_ZONE   100
#define JOY_CENTER  512

#define NEMA17_MAX_SPEED  1000.0
#define NEMA23_MAX_SPEED  4000.0

// Smoothing
int smoothVRX1 = JOY_CENTER;
int smoothVRY1 = JOY_CENTER;
int smoothVRX2 = JOY_CENTER;
int smoothVRY2 = JOY_CENTER;
#define SMOOTH_FACTOR 8

float ra2ServoPos = RA2_SERVO_HOME;
float ra3ServoPos = RA3_SERVO_HOME;

#define SERVO_MAX_STEP      0.25
#define RA2_SERVO_MAX_STEP  0.06

// Gripper state
bool gripperOpen = true;
bool lastButtonPressed = false;
unsigned long lastButtonTime = 0;
#define BUTTON_DELAY 300

// -------------------------------------------------------
// APDS-9151 Color Sensor — Ratio-based detection
// Registers match the correct APDS-9151 map:
//   IR  = 0x0A, Green = 0x0D, Blue = 0x10, Red = 0x13
// -------------------------------------------------------
#define APDS9151_ADDR      0x52
#define REG_MAIN_CTRL      0x00
#define REG_LS_MEAS_RATE   0x04
#define REG_LS_GAIN        0x05
#define REG_MAIN_STATUS    0x07
#define REG_LS_DATA_GR_0   0x0D
#define REG_LS_DATA_BL_0   0x10
#define REG_LS_DATA_RD_0   0x13

// Write one byte to a register
void writeRegister(uint8_t reg, uint8_t value) {
  Wire.beginTransmission(APDS9151_ADDR);
  Wire.write(reg);
  Wire.write(value);
  Wire.endTransmission();
}

// Read 3 bytes (20-bit little-endian) from a color register
uint32_t readColorReg(uint8_t startReg) {
  Wire.beginTransmission(APDS9151_ADDR);
  Wire.write(startReg);
  if (Wire.endTransmission(false) != 0) return 0;
  Wire.requestFrom((uint8_t)APDS9151_ADDR, (uint8_t)3);
  if (Wire.available() == 3) {
    uint32_t val = Wire.read();
    val |= (uint32_t)Wire.read() << 8;
    val |= (uint32_t)Wire.read() << 16;
    return val;
  }
  return 0;
}

void initColorSensor() {
  Wire.beginTransmission(APDS9151_ADDR);
  byte error = Wire.endTransmission();
  if (error != 0) {
    Serial.println("WARNING: Color sensor not found at 0x52 — check wiring.");
    return;
  }
  writeRegister(REG_LS_MEAS_RATE, 0x22); // 18-bit resolution, 100ms measurement rate
  writeRegister(REG_LS_GAIN,      0x01); // Gain x3
  writeRegister(REG_MAIN_CTRL,    0x06); // Enable ALS + RGB
  delay(200);
  Serial.println("Color sensor initialized.");
}

// Ratio-based dominant color — immune to brightness/distance variation.
// Calibrated reference points (update if your sensor reads differently):
//   RED:   r~0.45, g~0.35, b~0.20
//   GREEN: r~0.20, g~0.63, b~0.17
//   BLUE:  r~0.20, g~0.45, b~0.35
String getDominantColor() {
  // Wait for a fresh measurement
  uint8_t status = 0;
  uint8_t attempts = 0;
  do {
    Wire.beginTransmission(APDS9151_ADDR);
    Wire.write(REG_MAIN_STATUS);
    Wire.endTransmission(false);
    Wire.requestFrom((uint8_t)APDS9151_ADDR, (uint8_t)1);
    if (Wire.available()) status = Wire.read();
    delay(10);
    attempts++;
  } while (!(status & 0x08) && attempts < 20);

  uint32_t red   = readColorReg(REG_LS_DATA_RD_0);
  uint32_t green = readColorReg(REG_LS_DATA_GR_0);
  uint32_t blue  = readColorReg(REG_LS_DATA_BL_0);
  uint32_t total = red + green + blue;

  Serial.print("  Color (R/G/B) : ");
  Serial.print(red);
  Serial.print(" / ");
  Serial.print(green);
  Serial.print(" / ");
  Serial.println(blue);

  if (total < 150) return "No light detected";

  // Normalize to ratios
  float r = (float)red   / total;
  float g = (float)green / total;
  float b = (float)blue  / total;

  Serial.print("  Ratios        : r=");
  Serial.print(r, 3);
  Serial.print(" g=");
  Serial.print(g, 3);
  Serial.print(" b=");
  Serial.println(b, 3);

  // Calibrated reference points
  const float RED_R   = 0.45, RED_G   = 0.35, RED_B   = 0.20;
  const float GREEN_R = 0.217, GREEN_G = 0.536, GREEN_B = 0.247;
  const float BLUE_R  = 0.20, BLUE_G  = 0.45, BLUE_B  = 0.35;
  const float TOLERANCE = 0.10;

  // Euclidean distance to each reference point
  float dRed   = sqrt((r-RED_R)*(r-RED_R)     + (g-RED_G)*(g-RED_G)     + (b-RED_B)*(b-RED_B));
  float dGreen = sqrt((r-GREEN_R)*(r-GREEN_R) + (g-GREEN_G)*(g-GREEN_G) + (b-GREEN_B)*(b-GREEN_B));
  float dBlue  = sqrt((r-BLUE_R)*(r-BLUE_R)   + (g-BLUE_G)*(g-BLUE_G)   + (b-BLUE_B)*(b-BLUE_B));

  float minDist = dRed;
  String label  = "RED";
  if (dGreen < minDist) { minDist = dGreen; label = "GREEN"; }
  if (dBlue  < minDist) { minDist = dBlue;  label = "BLUE";  }

  return (minDist <= TOLERANCE) ? label : "Unknown";
}

// -------------------------------------------------------
// HOMING ROUTINE
// -------------------------------------------------------
void homeSystem() {
  Serial.println("========== HOMING SEQUENCE START ==========");

  Serial.println("[1/4] Homing NEMA 23...");
  nema23.setMaxSpeed(NEMA23_HOME_SPEED);
  nema23.setSpeed(NEMA23_HOME_SPEED);
  while (digitalRead(HOME_NEMA23_PIN) == HIGH) { nema23.runSpeed(); }
  nema23.setSpeed(0);
  nema23.setCurrentPosition(0);
  nema23.setMaxSpeed(NEMA23_MAX_SPEED);
  Serial.println("  NEMA 23 home reached.");
  delay(200);

  Serial.println("[2/4] Homing NEMA 17...");
  nema17.setMaxSpeed(abs(NEMA17_HOME_SPEED));
  nema17.setSpeed(NEMA17_HOME_SPEED);
  while (digitalRead(HOME_NEMA17_PIN) == HIGH) { nema17.runSpeed(); }
  nema17.setSpeed(0);
  nema17.setCurrentPosition(0);
  nema17.setMaxSpeed(NEMA17_MAX_SPEED);
  Serial.println("  NEMA 17 home reached.");
  delay(200);

  Serial.println("[3/4] Homing RA2 servo to 30 deg...");
  ra2ServoPos = RA2_SERVO_HOME;
  ra2Servo.write((int)ra2ServoPos);
  delay(500);

  Serial.println("[4/4] Homing RA3 servo to 100 deg...");
  ra3ServoPos = RA3_SERVO_HOME;
  ra3Servo.write((int)ra3ServoPos);
  delay(500);

  Serial.println("========== HOMING COMPLETE ==========");
}

void setup() {
  Serial.begin(9600);
  Wire.begin();

  pinMode(HOME_NEMA23_PIN, INPUT_PULLUP);
  pinMode(HOME_NEMA17_PIN, INPUT_PULLUP);
  pinMode(GRIPPER_BTN_PIN, INPUT_PULLUP);
  pinMode(SNAPSHOT_BTN_PIN, INPUT_PULLUP);

  nema17.setMaxSpeed(NEMA17_MAX_SPEED);
  nema23.setMaxSpeed(NEMA23_MAX_SPEED);
  nema17.setCurrentPosition(0);
  nema23.setCurrentPosition(0);

  ra2Servo.attach(RA2_SERVO_PIN, MIN_US, MAX_US);
  ra2Servo.write((int)ra2ServoPos);
  ra3Servo.attach(RA3_SERVO_PIN);
  ra3Servo.write((int)ra3ServoPos);
  microServo.attach(MICRO_SERVO_PIN);
  microServo.write(MICRO_SERVO_OPEN);

  Serial.println("=== Robot Controller Started ===");
  initColorSensor();
  homeSystem();

  Serial.println("Press joystick switch (pin 13) to snapshot position + color.");
  Serial.println("--------------------------------------------------------------");
}

void loop() {
  // --- Smooth joystick readings ---
  smoothVRX1 = (smoothVRX1 * (SMOOTH_FACTOR - 1) + analogRead(VRX1)) / SMOOTH_FACTOR;
  smoothVRY1 = (smoothVRY1 * (SMOOTH_FACTOR - 1) + analogRead(VRY1)) / SMOOTH_FACTOR;
  smoothVRX2 = (smoothVRX2 * (SMOOTH_FACTOR - 1) + analogRead(VRX2)) / SMOOTH_FACTOR;
  smoothVRY2 = (smoothVRY2 * (SMOOTH_FACTOR - 1) + analogRead(VRY2)) / SMOOTH_FACTOR;

  int offsetX1 = smoothVRX1 - JOY_CENTER;
  int offsetY1 = smoothVRY1 - JOY_CENTER;
  int offsetX2 = smoothVRX2 - JOY_CENTER;
  int offsetY2 = smoothVRY2 - JOY_CENTER;

  // --- NEMA 23 ---
  if (abs(offsetX1) > DEAD_ZONE) {
    float speed23 = map(abs(offsetX1), DEAD_ZONE, JOY_CENTER, 0, NEMA23_MAX_SPEED);
    speed23 = constrain(speed23, 0, NEMA23_MAX_SPEED);
    if (offsetX1 > 0) speed23 = -speed23;
    nema23.setSpeed(speed23);
  } else {
    nema23.setSpeed(0);
  }
  nema23.runSpeed();

  // --- NEMA 17 ---
  if (abs(offsetY1) > DEAD_ZONE) {
    float speed17 = map(abs(offsetY1), DEAD_ZONE, JOY_CENTER, 0, NEMA17_MAX_SPEED);
    speed17 = constrain(speed17, 0, NEMA17_MAX_SPEED);
    if (offsetY1 > 0) speed17 = -speed17;
    nema17.setSpeed(speed17);
  } else {
    nema17.setSpeed(0);
  }
  nema17.runSpeed();

  // --- RA3 Servo ---
  if (abs(offsetX2) > DEAD_ZONE) {
    float step = map(abs(offsetX2), DEAD_ZONE, JOY_CENTER, 0, SERVO_MAX_STEP * 10) / 10.0;
    if (offsetX2 > 0) step = -step;
    ra3ServoPos = constrain(ra3ServoPos + step, RA3_SERVO_MIN, RA3_SERVO_MAX);
    ra3Servo.write((int)ra3ServoPos);
  }

  // --- RA2 Servo ---
  if (abs(offsetY2) > DEAD_ZONE) {
    float step = map(abs(offsetY2), DEAD_ZONE, JOY_CENTER, 0, RA2_SERVO_MAX_STEP * 100) / 100.0;
    if (offsetY2 > 0) step = -step;
    ra2ServoPos = constrain(ra2ServoPos + step, RA2_SERVO_MIN, RA2_SERVO_MAX);
    ra2Servo.write((int)ra2ServoPos);
  }

  // --- Gripper Button ---
  bool buttonPressed = (digitalRead(GRIPPER_BTN_PIN) == LOW);
  if (buttonPressed && !lastButtonPressed && (millis() - lastButtonTime > BUTTON_DELAY)) {
    gripperOpen = !gripperOpen;
    microServo.write(gripperOpen ? MICRO_SERVO_OPEN : MICRO_SERVO_CLOSED);
    lastButtonTime = millis();
    Serial.print(">> Gripper toggled: ");
    Serial.println(gripperOpen ? "OPEN (0deg)" : "CLOSED (180deg)");
  }
  lastButtonPressed = buttonPressed;

  // --- Snapshot Button (Pin 13) — positions + color ---
  bool snapshotPressed = (digitalRead(SNAPSHOT_BTN_PIN) == LOW);
  if (snapshotPressed && !lastSnapshotPressed && (millis() - lastSnapshotTime > SNAPSHOT_DELAY)) {
    lastSnapshotTime = millis();

    Serial.println("========== POSITION SNAPSHOT ==========");
    Serial.print("  NEMA17 steps : ");
    Serial.println(nema17.currentPosition());
    Serial.print("  NEMA23 steps : ");
    Serial.println(nema23.currentPosition());
    Serial.print("  RA2 angle    : ");
    Serial.print((int)ra2ServoPos);
    Serial.println(" deg");
    Serial.print("  RA3 angle    : ");
    Serial.print((int)ra3ServoPos);
    Serial.println(" deg");
    Serial.print("  Gripper      : ");
    Serial.println(gripperOpen ? "OPEN" : "CLOSED");

    // Read and print color
    String dominant = getDominantColor();
    Serial.print("  Dominant Color: ");
    Serial.println(dominant);

    Serial.println("=======================================");
  }
  lastSnapshotPressed = snapshotPressed;
}
