import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCurrentTeam } from "../hooks/useCurrentTeam";
import { useTasks } from "../hooks/useTasks";
import {
  createTask,
  updateTask,
  type Task,
  type TaskData,
  type TaskType,
} from "../api/tasks";
import { canManageTrainings } from "../lib/trainings";
import Modal from "../components/Modal";

const TYPE_LABELS: Record<TaskType, string> = {
  technical: "Técnica",
  tactical: "Táctica",
  physical: "Físico",
  mixed: "Mixto",
};
const TASK_FILTERS: (TaskType | "all")[] = [
  "all",
  "technical",
  "tactical",
  "physical",
  "mixed",
];
const MATERIAL_OPTIONS = [
  "Balones",
  "Conos",
  "Petos",
  "Picas",
  "Vallas",
  "Escalera",
  "Miniporterías",
  "Porterías",
];

const EMPTY_FORM: TaskData = {
  name: "",
  type: "tactical",
  objectives: "",
  players: "",
  space: "",
  durationMinutes: 15,
  seriesDurationMinutes: undefined,
  series: undefined,
  restMinutes: 1,
  materials: [],
  description: "",
  rules: "",
  variations: "",
  coachNotes: "",
};

function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("No se ha podido leer la imagen"));
    reader.readAsDataURL(file);
  });
}

function TaskFormModal({
  teamId,
  task,
  onClose,
}: {
  teamId: string;
  task?: Task;
  onClose: () => void;
}) {
  const [form, setForm] = useState<TaskData>(() => {
    if (!task) return { ...EMPTY_FORM };
    const duration = task.durationMinutes ?? task.workMinutes ?? 15;
    const series = task.series ?? 3;
    return {
      ...task,
      durationMinutes: duration,
      seriesDurationMinutes:
        task.seriesDurationMinutes ?? Math.round(duration / series),
    };
  });
  const [imageError, setImageError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (data: TaskData) =>
      task ? updateTask(teamId, task.id, data) : createTask(teamId, data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["tasks", teamId] });
      onClose();
    },
  });

  const update = <K extends keyof TaskData>(key: K, value: TaskData[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  async function handleImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setImageError("Usa una imagen PNG, JPG o WebP.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setImageError("La imagen no puede superar los 2 MB.");
      return;
    }
    setImageError("");
    update("imageUrl", await readImage(file));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    mutation.mutate({
      ...form,
      name: form.name.trim(),
      description: form.description.trim(),
      materials: form.materials,
    });
  }

  return (
    <Modal
      title={task ? "Editar tarea" : "Nueva tarea"}
      onClose={onClose}
      className="max-w-3xl"
    >
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label
            className="block text-sm font-medium text-gray-700"
            htmlFor="task-name"
          >
            Nombre de la tarea *
          </label>
          <input
            id="task-name"
            required
            value={form.name}
            onChange={(e) => update("name", e.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
          />
        </div>
        <fieldset>
          <legend className="text-sm font-medium text-gray-700">
            Tipo de tarea *
          </legend>
          <div className="mt-2 flex flex-wrap gap-4 text-sm">
            {(Object.keys(TYPE_LABELS) as TaskType[]).map((type) => (
              <label key={type} className="flex items-center gap-1.5">
                <input
                  type="radio"
                  name="task-type"
                  checked={form.type === type}
                  onChange={() => update("type", type)}
                />
                {TYPE_LABELS[type]}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label
            className="block text-sm font-medium text-gray-700"
            htmlFor="task-objectives"
          >
            Objetivos
          </label>
          <input
            id="task-objectives"
            value={form.objectives}
            onChange={(e) => update("objectives", e.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
          />
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {(
            [
              ["players", "Número de jugadores"],
              ["space", "Espacio"],
              ["durationMinutes", "Duración total (min)"],
              ["series", "Series"],
              ["seriesDurationMinutes", "Duración por serie (min)"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="text-sm text-gray-700">
              {label}
              <input
                required={key === "durationMinutes"}
                type={
                  key === "durationMinutes" ||
                  key === "series" ||
                  key === "seriesDurationMinutes"
                    ? "number"
                    : "text"
                }
                min={
                  key === "durationMinutes" ||
                  key === "series" ||
                  key === "seriesDurationMinutes"
                    ? 1
                    : undefined
                }
                value={form[key] ?? ""}
                onChange={(e) =>
                  update(
                    key,
                    key === "durationMinutes" ||
                      key === "series" ||
                      key === "seriesDurationMinutes"
                      ? e.target.value === ""
                        ? undefined
                        : Number(e.target.value)
                      : e.target.value,
                  )
                }
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </label>
          ))}
        </div>
        <label className="block text-sm text-gray-700">
          Descanso (min)
          <input
            type="number"
            min="0"
            value={form.restMinutes ?? ""}
            onChange={(e) => update("restMinutes", Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
          />
        </label>
        <fieldset>
          <legend className="text-sm font-medium text-gray-700">
            Material necesario
          </legend>
          <div className="mt-2 grid grid-cols-2 gap-2 text-sm text-gray-700 md:grid-cols-4">
            {MATERIAL_OPTIONS.map((material) => (
              <label key={material} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.materials.includes(material)}
                  onChange={(event) =>
                    update(
                      "materials",
                      event.target.checked
                        ? [...form.materials, material]
                        : form.materials.filter((item) => item !== material),
                    )
                  }
                />
                {material}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-3 md:grid-cols-2">
          {(
            [
              ["description", "Descripción de la tarea *"],
              ["rules", "Reglas y condicionantes"],
              ["variations", "Variantes y progresiones"],
              ["coachNotes", "Condiciones del entrenador"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="text-sm text-gray-700">
              {label}
              <textarea
                required={key === "description"}
                rows={3}
                value={form[key] ?? ""}
                onChange={(e) => update(key, e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </label>
          ))}
        </div>
        <div>
          <p className="text-sm font-medium text-gray-700">
            Representación gráfica
          </p>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="mt-1 flex min-h-28 w-full flex-col items-center justify-center rounded-lg border border-dashed border-gray-400 text-sm text-gray-600 hover:bg-gray-50"
          >
            {form.imageUrl ? (
              <img
                src={form.imageUrl}
                alt="Vista previa de la tarea"
                className="max-h-28 rounded object-contain"
              />
            ) : (
              <>
                <i aria-hidden="true" className="bi bi-image mr-1 text-xl" />
                Subir imagen del ejercicio
              </>
            )}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleImage}
            className="hidden"
          />
          {imageError && (
            <p className="mt-1 text-sm text-red-600">{imageError}</p>
          )}
        </div>
        {mutation.isError && (
          <p className="text-sm text-red-600">
            No se ha podido guardar la tarea.
          </p>
        )}
        <button
          type="submit"
          disabled={mutation.isPending}
          className="w-full rounded-lg bg-green-700 px-4 py-2 font-medium text-white hover:bg-green-800 disabled:opacity-50"
        >
          {mutation.isPending ? "Guardando..." : "Guardar tarea"}
        </button>
      </form>
    </Modal>
  );
}

function TaskPreview({
  task,
  canManage,
  onClose,
  onEdit,
}: {
  task: Task;
  canManage: boolean;
  onClose: () => void;
  onEdit: () => void;
}) {
  return (
    <Modal title={task.name} onClose={onClose} className="max-w-3xl">
      <div className="space-y-4">
        {task.imageUrl && (
          <div className="relative">
            <img
              src={task.imageUrl}
              alt={`Representación de ${task.name}`}
              className="max-h-72 w-full rounded-lg object-contain"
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
          {task.players && (
            <span>
              <i aria-hidden="true" className="bi bi-people mr-1" />
              {task.players}
            </span>
          )}
          {task.space && (
            <span>
              <i aria-hidden="true" className="bi bi-bounding-box mr-1" />
              {task.space}
            </span>
          )}
          {(task.durationMinutes ?? task.workMinutes) && (
            <span>
              <i aria-hidden="true" className="bi bi-stopwatch mr-1" />
              {task.durationMinutes ?? task.workMinutes} min
            </span>
          )}
        </div>
        {task.objectives && (
          <Detail label="Objetivos" value={task.objectives} />
        )}
        {task.materials.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-gray-700">
              Material necesario
            </h3>
            <div className="mt-1 flex flex-wrap gap-2">
              {task.materials.map((material) => (
                <span
                  key={material}
                  className="rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-700"
                >
                  <i aria-hidden="true" className="bi bi-check-circle mr-1" />
                  {material}
                </span>
              ))}
            </div>
          </div>
        )}
        <Detail label="Descripción" value={task.description} />
        {task.rules && (
          <Detail label="Reglas y condicionantes" value={task.rules} />
        )}
        {task.variations && (
          <Detail label="Variantes y progresiones" value={task.variations} />
        )}
        {task.coachNotes && (
          <Detail label="Condiciones del entrenador" value={task.coachNotes} />
        )}
        {canManage && (
          <button
            onClick={onEdit}
            className="w-full rounded-lg bg-green-700 px-4 py-2 font-medium text-white hover:bg-green-800"
          >
            Editar tarea
          </button>
        )}
      </div>
    </Modal>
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

function TaskCard({ task, onOpen }: { task: Task; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex aspect-square flex-col overflow-hidden rounded-lg border border-gray-200 bg-white text-left transition hover:border-green-300 hover:shadow-sm"
    >
      <div className="flex min-h-0 w-full flex-1 items-center justify-center bg-green-800">
        {task.imageUrl ? (
          <img
            src={task.imageUrl}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          <i
            aria-hidden="true"
            className="bi bi-clipboard2-pulse text-4xl text-white/80"
          />
        )}
      </div>
      <div className="mt-auto shrink-0 p-2.5">
        <h3 className="font-semibold text-gray-900">{task.name}</h3>
        <p className="mt-1 text-sm text-gray-600">{TYPE_LABELS[task.type]}</p>
        <div className="mt-2 flex justify-between text-xs text-gray-600">
          <span>
            <i aria-hidden="true" className="bi bi-people mr-1" />
            {task.players || "—"}
          </span>
          <span>
            <i aria-hidden="true" className="bi bi-stopwatch mr-1" />
            {(task.durationMinutes ?? task.workMinutes)
              ? `${task.durationMinutes ?? task.workMinutes} min`
              : "—"}
          </span>
        </div>
      </div>
    </button>
  );
}

export default function TasksPage() {
  const { current } = useCurrentTeam();
  const { data: tasks, isPending, isError } = useTasks(current?.team?._id);
  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] = useState<Task>();
  const [previewTask, setPreviewTask] = useState<Task>();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<TaskType | "all">("all");
  const canManage = current ? canManageTrainings(current.role) : false;
  const filteredTasks = useMemo(
    () =>
      (tasks ?? []).filter(
        (task) =>
          (filter === "all" || task.type === filter) &&
          task.name.toLowerCase().includes(search.toLowerCase()),
      ),
    [tasks, filter, search],
  );

  if (!current?.team) return <p className="p-6">Cargando...</p>;

  return (
    <main className="mx-auto max-w-7xl p-4 sm:px-6">
      <div className="mb-6 border-b border-gray-200">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Biblioteca de tareas</h1>
          {canManage && (
            <button
              onClick={() => setShowForm(true)}
              className="rounded-lg bg-green-700 px-3 py-2 text-sm font-medium text-white hover:bg-green-800"
            >
              + Nueva tarea
            </button>
          )}
        </div>
        <nav
          className="mt-4 flex items-center gap-8"
          aria-label="Secciones de entrenamientos"
        >
          <Link
            to="/entrenos"
            className="px-1 pb-3 text-sm text-gray-600 hover:text-green-700"
          >
            Entrenamientos
          </Link>
          <span className="border-b-2 border-green-700 px-1 pb-3 text-sm font-medium text-green-700">
            Tareas
          </span>
        </nav>
      </div>
      <div className="relative mb-3">
        <i
          aria-hidden="true"
          className="bi bi-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
        />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar tareas..."
          className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3"
        />
      </div>
      <div className="mb-5 flex flex-wrap gap-2">
        {TASK_FILTERS.map((value) => (
          <button
            key={value}
            onClick={() => setFilter(value as TaskType | "all")}
            className={`rounded-full border px-3 py-1 text-sm ${filter === value ? "border-green-700 bg-green-700 text-white" : "border-gray-300 text-gray-700 hover:bg-gray-50"}`}
          >
            {value === "all" ? "Todas" : TYPE_LABELS[value]}
          </button>
        ))}
      </div>
      {isPending && <p>Cargando tareas...</p>}
      {isError && (
        <p className="text-red-600">No se han podido cargar las tareas.</p>
      )}
      {!isPending && filteredTasks.length === 0 && (
        <p className="rounded border border-dashed border-gray-300 p-8 text-center text-gray-600">
          Aún no hay tareas creadas.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filteredTasks.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            onOpen={() => setPreviewTask(task)}
          />
        ))}
      </div>
      {showForm && (
        <TaskFormModal
          teamId={current.team._id}
          onClose={() => setShowForm(false)}
        />
      )}
      {previewTask && (
        <TaskPreview
          task={previewTask}
          canManage={canManage}
          onClose={() => setPreviewTask(undefined)}
          onEdit={() => {
            setEditingTask(previewTask);
            setPreviewTask(undefined);
          }}
        />
      )}
      {editingTask && (
        <TaskFormModal
          teamId={current.team._id}
          task={editingTask}
          onClose={() => setEditingTask(undefined)}
        />
      )}
    </main>
  );
}
