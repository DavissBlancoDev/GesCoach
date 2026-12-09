import { useState, type FormEvent, type KeyboardEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Task, TaskType } from "../api/tasks";
import {
  createTrainingSession,
  updateTrainingSession,
  type TrainingSession,
  type TrainingSessionData,
} from "../api/trainingSessions";
import Modal from "./Modal";

const TYPE_LABELS: Record<TaskType, string> = {
  technical: "Técnica",
  tactical: "Táctica",
  physical: "Físico",
  mixed: "Mixto",
};
type DraftTask = {
  task?: string;
  name: string;
  type: TaskType;
  durationMinutes: number;
};
type DraftBlock = { name: string; tasks: DraftTask[] };
const DEFAULT_BLOCKS: DraftBlock[] = [
  { name: "Calentamiento", tasks: [] },
  { name: "Parte principal", tasks: [] },
  { name: "Vuelta a la calma", tasks: [] },
];

function TrainingSessionForm({
  teamId,
  trainingId,
  tasks,
  session,
  trainingDuration,
  onClose,
}: {
  teamId: string;
  trainingId: string;
  tasks: Task[];
  session?: TrainingSession;
  trainingDuration?: number;
  onClose: () => void;
}) {
  const [expectedPlayers, setExpectedPlayers] = useState(
    session?.expectedPlayers?.toString() ?? "",
  );
  const [plannedDurationMinutes] = useState(
    trainingDuration?.toString() ??
      session?.plannedDurationMinutes?.toString() ??
      "",
  );
  const [objectives, setObjectives] = useState<string[]>(
    () =>
      session?.objectives ?? (session?.objective ? [session.objective] : []),
  );
  const [objectiveInput, setObjectiveInput] = useState("");
  const [customTaskNames, setCustomTaskNames] = useState<
    Record<number, string>
  >({});
  const [customTaskTypes, setCustomTaskTypes] = useState<
    Record<number, TaskType>
  >({});
  const [blocks, setBlocks] = useState<DraftBlock[]>(
    session
      ? session.blocks.map((block) => ({
          name: block.name,
          tasks: block.tasks.map((task) => ({
            task: task.task,
            name: task.name,
            type: task.type,
            durationMinutes: task.durationMinutes,
          })),
        }))
      : DEFAULT_BLOCKS,
  );
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (data: TrainingSessionData) =>
      session
        ? updateTrainingSession(teamId, trainingId, data)
        : createTrainingSession(teamId, trainingId, data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["training-session", teamId, trainingId],
      });
      onClose();
    },
  });
  const totalMinutes = blocks
    .flatMap((block) => block.tasks)
    .reduce((sum, item) => sum + item.durationMinutes, 0);
  const plannedTotal = Number(plannedDurationMinutes) || totalMinutes || 1;

  function addLibraryTask(blockIndex: number, taskId: string) {
    const task = tasks.find((item) => item.id === taskId);
    if (!task) return;
    setBlocks((current) =>
      current.map((block, index) =>
        index === blockIndex
          ? {
              ...block,
              tasks: [
                ...block.tasks,
                {
                  task: task.id,
                  name: task.name,
                  type: task.type,
                  durationMinutes: 10,
                },
              ],
            }
          : block,
      ),
    );
  }
  function addCustomTask(blockIndex: number) {
    const name = customTaskNames[blockIndex]?.trim();
    if (!name) return;
    setBlocks((current) =>
      current.map((block, index) =>
        index === blockIndex
          ? {
              ...block,
              tasks: [
                ...block.tasks,
                {
                  name,
                  type: customTaskTypes[blockIndex] ?? "mixed",
                  durationMinutes: 10,
                },
              ],
            }
          : block,
      ),
    );
    setCustomTaskNames((current) => ({ ...current, [blockIndex]: "" }));
  }
  function updateTask(
    blockIndex: number,
    taskIndex: number,
    durationMinutes: number,
  ) {
    setBlocks((current) =>
      current.map((block, index) =>
        index === blockIndex
          ? {
              ...block,
              tasks: block.tasks.map((item, itemIndex) =>
                itemIndex === taskIndex ? { ...item, durationMinutes } : item,
              ),
            }
          : block,
      ),
    );
  }
  function removeTask(blockIndex: number, taskIndex: number) {
    setBlocks((current) =>
      current.map((block, index) =>
        index === blockIndex
          ? {
              ...block,
              tasks: block.tasks.filter(
                (_, itemIndex) => itemIndex !== taskIndex,
              ),
            }
          : block,
      ),
    );
  }
  function moveTask(blockIndex: number, taskIndex: number, direction: -1 | 1) {
    setBlocks((current) =>
      current.map((block, index) => {
        if (index !== blockIndex) return block;
        const targetIndex = taskIndex + direction;
        if (targetIndex < 0 || targetIndex >= block.tasks.length) return block;
        const nextTasks = [...block.tasks];
        [nextTasks[taskIndex], nextTasks[targetIndex]] = [
          nextTasks[targetIndex],
          nextTasks[taskIndex],
        ];
        return { ...block, tasks: nextTasks };
      }),
    );
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    mutation.mutate({
      expectedPlayers: expectedPlayers ? Number(expectedPlayers) : undefined,
      plannedDurationMinutes: plannedDurationMinutes
        ? Number(plannedDurationMinutes)
        : undefined,
      objectives: objectives.length > 0 ? objectives : undefined,
      blocks,
    });
  }

  function addObjective() {
    const value = objectiveInput.trim();
    if (
      !value ||
      objectives.some(
        (objective) =>
          objective.toLocaleLowerCase() === value.toLocaleLowerCase(),
      )
    )
      return;
    setObjectives((current) => [...current, value]);
    setObjectiveInput("");
  }

  function handleObjectiveKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      addObjective();
    }
  }

  return (
    <Modal
      title={session ? "Editar planning" : "Nueva sesión"}
      onClose={onClose}
      className="max-w-3xl"
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-sm text-gray-700">
            Jugadores previstos
            <input
              type="number"
              min="1"
              value={expectedPlayers}
              onChange={(e) => setExpectedPlayers(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </label>
          <label className="text-sm text-gray-700">
            Duración prevista (min)
            <input
              type="number"
              value={plannedDurationMinutes}
              readOnly
              className="mt-1 w-full rounded-lg border border-gray-300 bg-gray-100 px-3 py-2"
            />
          </label>
        </div>
        <div className="block text-sm text-gray-700">
          <label htmlFor="session-objective">Objetivos de la sesión</label>
          <div className="mt-1 flex gap-2">
            <input
              id="session-objective"
              value={objectiveInput}
              onChange={(event) => setObjectiveInput(event.target.value)}
              onKeyDown={handleObjectiveKeyDown}
              placeholder="Coberturas, vigilancias, presión..."
              className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2"
            />
            <button
              type="button"
              onClick={addObjective}
              disabled={!objectiveInput.trim()}
              className="rounded-lg border border-green-700 px-3 py-2 font-medium text-green-800 hover:bg-green-50 disabled:opacity-50"
            >
              Añadir
            </button>
          </div>
          {objectives.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {objectives.map((objective, index) => (
                <li
                  key={`${objective}-${index}`}
                  className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2"
                >
                  <i
                    aria-hidden="true"
                    className="bi bi-check2-square text-green-700"
                  />
                  <span className="min-w-0 flex-1">{objective}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setObjectives((current) =>
                        current.filter((_, itemIndex) => itemIndex !== index),
                      )
                    }
                    aria-label={`Eliminar objetivo ${objective}`}
                    className="text-gray-500 hover:text-red-700"
                  >
                    <i aria-hidden="true" className="bi bi-x-lg" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-xs italic text-gray-500">
              Añade los objetivos que quieres trabajar en esta sesión.
            </p>
          )}
        </div>
        <div className="flex items-center justify-between border-y border-gray-200 py-3 text-sm">
          <span>
            Tiempo planificado <strong>{totalMinutes}</strong> / {plannedTotal}{" "}
            min
          </span>
          {plannedDurationMinutes && (
            <span
              className={
                totalMinutes > Number(plannedDurationMinutes)
                  ? "text-red-600"
                  : "text-green-700"
              }
            >
              Restan{" "}
              {Math.max(Number(plannedDurationMinutes) - totalMinutes, 0)} min
            </span>
          )}
        </div>
        <div className="flex h-2 w-full overflow-hidden rounded-full bg-gray-200">
          {blocks.map((block, index) => {
            const minutes = block.tasks.reduce(
              (sum, item) => sum + item.durationMinutes,
              0,
            );
            return (
              <span
                key={block.name}
                className={
                  index === 0
                    ? "bg-blue-600"
                    : index === 1
                      ? "bg-green-600"
                      : "bg-orange-500"
                }
                style={{
                  width: `${Math.min((minutes / plannedTotal) * 100, 100)}%`,
                  flexShrink: 0,
                }}
              />
            );
          })}
        </div>
        {blocks.map((block, blockIndex) => (
          <section
            key={block.name}
            className="rounded-lg border border-gray-300 p-3"
          >
            <div className="mb-2 flex items-center justify-between border-b border-gray-200 pb-2">
              <h3 className="flex items-center gap-2 font-semibold">
                <span
                  className={
                    blockIndex === 0
                      ? "h-2.5 w-2.5 rounded-full bg-blue-500"
                      : blockIndex === 1
                        ? "h-2.5 w-2.5 rounded-full bg-green-600"
                        : "h-2.5 w-2.5 rounded-full bg-orange-500"
                  }
                />
                {block.name}
              </h3>
              <span className="text-xs text-gray-500">
                {block.tasks.reduce(
                  (sum, item) => sum + item.durationMinutes,
                  0,
                )}{" "}
                min
              </span>
            </div>
            <div className="space-y-2">
              {block.tasks.map((item, taskIndex) => (
                <div
                  key={`${item.task ?? item.name}-${taskIndex}`}
                  className="flex items-center gap-2 text-sm"
                >
                  <div className="flex flex-col">
                    <button
                      type="button"
                      disabled={taskIndex === 0}
                      onClick={() => moveTask(blockIndex, taskIndex, -1)}
                      className="leading-none text-gray-500 disabled:opacity-20"
                      aria-label="Subir tarea"
                    >
                      <i className="bi bi-chevron-up" />
                    </button>
                    <button
                      type="button"
                      disabled={taskIndex === block.tasks.length - 1}
                      onClick={() => moveTask(blockIndex, taskIndex, 1)}
                      className="leading-none text-gray-500 disabled:opacity-20"
                      aria-label="Bajar tarea"
                    >
                      <i className="bi bi-chevron-down" />
                    </button>
                  </div>
                  <span className="min-w-0 flex-1 truncate">{item.name}</span>
                  <span className="text-xs text-gray-500">
                    {TYPE_LABELS[item.type]}
                  </span>
                  <input
                    aria-label="Duración de la tarea"
                    type="number"
                    min="1"
                    value={item.durationMinutes}
                    onChange={(e) =>
                      updateTask(blockIndex, taskIndex, Number(e.target.value))
                    }
                    className="w-16 rounded border border-gray-300 px-2 py-1"
                  />
                  <span className="text-xs">min</span>
                  <button
                    type="button"
                    onClick={() => removeTask(blockIndex, taskIndex)}
                    className="text-gray-500 hover:text-red-600"
                    aria-label="Eliminar tarea"
                  >
                    <i className="bi bi-trash" />
                  </button>
                </div>
              ))}
            </div>
            <select
              defaultValue=""
              onChange={(e) => {
                addLibraryTask(blockIndex, e.target.value);
                e.currentTarget.value = "";
              }}
              className="mt-3 w-full rounded-full border border-gray-300 bg-white px-3 py-1 text-center text-sm"
            >
              <option value="" disabled>
                Selecciona una tarea de la biblioteca
              </option>
              {tasks.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.name} · {task.durationMinutes ?? task.workMinutes ?? 0}{" "}
                  min
                </option>
              ))}
            </select>
            <div className="mt-2 flex flex-wrap gap-2">
              <input
                value={customTaskNames[blockIndex] ?? ""}
                onChange={(e) =>
                  setCustomTaskNames((current) => ({
                    ...current,
                    [blockIndex]: e.target.value,
                  }))
                }
                placeholder="O escribe una tarea nueva..."
                className="min-w-0 flex-1 rounded-full border border-gray-300 px-3 py-1 text-sm"
              />
              <select
                aria-label="Tipo de tarea nueva"
                value={customTaskTypes[blockIndex] ?? "mixed"}
                onChange={(e) =>
                  setCustomTaskTypes((current) => ({
                    ...current,
                    [blockIndex]: e.target.value as TaskType,
                  }))
                }
                className="rounded-full border border-gray-300 bg-white px-2 py-1 text-sm"
              >
                <option value="physical">Físico</option>
                <option value="tactical">Táctica</option>
                <option value="technical">Técnica</option>
                <option value="mixed">Mixto</option>
              </select>
              <button
                type="button"
                onClick={() => addCustomTask(blockIndex)}
                className="rounded-full border border-gray-300 px-3 py-1 text-sm"
              >
                Añadir
              </button>
            </div>
          </section>
        ))}
        {mutation.isError && (
          <p className="text-sm text-red-600">{mutation.error.message}</p>
        )}
        <button
          type="submit"
          disabled={mutation.isPending}
          className="w-full rounded-lg bg-green-700 px-4 py-2 font-medium text-white hover:bg-green-800 disabled:opacity-50"
        >
          {mutation.isPending
            ? "Guardando..."
            : session
              ? "Guardar cambios"
              : "Guardar sesión"}
        </button>
      </form>
    </Modal>
  );
}

export default TrainingSessionForm;
