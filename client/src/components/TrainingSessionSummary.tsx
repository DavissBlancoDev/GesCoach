import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { TrainingSession, SessionTask } from "../api/trainingSessions";
import {
  updateTrainingEvaluation,
  type ObjectiveFulfillment,
  type Training,
} from "../api/trainings";
import type { Task } from "../api/tasks";
import Modal from "./Modal";

const TYPE_LABELS = {
  tactical: "Táctica",
  technical: "Técnica",
  physical: "Físico",
  mixed: "Mixto",
} as const;
const TYPE_COLORS = {
  tactical: "#16a34a",
  technical: "#3b82f6",
  physical: "#f59e0b",
  mixed: "#8b5cf6",
} as const;
const BLOCK_COLORS = ["bg-blue-500", "bg-green-600", "bg-orange-500"];

function TrainingSessionSummary({
  session,
  plannedDurationMinutes,
  libraryTasks = [],
  onCreatePlanning,
  onEditPlanning,
}: {
  session: TrainingSession | null;
  plannedDurationMinutes?: number;
  libraryTasks?: Task[];
  onCreatePlanning?: () => void;
  onEditPlanning?: () => void;
}) {
  const [planningOpen, setPlanningOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<number | null>(null);
  const blocks = session?.blocks ?? [];
  const taskList = blocks.flatMap((block) =>
    block.tasks.map((task) => {
      if (!task.task) return task;
      const libraryTask = libraryTasks.find((item) => item.id === task.task);
      if (!libraryTask) return task;
      return {
        ...libraryTask,
        ...task,
        materials:
          task.materials.length > 0 ? task.materials : libraryTask.materials,
        durationMinutes: task.durationMinutes,
      };
    }),
  );
  const total = taskList.reduce((sum, task) => sum + task.durationMinutes, 0);
  const plannedDisplay =
    session?.plannedDurationMinutes ?? plannedDurationMinutes ?? 0;
  const planned = plannedDisplay || total || 1;
  const byType = (
    Object.keys(TYPE_LABELS) as Array<keyof typeof TYPE_LABELS>
  ).map((type) => ({
    type,
    minutes: taskList
      .filter((task) => task.type === type)
      .reduce((sum, task) => sum + task.durationMinutes, 0),
  }));
  const materials = [...new Set(taskList.flatMap((task) => task.materials))];
  let start = 0;
  const gradient = byType
    .map(({ type, minutes }) => {
      const end = total ? start + (minutes / total) * 360 : start;
      const slice = `${TYPE_COLORS[type]} ${start}deg ${end}deg`;
      start = end;
      return slice;
    })
    .join(", ");
  const closePlanning = () => {
    setPlanningOpen(false);
    setSelectedTask(null);
  };

  return (
    <section className="rounded-lg border border-gray-200 p-4">
      <div className="mb-5">
        <div className="flex items-center justify-between text-sm">
          <span>
            Tiempo planificado <strong className="text-lg">{total}</strong> /{" "}
            {plannedDisplay} min
          </span>
          <span
            className={
              total > plannedDisplay ? "text-red-600" : "text-green-700"
            }
          >
            Tiempo restante{" "}
            <strong className="ml-1">
              {Math.max(plannedDisplay - total, 0)} min
            </strong>
          </span>
        </div>
        <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-gray-200">
          {blocks.map((block, index) => {
            const minutes = block.tasks.reduce(
              (sum, task) => sum + task.durationMinutes,
              0,
            );
            return (
              <span
                key={block.name}
                className={BLOCK_COLORS[index] ?? "bg-gray-500"}
                style={{
                  width: `${Math.min((minutes / planned) * 100, 100)}%`,
                  flexShrink: 0,
                }}
              />
            );
          })}
        </div>
      </div>
      <div className="mb-5 border-b border-gray-200 pb-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Resumen del planning</h2>
          <div className="flex gap-2">
            {session && (
              <>
                <button
                  type="button"
                  onClick={() => setPlanningOpen(true)}
                  className="rounded border border-green-700 px-3 py-1.5 text-sm font-medium text-green-800 hover:bg-green-50"
                >
                  Ver planning
                </button>
                {onEditPlanning && (
                  <button
                    type="button"
                    onClick={onEditPlanning}
                    className="rounded border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                  >
                    Editar planning
                  </button>
                )}
              </>
            )}
            {!session && onCreatePlanning && (
              <button
                type="button"
                onClick={onCreatePlanning}
                className="rounded bg-green-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-800"
              >
                Crear planning
              </button>
            )}
            <button
              type="button"
              disabled
              title="Generar PDF"
              aria-label="Generar PDF"
              className="cursor-not-allowed rounded border border-red-300 px-2 py-1 text-red-600 opacity-70"
            >
              <i
                aria-hidden="true"
                className="bi bi-file-earmark-pdf text-lg"
              />
            </button>
          </div>
        </div>
        {session ? (
          <div className="space-y-3">
            {blocks.map((block, index) => (
              <div key={block.name}>
                <div className="flex items-center justify-between text-sm font-medium">
                  <span className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${BLOCK_COLORS[index] ?? "bg-gray-500"}`}
                    />
                    {block.name}
                  </span>
                  <span className="text-xs text-gray-500">
                    {block.tasks.reduce(
                      (sum, task) => sum + task.durationMinutes,
                      0,
                    )}{" "}
                    min
                  </span>
                </div>
                {block.tasks.length > 0 ? (
                  <ul className="mt-1 space-y-1 pl-5 text-sm text-gray-600">
                    {block.tasks.map((task, taskIndex) => (
                      <li
                        key={`${task.name}-${taskIndex}`}
                        className="flex justify-between gap-3"
                      >
                        <span className="truncate">{task.name}</span>
                        <span className="shrink-0 text-xs">
                          {task.durationMinutes} min
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 pl-5 text-xs text-gray-500">
                    Sin tareas añadidas
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm italic text-gray-500">
            Todavía no se ha creado un planning para esta sesión de
            entrenamiento
          </p>
        )}
      </div>
      <h2 className="mb-4 text-lg font-semibold">Distribución del trabajo</h2>
      <div className="flex items-center gap-5">
        <div
          className="relative h-28 w-28 shrink-0 rounded-full"
          style={{
            background: `conic-gradient(${gradient || "#d1d5db 0deg 360deg"})`,
          }}
        >
          <div className="absolute inset-3 flex flex-col items-center justify-center rounded-full bg-white">
            <strong className="text-2xl">{total}</strong>
            <span className="text-[10px]">minutos</span>
          </div>
        </div>
        <div className="min-w-0 flex-1 space-y-2 text-sm">
          {byType.map(({ type, minutes }) => (
            <div key={type} className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: TYPE_COLORS[type] }}
              />
              <span>{TYPE_LABELS[type]}</span>
              <span className="ml-auto">{minutes} min</span>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-5 border-t border-gray-200 pt-4">
        <h2 className="mb-3 text-lg font-semibold">Material necesario</h2>
        {materials.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 text-sm">
            {materials.map((material) => (
              <span key={material} className="text-gray-700">
                <i
                  aria-hidden="true"
                  className="bi bi-check-circle mr-1 text-green-600"
                />
                {material}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-sm italic text-gray-500">
            Aún no hay material para esta sesión
          </p>
        )}
      </div>
      {planningOpen && session && (
        <Modal
          title={
            selectedTask === null
              ? session.title || "Planning del entrenamiento"
              : taskList[selectedTask].name
          }
          onClose={closePlanning}
          className="max-w-2xl"
        >
          {selectedTask === null ? (
            <PlanningView
              blocks={blocks}
              objectives={
                session.objectives ??
                (session.objective ? [session.objective] : [])
              }
              expectedPlayers={session.expectedPlayers}
              plannedDurationMinutes={plannedDisplay}
              onSelectTask={setSelectedTask}
              onEditPlanning={
                onEditPlanning
                  ? () => {
                      closePlanning();
                      onEditPlanning();
                    }
                  : undefined
              }
            />
          ) : (
            <TaskView
              task={taskList[selectedTask]}
              index={selectedTask}
              total={taskList.length}
              onBack={() => setSelectedTask(null)}
              onNavigate={setSelectedTask}
            />
          )}
        </Modal>
      )}
    </section>
  );
}

function PlanningView({
  blocks,
  objectives,
  expectedPlayers,
  plannedDurationMinutes,
  onSelectTask,
  onEditPlanning,
}: {
  blocks: TrainingSession["blocks"];
  objectives: string[];
  expectedPlayers?: number;
  plannedDurationMinutes: number;
  onSelectTask: (index: number) => void;
  onEditPlanning?: () => void;
}) {
  let taskIndex = 0;
  const tasks = blocks.flatMap((block) => block.tasks);
  const total = tasks.reduce((sum, task) => sum + task.durationMinutes, 0);
  const materials = [...new Set(tasks.flatMap((task) => task.materials))];
  const planned = plannedDurationMinutes || total || 1;
  return (
    <div className="space-y-4">
      {objectives.length > 0 && (
        <div className="rounded-lg bg-gray-50 p-3">
          <h3 className="text-sm font-semibold">Objetivos de la sesión</h3>
          <ul className="mt-2 space-y-1 text-sm text-gray-700">
            {objectives.map((objective) => (
              <li key={objective} className="flex items-start gap-2">
                <i
                  aria-hidden="true"
                  className="bi bi-check2-square mt-0.5 text-green-700"
                />
                {objective}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="rounded-lg border border-gray-200 p-3">
        <div className="flex items-center justify-between text-sm">
          <span>
            Tiempo planificado <strong className="text-lg">{total}</strong> /{" "}
            {plannedDurationMinutes} min
          </span>
          <span
            className={
              total > plannedDurationMinutes ? "text-red-600" : "text-green-700"
            }
          >
            Restante{" "}
            <strong>{Math.max(plannedDurationMinutes - total, 0)} min</strong>
          </span>
        </div>
        <div
          className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-gray-200"
          aria-label="Distribución del tiempo planificado"
        >
          {blocks.map((block, blockIndex) => {
            const minutes = block.tasks.reduce(
              (sum, task) => sum + task.durationMinutes,
              0,
            );
            return (
              <span
                key={block.name}
                className={BLOCK_COLORS[blockIndex] ?? "bg-gray-500"}
                style={{
                  width: `${Math.min((minutes / planned) * 100, 100)}%`,
                  flexShrink: 0,
                }}
              />
            );
          })}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
          {blocks.map((block, blockIndex) => (
            <span key={block.name} className="flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${BLOCK_COLORS[blockIndex] ?? "bg-gray-500"}`}
              />
              {block.name}
            </span>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3 border-b border-gray-200 pb-4 text-sm">
        <div>
          <span className="block text-gray-500">Duración</span>
          <strong>{total} min</strong>
        </div>
        <div>
          <span className="block text-gray-500">Tareas</span>
          <strong>{tasks.length}</strong>
        </div>
        <div>
          <span className="block text-gray-500">Jugadores</span>
          <strong>{expectedPlayers ?? "—"}</strong>
        </div>
      </div>
      {blocks.map((block, blockIndex) => (
        <section key={block.name}>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-semibold">
              <span
                className={`h-2.5 w-2.5 rounded-full ${BLOCK_COLORS[blockIndex] ?? "bg-gray-500"}`}
              />
              {block.name}
            </h3>
            <span className="text-xs text-gray-500">
              {block.tasks.reduce((sum, task) => sum + task.durationMinutes, 0)}{" "}
              min
            </span>
          </div>
          <div className="space-y-2">
            {block.tasks.map((task) => {
              const index = taskIndex++;
              return (
                <button
                  key={`${task.name}-${index}`}
                  type="button"
                  onClick={() => onSelectTask(index)}
                  className="flex w-full items-center gap-3 rounded-lg border border-gray-200 p-3 text-left hover:border-green-500 hover:bg-green-50"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-gray-100 text-gray-600">
                    <i aria-hidden="true" className="bi bi-clipboard2-pulse" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-sm">
                      {task.name}
                    </strong>
                    <span className="text-xs text-gray-500">
                      {TYPE_LABELS[task.type]}
                    </span>
                  </span>
                  <span className="text-sm text-gray-600">
                    {task.durationMinutes} min
                  </span>
                  <i
                    aria-hidden="true"
                    className="bi bi-chevron-right text-gray-400"
                  />
                </button>
              );
            })}
          </div>
        </section>
      ))}
      <section className="border-t border-gray-200 pt-4">
        <h3 className="mb-3 font-semibold">Material necesario</h3>
        {materials.length > 0 ? (
          <div className="grid grid-cols-2 gap-2 text-sm text-gray-700">
            {materials.map((material) => (
              <span key={material}>
                <i
                  aria-hidden="true"
                  className="bi bi-check-circle mr-1 text-green-600"
                />
                {material}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-sm italic text-gray-500">
            No se ha indicado material para esta sesión.
          </p>
        )}
      </section>
      <div className="flex gap-3 border-t border-gray-200 pt-4">
        <button
          type="button"
          disabled
          title="Generar PDF"
          className="flex-1 rounded bg-red-600 px-4 py-2.5 text-sm font-medium text-white opacity-50"
        >
          <i aria-hidden="true" className="bi bi-file-earmark-pdf mr-2" />
          Generar PDF
        </button>
        {onEditPlanning && (
          <button
            type="button"
            onClick={onEditPlanning}
            className="flex-1 rounded bg-green-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-green-800"
          >
            <i aria-hidden="true" className="bi bi-pencil mr-2" />
            Editar planning
          </button>
        )}
      </div>
    </div>
  );
}

function TaskView({
  task,
  index,
  total,
  onBack,
  onNavigate,
}: {
  task: SessionTask;
  index: number;
  total: number;
  onBack: () => void;
  onNavigate: (index: number) => void;
}) {
  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="text-sm font-medium text-green-700 hover:underline"
      >
        <i aria-hidden="true" className="bi bi-arrow-left mr-1" />
        Volver al planning
      </button>
      {task.imageUrl && (
        <div className="relative">
          <img
            src={task.imageUrl}
            alt={`Representación de ${task.name}`}
            className="max-h-64 w-full rounded-lg object-contain"
          />
          <a
            href={task.imageUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Ver imagen completa"
            title="Ver imagen completa"
            className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full border border-gray-300 bg-white/90 text-gray-700 shadow-sm hover:bg-white"
          >
            <i aria-hidden="true" className="bi bi-arrows-fullscreen" />
          </a>
        </div>
      )}
      <div className="flex flex-wrap gap-2 text-sm text-gray-600">
        <span className="rounded-full bg-green-50 px-3 py-1">
          {TYPE_LABELS[task.type]}
        </span>
        <span>
          <i aria-hidden="true" className="bi bi-stopwatch mr-1" />
          {task.durationMinutes} min
        </span>
        {task.players && (
          <span>
            <i aria-hidden="true" className="bi bi-people mr-1" />
            {task.players}
          </span>
        )}
        {task.space && <span>{task.space}</span>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {task.objectives && (
          <Detail label="Objetivos" value={task.objectives} />
        )}
        {task.series && (
          <Detail
            label="Series"
            value={`${task.series}${task.seriesDurationMinutes ? ` · ${task.seriesDurationMinutes} min por serie` : ""}`}
          />
        )}
        {task.restMinutes !== undefined && (
          <Detail label="Descanso" value={`${task.restMinutes} min`} />
        )}
      </div>
      {task.materials.length > 0 && (
        <Detail label="Material necesario" value={task.materials.join(" · ")} />
      )}
      {task.description && (
        <Detail label="Descripción" value={task.description} />
      )}
      {task.rules && (
        <Detail label="Reglas y condicionantes" value={task.rules} />
      )}
      {task.variations && (
        <Detail label="Variantes y progresiones" value={task.variations} />
      )}
      {task.coachNotes && (
        <Detail label="Condiciones del entrenador" value={task.coachNotes} />
      )}
      {!task.task && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          Esta tarea fue añadida como tarea personalizada y no tiene ficha
          ampliada guardada.
        </p>
      )}
      <div className="flex gap-2 border-t border-gray-200 pt-4">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => onNavigate(index - 1)}
          className="flex-1 rounded border border-gray-300 px-3 py-2 text-sm disabled:opacity-40"
        >
          <i aria-hidden="true" className="bi bi-chevron-left mr-1" />
          Anterior
        </button>
        <button
          type="button"
          disabled={index === total - 1}
          onClick={() => onNavigate(index + 1)}
          className="flex-1 rounded border border-gray-300 px-3 py-2 text-sm disabled:opacity-40"
        >
          Siguiente
          <i aria-hidden="true" className="bi bi-chevron-right ml-1" />
        </button>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-700">{label}</h3>
      <p className="mt-1 whitespace-pre-wrap rounded-lg bg-gray-50 p-3 text-sm text-gray-700">
        {value}
      </p>
    </div>
  );
}

export function TrainingEvaluation({
  teamId,
  training,
  canManage,
}: {
  teamId: string;
  training: Training;
  canManage: boolean;
}) {
  const [fulfillment, setFulfillment] = useState<ObjectiveFulfillment>(
    training.objectiveFulfillment ?? "achieved",
  );
  const [notes, setNotes] = useState(training.evaluationNotes ?? "");
  const [changes, setChanges] = useState(training.planningChanges ?? "");
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () =>
      updateTrainingEvaluation(teamId, training.id, {
        objectiveFulfillment: fulfillment,
        evaluationNotes: notes.trim() || undefined,
        planningChanges: changes.trim() || undefined,
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["training", teamId, training.id],
        }),
        queryClient.invalidateQueries({ queryKey: ["trainings", teamId] }),
      ]);
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    mutation.mutate();
  };

  return (
    <section className="rounded border border-gray-200 p-4">
      <h2 className="mb-3 text-lg font-semibold">
        Valoración del entrenamiento
      </h2>
      <form onSubmit={submit} className="space-y-4">
        <fieldset disabled={!canManage || mutation.isPending}>
          <legend className="text-sm text-gray-700">
            Cumplimiento de los objetivos
          </legend>
          <div className="mt-2 mb-4 flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name={`fulfillment-${training.id}`}
                checked={fulfillment === "not_reached"}
                onChange={() => setFulfillment("not_reached")}
              />
              No alcanzados
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name={`fulfillment-${training.id}`}
                checked={fulfillment === "partial"}
                onChange={() => setFulfillment("partial")}
              />
              Parcialmente
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name={`fulfillment-${training.id}`}
                checked={fulfillment === "achieved"}
                onChange={() => setFulfillment("achieved")}
              />
              Alcanzados
            </label>
          </div>
          <label className="block text-sm text-gray-700">
            Observaciones del entrenador
            <textarea
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Desarrollo de la sesión, dificultades, aspectos a reforzar..."
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </label>
          <label className="block text-sm text-gray-700">
            Modificaciones respecto al planning
            <textarea
              rows={2}
              value={changes}
              onChange={(event) => setChanges(event.target.value)}
              placeholder="Tareas modificadas, eliminadas o añadidas..."
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </label>
        </fieldset>
        {canManage && (
          <>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="w-full rounded bg-green-700 px-4 py-2 text-sm font-medium text-white hover:bg-green-800 disabled:opacity-50"
            >
              {mutation.isPending ? "Guardando..." : "Guardar valoración"}
            </button>
            {mutation.isError && (
              <p className="text-sm text-red-600">
                No se ha podido guardar la valoración.
              </p>
            )}
            {mutation.isSuccess && (
              <p className="text-sm text-green-700">Valoración guardada.</p>
            )}
          </>
        )}
      </form>
    </section>
  );
}

export default TrainingSessionSummary;
