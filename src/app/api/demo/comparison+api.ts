import { comparePaidKm } from '@/constants/rural';
import { listDriverRideBoard, listReturnTasks } from '@/server/db';

export async function GET() {
  const [rides, tasks] = await Promise.all([listDriverRideBoard(), listReturnTasks()]);
  const completedTasks = tasks.filter((t) => t.status === 'completed');
  return Response.json(comparePaidKm(rides, completedTasks));
}
