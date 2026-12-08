import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { requireAuth } from "../middleware/requireAuth";
import { requireTeamMember } from "../middleware/requireTeamMember";
import { Task, TASK_TYPES } from "../models/Task";
import { canManageTrainings } from "../lib/permissions";

const router = Router({ mergeParams: true });
router.use(requireAuth, requireTeamMember);

const taskSchema = z.object({
  name: z.string().trim().min(1).max(120),
  type: z.enum(TASK_TYPES),
  objectives: z.string().trim().max(500).optional(),
  players: z.string().trim().max(40).optional(),
  space: z.string().trim().max(80).optional(),
  durationMinutes: z.number().int().min(1).max(300),
  seriesDurationMinutes: z.number().int().min(1).max(180).optional(),
  workMinutes: z.number().int().min(1).max(180).optional(),
  series: z.number().int().min(1).max(20).optional(),
  restMinutes: z.number().min(0).max(60).optional(),
  materials: z.array(z.string().max(40)).max(20).default([]),
  description: z.string().trim().min(1).max(2000),
  rules: z.string().trim().max(1000).optional(),
  variations: z.string().trim().max(1000).optional(),
  coachNotes: z.string().trim().max(1000).optional(),
  imageUrl: z
    .string()
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/)
    .max(4_000_000)
    .optional(),
});

router.get("/", async (req, res, next) => {
  try {
    const teamId = (req.params as { teamId: string }).teamId;
    const tasks = await Task.find({ team: teamId }).sort({ createdAt: -1 }).lean();
    return res.json(tasks.map((task) => ({ ...task, id: task._id.toString() })));
  } catch (error) {
    return next(error);
  }
});

router.post("/", async (req, res, next) => {
  try {
    if (!canManageTrainings(res.locals.role)) {
      return res.status(403).json({ error: "No tienes permiso para crear tareas" });
    }
    const data = taskSchema.parse(req.body);
    const teamId = (req.params as { teamId: string }).teamId;
    const task = await Task.create({
      ...data,
      team: new mongoose.Types.ObjectId(teamId),
      createdBy: res.locals.userId,
    });
    return res.status(201).json({ ...task.toObject(), id: task._id.toString() });
  } catch (error) {
    return next(error);
  }
});

router.get("/:taskId", async (req, res, next) => {
  try {
    const params = req.params as { teamId: string; taskId: string };
    if (!mongoose.isValidObjectId(params.taskId)) return res.status(404).json({ error: "Tarea no encontrada" });
    const task = await Task.findOne({ _id: params.taskId, team: params.teamId }).lean();
    if (!task) return res.status(404).json({ error: "Tarea no encontrada" });
    return res.json({ ...task, id: task._id.toString() });
  } catch (error) {
    return next(error);
  }
});

router.put("/:taskId", async (req, res, next) => {
  try {
    if (!canManageTrainings(res.locals.role)) return res.status(403).json({ error: "No tienes permiso para editar tareas" });
    const params = req.params as { teamId: string; taskId: string };
    if (!mongoose.isValidObjectId(params.taskId)) return res.status(404).json({ error: "Tarea no encontrada" });
    const data = taskSchema.parse(req.body);
    const task = await Task.findOneAndUpdate({ _id: params.taskId, team: params.teamId }, data, { new: true, runValidators: true }).lean();
    if (!task) return res.status(404).json({ error: "Tarea no encontrada" });
    return res.json({ ...task, id: task._id.toString() });
  } catch (error) {
    return next(error);
  }
});

export default router;
