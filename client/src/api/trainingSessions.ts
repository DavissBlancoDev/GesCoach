import { api } from "./client";
import type { TaskType } from "./tasks";

export interface SessionTask {
  task?: string;
  name: string;
  type: TaskType;
  durationMinutes: number;
  materials: string[];
}

export interface SessionBlock {
  name: string;
  tasks: SessionTask[];
}

export interface TrainingSession {
  id: string;
  title: string;
  expectedPlayers?: number;
  plannedDurationMinutes?: number;
  objective?: string;
  blocks: SessionBlock[];
}

export interface TrainingSessionData {
  title?: string;
  expectedPlayers?: number;
  plannedDurationMinutes?: number;
  objective?: string;
  blocks: Array<{ name: string; tasks: Array<{ task?: string; name?: string; type?: TaskType; durationMinutes: number }> }>;
}

const base = (teamId: string, trainingId: string) => `/teams/${teamId}/training-sessions/${trainingId}`;
export const getTrainingSession = (teamId: string, trainingId: string) => api<TrainingSession | null>(base(teamId, trainingId));
export const createTrainingSession = (teamId: string, trainingId: string, data: TrainingSessionData) =>
  api<TrainingSession>(base(teamId, trainingId), { method: "POST", body: JSON.stringify(data) });
export const updateTrainingSession = (teamId: string, trainingId: string, data: TrainingSessionData) =>
  api<TrainingSession>(base(teamId, trainingId), { method: "PUT", body: JSON.stringify(data) });
