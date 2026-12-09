import { Schema, model, Types } from "mongoose";

// scheduled: programado · held: celebrado (ya se pasó lista) · cancelled: suspendido
export const TRAINING_STATUSES = ["scheduled", "held", "cancelled"] as const;
export const TRAINING_TYPES = [
  "tactical",
  "technical",
  "physical",
  "mixed",
] as const;
export const OBJECTIVE_FULFILLMENTS = [
  "not_reached",
  "partial",
  "achieved",
] as const;

interface ITraining {
  team: Types.ObjectId;
  season: Types.ObjectId;
  type: (typeof TRAINING_TYPES)[number];
  date: Date;
  startTime?: string;
  durationMinutes?: number;
  location?: string;
  objectives?: string;
  objectiveFulfillment?: (typeof OBJECTIVE_FULFILLMENTS)[number];
  evaluationNotes?: string;
  planningChanges?: string;
  status: (typeof TRAINING_STATUSES)[number];
}

/**
 * Un entreno de una temporada. La fecha se guarda a medianoche UTC (igual
 * que las fechas de nacimiento) y la hora aparte, como texto "HH:MM".
 * Los entrenos suspendidos no cuentan para los porcentajes de asistencia.
 */
const trainingSchema = new Schema<ITraining>(
  {
    team: { type: Schema.Types.ObjectId, ref: "Team", required: true },
    season: { type: Schema.Types.ObjectId, ref: "Season", required: true },
    type: { type: String, enum: TRAINING_TYPES, default: "mixed" },
    date: { type: Date, required: true },
    startTime: {
      type: String,
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, "Formato esperado: HH:MM"],
    },
    durationMinutes: { type: Number, min: 10, max: 240 },
    location: { type: String, trim: true, maxlength: 120 },
    objectives: { type: String, trim: true, maxlength: 1000 },
    objectiveFulfillment: {
      type: String,
      enum: OBJECTIVE_FULFILLMENTS,
      default: "achieved",
    },
    evaluationNotes: { type: String, trim: true, maxlength: 2000 },
    planningChanges: { type: String, trim: true, maxlength: 2000 },
    status: { type: String, enum: TRAINING_STATUSES, default: "scheduled" },
  },
  { timestamps: true },
);

// Los entrenos de una temporada se piden siempre ordenados por fecha
trainingSchema.index({ season: 1, date: 1 });

export const Training = model<ITraining>("Training", trainingSchema);
