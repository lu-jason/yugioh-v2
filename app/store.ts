import cardsSliceReducer from "@/features/cards/cardSlice";
import searchCardReducer from "@/features/cards/searchSlice";
import {
  configureStore,
  ThunkAction,
  Action,
  combineReducers,
} from "@reduxjs/toolkit";

import {
  persistStore,
  persistReducer,
  PersistConfig,
  FLUSH,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
  REHYDRATE,
} from "redux-persist";
import { Platform } from "react-native";
import { tcgPlayerApi } from "@/features/cards/tcgPlayerApiSlice";

// Create a noop storage for SSR/Node environments
const createNoopStorage = () => {
  return {
    getItem(_key: string) {
      return Promise.resolve(null);
    },
    setItem(_key: string, value: any) {
      return Promise.resolve(value);
    },
    removeItem(_key: string) {
      return Promise.resolve();
    },
  };
};

// Use platform-specific storage
// For web, use localStorage via redux-persist/lib/storage
// For native, use AsyncStorage
// For SSR/Node, use noop storage
let storage;
try {
  if (Platform.OS === "web") {
    // Check if we're in a browser environment (not SSR)
    if (typeof window !== "undefined" && window.localStorage) {
      // Use the default web storage (localStorage)
      storage = require("redux-persist/lib/storage").default;
    } else {
      // SSR environment - use noop storage
      storage = createNoopStorage();
    }
  } else {
    // Use AsyncStorage for native platforms
    const AsyncStorage = require("@react-native-async-storage/async-storage").default;
    storage = AsyncStorage;
  }
} catch (error) {
  // Fallback to noop storage if anything fails
  console.warn("Failed to initialize storage, using noop storage:", error);
  storage = createNoopStorage();
}

const persistConfig: PersistConfig<RootState> = {
  key: "root",
  version: 1,
  storage: storage,
};

const rootReducer = combineReducers({
  cards: searchCardReducer,
  ownedCards: cardsSliceReducer,
  [tcgPlayerApi.reducerPath]: tcgPlayerApi.reducer,
});

const persistedReducer = persistReducer(persistConfig, rootReducer);

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }).concat(tcgPlayerApi.middleware),
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof rootReducer>;
export type AppDispatch = typeof store.dispatch;
export type AppThunk<ReturnType = void> = ThunkAction<
  ReturnType,
  RootState,
  unknown,
  Action<string>
>;

export default {};
