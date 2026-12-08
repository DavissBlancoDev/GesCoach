import { Schema, model, Types } from "mongoose";

export const TASK_TYPES = ["technical", "tactical", "physical", "mixed"] as const;

interface ITask {
  team: Types.ObjectId;
  createdBy: Types.ObjectId;
  name: string;
  type: (typeof TASK_TYPES)[number];
  objectives?: string;
  players?: string;
  space?: string;
  durationMinutes?: number;
  seriesDurationMinutes?: number;
  workMinutes?: number;
  series?: number;
  restMinutes?: number;
  materials: string[];
  description: string;
  rules?: string;
  variations?: string;
  coachNotes?: string;
  imageUrl?: string;
}

const taskSchema = new Schema<ITask>(
  {
    team: { type: Schema.Types.ObjectId, ref: "Team", required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    type: { type: String, enum: TASK_TYPES, required: true },
    objectives: { type: String, trim: true, maxlength: 500 },
    players: { type: String, trim: true, maxlength: 40 },
    space: { type: String, trim: true, maxlength: 80 },
    durationMinutes: { type: Number, min: 1, max: 300 },
    seriesDurationMinutes: { type: Number, min: 1, max: 180 },
    workMinutes: { type: Number, min: 1, max: 180 },
    series: { type: Number, int: true, min: 1, max: 20 },
    restMinutes: { type: Number, min: 0, max: 60 },
    materials: { type: [String], default: [] },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    rules: { type: String, trim: true, maxlength: 1000 },
    variations: { type: String, trim: true, maxlength: 1000 },
    coachNotes: { type: String, trim: true, maxlength: 1000 },
    imageUrl: {
      type: String,
      match: /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/,
      maxlength: 4_000_000,
    },
  },
  { timestamps: true },
);

taskSchema.index({ team: 1, createdAt: -1 });

export const Task = model<ITask>("Task", taskSchema);
