import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api';

export const useExperiments = (search = '') =>
  useQuery({ queryKey: ['experiments', search], queryFn: () => api.listExperiments({ search }) });

export const useExperiment = (id: number) =>
  useQuery({ queryKey: ['experiment', id], queryFn: () => api.getExperiment(id), enabled: Number.isFinite(id), retry: false });

export const useRuns = (experimentId: number) =>
  useQuery({ queryKey: ['runs', experimentId], queryFn: () => api.listRuns(experimentId), enabled: Number.isFinite(experimentId), retry: false });

export const useRun = (id: number) =>
  useQuery({ queryKey: ['run', id], queryFn: () => api.getAnalysis(id), enabled: Number.isFinite(id), retry: false });

export const useMeasurements = (runId: number) =>
  useQuery({ queryKey: ['measurements', runId], queryFn: () => api.getMeasurements(runId), enabled: Number.isFinite(runId), retry: false });

export const useQuality = (runId: number) =>
  useQuery({ queryKey: ['quality', runId], queryFn: () => api.getQuality(runId), enabled: Number.isFinite(runId), retry: false });

export const useResearchers = (enabled = true) =>
  useQuery({ queryKey: ['researchers'], queryFn: () => api.listResearchers(), enabled });

export const useCollaborators = (experimentId: number) =>
  useQuery({ queryKey: ['collaborators', experimentId], queryFn: () => api.listCollaborators(experimentId), enabled: Number.isFinite(experimentId) });

export const useReviewers = (enabled = true) =>
  useQuery({ queryKey: ['reviewers'], queryFn: () => api.listReviewers(), enabled });

export const useAssignedReviews = () =>
  useQuery({ queryKey: ['reviews'], queryFn: () => api.listAssignedReviews() });

export const useExperimentReviews = (experimentId: number) =>
  useQuery({ queryKey: ['experiment-reviews', experimentId], queryFn: () => api.listExperimentReviews(experimentId), enabled: Number.isFinite(experimentId) });

export const useReview = (id: number) =>
  useQuery({ queryKey: ['review', id], queryFn: () => api.getReview(id), enabled: Number.isFinite(id), retry: false });

/** Every run the current user can see, across experiments (for the comparison page). */
export const useAllRuns = () =>
  useQuery({
    queryKey: ['all-runs'],
    queryFn: async () => {
      const exps = await api.listExperiments();
      const groups = await Promise.all(exps.map(async (e) => ({ experiment: e, runs: await api.listRuns(e.id) })));
      return groups.filter((g) => g.runs.length);
    },
  });
