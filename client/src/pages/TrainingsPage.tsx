import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import type { Training } from "../api/trainings";
import type { TrainingSession } from "../api/trainingSessions";
import type { SquadPlayer } from "../api/players";
import { useCurrentTeam } from "../hooks/useCurrentTeam";
import { usePlayers } from "../hooks/usePlayers";
import { useTrainings } from "../hooks/useTrainings";
import { useTrainingSessions } from "../hooks/useTrainingSession";
import {
  TRAINING_STATUS_COLORS,
  TRAINING_STATUS_LABELS,
  canManageTrainings,
  formatTrainingDate,
  formatTrainingTime,
  todayIso,
  TRAINING_TYPE_COLORS,
  TRAINING_TYPE_LABELS,
} from "../lib/trainings";
import { canSeeStats } from "../lib/players";
import TrainingForm from "../components/TrainingForm";
import Modal from "../components/Modal";

function AttendanceHighlights({
  trainings,
  players,
}: {
  trainings: Training[];
  players?: SquadPlayer[];
}) {
  const totals = trainings.reduce(
    (result, training) => {
      if (!training.attendance) return result;
      result.present += training.attendance.present;
      result.justified += training.attendance.justifiedAbsence;
      result.unjustified += training.attendance.unjustifiedAbsence;
      return result;
    },
    { present: 0, justified: 0, unjustified: 0 },
  );
  const recorded = totals.present + totals.justified + totals.unjustified;
  if (recorded === 0) return null;

  const lastTraining = trainings.reduce<Training | undefined>(
    (latest, training) => {
      const trainingRecorded = training.attendance
        ? training.attendance.present +
          training.attendance.justifiedAbsence +
          training.attendance.unjustifiedAbsence
        : 0;
      if (trainingRecorded === 0) return latest;
      if (!latest || training.date > latest.date) return training;
      return latest;
    },
    undefined,
  );

  const mostPresent = players?.reduce<SquadPlayer | undefined>(
    (leader, player) => {
      const candidateAttendance = player.attendance;
      const leaderAttendance = leader?.attendance;
      if (!candidateAttendance || candidateAttendance.total === 0)
        return leader;
      if (!leaderAttendance || leaderAttendance.total === 0) return player;

      const candidateValue =
        candidateAttendance.present / candidateAttendance.total;
      const leaderValue = leaderAttendance.present / leaderAttendance.total;
      if (candidateValue > leaderValue) return player;
      return leader;
    },
    undefined,
  );
  const attendancePercentage = Math.round((totals.present / recorded) * 100);
  const playerName = mostPresent
    ? mostPresent.nickname || `${mostPresent.name} ${mostPresent.surname}`
    : "Sin datos";

  const cards = [
    {
      label: "Asistencia general",
      value: `${attendancePercentage}%`,
      detail: `${totals.present} de ${recorded} registros`,
      accent: "border-green-200 bg-green-50",
    },
    {
      label: "Presentes",
      value: totals.present,
      detail: "asistencias registradas",
      accent: "border-blue-200 bg-blue-50",
    },
    {
      label: "Asistencia último entreno",
      value: lastTraining?.attendance
        ? `${Math.round(
            (lastTraining.attendance.present /
              (lastTraining.attendance.present +
                lastTraining.attendance.justifiedAbsence +
                lastTraining.attendance.unjustifiedAbsence)) *
              100,
          )}%`
        : "—",
      detail: lastTraining?.attendance
        ? `${lastTraining.attendance.present} de ${
            lastTraining.attendance.present +
            lastTraining.attendance.justifiedAbsence +
            lastTraining.attendance.unjustifiedAbsence
          } presentes`
        : "sin datos",
      accent: "border-amber-200 bg-amber-50",
    },
    {
      label: "Sin justificar",
      value: totals.unjustified,
      detail: "ausencias",
      accent: "border-red-200 bg-red-50",
    },
  ];

  return (
    <section className="mb-6" aria-label="Estadísticas de asistencia">
      <h2 className="mb-2 text-lg font-semibold">Asistencia</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cards.map((card) => (
          <div
            key={card.label}
            className={`min-h-28 rounded-lg border p-4 ${card.accent}`}
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-600">
              {card.label}
            </p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-gray-900">
              {card.value}
            </p>
            <p className="mt-1 text-xs text-gray-600">{card.detail}</p>
          </div>
        ))}
        <div className="min-h-28 rounded-lg border border-violet-200 bg-violet-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-600">
            Mejor porcentaje
          </p>
          {mostPresent ? (
            <Link
              to={`/plantilla/${mostPresent.id}`}
              className="mt-2 block truncate font-semibold text-gray-900 hover:underline"
            >
              {playerName}
            </Link>
          ) : (
            <p className="mt-2 truncate font-semibold text-gray-500">
              {playerName}
            </p>
          )}
          <p className="mt-1 text-sm text-gray-600">
            {mostPresent?.attendance
              ? `${Math.round((mostPresent.attendance.present / mostPresent.attendance.total) * 100)}% de asistencia`
              : "Sin datos"}
          </p>
        </div>
      </div>
    </section>
  );
}

function SeasonWorkSummary({
  trainings,
  sessions,
}: {
  trainings: Training[];
  sessions: TrainingSession[];
}) {
  const totalMinutes = trainings.reduce(
    (sum, training) => sum + (training.durationMinutes ?? 0),
    0,
  );
  const attendance = trainings.reduce(
    (result, training) => {
      if (!training.attendance) return result;
      result.present += training.attendance.present;
      result.total +=
        training.attendance.present +
        training.attendance.justifiedAbsence +
        training.attendance.unjustifiedAbsence;
      return result;
    },
    { present: 0, total: 0 },
  );
  const attendancePercentage =
    attendance.total > 0
      ? Math.round((attendance.present / attendance.total) * 100)
      : null;
  const typeTotals = (
    Object.keys(TRAINING_TYPE_LABELS) as Training["type"][]
  ).map((type) => ({
    type,
    count: trainings.filter((training) => training.type === type).length,
  }));
  const maxTypeCount = Math.max(...typeTotals.map((item) => item.count), 1);
  const sessionObjectives = sessions.flatMap(
    (session) =>
      session.objectives ?? (session.objective ? [session.objective] : []),
  );
  const objectives = [
    ...new Set(
      sessionObjectives.map((objective) => objective.trim()).filter(Boolean),
    ),
  ]
    .map((objective) => ({
      objective,
      count: sessionObjectives.filter((item) => item.trim() === objective)
        .length,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return (
    <aside
      className="rounded-lg border border-gray-200 p-4"
      aria-label="Resumen del trabajo de la temporada"
    >
      <h2 className="text-lg font-semibold">Trabajo de la temporada</h2>
      <p className="mt-1 text-sm text-gray-600">
        Resumen de los entrenamientos registrados
      </p>
      <div className="mt-4 grid grid-cols-3 gap-3 border-b border-gray-200 pb-5 text-sm">
        <div>
          <span className="block text-gray-500">Entrenamientos</span>
          <strong className="mt-1 block text-2xl">{trainings.length}</strong>
        </div>
        <div>
          <span className="block text-gray-500">Horas planificadas</span>
          <strong className="mt-1 block text-2xl">
            {Math.round((totalMinutes / 60) * 10) / 10} h
          </strong>
        </div>
        <div>
          <span className="block text-gray-500">Asistencia</span>
          <strong className="mt-1 block text-2xl">
            {attendancePercentage === null ? "—" : `${attendancePercentage}%`}
          </strong>
        </div>
      </div>
      <div className="border-b border-gray-200 py-5">
        <h3 className="mb-4 font-semibold">Distribución del trabajo</h3>
        <div className="space-y-3">
          {typeTotals.map(({ type, count }) => (
            <div key={type}>
              <div className="mb-1 flex justify-between text-sm">
                <span>{TRAINING_TYPE_LABELS[type]}</span>
                <span>
                  {trainings.length
                    ? Math.round((count / trainings.length) * 100)
                    : 0}
                  %
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-gray-200">
                <div
                  className={`h-full rounded-full ${type === "tactical" ? "bg-green-600" : type === "technical" ? "bg-blue-600" : type === "physical" ? "bg-orange-500" : "bg-violet-500"}`}
                  style={{ width: `${(count / maxTypeCount) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="pt-5">
        <h3 className="mb-3 font-semibold">Objetivos más trabajados</h3>
        {objectives.length > 0 ? (
          <ul className="space-y-2 text-sm">
            {objectives.map(({ objective, count }) => (
              <li
                key={objective}
                className="flex items-start justify-between gap-3"
              >
                <span className="min-w-0">{objective}</span>
                <span className="shrink-0 text-blue-700">
                  {count} {count === 1 ? "sesión" : "sesiones"}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm italic text-gray-500">
            Aún no hay objetivos registrados.
          </p>
        )}
      </div>
    </aside>
  );
}

function TrainingDateBadge({ date }: { date: string }) {
  const parsedDate = new Date(date);
  const day = parsedDate.toLocaleDateString("es-ES", {
    timeZone: "UTC",
    day: "2-digit",
  });
  const month = parsedDate
    .toLocaleDateString("es-ES", { timeZone: "UTC", month: "short" })
    .replace(".", "")
    .toUpperCase();

  return (
    <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-gray-900 text-white">
      <span className="text-lg font-bold leading-none tabular-nums">{day}</span>
      <span className="mt-1 text-[10px] font-medium tracking-wide">
        {month}
      </span>
    </div>
  );
}

function ReferenceTrainingCard({ training }: { training: Training }) {
  const time = formatTrainingTime(training);
  const a = training.attendance;
  const total = a ? a.present + a.justifiedAbsence + a.unjustifiedAbsence : 0;
  const weekday = new Date(training.date).toLocaleDateString("es-ES", {
    timeZone: "UTC",
    weekday: "long",
  });

  return (
    <li>
      <Link
        to={`/entrenos/${training.id}`}
        className="group flex items-center gap-3 rounded-lg border border-gray-200 p-3 transition hover:border-gray-300 hover:bg-gray-50"
      >
        <TrainingDateBadge date={training.date} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate font-semibold text-gray-900">
              Entrenamiento {TRAINING_TYPE_LABELS[training.type].toLowerCase()}
            </p>
            <span
              className={`hidden shrink-0 rounded px-2 py-0.5 text-xs sm:inline-block ${TRAINING_STATUS_COLORS[training.status]}`}
            >
              {TRAINING_STATUS_LABELS[training.status]}
            </span>
          </div>
          <p className="text-sm text-gray-600">
            {weekday.charAt(0).toUpperCase() + weekday.slice(1)}
            {time && ` · ${time.split(" · ")[0]}`}
          </p>
          {training.location && (
            <p className="mt-1 truncate text-sm text-gray-500">
              <i aria-hidden="true" className="bi bi-geo-alt-fill mr-1" />
              {training.location}
            </p>
          )}
          {training.objectives ? (
            <p className="mt-1 truncate text-sm text-green-700">
              <i aria-hidden="true" className="bi bi-clipboard mr-1" />
              {training.objectives}
            </p>
          ) : !training.location && a && total > 0 ? (
            <p className="mt-1 text-xs text-gray-600">{a.present} asistentes</p>
          ) : !training.location ? (
            <p className="mt-1 text-sm text-gray-500">Sin sesión asignada</p>
          ) : null}
        </div>
        <span
          aria-hidden="true"
          className="text-2xl leading-none text-gray-400 transition group-hover:translate-x-0.5"
        >
          ›
        </span>
      </Link>
    </li>
  );
}

/** Tarjeta de un entreno en la lista: fecha, hora, lugar, objetivos y asistencia. */
export function TrainingCard({ training }: { training: Training }) {
  const time = formatTrainingTime(training);
  const a = training.attendance;
  const total = a ? a.present + a.justifiedAbsence + a.unjustifiedAbsence : 0;

  return (
    <li>
      <Link
        to={`/entrenos/${training.id}`}
        className="block rounded border border-gray-200 p-3 hover:bg-gray-50"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <p className="font-medium">{formatTrainingDate(training.date)}</p>
            <span
              className={`shrink-0 rounded px-2 py-0.5 text-xs ${TRAINING_TYPE_COLORS[training.type]}`}
            >
              {TRAINING_TYPE_LABELS[training.type]}
            </span>
          </div>
          <span
            className={`shrink-0 rounded px-2 py-0.5 text-xs ${TRAINING_STATUS_COLORS[training.status]}`}
          >
            {TRAINING_STATUS_LABELS[training.status]}
          </span>
        </div>
        {(time || training.location) && (
          <p className="text-sm text-gray-600">
            {[time, training.location].filter(Boolean).join(" · ")}
          </p>
        )}
        {training.objectives && (
          <p className="mt-1 truncate text-sm text-gray-700">
            {training.objectives}
          </p>
        )}
        {a && total > 0 && (
          <p className="mt-1 text-xs text-gray-600">
            {a.present} asisten · {a.justifiedAbsence} justificadas ·{" "}
            {a.unjustifiedAbsence} sin justificar
          </p>
        )}
      </Link>
    </li>
  );
}

/**
 * Entrenos de la temporada actual, separados en próximos (el más cercano
 * primero) y anteriores (el más reciente primero). Desde aquí se crean.
 */
function TrainingsPage() {
  const { current } = useCurrentTeam();
  const {
    data: trainings,
    isPending,
    isError,
  } = useTrainings(current?.team?._id);
  const { data: sessions = [] } = useTrainingSessions(current?.team?._id);
  const { data: players } = usePlayers(current?.team?._id);
  const location = useLocation();
  const navigationState = location.state as {
    openForm?: boolean;
    date?: string;
  } | null;
  const [showForm, setShowForm] = useState(Boolean(navigationState?.openForm));
  const [initialDate] = useState(navigationState?.date);

  // RequireTeam garantiza que hay equipo; esto cubre el instante de carga
  if (!current || !current.team) return <p className="p-6">Cargando...</p>;

  const canManage = canManageTrainings(current.role);
  const showStats = canSeeStats(current.role);

  // El servidor los envía ordenados de más antiguo a más reciente
  const today = todayIso();
  const upcoming = trainings?.filter((t) => t.date.slice(0, 10) >= today) ?? [];
  const past =
    trainings?.filter((t) => t.date.slice(0, 10) < today).reverse() ?? [];

  return (
    <main className="mx-auto max-w-7xl p-4 sm:px-6">
      <div className="mb-6 border-b border-gray-200">
        <div>
          <h1 className="text-2xl font-bold">Entrenamientos</h1>
        </div>
        <nav
          className="mt-4 flex items-center gap-8"
          aria-label="Secciones de entrenamientos"
        >
          <span className="border-b-2 border-green-700 px-1 pb-3 text-sm font-medium text-green-700">
            Entrenamientos
          </span>
          <Link
            to="/tareas"
            className="px-1 pb-3 text-sm text-gray-600 hover:text-green-700"
          >
            Tareas
          </Link>
        </nav>
      </div>

      {/* El formulario se queda estrecho aunque la página sea ancha */}
      {showForm && (
        <Modal
          title="Nuevo entrenamiento"
          onClose={() => setShowForm(false)}
          className="max-w-2xl"
        >
          <TrainingForm
            teamId={current.team._id}
            defaultLocation={current.team.fieldName}
            initialDate={initialDate}
            onDone={() => setShowForm(false)}
            showTitle={false}
          />
        </Modal>
      )}

      {isPending && <p>Cargando entrenos...</p>}
      {isError && (
        <p className="text-red-600">No se han podido cargar los entrenos.</p>
      )}

      {showStats && trainings && trainings.length > 0 && (
        <AttendanceHighlights trainings={trainings} players={players} />
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)] lg:items-start">
        <div>
          {trainings && trainings.length === 0 && !showForm && (
            <p className="rounded border border-dashed border-gray-300 p-6 text-center text-gray-600">
              Aún no hay entrenos esta temporada.
            </p>
          )}

          {(upcoming.length > 0 || canManage) && (
            <section className="mb-6">
              <h2 className="mb-2 text-lg font-semibold">
                Próximos entrenamientos
              </h2>
              {canManage && !showForm && (
                <div className="-mt-10 mb-3 flex justify-end">
                  <button
                    onClick={() => setShowForm(true)}
                    className="rounded-lg bg-green-700 px-3 py-2 text-sm font-medium text-white hover:bg-green-800"
                  >
                    + Nuevo entrenamiento
                  </button>
                </div>
              )}
              <ul className="space-y-2">
                {upcoming.map((t) => (
                  <ReferenceTrainingCard key={t.id} training={t} />
                ))}
              </ul>
              {upcoming.length === 0 && (
                <p className="rounded border border-dashed border-gray-300 p-4 text-center text-sm text-gray-600">
                  No hay próximos entrenamientos.
                </p>
              )}
            </section>
          )}

          {past.length > 0 && (
            <section>
              <h2 className="mb-2 text-lg font-semibold">
                Entrenamientos anteriores
              </h2>
              <ul className="space-y-2">
                {past.map((t) => (
                  <ReferenceTrainingCard key={t.id} training={t} />
                ))}
              </ul>
            </section>
          )}
        </div>
        {trainings && trainings.length > 0 && (
          <SeasonWorkSummary trainings={trainings} sessions={sessions} />
        )}
      </div>
    </main>
  );
}

export default TrainingsPage;
