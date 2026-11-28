import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import type { Training } from "../api/trainings";
import type { SquadPlayer } from "../api/players";
import { useCurrentTeam } from "../hooks/useCurrentTeam";
import { usePlayers } from "../hooks/usePlayers";
import { useTrainings } from "../hooks/useTrainings";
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

  const mostPresent = players?.reduce<SquadPlayer | undefined>(
    (leader, player) => {
      const candidateAttendance = player.attendance;
      const leaderAttendance = leader?.attendance;
      if (!candidateAttendance || candidateAttendance.total === 0) return leader;
      if (!leaderAttendance || leaderAttendance.total === 0) return player;

      const candidateValue = candidateAttendance.present / candidateAttendance.total;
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
      label: "Justificadas",
      value: totals.justified,
      detail: "ausencias",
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
          <div key={card.label} className={`min-h-28 rounded-lg border p-4 ${card.accent}`}>
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-600">
              {card.label}
            </p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-gray-900">{card.value}</p>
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
            <p className="mt-2 truncate font-semibold text-gray-500">{playerName}</p>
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

/** Tarjeta de un entreno en la lista: fecha, hora, lugar, objetivos y asistencia. */
function TrainingCard({ training }: { training: Training }) {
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
          <div className="flex min-w-0 items-center gap-2"><p className="font-medium">{formatTrainingDate(training.date)}</p><span className={`shrink-0 rounded px-2 py-0.5 text-xs ${TRAINING_TYPE_COLORS[training.type]}`}>{TRAINING_TYPE_LABELS[training.type]}</span></div>
          <span className={`shrink-0 rounded px-2 py-0.5 text-xs ${TRAINING_STATUS_COLORS[training.status]}`}>{TRAINING_STATUS_LABELS[training.status]}</span>
        </div>
        {(time || training.location) && (
          <p className="text-sm text-gray-600">
            {[time, training.location].filter(Boolean).join(" · ")}
          </p>
        )}
        {training.objectives && (
          <p className="mt-1 truncate text-sm text-gray-700">{training.objectives}</p>
        )}
        {a && total > 0 && (
          <p className="mt-1 text-xs text-gray-600">
            {a.present} asisten · {a.justifiedAbsence} justificadas · {a.unjustifiedAbsence} sin
            justificar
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
  const { data: trainings, isPending, isError } = useTrainings(current?.team?._id);
  const { data: players } = usePlayers(current?.team?._id);
  const location = useLocation();
  const navigationState = location.state as { openForm?: boolean; date?: string } | null;
  const [showForm, setShowForm] = useState(Boolean(navigationState?.openForm));
  const [initialDate] = useState(navigationState?.date);

  // RequireTeam garantiza que hay equipo; esto cubre el instante de carga
  if (!current || !current.team) return <p className="p-6">Cargando...</p>;

  const canManage = canManageTrainings(current.role);
  const showStats = canSeeStats(current.role);

  // El servidor los envía ordenados de más antiguo a más reciente
  const today = todayIso();
  const upcoming = trainings?.filter((t) => t.date.slice(0, 10) >= today) ?? [];
  const past = trainings?.filter((t) => t.date.slice(0, 10) < today).reverse() ?? [];

  return (
    <main className="mx-auto max-w-5xl p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Entrenos</h1>
          {trainings && (
            <p className="text-sm text-gray-600">
              {trainings.length} {trainings.length === 1 ? "entreno" : "entrenos"} esta temporada
            </p>
          )}
        </div>
        {canManage && !showForm && (
          <button
            onClick={() => setShowForm(true)}
            className="rounded bg-green-700 px-4 py-2 text-white"
          >
            Nuevo entreno
          </button>
        )}
      </div>

      {/* El formulario se queda estrecho aunque la página sea ancha */}
      {showForm && (
        <Modal title="Nuevo entreno" onClose={() => setShowForm(false)} className="max-w-2xl">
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
      {isError && <p className="text-red-600">No se han podido cargar los entrenos.</p>}

      {showStats && trainings && trainings.length > 0 && (
        <AttendanceHighlights trainings={trainings} players={players} />
      )}

      {trainings && trainings.length === 0 && !showForm && (
        <p className="rounded border border-dashed border-gray-300 p-6 text-center text-gray-600">
          Aún no hay entrenos esta temporada.
        </p>
      )}

      {upcoming.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-2 text-lg font-semibold">Próximos</h2>
          <ul className="space-y-2">
            {upcoming.map((t) => (
              <TrainingCard key={t.id} training={t} />
            ))}
          </ul>
        </section>
      )}

      {past.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-semibold">Anteriores</h2>
          <ul className="space-y-2">
            {past.map((t) => (
              <TrainingCard key={t.id} training={t} />
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

export default TrainingsPage;
