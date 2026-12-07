import { useQuery } from "@tanstack/react-query";
import { getTasks, type Task } from "../api/tasks";

export function useTasks(teamId: string | undefined) {
  return useQuery<Task[]>({
    queryKey: ["tasks", teamId],
    queryFn: () => getTasks(teamId as string),
    enabled: Boolean(teamId),
  });
}
