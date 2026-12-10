import { create } from 'zustand';

type RideStore = {
  acceptedRequestId: string | null;
  acceptedTaskIds: string[];
  completedTaskIds: string[];
  acceptRequest: (id: string) => void;
  completeTrip: () => void;
  toggleTask: (id: string) => void;
  completeTask: (id: string) => void;
};

export const useRideStore = create<RideStore>((set) => ({
  acceptedRequestId: null,
  acceptedTaskIds: [],
  completedTaskIds: [],
  acceptRequest: (id) => set({ acceptedRequestId: id }),
  completeTrip: () => set({ acceptedRequestId: null }),
  toggleTask: (id) => set((state) => ({
    acceptedTaskIds: state.acceptedTaskIds.includes(id)
      ? state.acceptedTaskIds.filter((taskId) => taskId !== id)
      : [...state.acceptedTaskIds, id],
  })),
  completeTask: (id) => set((state) => ({
    acceptedTaskIds: state.acceptedTaskIds.filter((taskId) => taskId !== id),
    completedTaskIds: state.completedTaskIds.includes(id) ? state.completedTaskIds : [...state.completedTaskIds, id],
  })),
}));
