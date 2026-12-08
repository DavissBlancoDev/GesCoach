import { api } from "./client";

export type TaskType = "technical" | "tactical" | "physical" | "mixed";

export interface Task {
  id: string;
  name: string;
  type: TaskType;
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

export type TaskData = Omit<Task, "id">;

const base = (teamId: string) => `/teams/${teamId}/tasks`;

export const getTasks = (teamId: string) => api<Task[]>(base(teamId));
export const createTask = (teamId: string, data: TaskData) =>
  api<Task>(base(teamId), { method: "POST", body: JSON.stringify(data) });
export const updateTask = (teamId: string, taskId: string, data: TaskData) =>
  api<Task>(`${base(teamId)}/${taskId}`, { method: "PUT", body: JSON.stringify(data) });
