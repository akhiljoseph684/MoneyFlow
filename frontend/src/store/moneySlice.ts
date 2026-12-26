import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { Category } from '../types/category';
import { TransactionSummary } from '../types/transaction';

interface MoneyState {
  summary: TransactionSummary;
  categories: Category[];
  categoriesLoaded: boolean;
  summaryLoaded: boolean;
  transactionsVersion: number;
}

const initialState: MoneyState = {
  summary: {
    balance: 0,
    totalCredit: 0,
    totalDebit: 0,
    transactionCount: 0,
  },
  categories: [],
  categoriesLoaded: false,
  summaryLoaded: false,
  transactionsVersion: 0,
};

const moneySlice = createSlice({
  name: 'money',
  initialState,
  reducers: {
    setSummary(state, action: PayloadAction<TransactionSummary>) {
      state.summary = action.payload;
      state.summaryLoaded = true;
    },
    setCategories(state, action: PayloadAction<Category[]>) {
      state.categories = action.payload;
      state.categoriesLoaded = true;
    },
    upsertCategory(state, action: PayloadAction<Category>) {
      const idx = state.categories.findIndex((c) => c.id === action.payload.id);
      if (idx >= 0) {
        state.categories[idx] = action.payload;
      } else {
        state.categories.push(action.payload);
      }
      state.categories.sort((a, b) => {
        if (a.type !== b.type) return a.type.localeCompare(b.type);
        return a.name.localeCompare(b.name);
      });
    },
    removeCategory(state, action: PayloadAction<string>) {
      state.categories = state.categories.filter((c) => c.id !== action.payload);
    },
    bumpTransactionsVersion(state) {
      state.transactionsVersion += 1;
    },
    resetMoneyState() {
      return initialState;
    },
  },
});

export const {
  setSummary,
  setCategories,
  upsertCategory,
  removeCategory,
  bumpTransactionsVersion,
  resetMoneyState,
} = moneySlice.actions;
export default moneySlice.reducer;
