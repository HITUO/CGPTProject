// SKYBOUND aircraft configuration.
// Values are illustrative teaching parameters, not data for a certified aircraft.
export const TRAINER_AIRCRAFT = Object.freeze({
  id: "skybound-trainer",
  name: "SKYBOUND Trainer",
  massKg: 1050,
  wingAreaM2: 16.2,
  maxThrustN: 2400,
  maxBankRad: 55 * Math.PI / 180,
  maxPitchRad: 28 * Math.PI / 180,
  stallSpeedMS: 25,
  flapStallReductionMS: 5,
  liftSlope: 4.2,
  zeroLiftAoARad: -0.035,
  maxLiftCoefficient: 1.5,
  baseDragCoefficient: 0.035,
  inducedDragFactor: 0.055,
  gearDrag: 0.018,
  flapDragPerDegree: 0.0018,
  fuelCapacityKg: 120
});
