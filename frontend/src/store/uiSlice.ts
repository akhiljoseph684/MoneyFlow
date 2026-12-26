import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  variant: ToastVariant;
  message: string;
}

interface UiState {
  toasts: ToastMessage[];
}

const initialState: UiState = {
  toasts: [],
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    addToast(state, action: PayloadAction<{ variant: ToastVariant; message: string; id?: string }>) {
      const id = action.payload.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      state.toasts.push({
        id,
        variant: action.payload.variant,
        message: action.payload.message,
      });
      if (state.toasts.length > 4) {
        state.toasts.shift();
      }
    },
    dismissToast(state, action: PayloadAction<string>) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
  },
});

export const { addToast, dismissToast } = uiSlice.actions;
export default uiSlice.reducer;
