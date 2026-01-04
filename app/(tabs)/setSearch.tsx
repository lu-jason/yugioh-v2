import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import {
  Text,
  View,
  StyleSheet,
  TextInput,
  FlatList,
  TouchableOpacity,
  Button,
  Platform,
  ActivityIndicator,
  Animated,
} from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import {
  useGetAggregationsQuery,
  useLazyGetCardsFromSetQuery,
  transformResultToCardsState,
  constructBody,
  searchURL,
} from "@/features/cards/tcgPlayerApiSlice";
import type { TCGPlayer, ResultResult } from "@/models/TCGPlayer";
import { CardType } from "@/models/TCGPlayer";
import { CardList } from "@/components/CardList";
import { addCards, CardsState, selectCards, updateCardsMetadata } from "@/features/cards/cardSlice";
import { useAppDispatch, useAppSelector } from "../hooks";
import { selectSearchedCards } from "@/features/cards/searchSlice";
import AddCardsSummary from "@/components/AddCardsSummary";

export default function SetSearchScreen() {
  const [totalSelectedCards, setTotalSelectedCards] = useState(0);
  const [searchSet, setSearchSet] = useState("");
  const [setName, setSetName] = useState("");
  const [isLoadingSet, setIsLoadingSet] = useState(false);
  const [isLoadingMoreCards, setIsLoadingMoreCards] = useState(false);
  const [totalExpectedCards, setTotalExpectedCards] = useState<number | null>(null);
  const [searchCardName, setSearchCardName] = useState("");
  const [debouncedSearchCardName, setDebouncedSearchCardName] = useState("");
  const [filteredData, setFilteredData] = useState<CardType[]>([]);

  const [cardsToAdd, setCardsToAdd] = useState<CardsState[]>([]);
  const [originalCards, setOriginalCards] = useState<CardsState[]>([]);
  const [showSummary, setShowSummary] = useState(false);
  const [addedCardsSummary, setAddedCardsSummary] = useState<CardsState[]>([]);
  const [totalCardsAdded, setTotalCardsAdded] = useState(0);
  const [isSetSearchFocused, setIsSetSearchFocused] = useState(false);
  const [isCardSearchFocused, setIsCardSearchFocused] = useState(false);
  const [searchInputLayout, setSearchInputLayout] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const [setSearchInputLayoutState, setSetSearchInputLayoutState] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const cardSearchInputRef = useRef<TextInput>(null);
  const setSearchInputRef = useRef<TextInput>(null);
  const [setCodeMap, setSetCodeMap] = useState<Map<string, string>>(new Map());
  const [selectedCardType, setSelectedCardType] = useState<string[]>([]);
  const [selectedRarity, setSelectedRarity] = useState<string[]>([]);
  const [isCardTypeDropdownOpen, setIsCardTypeDropdownOpen] = useState(false);
  const filterPulseAnim = useRef(new Animated.Value(0.5)).current;
  const [isRarityDropdownOpen, setIsRarityDropdownOpen] = useState(false);
  const cardTypeDropdownRef = useRef<View>(null);
  const rarityDropdownRef = useRef<View>(null);
  const [cardTypeDropdownLayout, setCardTypeDropdownLayout] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const [rarityDropdownLayout, setRarityDropdownLayout] = useState({ x: 0, y: 0, width: 0, height: 0 });
  
  const measureInputPosition = useCallback(() => {
    if (cardSearchInputRef.current) {
      cardSearchInputRef.current.measureInWindow((x, y, width, height) => {
        setSearchInputLayout((prev) => {
          // Only update if values actually changed (with small tolerance for floating point)
          const tolerance = 1;
          if (
            Math.abs(prev.x - x) > tolerance ||
            Math.abs(prev.y - y) > tolerance ||
            Math.abs(prev.width - width) > tolerance ||
            Math.abs(prev.height - height) > tolerance
          ) {
            return { x, y, width, height };
          }
          return prev;
        });
      });
    }
  }, []);

  const { data: aggregations } = useGetAggregationsQuery();
  const [triggerGetCardsFromSet, { data: cardsInSet, currentData: currentCardsInSet, isLoading: isLoadingCards }] =
    useLazyGetCardsFromSetQuery();

  const dispatch = useAppDispatch();
  const ownedCards = useAppSelector(selectCards);

  const increaseQuantity = useCallback((card: CardsState) => {
    setCardsToAdd((prevCards) => {
      const index = prevCards.findIndex(
        (value) => value.number === card.number && value.rarity === card.rarity
      );
      if (index !== -1) {
        setTotalSelectedCards((value) => value + 1);
        return prevCards.map((c, idx) =>
          idx === index ? { ...c, quantity: c.quantity + 1 } : c
        );
      } else {
        setTotalSelectedCards((value) => value + 1);
        return [...prevCards, { ...card, quantity: 1 }];
      }
    });
  }, []);

  const decreaseQuantity = useCallback((card: CardsState) => {
    setCardsToAdd((prevCards) => {
      const index = prevCards.findIndex(
        (value) => value.number === card.number && value.rarity === card.rarity
      );
      if (index !== -1 && prevCards[index].quantity > 0) {
        setTotalSelectedCards((value) => value - 1);
        return prevCards.map((c, idx) =>
          idx === index ? { ...c, quantity: c.quantity - 1 } : c
        );
      }
      return prevCards;
    });
  }, []);

  const clearQuantity = useCallback((card: CardsState) => {
    setCardsToAdd((prevCards) => {
      const index = prevCards.findIndex(
        (value) => value.number === card.number && value.rarity === card.rarity
      );
      if (index !== -1 && prevCards[index].quantity > 0) {
        const quantityToClear = prevCards[index].quantity;
        setTotalSelectedCards((value) => value - quantityToClear);
        return prevCards.map((c, idx) =>
          idx === index ? { ...c, quantity: 0 } : c
        );
      }
      return prevCards;
    });
  }, []);

  const setQuantity = useCallback((card: CardsState, quantity: number) => {
    if (quantity < 0) quantity = 0;
    setCardsToAdd((prevCards) => {
      const index = prevCards.findIndex(
        (value) => value.number === card.number && value.rarity === card.rarity
      );
      if (index !== -1) {
        const oldQuantity = prevCards[index].quantity;
        const difference = quantity - oldQuantity;
        setTotalSelectedCards((value) => value + difference);
        return prevCards.map((c, idx) =>
          idx === index ? { ...c, quantity } : c
        );
      } else {
        // Card doesn't exist yet, add it
        setTotalSelectedCards((value) => value + quantity);
        return [...prevCards, { ...card, quantity }];
      }
    });
  }, []);

  // Function to load remaining pages in parallel
  const loadRemainingPages = useCallback(async (currentSetName: string, currentCardCount: number, abortSignal?: AbortSignal) => {
    try {
      // Make a request to get totalResults (we can reuse the first page request structure)
      const firstPageBody = constructBody({
        setName: [currentSetName],
        cardType: [],
        productTypeName: [],
        rarityName: [],
      }, 0);

      const firstPageResponse = await fetch(`${searchURL}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(firstPageBody),
        signal: abortSignal,
      });

      if (!firstPageResponse.ok) {
        setIsLoadingMoreCards(false);
        return;
      }

      const firstPageData: TCGPlayer = await firstPageResponse.json();
      
      if (!firstPageData.results || firstPageData.results.length === 0) {
        setIsLoadingMoreCards(false);
        return;
      }

      const totalResults = firstPageData.results[0].totalResults || 0;
      const pageSize = 50;
      
      // Store total expected cards for the counter
      setTotalExpectedCards(totalResults);
      
      // If we already have all cards, no need to load more
      if (currentCardCount >= totalResults) {
        setIsLoadingMoreCards(false);
        setTotalExpectedCards(null);
        return;
      }

      setIsLoadingMoreCards(true);

      // Calculate how many more pages we need
      const remainingPages = Math.ceil((totalResults - currentCardCount) / pageSize);
      
      // Create all remaining requests in parallel
      const pagePromises: Promise<CardsState[]>[] = [];
      for (let i = 1; i <= remainingPages; i++) {
        const from = i * pageSize;
        const body = constructBody({
          setName: [currentSetName],
          cardType: [],
          productTypeName: [],
          rarityName: [],
        }, from);

        const pagePromise = fetch(`${searchURL}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
          signal: abortSignal,
        })
          .then((response) => {
            if (!response.ok) {
              return [];
            }
            return response.json();
          })
          .then((data: TCGPlayer) => {
            if (!data.results || data.results.length === 0 || !data.results[0].results) {
              return [];
            }
            return transformResultToCardsState(data.results[0].results);
          })
          .catch((error) => {
            console.error(`Error fetching page starting at ${from}:`, error);
            return [];
          });

        pagePromises.push(pagePromise);
      }

      // Process results as they complete (progressive loading)
      let completedCount = 0;
      pagePromises.forEach((promise) => {
        promise.then((newCards) => {
          completedCount++;
          if (newCards.length > 0) {
            // Verify cards belong to current set before adding
            const validCards = newCards.filter(card => card.setName === currentSetName);
            if (validCards.length > 0) {
              setCardsToAdd((prevCards) => {
                // Avoid duplicates by checking if card already exists
                const existingIds = new Set(prevCards.map(c => c.id));
                const uniqueNewCards = validCards.filter(c => !existingIds.has(c.id));
                if (uniqueNewCards.length > 0) {
                  const updated = [...prevCards, ...uniqueNewCards];
                  setOriginalCards(updated);
                  dispatch(updateCardsMetadata(uniqueNewCards));
                  return updated;
                }
                return prevCards;
              });
            }
          }
          
          // Check if all promises are complete
          if (completedCount === pagePromises.length) {
            setIsLoadingMoreCards(false);
            setTotalExpectedCards(null); // Clear total when done
          }
        });
      });
    } catch (error) {
      console.error("Error loading remaining pages:", error);
      setIsLoadingMoreCards(false);
    }
  }, [dispatch]);

  useEffect(() => {
    // Use currentData if available, otherwise fall back to data
    // currentData ensures we get the latest data for the current query
    const cards = currentCardsInSet ?? cardsInSet;
    
    // Create abort controller for this effect to cancel requests if setName changes
    const abortController = new AbortController();
    
    if (cards && setName) {
      // Only update cards if they match the current setName
      // This prevents showing cards from a previous set while loading a new one
      if (cards.length > 0) {
        // Verify all cards belong to the current set
        const allCardsMatchSet = cards.every(card => card.setName === setName);
        
        if (allCardsMatchSet) {
          // Create a fresh copy to ensure we're not mixing old and new data
          // Reset quantities to 0 - all cards returned from API should be for the requested set
          const freshCards = cards.map(card => ({ ...card, quantity: 0 }));
          setCardsToAdd(freshCards);
          setOriginalCards(freshCards);
          // Update metadata (cardType, setCode) for existing cards in the collection
          dispatch(updateCardsMetadata(cards));
          // Clear loading state once cards are loaded
          setIsLoadingSet(false);
          
          // After getting first page, check if we need to load more pages in parallel
          loadRemainingPages(setName, freshCards.length, abortController.signal);
        } else {
          // Cards don't match current set, don't update (wait for correct data)
          return;
        }
      } else {
        // Handle empty set results
        setCardsToAdd([]);
        setOriginalCards([]);
        setIsLoadingSet(false);
        setIsLoadingMoreCards(false);
        setTotalExpectedCards(null);
      }
    } else if (setName && setName !== "") {
      // If setName is set but no cards data yet, ensure we clear old cards
      // This prevents showing stale data from a previous set
      setCardsToAdd([]);
      setOriginalCards([]);
      setIsLoadingMoreCards(false);
      setTotalExpectedCards(null);
    }
    
    // Cleanup: abort requests if setName changes
    return () => {
      abortController.abort();
      setIsLoadingMoreCards(false);
    };
  }, [cardsInSet, currentCardsInSet, setName, dispatch, loadRemainingPages]);

  // Load set code map on component mount
  useEffect(() => {
    const loadSetCodeMap = async () => {
      try {
        const cached = localStorage.getItem("YGOPRODECK_SET_CODES");
        if (cached) {
          const parsed = JSON.parse(cached) as { map: [string, string][]; timestamp: number };
          const cacheDuration = 7 * 24 * 60 * 60 * 1000; // 7 days
          if (Date.now() - parsed.timestamp < cacheDuration) {
            setSetCodeMap(new Map(parsed.map));
            return;
          }
        }
        
        // Fetch from API if cache is missing or expired
        const response = await fetch("https://db.ygoprodeck.com/api/v7/cardsets.php");
        const data = await response.json();
        const map = new Map<string, string>();
        data.forEach((set: { set_name: string; set_code: string }) => {
          map.set(set.set_name, set.set_code);
        });
        setSetCodeMap(map);
        
        // Cache the mapping
        localStorage.setItem(
          "YGOPRODECK_SET_CODES",
          JSON.stringify({
            map: Array.from(map.entries()),
            timestamp: Date.now(),
          })
        );
      } catch (error) {
        console.error("Error loading set code map:", error);
      }
    };
    
    loadSetCodeMap();
  }, []);

  useEffect(() => {
    if (aggregations != undefined) {
      if (searchSet == "" && filteredData.length != 0) {
        setFilteredData([]);
      } else if (searchSet != "") {
        const searchLower = searchSet.toLowerCase();
        setFilteredData(
          aggregations.setName.filter((value: CardType) => {
            const setNameLower = value.value.toLowerCase();
            const setCode = setCodeMap.get(value.value);
            const setCodeLower = setCode?.toLowerCase() || "";
            
            // Search by set name or set code
            return setNameLower.includes(searchLower) || setCodeLower.includes(searchLower);
          })
        );
      }
    }
  }, [searchSet, aggregations, setCodeMap]);

  // Filter sets for dropdown suggestions
  const setSuggestions = useMemo(() => {
    if (!aggregations || searchSet === "") {
      return [];
    }
    const searchLower = searchSet.toLowerCase();
    return aggregations.setName
      .filter((value: CardType) => {
        const setNameLower = value.value.toLowerCase();
        const setCode = setCodeMap.get(value.value);
        const setCodeLower = setCode?.toLowerCase() || "";
        
        // Search by set name or set code
        return setNameLower.includes(searchLower) || setCodeLower.includes(searchLower);
      })
      .slice(0, 5); // Limit to top 5 suggestions
  }, [searchSet, aggregations, setCodeMap]);

  // Debounce search input to reduce filtering frequency
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchCardName(searchCardName);
    }, 150); // 150ms debounce delay

    return () => clearTimeout(timer);
  }, [searchCardName]);

  // Use useMemo for filtering to avoid unnecessary recalculations
  const filteredCards = useMemo(() => {
    if (!cardsToAdd || cardsToAdd.length === 0) {
      return [];
    }
    let filtered = cardsToAdd;
    
    // Filter by card name search
    if (debouncedSearchCardName !== "") {
      const searchLower = debouncedSearchCardName.toLowerCase();
      filtered = filtered.filter(
        (value: CardsState) =>
          value.cardName?.toLowerCase().includes(searchLower) ||
          value.number?.toLowerCase().includes(searchLower)
      );
    }
    
    // Filter by card type (multiple selections)
    if (selectedCardType.length > 0) {
      filtered = filtered.filter((value: CardsState) => {
        return value.cardType?.some(type => 
          selectedCardType.some(selected => 
            type.toLowerCase() === selected.toLowerCase()
          )
        ) || false;
      });
    }
    
    // Filter by rarity (multiple selections)
    if (selectedRarity.length > 0) {
      filtered = filtered.filter((value: CardsState) => {
        return selectedRarity.some(selected => 
          value.rarity?.toLowerCase() === selected.toLowerCase()
        ) || false;
      });
    }
    
    return filtered;
  }, [debouncedSearchCardName, cardsToAdd, selectedCardType, selectedRarity]);

  // Extract unique rarities from the current set's cards, filtered by selected card types
  const availableRarities = useMemo(() => {
    if (!cardsToAdd || cardsToAdd.length === 0) {
      return [];
    }
    const raritySet = new Set<string>();
    cardsToAdd.forEach((card) => {
      // If card types are selected, only include rarities from cards matching those types
      if (selectedCardType.length > 0) {
        const matchesCardType = card.cardType?.some(type => 
          selectedCardType.some(selected => 
            type.toLowerCase() === selected.toLowerCase()
          )
        ) || false;
        if (matchesCardType && card.rarity) {
          raritySet.add(card.rarity);
        }
      } else {
        // No card type selected, show all rarities in the set
        if (card.rarity) {
          raritySet.add(card.rarity);
        }
      }
    });
    return Array.from(raritySet).sort();
  }, [cardsToAdd, selectedCardType]);

  // Extract unique card types from the current set's cards
  const availableCardTypes = useMemo(() => {
    if (!cardsToAdd || cardsToAdd.length === 0) {
      return [];
    }
    const cardTypeSet = new Set<string>();
    cardsToAdd.forEach((card) => {
      if (card.cardType && card.cardType.length > 0) {
        card.cardType.forEach((type) => {
          if (type) {
            cardTypeSet.add(type);
          }
        });
      }
    });
    return Array.from(cardTypeSet).sort();
  }, [cardsToAdd]);

  // Generate suggestions for dropdown (limited to top 5 matches)
  const cardSuggestions = useMemo(() => {
    if (!cardsToAdd || cardsToAdd.length === 0 || searchCardName === "") {
      return [];
    }
    const searchLower = searchCardName.toLowerCase();
    const matches = cardsToAdd
      .filter(
        (value: CardsState) =>
          value.cardName.toLowerCase().includes(searchLower) ||
          value.number?.toLowerCase().includes(searchLower)
      )
      .slice(0, 5); // Limit to top 5 suggestions
    return matches;
  }, [searchCardName, cardsToAdd]);

  const handleSetSuggestionPress = useCallback((setName: string) => {
    setSearchSet(setName);
    setIsSetSearchFocused(false);
    // Blur the input to prevent further issues
    if (setSearchInputRef.current) {
      setSearchInputRef.current.blur();
    }
  }, []);

  const renderSuggestionItem = useCallback(({ item }: { item: CardsState }) => (
    <TouchableOpacity
      style={styles.suggestionItem}
      onPress={() => {
        setSearchCardName(item.cardName);
        setIsCardSearchFocused(false);
      }}
    >
      <Text style={styles.suggestionText}>{item.cardName}</Text>
      {item.number && (
        <Text style={styles.suggestionSubtext}>#{item.number}</Text>
      )}
    </TouchableOpacity>
  ), []);

  const renderSetSuggestionItem = useCallback(({ item }: { item: CardType }) => {
    const setCode = setCodeMap.get(item.value);
    return (
      <TouchableOpacity
        style={styles.suggestionItem}
        onPress={() => handleSetSuggestionPress(item.value)}
      >
        <View style={styles.suggestionContent}>
          <Text style={styles.suggestionText}>{item.value}</Text>
          <View style={styles.suggestionMetadata}>
            {setCode && (
              <Text style={styles.suggestionSubtext}>{setCode}</Text>
            )}
            <Text style={styles.suggestionCount}>{item.count} cards</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  }, [handleSetSuggestionPress, setCodeMap]);

  useEffect(() => {
    if (setName && setName !== "") {
      // Reset counters and filters when switching to a new set
      setTotalSelectedCards(0);
      setSearchCardName("");
      // Clear cards immediately to avoid showing stale data from previous set
      setCardsToAdd([]);
      setOriginalCards([]);
      // Reset filters
      setSelectedCardType([]);
      setSelectedRarity([]);
      // Trigger API call to fetch new set's cards
      // Use cached data if available (preferCacheValue: true is the default)
      triggerGetCardsFromSet(setName);
    } else {
      // Clear cards when no set is selected
      setCardsToAdd([]);
      setOriginalCards([]);
      setSelectedCardType([]);
      setSelectedRarity([]);
    }
  }, [setName]);

  // Check if a card has been modified (quantity changed from original)
  const isCardModified = useCallback((card: CardsState): boolean => {
    const originalCard = originalCards.find(
      (c) => c.id === card.id && c.number === card.number && c.rarity === card.rarity
    );
    if (!originalCard) {
      // Card is new (not in original list)
      return card.quantity > 0;
    }
    // Card exists in original, check if quantity changed
    return originalCard.quantity !== card.quantity;
  }, [originalCards]);

  // Get existing quantity of a card in the collection
  const getExistingQuantity = useCallback((card: CardsState): number => {
    const existingCard = ownedCards.find(
      (c) => c.id === card.id && c.number === card.number && c.rarity === card.rarity
    );
    return existingCard ? existingCard.quantity : 0;
  }, [ownedCards]);

  // Handle adding cards and resetting working quantities
  const handleAddCards = () => {
    const cardsToAddToCollection = cardsToAdd.filter((value) => value.quantity !== 0);
    const totalAdded = cardsToAddToCollection.reduce((sum, card) => sum + card.quantity, 0);
    
    dispatch(addCards(cardsToAddToCollection));
    
    // Set summary data and show modal
    setAddedCardsSummary(cardsToAddToCollection);
    setTotalCardsAdded(totalAdded);
    setShowSummary(true);
    
    // Reset cardsToAdd to have all quantities set to 0
    // This ensures the working quantities are reset so cards won't be added again
    setCardsToAdd(
      cardsToAdd.map((card) => ({ ...card, quantity: 0 }))
    );
    
    // Reset total selected cards
    setTotalSelectedCards(0);
  };

  return (
    <View style={styles.rootContainer}>
      {aggregations ? (
        <View style={styles.container}>
          <View style={styles.setListContainer}>
            <View style={styles.setSearchInputContainer}>
              <TextInput
                ref={setSearchInputRef}
                style={[
                  styles.searchText,
                  isSetSearchFocused && styles.searchTextFocused,
                  Platform.OS === "web" && ({
                    outline: "none",
                  } as any),
                  Platform.OS === "web" && isSetSearchFocused && ({
                    outline: "1px solid #fff",
                    outlineOffset: "-1px",
                  } as any),
                ]}
                placeholder="Search for a set"
                placeholderTextColor="#888"
                onChangeText={(newText) => setSearchSet(newText)}
                defaultValue={searchSet}
                onFocus={() => {
                  setIsSetSearchFocused(true);
                  // Measure input position when focused
                  setTimeout(() => {
                    if (setSearchInputRef.current) {
                      setSearchInputRef.current.measureInWindow((x, y, width, height) => {
                        setSetSearchInputLayoutState({ x, y, width, height });
                      });
                    }
                  }, 100);
                }}
                onBlur={() => {
                  // Delay hiding dropdown to allow click events on suggestions
                  setTimeout(() => {
                    setIsSetSearchFocused(false);
                  }, 300);
                }}
              ></TextInput>
            </View>
            <FlatList
              data={searchSet.length == 0 ? aggregations.setName : filteredData}
              renderItem={({ item }) => {
                return (
                  <TouchableOpacity
                    onPress={() => {
                      // Clear cards immediately when clicking a new set
                      setCardsToAdd([]);
                      setOriginalCards([]);
                      setTotalSelectedCards(0);
                      setSearchCardName("");
                      setSelectedCardType([]);
                      setSelectedRarity([]);
                      // Always show loading when clicking a set (even if same set)
                      setIsLoadingSet(true);
                      setSetName(item.value);
                    }}
                    style={[
                      styles.setItem,
                      item.value === setName && styles.setItemSelected,
                    ]}
                  >
                    <View style={styles.setItemContent}>
                      <Text
                        style={[
                          styles.setItemText,
                          item.value === setName && styles.setItemTextSelected,
                        ]}
                      >
                        {item.value}
                      </Text>
                      <View style={styles.setItemMetadata}>
                        {setCodeMap.get(item.value) && (
                          <Text
                            style={[
                              styles.setCodeText,
                              item.value === setName && styles.setCodeTextSelected,
                            ]}
                          >
                            {setCodeMap.get(item.value)}
                          </Text>
                        )}
                        <Text
                          style={[
                            styles.setCountText,
                            item.value === setName && styles.setCountTextSelected,
                          ]}
                        >
                          {item.count} cards
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              }}
              style={styles.setList}
            ></FlatList>
          </View>
          {isSetSearchFocused && setSuggestions.length > 0 && setSearchInputLayoutState.width > 0 && (
            <View style={[StyleSheet.absoluteFill, styles.dropdownOverlay]} pointerEvents="box-none">
              <TouchableOpacity
                style={StyleSheet.absoluteFill}
                activeOpacity={1}
                onPress={() => setIsSetSearchFocused(false)}
              />
              <View
                style={[
                  styles.suggestionsDropdown,
                  {
                    top: setSearchInputLayoutState.y + setSearchInputLayoutState.height + 4,
                    left: setSearchInputLayoutState.x,
                    width: setSearchInputLayoutState.width,
                  },
                ]}
                pointerEvents="auto"
              >
                <FlatList
                  data={setSuggestions}
                  keyExtractor={(item) => item.value}
                  renderItem={renderSetSuggestionItem}
                  nestedScrollEnabled={true}
                  removeClippedSubviews={true}
                  maxToRenderPerBatch={10}
                  windowSize={5}
                />
              </View>
            </View>
          )}
          <View style={styles.cardContainer}>
            <View style={styles.cardSearchRow}>
              <View style={styles.buttonContainer}>
                <TouchableOpacity
                  style={[
                    styles.addCardsButton,
                    totalSelectedCards === 0 && styles.addCardsButtonDisabled,
                  ]}
                  disabled={totalSelectedCards === 0}
                  onPress={handleAddCards}
                >
                  <Text style={styles.addCardsButtonText}>
                    Add cards{totalSelectedCards > 0 ? ` (${totalSelectedCards})` : ""}
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={styles.searchInputContainer}>
                <TextInput
                  ref={cardSearchInputRef}
                  style={[styles.searchText, styles.cardSearchInput]}
                  placeholder="Search for a card"
                  placeholderTextColor="#888"
                  onChangeText={(newText) => setSearchCardName(newText)}
                  defaultValue={searchCardName}
                  onFocus={() => {
                    setIsCardSearchFocused(true);
                    // Measure input position when focused - use setTimeout to ensure layout is complete
                    setTimeout(() => {
                      measureInputPosition();
                    }, 100);
                  }}
                  onBlur={() => {
                    // Delay hiding dropdown to allow click events on suggestions
                    // Use a longer delay to ensure clicks are registered
                    setTimeout(() => {
                      setIsCardSearchFocused(false);
                    }, 300);
                  }}
                ></TextInput>
              </View>
            </View>
            {(isLoadingCards || isLoadingSet) ? (
              <>
                <View style={styles.filterRowContainer}>
                  <View style={styles.filterDropdownContainer}>
                    <Animated.View 
                      style={[
                        styles.filterDropdownButton, 
                        styles.placeholderFilterButton,
                        { opacity: filterPulseAnim }
                      ]}
                    >
                      <Animated.View style={[styles.placeholderFilterText, { opacity: filterPulseAnim }]} />
                      <Animated.View style={[styles.placeholderFilterArrow, { opacity: filterPulseAnim }]} />
                    </Animated.View>
                  </View>
                  <View style={styles.filterDropdownContainer}>
                    <Animated.View 
                      style={[
                        styles.filterDropdownButton, 
                        styles.placeholderFilterButton,
                        { opacity: filterPulseAnim }
                      ]}
                    >
                      <Animated.View style={[styles.placeholderFilterText, { opacity: filterPulseAnim }]} />
                      <Animated.View style={[styles.placeholderFilterArrow, { opacity: filterPulseAnim }]} />
                    </Animated.View>
                  </View>
                </View>
                <CardList
                  cards={[]}
                  increaseQuantity={increaseQuantity}
                  decreaseQuantity={decreaseQuantity}
                  clearQuantity={clearQuantity}
                  setQuantity={setQuantity}
                  isCardModified={isCardModified}
                  getExistingQuantity={getExistingQuantity}
                  showPlaceholders={true}
                />
              </>
            ) : cardsToAdd && cardsToAdd.length > 0 && setName ? (
              <>
                {(availableCardTypes.length > 0 || availableRarities.length > 0) && (
                  <View style={styles.filterRowContainer}>
                    {availableCardTypes.length > 0 && (
                      <View style={styles.filterDropdownContainer} ref={cardTypeDropdownRef}>
                        <TouchableOpacity
                          style={[
                            styles.filterDropdownButton,
                            selectedCardType.length > 0 && styles.filterDropdownButtonSelected,
                          ]}
                          onPress={() => {
                            if (cardTypeDropdownRef.current) {
                              cardTypeDropdownRef.current.measureInWindow((x, y, width, height) => {
                                setCardTypeDropdownLayout({ x, y, width, height });
                                setIsCardTypeDropdownOpen(true);
                                setIsRarityDropdownOpen(false);
                              });
                            }
                          }}
                        >
                          <Text
                            style={[
                              styles.filterDropdownButtonText,
                              selectedCardType.length > 0 && styles.filterDropdownButtonTextSelected,
                            ]}
                          >
                            {selectedCardType.length === 0 
                              ? "All Types" 
                              : selectedCardType.length === 1 
                                ? selectedCardType[0] 
                                : `${selectedCardType.length} Types`}
                          </Text>
                          <Text style={styles.filterDropdownArrow}>▼</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                    {availableRarities.length > 0 && (
                      <View style={styles.filterDropdownContainer} ref={rarityDropdownRef}>
                        <TouchableOpacity
                          style={[
                            styles.filterDropdownButton,
                            selectedRarity.length > 0 && styles.filterDropdownButtonSelected,
                          ]}
                          onPress={() => {
                            if (rarityDropdownRef.current) {
                              rarityDropdownRef.current.measureInWindow((x, y, width, height) => {
                                setRarityDropdownLayout({ x, y, width, height });
                                setIsRarityDropdownOpen(true);
                                setIsCardTypeDropdownOpen(false);
                              });
                            }
                          }}
                        >
                          <Text
                            style={[
                              styles.filterDropdownButtonText,
                              selectedRarity.length > 0 && styles.filterDropdownButtonTextSelected,
                            ]}
                          >
                            {selectedRarity.length === 0 
                              ? "All Rarities" 
                              : selectedRarity.length === 1 
                                ? selectedRarity[0] 
                                : `${selectedRarity.length} Rarities`}
                          </Text>
                          <Text style={styles.filterDropdownArrow}>▼</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                    {isLoadingMoreCards && totalExpectedCards !== null && (
                      <View style={styles.cardCounterContainer}>
                        <Text style={styles.cardCounterText}>
                          {cardsToAdd.length} / {totalExpectedCards} cards loaded
                        </Text>
                      </View>
                    )}
                  </View>
                )}
                <CardList
                  cards={filteredCards}
                  increaseQuantity={increaseQuantity}
                  decreaseQuantity={decreaseQuantity}
                  clearQuantity={clearQuantity}
                  setQuantity={setQuantity}
                  isCardModified={isCardModified}
                  getExistingQuantity={getExistingQuantity}
                ></CardList>
                {isLoadingMoreCards && (
                  <View style={styles.loadingMoreContainer}>
                    <ActivityIndicator size="small" color="#ffd33d" />
                    <Text style={styles.loadingMoreText}>Loading more cards...</Text>
                  </View>
                )}
              </>
            ) : null}
          </View>
        </View>
      ) : null}
      {isCardSearchFocused && cardSuggestions.length > 0 && searchInputLayout.width > 0 && (
          <View style={[StyleSheet.absoluteFill, styles.dropdownOverlay]} pointerEvents="box-none">
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={() => setIsCardSearchFocused(false)}
            />
            <View
              style={[
                styles.suggestionsDropdown,
                {
                  top: searchInputLayout.y + searchInputLayout.height + 4,
                  left: searchInputLayout.x,
                  width: searchInputLayout.width,
                },
              ]}
              pointerEvents="auto"
            >
              <FlatList
                data={cardSuggestions}
                keyExtractor={(item) => `${item.id}-${item.number}-${item.rarity}`}
                renderItem={renderSuggestionItem}
                nestedScrollEnabled={true}
                removeClippedSubviews={true}
                maxToRenderPerBatch={10}
                windowSize={5}
              />
            </View>
          </View>
        )}
      {/* Card Type Dropdown */}
      {isCardTypeDropdownOpen && availableCardTypes.length > 0 && cardTypeDropdownLayout.width > 0 && (
        <View style={[StyleSheet.absoluteFill, styles.dropdownOverlay]} pointerEvents="box-none">
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setIsCardTypeDropdownOpen(false)}
          />
          <View
            style={[
              styles.filterDropdown,
              {
                top: cardTypeDropdownLayout.y + cardTypeDropdownLayout.height + 4,
                left: cardTypeDropdownLayout.x,
                width: cardTypeDropdownLayout.width,
                maxHeight: 400,
              },
            ]}
            pointerEvents="auto"
          >
            <FlatList
              data={[
                { value: "__CLEAR_ALL__", label: "Clear All", isClearAll: true },
                ...availableCardTypes.map(type => ({ value: type, label: type, isClearAll: false }))
              ]}
              renderItem={({ item }) => {
                if (item.isClearAll) {
                  return (
                    <TouchableOpacity
                      style={styles.filterDropdownItem}
                      onPress={() => {
                        setSelectedCardType([]);
                        setSelectedRarity([]);
                        setIsCardTypeDropdownOpen(false);
                      }}
                    >
                      <View style={{ flexDirection: "row", alignItems: "center" }}>
                        <MaterialIcons name="close" size={16} color="#fff" />
                        <Text style={[styles.filterDropdownItemText, { marginLeft: 8 }]}>
                          Clear All
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                }
                const isSelected = selectedCardType.includes(item.value);
                return (
                  <TouchableOpacity
                    style={[
                      styles.filterDropdownItem,
                      isSelected && styles.filterDropdownItemSelected,
                    ]}
                    onPress={() => {
                      if (isSelected) {
                        setSelectedCardType(selectedCardType.filter(t => t !== item.value));
                      } else {
                        setSelectedCardType([...selectedCardType, item.value]);
                      }
                      // Reset rarity when card type changes
                      setSelectedRarity([]);
                    }}
                  >
                    <Text
                      style={[
                        styles.filterDropdownItemText,
                        isSelected && styles.filterDropdownItemTextSelected,
                      ]}
                    >
                      {item.label}
                    </Text>
                    {isSelected ? (
                      <MaterialIcons name="check-box" size={20} color="#ffd33d" />
                    ) : (
                      <MaterialIcons name="check-box-outline-blank" size={20} color="#888" />
                    )}
                  </TouchableOpacity>
                );
              }}
              keyExtractor={(item) => item.value}
            />
          </View>
        </View>
      )}
      {/* Rarity Dropdown */}
      {isRarityDropdownOpen && availableRarities.length > 0 && rarityDropdownLayout.width > 0 && (
        <View style={[StyleSheet.absoluteFill, styles.dropdownOverlay]} pointerEvents="box-none">
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setIsRarityDropdownOpen(false)}
          />
          <View
            style={[
              styles.filterDropdown,
              {
                top: rarityDropdownLayout.y + rarityDropdownLayout.height + 4,
                left: rarityDropdownLayout.x,
                width: rarityDropdownLayout.width,
                maxHeight: 400,
              },
            ]}
            pointerEvents="auto"
          >
            <FlatList
              data={[
                { value: "__CLEAR_ALL__", label: "Clear All", isClearAll: true },
                ...availableRarities.map(rarity => ({ value: rarity, label: rarity, isClearAll: false }))
              ]}
              renderItem={({ item }) => {
                if (item.isClearAll) {
                  return (
                    <TouchableOpacity
                      style={styles.filterDropdownItem}
                      onPress={() => {
                        setSelectedRarity([]);
                        setIsRarityDropdownOpen(false);
                      }}
                    >
                      <View style={{ flexDirection: "row", alignItems: "center" }}>
                        <MaterialIcons name="close" size={16} color="#fff" />
                        <Text style={[styles.filterDropdownItemText, { marginLeft: 8 }]}>
                          Clear All
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                }
                const isSelected = selectedRarity.includes(item.value);
                return (
                  <TouchableOpacity
                    style={[
                      styles.filterDropdownItem,
                      isSelected && styles.filterDropdownItemSelected,
                    ]}
                    onPress={() => {
                      if (isSelected) {
                        setSelectedRarity(selectedRarity.filter(r => r !== item.value));
                      } else {
                        setSelectedRarity([...selectedRarity, item.value]);
                      }
                    }}
                  >
                    <Text
                      style={[
                        styles.filterDropdownItemText,
                        isSelected && styles.filterDropdownItemTextSelected,
                      ]}
                    >
                      {item.label}
                    </Text>
                    {isSelected ? (
                      <MaterialIcons name="check-box" size={20} color="#ffd33d" />
                    ) : (
                      <MaterialIcons name="check-box-outline-blank" size={20} color="#888" />
                    )}
                  </TouchableOpacity>
                );
              }}
              keyExtractor={(item) => item.value}
            />
          </View>
        </View>
      )}
      <AddCardsSummary
        isVisible={showSummary}
        onClose={() => setShowSummary(false)}
        addedCards={addedCardsSummary}
        totalCards={totalCardsAdded}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    flexDirection: "column",
    backgroundColor: "#25292e",
    position: "relative",
  },
  container: {
    flex: 1,
    flexDirection: "row",
    gap: 15,
    backgroundColor: "#25292e",
  },
  setListContainer: {
    width: "13%",
    flexShrink: 0,
  },
  setList: {
    flex: 1,
  },
  setSearchInputContainer: {
    position: "relative",
  },
  searchText: {
    color: "#fff",
    backgroundColor: "#1a1a1a",
    borderWidth: 1,
    borderColor: "#464C55",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    textAlign: "center",
    fontSize: 14,
  },
  searchTextFocused: {
    borderColor: "#fff",
    borderWidth: 1,
  },
  text: {
    color: "#fff",
    marginBottom: 10,
  },
  setItem: {
    backgroundColor: "#1a1a1a",
    borderWidth: 1,
    borderColor: "#464C55",
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 8,
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  setItemSelected: {
    backgroundColor: "#ffd33d",
    borderColor: "#ffd33d",
  },
  setItemContent: {
    width: "100%",
    alignItems: "center",
  },
  setItemText: {
    color: "#fff",
    textAlign: "center",
    fontSize: 14,
    fontWeight: "500",
    marginBottom: 4,
  },
  setItemTextSelected: {
    color: "#000",
    fontWeight: "600",
  },
  setItemMetadata: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 2,
  },
  setCodeText: {
    color: "#888",
    fontSize: 12,
    fontWeight: "600",
    backgroundColor: "#2a2a2a",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    fontFamily: Platform.OS === "web" ? "monospace" : "monospace",
  },
  setCodeTextSelected: {
    color: "#666",
    backgroundColor: "#ffd33d",
  },
  setCountText: {
    color: "#aaa",
    fontSize: 11,
    fontWeight: "400",
  },
  setCountTextSelected: {
    color: "#666",
  },
  cardContainer: {
    flex: 1,
    position: "relative",
  },
  cardSearchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },
  cardSearchInput: {
    flex: 1,
    marginBottom: 0,
  },
  searchInputContainer: {
    flex: 1,
    position: "relative",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "transparent",
  },
  dropdownOverlay: {
    zIndex: 10000,
    ...Platform.select({
      web: {
        position: "fixed",
      },
      default: {},
    }),
  },
  suggestionsDropdown: {
    position: "absolute",
    backgroundColor: "#1a1a1a",
    borderWidth: 1,
    borderColor: "#464C55",
    borderRadius: 8,
    maxHeight: 200,
    zIndex: 10001,
    ...Platform.select({
      web: {
        boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)",
      },
      default: {
        elevation: 10,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
      },
    }),
  },
  suggestionItem: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#464C55",
  },
  suggestionContent: {
    width: "100%",
    alignItems: "center",
  },
  suggestionText: {
    color: "#fff",
    fontSize: 14,
    marginBottom: 4,
    textAlign: "center",
  },
  suggestionMetadata: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  suggestionSubtext: {
    color: "#888",
    fontSize: 12,
    fontWeight: "600",
    backgroundColor: "#2a2a2a",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    fontFamily: Platform.OS === "web" ? "monospace" : "monospace",
  },
  suggestionCount: {
    color: "#aaa",
    fontSize: 11,
    fontWeight: "400",
  },
  buttonContainer: {
    flexShrink: 0,
  },
  addCardsButton: {
    backgroundColor: "#ffd33d",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    width: 150,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      web: {
        cursor: "pointer",
        transition: "all 0.2s ease",
      },
    }),
  },
  addCardsButtonDisabled: {
    backgroundColor: "#464C55",
    opacity: 0.5,
  },
  addCardsButtonText: {
    color: "#000",
    fontSize: 16,
    fontWeight: "600",
  },
  filterRowContainer: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 15,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#464C55",
  },
  filterDropdownContainer: {
    alignSelf: "flex-start",
    minWidth: 200,
  },
  filterDropdownButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#1a1a1a",
    borderWidth: 1,
    borderColor: "#464C55",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minWidth: 200,
  },
  filterDropdownButtonSelected: {
    backgroundColor: "#ffd33d",
    borderColor: "#ffd33d",
  },
  filterDropdownButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "500",
  },
  filterDropdownButtonTextSelected: {
    color: "#000",
    fontWeight: "600",
  },
  filterDropdownArrow: {
    color: "#fff",
    fontSize: 10,
    marginLeft: 8,
  },
  placeholderFilterButton: {
    opacity: 0.5,
    pointerEvents: "none",
  },
  placeholderFilterText: {
    height: 16,
    width: "70%",
    backgroundColor: "#2a2a2a",
    borderRadius: 4,
  },
  placeholderFilterArrow: {
    width: 10,
    height: 10,
    backgroundColor: "#2a2a2a",
    borderRadius: 2,
  },
  filterDropdown: {
    backgroundColor: "#1a1a1a",
    borderWidth: 1,
    borderColor: "#464C55",
    borderRadius: 8,
    zIndex: 10002,
    ...Platform.select({
      web: {
        position: "fixed",
      },
    }),
  },
  filterDropdownItem: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#2a2a2a",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  filterDropdownItemSelected: {
    backgroundColor: "#2a2a2a",
  },
  filterDropdownItemText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "500",
  },
  filterDropdownItemTextSelected: {
    color: "#ffd33d",
    fontWeight: "600",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 50,
  },
  loadingText: {
    color: "#fff",
    fontSize: 16,
    marginTop: 16,
    fontWeight: "500",
  },
  loadingMoreContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 20,
    gap: 12,
  },
  loadingMoreText: {
    color: "#ffd33d",
    fontSize: 14,
    fontWeight: "500",
  },
  cardCounterContainer: {
    marginLeft: "auto",
    backgroundColor: "#2a2a2a",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    alignSelf: "center",
  },
  cardCounterText: {
    color: "#ffd33d",
    fontSize: 13,
    fontWeight: "600",
  },
  card: {
    backgroundColor: "#25112e",
    marginBottom: 10,
    padding: 10,
    paddingBottom: 0,
  },
  cardHighlighted: {
    backgroundColor: "#111111",
    marginBottom: 10,
    padding: 10,
    paddingBottom: 0,
  },
});
