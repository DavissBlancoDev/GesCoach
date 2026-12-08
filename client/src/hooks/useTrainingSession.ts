import { useQuery } from "@tanstack/react-query";
import { getTrainingSession, type TrainingSession } from "../api/trainingSessions";

export function useTrainingSession(teamId: string | undefined, trainingId: string | undefined) {
  return useQuery<TrainingSession | null>({
    queryKey: ["training-session", teamId, trainingId],
    queryFn: () => getTrainingSession(teamId as string, trainingId as string),
    enabled: Boolean(teamId && trainingId),
  });
}
