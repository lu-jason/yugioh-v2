import type { TCGPlayer, ResultResult } from "@/models/TCGPlayer";
import { CardsState } from "@/features/cards/cardSlice";
import { transformResultToCardsState, searchURL as apiSearchURL } from "@/features/cards/tcgPlayerApiSlice";

const emptyBody = {
  algorithm: "sales_exp_fields_experiment",
  from: 0,
  size: 50,
  filters: {
    term: {
      productLineName: ["yugioh"],
      productTypeName: ["Cards"],
    },
    range: {},
    match: {},
  },
  listingSearch: {
    context: {
      cart: {},
    },
    filters: {
      term: {
        sellerStatus: "Live",
        channelId: 0,
      },
      range: {
        quantity: {
          gte: 1,
        },
      },
      exclude: {
        channelExclusion: 0,
      },
    },
  },
  context: {
    cart: {},
    shippingCountry: "AU",
  },
  settings: {
    useFuzzySearch: true,
    didYouMean: {},
  },
  sort: {},
};

/**
 * Search for a card by name, set, and rarity
 * Returns the matching card from the API if found, null otherwise
 */
export async function searchCardByName(
  cardName: string,
  setName?: string,
  rarity?: string
): Promise<CardsState | null> {
  try {
    const response = await fetch(`${apiSearchURL}${encodeURIComponent(cardName)}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(emptyBody),
    });

    if (!response.ok) {
      return null;
    }

    const data: TCGPlayer = await response.json();
    
    if (!data.results || data.results.length === 0 || !data.results[0].results) {
      return null;
    }

    const results = data.results[0].results;
    
    // Try to find exact match by name, set, and rarity
    let matchedResult: ResultResult | null = null;
    
    for (const result of results) {
      const nameMatch = result.productName.toLowerCase().trim() === cardName.toLowerCase().trim();
      const setMatch = !setName || result.setName.toLowerCase().trim() === setName.toLowerCase().trim();
      const rarityMatch = !rarity || result.rarityName.toLowerCase().trim() === rarity.toLowerCase().trim();
      
      if (nameMatch && setMatch && rarityMatch) {
        matchedResult = result;
        break;
      }
    }
    
    // If no exact match, try to find by name and set only
    if (!matchedResult && setName) {
      for (const result of results) {
        const nameMatch = result.productName.toLowerCase().trim() === cardName.toLowerCase().trim();
        const setMatch = result.setName.toLowerCase().trim() === setName.toLowerCase().trim();
        
        if (nameMatch && setMatch) {
          matchedResult = result;
          break;
        }
      }
    }
    
    // If still no match, try to find by name only (first result)
    if (!matchedResult) {
      for (const result of results) {
        if (result.productName.toLowerCase().trim() === cardName.toLowerCase().trim()) {
          matchedResult = result;
          break;
        }
      }
    }
    
    if (!matchedResult) {
      return null;
    }
    
    // Transform the result to CardsState
    const transformed = transformResultToCardsState([matchedResult]);
    return transformed[0] || null;
  } catch (error) {
    console.error("Error searching for card:", error);
    return null;
  }
}

