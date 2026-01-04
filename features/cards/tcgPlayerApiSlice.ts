import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import type {
  Aggregations,
  CardType,
  ResultResult,
  TCGPlayer,
  TCGPlayerResult,
} from "../../models/TCGPlayer";
import { Action } from "@reduxjs/toolkit";
import { REHYDRATE } from "redux-persist";
import { RootState } from "../../app/store";
import { TCGPlayerBody } from "../../models/TCGPlayerBody";
import { CardsState } from "./cardSlice";

const corsProxy = "https://thingproxy.freeboard.io/fetch/";
// const searchURL = "https://mp-search-api.tcgplayer.com/v1/search/request?q=";
// const searchURL = "http://localhost:8010/proxy/v1/search/request?q=";

const searchURL =
  "https://cloudflare-cors-anywhere.jayce-lu-97.workers.dev/?https://mp-search-api.tcgplayer.com/v1/search/request?q=";

export const CACHE_KEY = "SETS_RARIES_CARDTYPES_PRODUCTTYPES";
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

const emptyBody = {
  algorithm: "sales_exp_fields_experiment",
  from: 0,
  size: 24,
  filters: {
    term: {
      productLineName: ["yugioh"],
      setName: [],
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

const emptyBodyInfo = {
  algorithm: "sales_exp_fields_experiment",
  from: 0,
  size: 0,
  filters: {
    term: {
      productLineName: ["yugioh"],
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

const constructBody = (aggregations: GetAggregations, from: number = 0): TCGPlayerBody => {
  let body = {} as TCGPlayerBody;
  body.algorithm = "sales_exp_fields_experiment";
  body.from = from;

  body.filters = {
    term: { productLineName: ["yugioh"] },
    range: {},
    match: {},
  };
  body.size = 50;

  if (aggregations.setName.length !== 0) {
    body.filters.term.setName = aggregations.setName;
  }

  if (aggregations.rarityName.length !== 0) {
    body.filters.term.rarityName = aggregations.rarityName;
  }

  if (aggregations.cardType.length !== 0) {
    body.filters.term.cardType = aggregations.cardType;
  }

  if (aggregations.productTypeName.length !== 0) {
    body.filters.term.productTypeName = aggregations.productTypeName;
  }

  // Add required fields for the body
  body.listingSearch = {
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
  };
  body.context = {
    cart: {},
    shippingCountry: "AU",
  };
  body.settings = {
    useFuzzySearch: true,
    didYouMean: {},
  };
  body.sort = {};

  return body;
};

const sortFunc = (a: CardType, b: CardType): number => {
  console.log("Sorting");
  return a.count > b.count ? -1 : 1;
};

function isHydrateAction(action: Action): action is Action<typeof REHYDRATE> & {
  key: string;
  payload: RootState;
  err: unknown;
} {
  return action.type === REHYDRATE;
}

export interface GetAggregations {
  setName: string[];
  rarityName: string[];
  productTypeName: string[];
  cardType: string[];
}

export interface AggregationCache {
  aggregations: Aggregations;
  timestamp: number;
}

interface YGOPRODeckSet {
  set_name: string;
  set_code: string;
  num_of_cards: number;
  tcg_date: string | null;
}

// Cache for set name to set code mapping
let setCodeMap: Map<string, string> | null = null;
const SET_CODE_CACHE_KEY = "YGOPRODECK_SET_CODES";
const SET_CODE_CACHE_DURATION = 7 * 24 * 60 * 60 * 1000; // 7 days

// Fetch set codes from YGOPRODeck API and create a mapping
async function fetchSetCodeMap(): Promise<Map<string, string>> {
  // Check cache first
  const cached = localStorage.getItem(SET_CODE_CACHE_KEY);
  if (cached) {
    const parsed = JSON.parse(cached) as { map: [string, string][]; timestamp: number };
    if (Date.now() - parsed.timestamp < SET_CODE_CACHE_DURATION) {
      return new Map(parsed.map);
    }
  }

  try {
    const response = await fetch("https://db.ygoprodeck.com/api/v7/cardsets.php");
    const data: YGOPRODeckSet[] = await response.json();
    
    const map = new Map<string, string>();
    data.forEach((set) => {
      // Map set name to set code
      map.set(set.set_name, set.set_code);
    });

    // Cache the mapping
    localStorage.setItem(
      SET_CODE_CACHE_KEY,
      JSON.stringify({
        map: Array.from(map.entries()),
        timestamp: Date.now(),
      })
    );

    return map;
  } catch (error) {
    console.error("Error fetching set codes from YGOPRODeck:", error);
    return new Map();
  }
}

// Initialize set code map on module load (try to load from cache first)
if (typeof window !== "undefined") {
  const cached = localStorage.getItem(SET_CODE_CACHE_KEY);
  if (cached) {
    try {
      const parsed = JSON.parse(cached) as { map: [string, string][]; timestamp: number };
      if (Date.now() - parsed.timestamp < SET_CODE_CACHE_DURATION) {
        setCodeMap = new Map(parsed.map);
      }
    } catch (e) {
      console.warn("Error loading set code cache:", e);
    }
  }
  
  // Fetch fresh data in the background if cache is missing or expired
  if (!setCodeMap) {
    fetchSetCodeMap().then((map) => {
      setCodeMap = map;
    }).catch((error) => {
      console.error("Failed to initialize set code map:", error);
    });
  }
}

export const tcgPlayerApi = createApi({
  reducerPath: "tcgPlayerApi",
  baseQuery: fetchBaseQuery({ baseUrl: `${searchURL}` }),
  endpoints: (builder) => ({
    getAggregations: builder.query<Aggregations, void>({
      query: (aggregations) => ({
        url: "",
        method: "POST",
        body: emptyBody,
      }),
      async onCacheEntryAdded(arg, api) {
        try {
          await api.cacheDataLoaded;

          const cached = localStorage.getItem(CACHE_KEY);
          const now = Date.now();

          if (cached) {
            const parsed = JSON.parse(cached) as AggregationCache;
            const now = Date.now();

            if (now - parsed.timestamp > ONE_DAY_MS) {
              api.updateCachedData(() => parsed.aggregations);
            }
          }

          const entry = api.getCacheEntry();
          if (entry?.data) {
            localStorage.setItem(
              CACHE_KEY,
              JSON.stringify({ data: entry.data, timestamp: now })
            );
          }

          await api.cacheEntryRemoved;
        } catch (e) {
          console.warn("Error loading data from local storage", e);
        }
      },
      transformResponse: (response: TCGPlayer): Aggregations => {
        let aggregations = response.results[0].aggregations;
        aggregations.cardType.sort(sortFunc);
        aggregations.setName.sort(sortFunc);
        aggregations.rarityName.sort(sortFunc);
        aggregations.productTypeName.sort(sortFunc);

        return aggregations;
      },
    }),
    getCardsFromSet: builder.query<CardsState[], string>({
      query: (setName) => ({
        url: "",
        method: "POST",
        body: constructBody({
          setName: [setName],
          cardType: [],
          productTypeName: [],
          rarityName: [],
        }, 0), // Only fetch first page - component will handle remaining pages
      }),
      // Keep cached data for 5 minutes to avoid unnecessary API requests
      keepUnusedDataFor: 5 * 60,
      transformResponse: (response: TCGPlayer): CardsState[] => {
        if (!response.results || response.results.length === 0 || !response.results[0].results) {
          return [];
        }
        let results = response.results[0].results;

        // Ensure set code map is loaded (it should be initialized on module load)
        // If not available, try to load from cache synchronously
        if (!setCodeMap) {
          const cached = localStorage.getItem(SET_CODE_CACHE_KEY);
          if (cached) {
            const parsed = JSON.parse(cached) as { map: [string, string][]; timestamp: number };
            setCodeMap = new Map(parsed.map);
          }
        }

        return results.map(
          (value: ResultResult) => {
            // Get set code from YGOPRODeck mapping
            const setCode = setCodeMap?.get(value.setName);
            
            // Handle cardType - include both cardType array and cardTypeB if they exist
            let cardType: string[] = [];
            if (value.customAttributes.cardType && Array.isArray(value.customAttributes.cardType) && value.customAttributes.cardType.length > 0) {
              cardType = [...value.customAttributes.cardType];
            }
            // Add cardTypeB to the array if it exists and is not already included
            if (value.customAttributes.cardTypeB && typeof value.customAttributes.cardTypeB === 'string' && value.customAttributes.cardTypeB.trim() !== "") {
              const cardTypeBValue = value.customAttributes.cardTypeB.trim();
              if (!cardType.includes(cardTypeBValue)) {
                cardType.push(cardTypeBValue);
              }
            }
            
            // If still no cardType, the API doesn't provide it for this card
            // This can happen for some spells/traps where the data isn't available
            
            return {
              cardName: value.productName,
              id: value.productId,
              number: value.customAttributes.number,
              price: value.marketPrice,
              rarity: value.rarityName,
              setName: value.setName,
              setCode: setCode, // Set code from YGOPRODeck API (e.g., "RA04")
              cardType: cardType, // Card types array
              quantity: 0,
            } as CardsState;
          }
        );
      },
    }),
    getSetsRaritiesAndCardTypes: builder.query<CardType, string>({
      query: (cardName: string) => cardName,
    }),
  }),
});

// Helper function to transform API results to CardsState
const transformResultToCardsState = (results: ResultResult[]): CardsState[] => {
  // Ensure set code map is loaded
  if (!setCodeMap) {
    const cached = localStorage.getItem(SET_CODE_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as { map: [string, string][]; timestamp: number };
      setCodeMap = new Map(parsed.map);
    }
  }

  return results.map((value: ResultResult) => {
    const setCode = setCodeMap?.get(value.setName);
    
    let cardType: string[] = [];
    if (value.customAttributes.cardType && Array.isArray(value.customAttributes.cardType) && value.customAttributes.cardType.length > 0) {
      cardType = [...value.customAttributes.cardType];
    }
    // Add cardTypeB to the array if it exists and is not already included
    if (value.customAttributes.cardTypeB && typeof value.customAttributes.cardTypeB === 'string' && value.customAttributes.cardTypeB.trim() !== "") {
      const cardTypeBValue = value.customAttributes.cardTypeB.trim();
      if (!cardType.includes(cardTypeBValue)) {
        cardType.push(cardTypeBValue);
      }
    }
    
    return {
      cardName: value.productName,
      id: value.productId,
      number: value.customAttributes.number,
      price: value.marketPrice,
      rarity: value.rarityName,
      setName: value.setName,
      setCode: setCode,
      cardType: cardType,
      quantity: 0,
    } as CardsState;
  });
};

// Export helper function for use in components
export { transformResultToCardsState, constructBody, searchURL };

export const {
  useGetAggregationsQuery,
  useGetSetsRaritiesAndCardTypesQuery,
  useGetCardsFromSetQuery,
  useLazyGetCardsFromSetQuery,
  useLazyGetAggregationsQuery,
} = tcgPlayerApi;
