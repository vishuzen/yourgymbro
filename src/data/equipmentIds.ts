// Equipment ID mapping for YourGymBroApp
export enum EquipmentId {
  Bodyweight = 1,
  Barbell = 2,
  Dumbbell = 3,
  EZBar = 4,
  CableMachine = 5,
  Cable = CableMachine,
  SmithMachine = 6,
  Bench = 7,
  InclineBench = 8,
  DeclineBench = 9,
  Machine = 10,
  PecDeckMachine = 11,
  ChestPressMachine = 12,
  LatPulldownMachine = 13,
  SeatedRowMachine = 14,
  LegPressMachine = 15,
  LegExtensionMachine = 16,
  LegCurlMachine = 17,
  HackSquatMachine = 18,
  ShoulderPressMachine = 19,
  DipMachine = 20,
  PullUpBar = 21,
  ParallelBars = 22,
  ResistanceBand = 23,
  Kettlebell = 24,
  MedicineBall = 25,
  StabilityBall = 26,
  FoamRoller = 27,
  BattleRope = 28,
  Sandbag = 29,
  WeightPlate = 30,
  TrapBar = 31,
  LandmineAttachment = 32,
  // Future support types (optional)
  SuspensionTrainerTRX = 33,
  RowingMachine = 34,
  Treadmill = 35,
  StationaryBike = 36,
  AirBike = 37,
  Elliptical = 38,
  StairClimber = 39,
  SkiErg = 40,
  Sled = 41,
  JumpRope = 42,
  OpenFloorExerciseMat = 43,
  Other = 999 // fallback for any unmapped equipment
}

/**
 * Helper to get equipment name from ID.
 */
export const equipmentNameById = (id: EquipmentId): string => {
  switch (id) {
    case EquipmentId.Bodyweight: return "Bodyweight";
    case EquipmentId.Barbell: return "Barbell";
    case EquipmentId.Dumbbell: return "Dumbbell";
    case EquipmentId.EZBar: return "EZ Bar";
    case EquipmentId.CableMachine: return "Cable Machine";
    case EquipmentId.SmithMachine: return "Smith Machine";
    case EquipmentId.Bench: return "Bench";
    case EquipmentId.InclineBench: return "Incline Bench";
    case EquipmentId.DeclineBench: return "Decline Bench";
    case EquipmentId.Machine: return "Machine";
    case EquipmentId.PecDeckMachine: return "Pec Deck Machine";
    case EquipmentId.ChestPressMachine: return "Chest Press Machine";
    case EquipmentId.LatPulldownMachine: return "Lat Pulldown Machine";
    case EquipmentId.SeatedRowMachine: return "Seated Row Machine";
    case EquipmentId.LegPressMachine: return "Leg Press Machine";
    case EquipmentId.LegExtensionMachine: return "Leg Extension Machine";
    case EquipmentId.LegCurlMachine: return "Leg Curl Machine";
    case EquipmentId.HackSquatMachine: return "Hack Squat Machine";
    case EquipmentId.ShoulderPressMachine: return "Shoulder Press Machine";
    case EquipmentId.DipMachine: return "Dip Machine";
    case EquipmentId.PullUpBar: return "Pull‑Up Bar";
    case EquipmentId.ParallelBars: return "Parallel Bars";
    case EquipmentId.ResistanceBand: return "Resistance Band";
    case EquipmentId.Kettlebell: return "Kettlebell";
    case EquipmentId.MedicineBall: return "Medicine Ball";
    case EquipmentId.StabilityBall: return "Stability Ball";
    case EquipmentId.FoamRoller: return "Foam Roller";
    case EquipmentId.BattleRope: return "Battle Rope";
    case EquipmentId.Sandbag: return "Sandbag";
    case EquipmentId.WeightPlate: return "Weight Plate";
    case EquipmentId.TrapBar: return "Trap Bar";
    case EquipmentId.LandmineAttachment: return "Landmine Attachment";
    case EquipmentId.SuspensionTrainerTRX: return "Suspension Trainer (TRX) (optional future support)";
    case EquipmentId.RowingMachine: return "Rowing Machine";
    case EquipmentId.Treadmill: return "Treadmill";
    case EquipmentId.StationaryBike: return "Stationary Bike";
    case EquipmentId.AirBike: return "Air Bike";
    case EquipmentId.Elliptical: return "Elliptical";
    case EquipmentId.StairClimber: return "Stair Climber";
    case EquipmentId.SkiErg: return "Ski Erg";
    case EquipmentId.Sled: return "Sled";
    case EquipmentId.JumpRope: return "Jump Rope";
    case EquipmentId.OpenFloorExerciseMat: return "Open Floor / Exercise Mat";
    default: return "Other";
  }
};
