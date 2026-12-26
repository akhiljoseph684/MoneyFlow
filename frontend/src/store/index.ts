import { configureStore } from '@reduxjs/toolkit';
import authReducer from './authSlice';
import moneyReducer from './moneySlice';
import uiReducer from './uiSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    money: moneyReducer,
    ui: uiReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
