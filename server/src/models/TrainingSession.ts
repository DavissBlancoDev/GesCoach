import { Schema, model, Types } from "mongoose";

export const SESSION_TASK_TYPES = ["technical", "tactical", "physical", "mixed"] as const;

interface SessionTask {
  task?: Types.ObjectId;
  name: string;
  type: (typeof SESSION_TASK_TYPES)[number];
  durationMinutes: number;
  materials: string[];
}

interface SessionBlock {
  name: string;
  tasks: SessionTask[];
}

interface ITrainingSession {
  team: Types.ObjectId;
  training: Types.ObjectId;
  createdBy: Types.ObjectId;
  title: string;
  expectedPlayers?: number;
  plannedDurationMinutes?: number;
  objective?: string;
  blocks: SessionBlock[];
}

const taskSchema = new Schema<SessionTask>(
  {
    task: { type: Schema.Types.ObjectId, ref: "Task" },
    name: { type: String, required: true },
    type: { type: String, enum: SESSION_TASK_TYPES, required: true },
    durationMinutes: { type: Number, min: 1, max: 180, required: true },
    materials: { type: [String], default: [] },
  },
  { _id: false },
);

const blockSchema = new Schema<SessionBlock>(
  { name: { type: String, required: true }, tasks: { type: [taskSchema], default: [] } },
  { _id: false },
);

const trainingSessionSchema = new Schema<ITrainingSession>(
  {
    team: { type: Schema.Types.ObjectId, ref: "Team", required: true },
    training: { type: Schema.Types.ObjectId, ref: "Training", required: true, unique: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, default: "Planning de hoy", trim: true, maxlength: 120 },
    expectedPlayers: { type: Number, min: 1, max: 100 },
    plannedDurationMinutes: { type: Number, min: 1, max: 300 },
    objective: { type: String, trim: true, maxlength: 500 },
    blocks: { type: [blockSchema], default: [] },
  },
  { timestamps: true },
);

trainingSessionSchema.index({ team: 1, training: 1 }, { unique: true });

export const TrainingSession = model<ITrainingSession>("TrainingSession", trainingSessionSchema);
