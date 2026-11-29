/*
  JD6 pick-and-place robot: autonomous run
  Junior Design (MEGR 3156), UNC Charlotte, spring 2026. Team 6, first place.

  Homes every axis, then picks up the nine blocks in a fixed order, reads each
  block's color and places it in that color's column of the shelf (three
  levels per color, each with its own approach path). The pickup and drop-off
  positions were recorded with the manual-control sketch.

  Pins (Arduino Uno R3)
    NEMA 17, shoulder RA1, via TB6600:  PUL D8,  DIR D9
    NEMA 23, linear axis, via TB6600:   PUL D12, DIR D11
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

Servo ra2Servo;
Servo ra3Servo;
Servo microServo;

#define RA2_SERVO_PIN     3
#define RA2_SERVO_MIN     10
#define RA2_SERVO_MAX     200
#define MIN_US            722
#define MAX_US            2502

#define RA3_SERVO_PIN     5
#define RA3_SERVO_MIN     10
#define RA3_SERVO_MAX     170

#define MICRO_SERVO_PIN    6
#define MICRO_SERVO_OPEN   180
#define MICRO_SERVO_CLOSED 0

#define HOME_NEMA23_PIN   4
#define HOME_NEMA17_PIN   2

#define NEMA23_HOME_SPEED    1000.0
#define NEMA17_HOME_SPEED    -100.0 //150
#define NEMA17_MAX_SPEED     4000.0 //was 3500
#define NEMA17_RETURN_SPEED  4000.0 //was 4000
#define NEMA17_RETURN_ACCEL  4000.0 //was 4000
#define NEMA17_NORMAL_ACCEL  4000.0 //was 4000
#define NEMA23_MAX_SPEED     12000.0 //was 10000

#define RA2_SERVO_HOME    30
#define RA3_SERVO_HOME    100

// ── Servo speeds ─────────────────────────────────────────
// Approach: large step, 1ms delay = as fast as servo can track
#define APPROACH_RA2_STEP  5.0 //was 20
#define APPROACH_RA3_STEP  5.0 //was 5
#define APPROACH_DELAY_MS  1

// Retract: same max speed
#define RETRACT_RA2_STEP   15.0// was 20
#define RETRACT_RA3_STEP   10.0 //was 5
#define RETRACT_DELAY_MS   1

// Gripper settle times (minimum reliable)
#define GRIPPER_CLOSE_MS   300
#define GRIPPER_OPEN_MS    300

#define NEMA23_PICKUP_POS  -30

float ra2ServoPos = RA2_SERVO_HOME;
float ra3ServoPos = RA3_SERVO_HOME;

// ── Color slot trackers ──────────────────────────────────
int blueSlot  = 0;
int redSlot   = 0;
int greenSlot = 0;

// ── Pending color result (set during retraction) ─────────
String pendingColor = "";

// ── Pick-up locations ────────────────────────────────────
#define PICKUP1_NEMA17   240
#define PICKUP1_RA2      15
#define PICKUP1_RA3      147

#define PICKUP2_NEMA17   290 //was 325
#define PICKUP2_RA2      11 //was 13
#define PICKUP2_RA3      157

#define PICKUP3_NEMA17   394
#define PICKUP3_RA2      10
#define PICKUP3_RA3      166

#define PICKUP4_NEMA17   340 //was 357
#define PICKUP4_RA2      28
#define PICKUP4_RA3      139

#define PICKUP5_NEMA17   430
#define PICKUP5_RA2      27
#define PICKUP5_RA3      148

#define PICKUP6_NEMA17   494
#define PICKUP6_RA2      26
#define PICKUP6_RA3      151

#define PICKUP7_NEMA17   477 //was 497
#define PICKUP7_RA2      46
#define PICKUP7_RA3      130

#define PICKUP8_NEMA17   515 //was 535
#define PICKUP8_RA2      43
#define PICKUP8_RA3      136

#define PICKUP9_NEMA17   575
#define PICKUP9_RA2      43
#define PICKUP9_RA3      138

// ── Drop-off locations ───────────────────────────────────
// BLUE: slots 1, 2, 3
#define DROPOFF1_NEMA17   370
#define DROPOFF1_NEMA23  -4102
#define DROPOFF1_RA2      83 //78
#define DROPOFF1_RA3      61

#define DROPOFF2_NEMA17   300
#define DROPOFF2_NEMA23  -4102
#define DROPOFF2_RA2      44
#define DROPOFF2_RA3      109

#define DROPOFF3_NEMA17        450 //was 470
#define DROPOFF3_NEMA23       -4102
#define DROPOFF3_RA2           25 //25
#define DROPOFF3_RA3           152
#define DROPOFF3_RA3_ENTRY     (RA3_SERVO_MAX - 10)
#define DROPOFF3_ENTRY_NEMA17  330 //was 340

// RED: slots 4, 5, 6
#define DROPOFF4_NEMA17   370
#define DROPOFF4_NEMA23  -2827
#define DROPOFF4_RA2      83 //78
#define DROPOFF4_RA3      61

#define DROPOFF5_NEMA17   300
#define DROPOFF5_NEMA23  -2827
#define DROPOFF5_RA2      44
#define DROPOFF5_RA3      109

#define DROPOFF6_NEMA17        450 //was 470
#define DROPOFF6_NEMA23       -2827
#define DROPOFF6_RA2           25 //25
#define DROPOFF6_RA3           152
#define DROPOFF6_RA3_ENTRY     (RA3_SERVO_MAX - 10)
#define DROPOFF6_ENTRY_NEMA17  330 //was 340

// GREEN: slots 7, 8, 9
#define DROPOFF7_NEMA17   370
#define DROPOFF7_NEMA23  -1542
#define DROPOFF7_RA2      83 //78
#define DROPOFF7_RA3      61

#define DROPOFF8_NEMA17   300
#define DROPOFF8_NEMA23  -1542
#define DROPOFF8_RA2      44
#define DROPOFF8_RA3      109

#define DROPOFF9_NEMA17        450 // was 470
#define DROPOFF9_NEMA23       -1542
#define DROPOFF9_RA2           25 //25
#define DROPOFF9_RA3           152
#define DROPOFF9_RA3_ENTRY     (RA3_SERVO_MAX - 10)
#define DROPOFF9_ENTRY_NEMA17  330 //was 340

// ── APDS-9151 Color Sensor ───────────────────────────────
#define APDS9151_ADDR      0x52
#define REG_MAIN_CTRL      0x00
#define REG_LS_MEAS_RATE   0x04
#define REG_LS_GAIN        0x05
#define REG_MAIN_STATUS    0x07
#define REG_LS_DATA_GR_0   0x0D
#define REG_LS_DATA_BL_0   0x10
#define REG_LS_DATA_RD_0   0x13

void writeRegister(uint8_t reg, uint8_t value) {
  Wire.beginTransmission(APDS9151_ADDR);
  Wire.write(reg);
  Wire.write(value);
  Wire.endTransmission();
}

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
    Serial.println("WARNING: Color sensor not found at 0x52 - check wiring.");
    return;
  }
  writeRegister(REG_LS_MEAS_RATE, 0x22);
  writeRegister(REG_LS_GAIN,      0x01);
  writeRegister(REG_MAIN_CTRL,    0x06);
  delay(200);
}

String getDominantColor() {
  const int NUM_SAMPLES = 5;
  float rSum = 0, gSum = 0, bSum = 0;
  int validSamples = 0;

  for (int s = 0; s < NUM_SAMPLES; s++) {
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

    if (total >= 150) {
      rSum += (float)red   / total;
      gSum += (float)green / total;
      bSum += (float)blue  / total;
      validSamples++;
    }
    delay(20);
  }

  if (validSamples == 0) return "No light detected";

  float r = rSum / validSamples;
  float g = gSum / validSamples;
  float b = bSum / validSamples;

  const float BLUE_BOOST = 1.10f;
  const float MIN_MARGIN = 0.03f;
  float bBoosted = b * BLUE_BOOST;

  Serial.print("  r="); Serial.print(r, 3);
  Serial.print(" g="); Serial.print(g, 3);
  Serial.print(" b="); Serial.print(b, 3);
  Serial.print(" bBoosted="); Serial.println(bBoosted, 3);

  if (r >= g && r >= bBoosted) return "RED";
  if (g >= bBoosted + MIN_MARGIN) return "GREEN";
  return "BLUE";
}

// ── Servo helper ─────────────────────────────────────────
void moveServoSlowly(Servo &servo, float &currentPos, int targetPos, float stepSize, int delayMs) {
  while ((int)currentPos != targetPos) {
    if (currentPos < targetPos) currentPos = min(currentPos + stepSize, (float)targetPos);
    else                        currentPos = max(currentPos - stepSize, (float)targetPos);
    servo.write((int)currentPos);
    delay(delayMs);
  }
}

// ── Homing ───────────────────────────────────────────────
void homeNema17() {
  if (digitalRead(HOME_NEMA17_PIN) == LOW) {
    nema17.setMaxSpeed(abs(NEMA17_HOME_SPEED));
    nema17.setSpeed(abs(NEMA17_HOME_SPEED));
    while (digitalRead(HOME_NEMA17_PIN) == LOW) { nema17.runSpeed(); }
    delay(50);
  }
  nema17.setMaxSpeed(abs(NEMA17_HOME_SPEED));
  nema17.setSpeed(NEMA17_HOME_SPEED);
  while (digitalRead(HOME_NEMA17_PIN) == HIGH) { nema17.runSpeed(); }
  nema17.setSpeed(0);
  nema17.setCurrentPosition(0);
  nema17.setMaxSpeed(NEMA17_MAX_SPEED);
  nema17.setAcceleration(NEMA17_NORMAL_ACCEL);
}

bool isStablePressed(int pin, int requiredReads = 6, int readSpacingMs = 3) {
  for (int i = 0; i < requiredReads; i++) {
    if (digitalRead(pin) != LOW) return false;
    delay(readSpacingMs);
  }
  return true;
}

void homeNema23() {
  const float fastSpeed = abs(NEMA23_HOME_SPEED);
  const float slowSpeed = max(200.0f, fastSpeed * 0.35f);

  if (digitalRead(HOME_NEMA23_PIN) == LOW) {
    nema23.setMaxSpeed(fastSpeed);
    nema23.setSpeed(-fastSpeed);
    while (digitalRead(HOME_NEMA23_PIN) == LOW) { nema23.runSpeed(); }
    nema23.setSpeed(0);
    delay(50);
  }

  nema23.setMaxSpeed(fastSpeed);
  nema23.setSpeed(fastSpeed);
  while (digitalRead(HOME_NEMA23_PIN) == HIGH) { nema23.runSpeed(); }
  nema23.setSpeed(0);
  delay(20);

  while (!isStablePressed(HOME_NEMA23_PIN)) {
    nema23.setSpeed(fastSpeed);
    while (digitalRead(HOME_NEMA23_PIN) == HIGH) { nema23.runSpeed(); }
    nema23.setSpeed(0);
    delay(20);
  }

  nema23.setMaxSpeed(slowSpeed);
  nema23.setSpeed(-slowSpeed);
  while (digitalRead(HOME_NEMA23_PIN) == LOW) { nema23.runSpeed(); }
  nema23.setSpeed(0);
  delay(30);

  nema23.setSpeed(slowSpeed);
  while (digitalRead(HOME_NEMA23_PIN) == HIGH) { nema23.runSpeed(); }
  nema23.setSpeed(0);
  delay(20);

  while (!isStablePressed(HOME_NEMA23_PIN)) {
    nema23.setSpeed(-slowSpeed);
    while (digitalRead(HOME_NEMA23_PIN) == LOW) { nema23.runSpeed(); }
    nema23.setSpeed(0);
    delay(30);

    nema23.setSpeed(slowSpeed);
    while (digitalRead(HOME_NEMA23_PIN) == HIGH) { nema23.runSpeed(); }
    nema23.setSpeed(0);
    delay(20);
  }

  nema23.setCurrentPosition(0);
  nema23.setMaxSpeed(NEMA23_MAX_SPEED);
  nema23.setAcceleration(18000);
}

void nema17ToZero() {
  nema17.setMaxSpeed(NEMA17_RETURN_SPEED);
  nema17.setAcceleration(NEMA17_RETURN_ACCEL);
  nema17.moveTo(0);
  while (nema17.distanceToGo() != 0) { nema17.run(); }
  nema17.setMaxSpeed(NEMA17_MAX_SPEED);
  nema17.setAcceleration(NEMA17_NORMAL_ACCEL);
}

void nema23ToZero() {
  nema23.setMaxSpeed(NEMA23_MAX_SPEED);
  nema23.setAcceleration(18000);
  nema23.moveTo(0);
  while (nema23.distanceToGo() != 0) { nema23.run(); }
}

void moveNema23ToPickupPos() {
  nema23.setMaxSpeed(NEMA23_MAX_SPEED);
  nema23.setAcceleration(18000);
  nema23.moveTo(NEMA23_PICKUP_POS);
  while (nema23.distanceToGo() != 0) { nema23.run(); }
}

void homeServos() {
  moveServoSlowly(ra2Servo, ra2ServoPos, RA2_SERVO_HOME, APPROACH_RA2_STEP, APPROACH_DELAY_MS);
  moveServoSlowly(ra3Servo, ra3ServoPos, RA3_SERVO_HOME, APPROACH_RA3_STEP, APPROACH_DELAY_MS);
}

// ── Full home (ONLY at initial startup) ──────────────────
void homeSystem() {
  microServo.write(MICRO_SERVO_OPEN);
  delay(400); //400
  homeNema17();
  homeServos();
  homeNema23();
  Serial.println(">> Initial homing complete.");
}

// ── Return home holding block ─────────────────────────────
void homeSystemHoldingBlock() {
  microServo.write(MICRO_SERVO_CLOSED);
  delay(100); //Originally 200

  nema17.setMaxSpeed(NEMA17_RETURN_SPEED);
  nema17.setAcceleration(NEMA17_RETURN_ACCEL);
  nema17.moveTo(15); //20

  unsigned long startMs = millis();

  while (nema17.distanceToGo() != 0) {
    nema17.run();
  }

  nema17.setMaxSpeed(NEMA17_MAX_SPEED);
  nema17.setAcceleration(NEMA17_NORMAL_ACCEL);

  homeServos();

  long elapsed = (long)(millis() - startMs);
  if (elapsed < 50) delay(50 - elapsed);

  pendingColor = getDominantColor();

  moveNema23ToPickupPos();

  Serial.println(">> Return-to-pickup-pos (holding block) complete.");
}

// ── Drop-off style 1 ─────────────────────────────────────
void goToDropoff(int nema17Target, int nema23Target, int ra2Target, int ra3Target) {
  nema23.moveTo(nema23Target);
  while (nema23.distanceToGo() != 0) { nema23.run(); }

  int ra2SeventyFive = (int)(ra2ServoPos + (ra2Target - ra2ServoPos) * 0.75);
  moveServoSlowly(ra2Servo, ra2ServoPos, ra2SeventyFive, APPROACH_RA2_STEP, APPROACH_DELAY_MS);
  moveServoSlowly(ra3Servo, ra3ServoPos, ra3Target,      APPROACH_RA3_STEP, APPROACH_DELAY_MS);

  nema17.moveTo(nema17Target);
  while (nema17.distanceToGo() != 0) { nema17.run(); }

  moveServoSlowly(ra2Servo, ra2ServoPos, ra2Target, APPROACH_RA2_STEP, APPROACH_DELAY_MS);

  microServo.write(MICRO_SERVO_OPEN);
  delay(GRIPPER_OPEN_MS);

  int ra2TwentyFive = (int)(ra2ServoPos + (RA2_SERVO_HOME - ra2ServoPos) * 0.25);
  const float ra2Step  = RETRACT_RA2_STEP;
  const int servoDelay = RETRACT_DELAY_MS;

  nema17.setMaxSpeed(NEMA17_RETURN_SPEED);
  nema17.setAcceleration(NEMA17_RETURN_ACCEL);
  nema17.moveTo(0);

  unsigned long lastServoUpdate = millis();
  while (nema17.distanceToGo() != 0 || (int)ra2ServoPos != ra2TwentyFive) {
    if (nema17.distanceToGo() != 0) { nema17.run(); }
    if ((int)ra2ServoPos != ra2TwentyFive &&
        (millis() - lastServoUpdate) >= (unsigned long)servoDelay) {
      if (ra2ServoPos < ra2TwentyFive) ra2ServoPos = min(ra2ServoPos + ra2Step, (float)ra2TwentyFive);
      else                             ra2ServoPos = max(ra2ServoPos - ra2Step, (float)ra2TwentyFive);
      ra2Servo.write((int)ra2ServoPos);
      lastServoUpdate = millis();
    }
  }

  nema17.setMaxSpeed(NEMA17_MAX_SPEED);
  nema17.setAcceleration(NEMA17_NORMAL_ACCEL);

  Serial.println(">> Block released.");
}

// ── Drop-off style 2 ─────────────────────────────────────
void goToDropoff2(int nema17Target, int nema23Target, int ra2Target, int ra3Target) {
  nema17.setSpeed(0);
  nema17.moveTo(nema17.currentPosition());

  nema23.moveTo(nema23Target);
  while (nema23.distanceToGo() != 0) { nema23.run(); }

  int ra2FifteenPct = (int)(ra2ServoPos + (ra2Target - ra2ServoPos) * 0.15);
  int ra3FifteenPct = (int)(ra3ServoPos + (ra3Target - ra3ServoPos) * 0.15);
  {
    const float ra2Step = APPROACH_RA2_STEP; const float ra3Step = APPROACH_RA3_STEP; const int dly = APPROACH_DELAY_MS;
    bool ra2Done = false; bool ra3Done = false;
    while (!ra2Done || !ra3Done) {
      if (!ra2Done) {
        if (ra2ServoPos < ra2FifteenPct)      ra2ServoPos = min(ra2ServoPos + ra2Step, (float)ra2FifteenPct);
        else if (ra2ServoPos > ra2FifteenPct) ra2ServoPos = max(ra2ServoPos - ra2Step, (float)ra2FifteenPct);
        ra2Servo.write((int)ra2ServoPos);
        if ((int)ra2ServoPos == ra2FifteenPct) ra2Done = true;
      }
      if (!ra3Done) {
        if (ra3ServoPos < ra3FifteenPct)      ra3ServoPos = min(ra3ServoPos + ra3Step, (float)ra3FifteenPct);
        else if (ra3ServoPos > ra3FifteenPct) ra3ServoPos = max(ra3ServoPos - ra3Step, (float)ra3FifteenPct);
        ra3Servo.write((int)ra3ServoPos);
        if ((int)ra3ServoPos == ra3FifteenPct) ra3Done = true;
      }
      delay(dly);
    }
  }

  nema17.moveTo(nema17Target);
  while (nema17.distanceToGo() != 0) { nema17.run(); }

  {
    const float ra2Step = APPROACH_RA2_STEP; const float ra3Step = APPROACH_RA3_STEP; const int dly = APPROACH_DELAY_MS;
    bool ra2Done = false; bool ra3Done = false;
    while (!ra2Done || !ra3Done) {
      if (!ra2Done) {
        if (ra2ServoPos < ra2Target)      ra2ServoPos = min(ra2ServoPos + ra2Step, (float)ra2Target);
        else if (ra2ServoPos > ra2Target) ra2ServoPos = max(ra2ServoPos - ra2Step, (float)ra2Target);
        ra2Servo.write((int)ra2ServoPos);
        if ((int)ra2ServoPos == ra2Target) ra2Done = true;
      }
      if (!ra3Done) {
        if (ra3ServoPos < ra3Target)      ra3ServoPos = min(ra3ServoPos + ra3Step, (float)ra3Target);
        else if (ra3ServoPos > ra3Target) ra3ServoPos = max(ra3ServoPos - ra3Step, (float)ra3Target);
        ra3Servo.write((int)ra3ServoPos);
        if ((int)ra3ServoPos == ra3Target) ra3Done = true;
      }
      delay(dly);
    }
  }

  microServo.write(MICRO_SERVO_OPEN);
  delay(GRIPPER_OPEN_MS);

  // Reverse out
  {
    const float ra2Step = RETRACT_RA2_STEP; const float ra3Step = RETRACT_RA3_STEP; const int dly = RETRACT_DELAY_MS;
    bool ra2Done = false; bool ra3Done = false;
    while (!ra2Done || !ra3Done) {
      if (!ra2Done) {
        if (ra2ServoPos < ra2FifteenPct)      ra2ServoPos = min(ra2ServoPos + ra2Step, (float)ra2FifteenPct);
        else if (ra2ServoPos > ra2FifteenPct) ra2ServoPos = max(ra2ServoPos - ra2Step, (float)ra2FifteenPct);
        ra2Servo.write((int)ra2ServoPos);
        if ((int)ra2ServoPos == ra2FifteenPct) ra2Done = true;
      }
      if (!ra3Done) {
        if (ra3ServoPos < ra3FifteenPct)      ra3ServoPos = min(ra3ServoPos + ra3Step, (float)ra3FifteenPct);
        else if (ra3ServoPos > ra3FifteenPct) ra3ServoPos = max(ra3ServoPos - ra3Step, (float)ra3FifteenPct);
        ra3Servo.write((int)ra3ServoPos);
        if ((int)ra3ServoPos == ra3FifteenPct) ra3Done = true;
      }
      delay(dly);
    }
  }

  nema17ToZero();

  {
    const float ra2Step = RETRACT_RA2_STEP; const float ra3Step = RETRACT_RA3_STEP; const int dly = RETRACT_DELAY_MS;
    bool ra2Done = false; bool ra3Done = false;
    while (!ra2Done || !ra3Done) {
      if (!ra2Done) {
        if (ra2ServoPos < RA2_SERVO_HOME)      ra2ServoPos = min(ra2ServoPos + ra2Step, (float)RA2_SERVO_HOME);
        else if (ra2ServoPos > RA2_SERVO_HOME) ra2ServoPos = max(ra2ServoPos - ra2Step, (float)RA2_SERVO_HOME);
        ra2Servo.write((int)ra2ServoPos);
        if ((int)ra2ServoPos == RA2_SERVO_HOME) ra2Done = true;
      }
      if (!ra3Done) {
        if (ra3ServoPos < RA3_SERVO_HOME)      ra3ServoPos = min(ra3ServoPos + ra3Step, (float)RA3_SERVO_HOME);
        else if (ra3ServoPos > RA3_SERVO_HOME) ra3ServoPos = max(ra3ServoPos - ra3Step, (float)RA3_SERVO_HOME);
        ra3Servo.write((int)ra3ServoPos);
        if ((int)ra3ServoPos == RA3_SERVO_HOME) ra3Done = true;
      }
      delay(dly);
    }
  }

  Serial.println(">> Block released.");
}

// ── Drop-off style 3 ─────────────────────────────────────
void goToDropoff3(int nema17Target, int nema23Target, int ra2Target, int ra3Target,
                  int ra3EntryAngle, int nema17EntrySteps) {
  nema17.setSpeed(0);
  nema17.moveTo(nema17.currentPosition());

  nema23.moveTo(nema23Target);
  while (nema23.distanceToGo() != 0) { nema23.run(); }

  moveServoSlowly(ra2Servo, ra2ServoPos, RA2_SERVO_MIN,  APPROACH_RA2_STEP, APPROACH_DELAY_MS);
  moveServoSlowly(ra3Servo, ra3ServoPos, ra3EntryAngle,  APPROACH_RA3_STEP, APPROACH_DELAY_MS);

  nema17.moveTo(nema17EntrySteps);
  while (nema17.distanceToGo() != 0) { nema17.run(); }

  moveServoSlowly(ra2Servo, ra2ServoPos, ra2Target, APPROACH_RA2_STEP, APPROACH_DELAY_MS);
  moveServoSlowly(ra3Servo, ra3ServoPos, ra3Target, APPROACH_RA3_STEP, APPROACH_DELAY_MS);

  nema17.moveTo(nema17Target);
  while (nema17.distanceToGo() != 0) { nema17.run(); }

  microServo.write(MICRO_SERVO_OPEN);
  delay(GRIPPER_OPEN_MS);

  // Reverse out
  nema17.moveTo(nema17EntrySteps);
  while (nema17.distanceToGo() != 0) { nema17.run(); }

  moveServoSlowly(ra3Servo, ra3ServoPos, ra3EntryAngle, RETRACT_RA3_STEP, RETRACT_DELAY_MS);
  moveServoSlowly(ra2Servo, ra2ServoPos, RA2_SERVO_MIN,  RETRACT_RA2_STEP, RETRACT_DELAY_MS);

  nema17ToZero();

  {
    const float ra2Step = RETRACT_RA2_STEP; const float ra3Step = RETRACT_RA3_STEP; const int dly = RETRACT_DELAY_MS;
    bool ra2Done = false; bool ra3Done = false;
    while (!ra2Done || !ra3Done) {
      if (!ra2Done) {
        if (ra2ServoPos < RA2_SERVO_HOME)      ra2ServoPos = min(ra2ServoPos + ra2Step, (float)RA2_SERVO_HOME);
        else if (ra2ServoPos > RA2_SERVO_HOME) ra2ServoPos = max(ra2ServoPos - ra2Step, (float)RA2_SERVO_HOME);
        ra2Servo.write((int)ra2ServoPos);
        if ((int)ra2ServoPos == RA2_SERVO_HOME) ra2Done = true;
      }
      if (!ra3Done) {
        if (ra3ServoPos < RA3_SERVO_HOME)      ra3ServoPos = min(ra3ServoPos + ra3Step, (float)RA3_SERVO_HOME);
        else if (ra3ServoPos > RA3_SERVO_HOME) ra3ServoPos = max(ra3ServoPos - ra3Step, (float)RA3_SERVO_HOME);
        ra3Servo.write((int)ra3ServoPos);
        if ((int)ra3ServoPos == RA3_SERVO_HOME) ra3Done = true;
      }
      delay(dly);
    }
  }

  Serial.println(">> Block released.");
}

// ── Pickup styles ─────────────────────────────────────────
void goToPickup(int nema17Target, int ra2Target, int ra3Target) {
  microServo.write(MICRO_SERVO_OPEN);
  delay(50); //originally 100
  nema17.moveTo(nema17Target);
  while (nema17.distanceToGo() != 0) { nema17.run(); }
  moveServoSlowly(ra3Servo, ra3ServoPos, ra3Target, APPROACH_RA3_STEP, APPROACH_DELAY_MS);
  moveServoSlowly(ra2Servo, ra2ServoPos, ra2Target, APPROACH_RA2_STEP, APPROACH_DELAY_MS);
  delay(50); //originally 100
  microServo.write(MICRO_SERVO_CLOSED);
  delay(GRIPPER_CLOSE_MS);
  Serial.println(">> Block grabbed.");
}

void goToPickup3(int nema17Target, int ra2Target, int ra3Target) {
  microServo.write(MICRO_SERVO_OPEN);
  delay(100); //originally200
  moveServoSlowly(ra3Servo, ra3ServoPos, ra3Target, APPROACH_RA3_STEP, APPROACH_DELAY_MS);
  moveServoSlowly(ra2Servo, ra2ServoPos, ra2Target, APPROACH_RA2_STEP, APPROACH_DELAY_MS);
  nema17.moveTo(nema17Target);
  while (nema17.distanceToGo() != 0) { nema17.run(); }
  delay(100); //originally 150
  microServo.write(MICRO_SERVO_CLOSED);
  delay(GRIPPER_CLOSE_MS);
  Serial.println(">> Block grabbed.");
}

// ── Route block to correct drop-off by color ─────────────
void dropOffByColor(String color) {
  if (color == "BLUE") {
    blueSlot++;
    Serial.print(">> Dropping BLUE into slot "); Serial.println(blueSlot);
    if (blueSlot == 1) {
      goToDropoff(DROPOFF1_NEMA17, DROPOFF1_NEMA23, DROPOFF1_RA2, DROPOFF1_RA3);
      homeServos();
    } else if (blueSlot == 2) {
      goToDropoff2(DROPOFF2_NEMA17, DROPOFF2_NEMA23, DROPOFF2_RA2, DROPOFF2_RA3);
    } else {
      goToDropoff3(DROPOFF3_NEMA17, DROPOFF3_NEMA23, DROPOFF3_RA2, DROPOFF3_RA3,
                   DROPOFF3_RA3_ENTRY, DROPOFF3_ENTRY_NEMA17);
    }
    moveNema23ToPickupPos();
  } else if (color == "RED") {
    redSlot++;
    Serial.print(">> Dropping RED into slot "); Serial.println(redSlot);
    if (redSlot == 1) {
      goToDropoff(DROPOFF4_NEMA17, DROPOFF4_NEMA23, DROPOFF4_RA2, DROPOFF4_RA3);
      homeServos();
    } else if (redSlot == 2) {
      goToDropoff2(DROPOFF5_NEMA17, DROPOFF5_NEMA23, DROPOFF5_RA2, DROPOFF5_RA3);
    } else {
      goToDropoff3(DROPOFF6_NEMA17, DROPOFF6_NEMA23, DROPOFF6_RA2, DROPOFF6_RA3,
                   DROPOFF6_RA3_ENTRY, DROPOFF6_ENTRY_NEMA17);
    }
    moveNema23ToPickupPos();
  } else { // GREEN
    greenSlot++;
    Serial.print(">> Dropping GREEN into slot "); Serial.println(greenSlot);
    if (greenSlot == 1) {
      goToDropoff(DROPOFF7_NEMA17, DROPOFF7_NEMA23, DROPOFF7_RA2, DROPOFF7_RA3);
      homeServos();
    } else if (greenSlot == 2) {
      goToDropoff2(DROPOFF8_NEMA17, DROPOFF8_NEMA23, DROPOFF8_RA2, DROPOFF8_RA3);
    } else {
      goToDropoff3(DROPOFF9_NEMA17, DROPOFF9_NEMA23, DROPOFF9_RA2, DROPOFF9_RA3,
                   DROPOFF9_RA3_ENTRY, DROPOFF9_ENTRY_NEMA17);
    }
    moveNema23ToPickupPos();
  }
}

// ── Setup ────────────────────────────────────────────────
void setup() {
  Serial.begin(9600);
  Wire.begin();

  pinMode(HOME_NEMA23_PIN, INPUT_PULLUP);
  pinMode(HOME_NEMA17_PIN, INPUT_PULLUP);

  nema17.setMaxSpeed(NEMA17_MAX_SPEED);
  nema17.setAcceleration(NEMA17_NORMAL_ACCEL);
  nema23.setMaxSpeed(NEMA23_MAX_SPEED);
  nema23.setAcceleration(18000);
  nema17.setCurrentPosition(0);
  nema23.setCurrentPosition(0);

  ra2Servo.attach(RA2_SERVO_PIN, MIN_US, MAX_US);
  ra2Servo.write((int)ra2ServoPos);
  ra3Servo.attach(RA3_SERVO_PIN);
  ra3Servo.write((int)ra3ServoPos);
  microServo.attach(MICRO_SERVO_PIN);
  microServo.write(MICRO_SERVO_OPEN);

  Serial.println("=== Robot Starting ===");
  initColorSensor();

  homeSystem();
  moveNema23ToPickupPos();

  // ── Block 1 (Front Bottom) ──
  goToPickup(PICKUP1_NEMA17, PICKUP1_RA2, PICKUP1_RA3);
  homeSystemHoldingBlock();
  Serial.print(">> COLOR (block 1): "); Serial.println(pendingColor); dropOffByColor(pendingColor);

  // ── Block 2 (Front Middle) ──
  goToPickup(PICKUP2_NEMA17, PICKUP2_RA2, PICKUP2_RA3);
  homeSystemHoldingBlock();
  Serial.print(">> COLOR (block 2): "); Serial.println(pendingColor); dropOffByColor(pendingColor);

  // ── Block 3 (Front Top) ──
  goToPickup3(PICKUP3_NEMA17, PICKUP3_RA2, PICKUP3_RA3);
  homeSystemHoldingBlock();
  Serial.print(">> COLOR (block 3): "); Serial.println(pendingColor); dropOffByColor(pendingColor);

  // ── Block 4 (Middle Top) ──
  goToPickup3(PICKUP4_NEMA17, PICKUP4_RA2, PICKUP4_RA3);
  homeSystemHoldingBlock();
  Serial.print(">> COLOR (block 4): "); Serial.println(pendingColor); dropOffByColor(pendingColor);

  // ── Block 5 (Middle Middle) ──
  goToPickup3(PICKUP5_NEMA17, PICKUP5_RA2, PICKUP5_RA3);
  homeSystemHoldingBlock();
  Serial.print(">> COLOR (block 5): "); Serial.println(pendingColor); dropOffByColor(pendingColor);

  // ── Block 6 (Middle Bottom) ──
  goToPickup3(PICKUP6_NEMA17, PICKUP6_RA2, PICKUP6_RA3);
  homeSystemHoldingBlock();
  Serial.print(">> COLOR (block 6): "); Serial.println(pendingColor); dropOffByColor(pendingColor);

  // ── Block 7 (Back Top) ──
  goToPickup3(PICKUP7_NEMA17, PICKUP7_RA2, PICKUP7_RA3);
  homeSystemHoldingBlock();
  Serial.print(">> COLOR (block 7): "); Serial.println(pendingColor); dropOffByColor(pendingColor);

  // ── Block 8 (Back Middle) ──
  goToPickup3(PICKUP8_NEMA17, PICKUP8_RA2, PICKUP8_RA3);
  homeSystemHoldingBlock();
  Serial.print(">> COLOR (block 8): "); Serial.println(pendingColor); dropOffByColor(pendingColor);

  // ── Block 9 (Back Bottom) ──
  goToPickup3(PICKUP9_NEMA17, PICKUP9_RA2, PICKUP9_RA3);
  homeSystemHoldingBlock();
  Serial.print(">> COLOR (block 9): "); Serial.println(pendingColor); dropOffByColor(pendingColor);

  nema23ToZero();
  Serial.println("=== CYCLE COMPLETE ===");
}

void loop() {}
