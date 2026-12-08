import type { TrainingSession } from "../api/trainingSessions";

const TYPE_LABELS = { tactical: "Táctica", technical: "Técnica", physical: "Físico", mixed: "Mixto" } as const;
const TYPE_COLORS = { tactical: "#16a34a", technical: "#3b82f6", physical: "#f59e0b", mixed: "#8b5cf6" } as const;

function TrainingSessionSummary({ session, plannedDurationMinutes }: { session: TrainingSession | null; plannedDurationMinutes?: number }) {
  const blocks = session?.blocks ?? [];
  const taskList = blocks.flatMap((block) => block.tasks);
  const total = taskList.reduce((sum, task) => sum + task.durationMinutes, 0);
  const plannedDisplay = session?.plannedDurationMinutes ?? plannedDurationMinutes ?? 0;
  const planned = plannedDisplay || total || 1;
  const byType = (Object.keys(TYPE_LABELS) as Array<keyof typeof TYPE_LABELS>).map((type) => ({
    type,
    minutes: taskList.filter((task) => task.type === type).reduce((sum, task) => sum + task.durationMinutes, 0),
  }));
  const materials = [...new Set(taskList.flatMap((task) => task.materials))];
  let start = 0;
  const gradient = byType.map(({ type, minutes }) => {
    const end = total ? start + (minutes / total) * 360 : start;
    const slice = `${TYPE_COLORS[type]} ${start}deg ${end}deg`;
    start = end;
    return slice;
  }).join(", ");

  return (
    <section className="rounded-lg border border-gray-200 p-4">
      <div className="mb-5">
        <div className="flex items-center justify-between text-sm">
          <span>Tiempo planificado <strong className="text-lg">{total}</strong> / {plannedDisplay} min</span>
          <span className={total > plannedDisplay ? "text-red-600" : "text-green-700"}>Tiempo restante <strong className="ml-1">{Math.max(plannedDisplay - total, 0)} min</strong></span>
        </div>
        <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-gray-200">
          {blocks.map((block, index) => {
            const minutes = block.tasks.reduce((sum, task) => sum + task.durationMinutes, 0);
            return <span key={block.name} className={index === 0 ? "bg-blue-600" : index === 1 ? "bg-green-600" : "bg-orange-500"} style={{ width: `${Math.min((minutes / planned) * 100, 100)}%`, flexShrink: 0 }} />;
          })}
        </div>
      </div>
      <div className="mb-5 border-b border-gray-200 pb-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Resumen del planning</h2>
          <button type="button" disabled title="Generar PDF" aria-label="Generar PDF" className="cursor-not-allowed rounded border border-gray-300 px-2 py-1 text-gray-400 opacity-70">
            <i aria-hidden="true" className="bi bi-file-earmark-pdf text-lg" />
          </button>
        </div>
        <div className="space-y-3">
          {session ? blocks.map((block, index) => (
            <div key={block.name}>
              <div className="flex items-center justify-between text-sm font-medium">
                <span className="flex items-center gap-2"><span className={index === 0 ? "h-2.5 w-2.5 rounded-full bg-blue-500" : index === 1 ? "h-2.5 w-2.5 rounded-full bg-green-600" : "h-2.5 w-2.5 rounded-full bg-orange-500"} />{block.name}</span>
                <span className="text-xs text-gray-500">{block.tasks.reduce((sum, task) => sum + task.durationMinutes, 0)} min</span>
              </div>
              {block.tasks.length > 0 ? (
                <ul className="mt-1 space-y-1 pl-5 text-sm text-gray-600">
                  {block.tasks.map((task, taskIndex) => <li key={`${task.name}-${taskIndex}`} className="flex justify-between gap-3"><span className="truncate">{task.name}</span><span className="shrink-0 text-xs">{task.durationMinutes} min</span></li>)}
                </ul>
              ) : <p className="mt-1 pl-5 text-xs text-gray-500">Sin tareas añadidas</p>}
            </div>
          )) : <p className="text-sm italic text-gray-500">Todavía no se ha creado un planning para esta sesión de entrenamiento</p>}
        </div>
      </div>
      <h2 className="mb-4 text-lg font-semibold">Distribución del trabajo</h2>
      <div className="flex items-center gap-5">
        <div className="relative h-28 w-28 shrink-0 rounded-full" style={{ background: `conic-gradient(${gradient || "#d1d5db 0deg 360deg"})` }}>
          <div className="absolute inset-3 flex flex-col items-center justify-center rounded-full bg-white"><strong className="text-2xl">{total}</strong><span className="text-[10px]">minutos</span></div>
        </div>
        <div className="min-w-0 flex-1 space-y-2 text-sm">
          {byType.map(({ type, minutes }) => <div key={type} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: TYPE_COLORS[type] }} /> <span>{TYPE_LABELS[type]}</span><span className="ml-auto">{minutes} min</span></div>)}
        </div>
      </div>
      <div className="mt-5 border-t border-gray-200 pt-4">
        <h2 className="mb-3 text-lg font-semibold">Material necesario</h2>
        {materials.length > 0 ? <div className="grid grid-cols-2 gap-3 text-sm">{materials.map((material) => <span key={material} className="text-gray-700"><i aria-hidden="true" className="bi bi-check-circle mr-1 text-green-600" />{material}</span>)}</div> : <p className="text-sm italic text-gray-500">Aún no hay material para esta sesión</p>}
      </div>
    </section>
  );
}

export default TrainingSessionSummary;
