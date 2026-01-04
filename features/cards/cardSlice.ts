import type { PayloadAction } from "@reduxjs/toolkit";
import { createSlice } from "@reduxjs/toolkit";
import type { RootState } from "../../app/store";

// Define a type for the slice state
export interface CardsState {
  id: number;
  cardName: string;
  rarity: string;
  setName: string;
  setCode?: string; // Set code like "RA04" for "Quarter Century Stampede"
  cardType?: string[]; // Card types (e.g., ["Effect Monster", "Normal Monster"])
  price: number;
  quantity: number;
  number: string;
}

// Define the initial state using that type
const initialState: CardsState[] = [];

export const cardsSlice = createSlice({
  name: "cards",
  // `createSlice` will infer the state type from the `initialState` argument
  initialState,
  reducers: {
    addCard: (state, action: PayloadAction<CardsState>) => {
      let index = state.findIndex((value: CardsState) => {
        return action.payload.id === value.id;
      });
      if (index === -1) {
        state.push(action.payload);
      } else {
        state[index].quantity += action.payload.quantity;
      }
    },
    addCards: (state, action: PayloadAction<CardsState[]>) => {
      action.payload.forEach((payloadValue: CardsState) => {
        let index = state.findIndex((value: CardsState) => {
          return payloadValue.id === value.id;
        });
        if (index === -1) {
          state.push(payloadValue);
        } else {
          state[index].quantity += payloadValue.quantity;
          // Update cardType and setCode if they're missing in the existing card but present in the new card
          if (payloadValue.cardType && (!state[index].cardType || state[index].cardType.length === 0)) {
            state[index].cardType = payloadValue.cardType;
          }
          if (payloadValue.setCode && !state[index].setCode) {
            state[index].setCode = payloadValue.setCode;
          }
        }
      });
    },
    increaseQuantity: (state, action: PayloadAction<number>) => {
      console.log("Increasing quantity for ", action.payload);
      let index = state.findIndex((card: CardsState) => {
        return card.id == action.payload;
      });
      if (index != -1) {
        state[index].quantity++;
      }
    },
    decreaseQuantity: (state, action: PayloadAction<number>) => {
      let index = state.findIndex((card: CardsState) => {
        return card.id == action.payload;
      });
      if (index != -1 && state[index].quantity != 0) {
        state[index].quantity--;
      }
    },
    clearQuantity: (state, action: PayloadAction<number>) => {
      let index = state.findIndex((card: CardsState) => {
        return card.id == action.payload;
      });
      if (index != -1 && state[index].quantity != 0) {
        state[index].quantity = 0;
      }
    },
    deleteCard: (state, action: PayloadAction<CardsState>) => {
      let index = state.findIndex(
        (card: CardsState) =>
          card.number === action.payload.number &&
          card.rarity === action.payload.rarity
      );

      if (index !== -1) {
        return state.filter(
          (card) =>
            !(
              card.number == action.payload.number &&
              card.rarity == action.payload.rarity
            )
        );
      }
    },
    updateCardMetadata: (state, action: PayloadAction<{ id: number; cardType?: string[]; setCode?: string }>) => {
      const index = state.findIndex((card: CardsState) => card.id === action.payload.id);
      if (index !== -1) {
        if (action.payload.cardType && (!state[index].cardType || state[index].cardType.length === 0)) {
          state[index].cardType = action.payload.cardType;
        }
        if (action.payload.setCode && !state[index].setCode) {
          state[index].setCode = action.payload.setCode;
        }
      }
    },
    updateCardsMetadata: (state, action: PayloadAction<CardsState[]>) => {
      // Update metadata for all cards that match by id
      action.payload.forEach((cardWithMetadata: CardsState) => {
        const index = state.findIndex((card: CardsState) => card.id === cardWithMetadata.id);
        if (index !== -1) {
          // Update cardType if the new card has it and existing card doesn't, or if new card has a non-empty cardType
          if (cardWithMetadata.cardType && cardWithMetadata.cardType.length > 0) {
            if (!state[index].cardType || state[index].cardType.length === 0) {
              state[index].cardType = cardWithMetadata.cardType;
            }
          }
          if (cardWithMetadata.setCode && !state[index].setCode) {
            state[index].setCode = cardWithMetadata.setCode;
          }
        }
      });
    },
    deleteAllCards: (state) => {
      return [];
    },
  },
});

export const {
  addCard,
  addCards,
  deleteCard,
  deleteAllCards,
  increaseQuantity,
  decreaseQuantity,
  clearQuantity,
  updateCardMetadata,
  updateCardsMetadata,
} = cardsSlice.actions;

// Other code such as selectors can use the imported `RootState` type
export const selectCards = (state: RootState) => state.ownedCards;

export default cardsSlice.reducer;
