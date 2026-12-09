import { api } from "./client";
import type { TaskType } from "./tasks";

export interface SessionTask {
  task?: string;
  name: string;
  type: TaskType;
  durationMinutes: number;
  materials: string[];
  objectives?: string;
  players?: string;
  space?: string;
  seriesDurationMinutes?: number;
  workMinutes?: number;
  series?: number;
  restMinutes?: number;
  description?: string;
  rules?: string;
  variations?: string;
  coachNotes?: string;
  imageUrl?: string;
}

export interface SessionBlock {
  name: string;
  tasks: SessionTask[];
}

export interface TrainingSession {
  id: string;
  training: string;
  title: string;
  expectedPlayers?: number;
  plannedDurationMinutes?: number;
  objective?: string;
  objectives?: string[];
  blocks: SessionBlock[];
}

export interface TrainingSessionData {
  title?: string;
  expectedPlayers?: number;
  plannedDurationMinutes?: number;
  objective?: string;
  objectives?: string[];
  blocks: Array<{
    name: string;
    tasks: Array<{
      task?: string;
      name?: string;
      type?: TaskType;
      durationMinutes: number;
    }>;
  }>;
}

const collectionBase = (teamId: string) => `/teams/${teamId}/training-sessions`;
const base = (teamId: string, trainingId: string) =>
  `${collectionBase(teamId)}/${trainingId}`;
export const getTrainingSessions = (teamId: string) =>
  api<TrainingSession[]>(collectionBase(teamId));
export const getTrainingSession = (teamId: string, trainingId: string) =>
  api<TrainingSession | null>(base(teamId, trainingId));
export const createTrainingSession = (
  teamId: string,
  trainingId: string,
  data: TrainingSessionData,
) =>
  api<TrainingSession>(base(teamId, trainingId), {
    method: "POST",
    body: JSON.stringify(data),
  });
export const updateTrainingSession = (
  teamId: string,
  trainingId: string,
  data: TrainingSessionData,
) =>
  api<TrainingSession>(base(teamId, trainingId), {
    method: "PUT",
    body: JSON.stringify(data),
  });
