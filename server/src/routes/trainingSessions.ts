import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { requireAuth } from "../middleware/requireAuth";
import { requireTeamMember } from "../middleware/requireTeamMember";
import { TrainingSession } from "../models/TrainingSession";
import { Training } from "../models/Training";
import { Task } from "../models/Task";
import { canManageTrainings } from "../lib/permissions";

const router = Router({ mergeParams: true });
router.use(requireAuth, requireTeamMember);

const sessionSchema = z.object({
  title: z.string().trim().min(1).max(120).default("Planning de hoy"),
  expectedPlayers: z.number().int().min(1).max(100).optional(),
  plannedDurationMinutes: z.number().int().min(1).max(300).optional(),
  objective: z.string().trim().max(500).optional(),
  objectives: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  blocks: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        tasks: z
          .array(
            z
              .object({
                task: z
                  .string()
                  .refine(
                    (value) => mongoose.isValidObjectId(value),
                    "Tarea no válida",
                  )
                  .optional(),
                name: z.string().trim().min(1).max(120).optional(),
                type: z
                  .enum(["technical", "tactical", "physical", "mixed"] as const)
                  .optional(),
                durationMinutes: z.number().int().min(1).max(180),
              })
              .refine(
                (item) => item.task || item.name,
                "La tarea necesita un nombre",
              ),
          )
          .max(30),
      }),
    )
    .max(10),
});

router.get("/", async (req, res, next) => {
  try {
    const { teamId } = req.params as { teamId: string };
    const sessions = await TrainingSession.find({ team: teamId }).lean();
    return res.json(
      sessions.map((session) => ({
        ...session,
        id: session._id.toString(),
        training: session.training.toString(),
      })),
    );
  } catch (error) {
    return next(error);
  }
});

router.get("/:trainingId", async (req, res, next) => {
  try {
    const params = req.params as { teamId: string; trainingId: string };
    const session = await TrainingSession.findOne({
      team: params.teamId,
      training: params.trainingId,
    }).lean();
    return res.json(
      session ? { ...session, id: session._id.toString() } : null,
    );
  } catch (error) {
    return next(error);
  }
});

router.post("/:trainingId", async (req, res, next) => {
  try {
    if (!canManageTrainings(res.locals.role))
      return res
        .status(403)
        .json({ error: "No tienes permiso para crear sesiones" });
    const params = req.params as { teamId: string; trainingId: string };
    if (!mongoose.isValidObjectId(params.trainingId))
      return res.status(404).json({ error: "Entrenamiento no encontrado" });
    const training = await Training.findOne({
      _id: params.trainingId,
      team: params.teamId,
    });
    if (!training)
      return res.status(404).json({ error: "Entrenamiento no encontrado" });
    const data = sessionSchema.parse(req.body);
    const taskIds = data.blocks.flatMap((block) =>
      block.tasks.map((task) => task.task).filter(Boolean),
    );
    const tasks = await Task.find({
      _id: { $in: taskIds },
      team: params.teamId,
    }).lean();
    const taskMap = new Map(tasks.map((task) => [task._id.toString(), task]));
    const blocks = data.blocks.map((block) => ({
      name: block.name,
      tasks: block.tasks.map((item) => {
        const task = item.task ? taskMap.get(item.task) : undefined;
        if (item.task && !task)
          throw new Error("Una de las tareas no pertenece al equipo");
        return {
          task: task?._id,
          name: task?.name ?? item.name!,
          type: task?.type ?? item.type ?? "mixed",
          durationMinutes: item.durationMinutes,
          materials: task?.materials ?? [],
          objectives: task?.objectives,
          players: task?.players,
          space: task?.space,
          seriesDurationMinutes: task?.seriesDurationMinutes,
          workMinutes: task?.workMinutes,
          series: task?.series,
          restMinutes: task?.restMinutes,
          description: task?.description,
          rules: task?.rules,
          variations: task?.variations,
          coachNotes: task?.coachNotes,
          imageUrl: task?.imageUrl,
        };
      }),
    }));
    const session = await TrainingSession.create({
      ...data,
      blocks,
      team: params.teamId,
      training: params.trainingId,
      createdBy: res.locals.userId,
    });
    return res
      .status(201)
      .json({ ...session.toObject(), id: session._id.toString() });
  } catch (error) {
    return next(error);
  }
});

router.put("/:trainingId", async (req, res, next) => {
  try {
    if (!canManageTrainings(res.locals.role))
      return res
        .status(403)
        .json({ error: "No tienes permiso para editar sesiones" });
    const params = req.params as { teamId: string; trainingId: string };
    const data = sessionSchema.parse(req.body);
    const taskIds = data.blocks.flatMap((block) =>
      block.tasks.map((task) => task.task).filter(Boolean),
    );
    const tasks = await Task.find({
      _id: { $in: taskIds },
      team: params.teamId,
    }).lean();
    const taskMap = new Map(tasks.map((task) => [task._id.toString(), task]));
    const blocks = data.blocks.map((block) => ({
      name: block.name,
      tasks: block.tasks.map((item) => {
        const task = item.task ? taskMap.get(item.task) : undefined;
        if (item.task && !task)
          throw new Error("Una de las tareas no pertenece al equipo");
        return {
          task: task?._id,
          name: task?.name ?? item.name!,
          type: task?.type ?? item.type ?? "mixed",
          durationMinutes: item.durationMinutes,
          materials: task?.materials ?? [],
          objectives: task?.objectives,
          players: task?.players,
          space: task?.space,
          seriesDurationMinutes: task?.seriesDurationMinutes,
          workMinutes: task?.workMinutes,
          series: task?.series,
          restMinutes: task?.restMinutes,
          description: task?.description,
          rules: task?.rules,
          variations: task?.variations,
          coachNotes: task?.coachNotes,
          imageUrl: task?.imageUrl,
        };
      }),
    }));
    const session = await TrainingSession.findOneAndUpdate(
      { team: params.teamId, training: params.trainingId },
      { ...data, blocks },
      { new: true, runValidators: true },
    ).lean();
    if (!session)
      return res.status(404).json({ error: "Sesión no encontrada" });
    return res.json({ ...session, id: session._id.toString() });
  } catch (error) {
    return next(error);
  }
});

export default router;
