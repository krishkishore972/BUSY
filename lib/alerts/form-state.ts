export type DismissAlertState = {
  error: string | null;
  message: string | null;
  errors: { episodeId?: string[] } | null;
};
export const initialDismissAlertState: DismissAlertState = { error: null, errors: null, message: null };
