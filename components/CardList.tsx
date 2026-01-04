import { imageURLFull, searchCards } from "@/app/apis/tcgplayer";
import { useAppDispatch, useAppSelector } from "@/app/hooks";
import { AppDispatch } from "@/app/store";
import {
  CardsState,
  clearQuantity,
  decreaseQuantity,
  deleteCard,
  deleteAllCards,
  increaseQuantity,
  selectCards,
  updateCardsMetadata,
} from "@/features/cards/cardSlice";
import { useLazyGetCardsFromSetQuery } from "@/features/cards/tcgPlayerApiSlice";
import React, { useEffect, useState, useRef, useMemo, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  Platform,
  Dimensions,
  Animated,
} from "react-native";

import { Image } from "expo-image";
import IconButton from "./IconButton";
import alert from "./alert";
import { SetList } from "./SetList";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { CSVImport } from "./CSVImport";
import { exportToCSV, exportToJSON, downloadFile } from "@/utils/csvExporter";

type CardProps = {
  item: CardsState;
  increaseQuantity: (card: CardsState) => void;
  decreaseQuantity: (card: CardsState) => void;
  clearQuantity: (card: CardsState) => void;
  setQuantity?: (card: CardsState, quantity: number) => void;
  deleteCard?: (card: CardsState) => void;
  isModified?: boolean;
  existingQuantity?: number;
  cardWidth?: number;
};

type SetList = {
  name: string;
  quantity: number;
};

const Card = React.memo(
  ({
    item,
    increaseQuantity,
    decreaseQuantity,
    clearQuantity,
    setQuantity,
    deleteCard,
    isModified = false,
    existingQuantity = 0,
    cardWidth,
  }: CardProps) => {
    const [quantityInput, setQuantityInput] = useState(item.quantity.toString());
    const [imageError, setImageError] = React.useState(false);
    const [imageFailed, setImageFailed] = React.useState(false);
    const [imageLoading, setImageLoading] = React.useState(true);
    const imagePulseAnim = useRef(new Animated.Value(0.5)).current;
    
    // Primary image URL (PNG format)
    const primaryImageUrl = `${imageURLFull}${item.id}.jpg`;
    // Fallback image URL (JPG format from TCGPlayer CDN)
    const fallbackImageUrl = `https://tcgplayer-cdn.tcgplayer.com/product/${item.id}_in_1000x1000.jpg`;
    const imageUrl = imageError ? fallbackImageUrl : primaryImageUrl;
    
    // Start pulsating animation for image placeholder
    React.useEffect(() => {
      if (imageLoading) {
        const pulse = Animated.loop(
          Animated.sequence([
            Animated.timing(imagePulseAnim, {
              toValue: 1,
              duration: 1000,
              useNativeDriver: false,
            }),
            Animated.timing(imagePulseAnim, {
              toValue: 0.5,
              duration: 1000,
              useNativeDriver: false,
            }),
          ])
        );
        pulse.start();
        return () => pulse.stop();
      } else {
        imagePulseAnim.setValue(1);
      }
    }, [imageLoading, imagePulseAnim]);

    // Update local input when item quantity changes
    React.useEffect(() => {
      setQuantityInput(item.quantity.toString());
    }, [item.quantity]);

    // Reset image error and loading state when item changes
    React.useEffect(() => {
      setImageError(false);
      setImageFailed(false);
      setImageLoading(true);
    }, [item.id]);

    const handleClear = React.useCallback(() => {
      clearQuantity(item);
    }, [clearQuantity, item]);

    const handleDecrease = React.useCallback(() => {
      decreaseQuantity(item);
    }, [decreaseQuantity, item]);

    const handleIncrease = React.useCallback(() => {
      increaseQuantity(item);
    }, [increaseQuantity, item]);

    const handleQuantityChange = React.useCallback((text: string) => {
      // Allow empty string for editing
      if (text === "") {
        setQuantityInput("");
        return;
      }
      // Only allow numbers
      const numericValue = text.replace(/[^0-9]/g, "");
      if (numericValue !== text) {
        return; // Don't update if non-numeric characters were entered
      }
      setQuantityInput(numericValue);
    }, []);

    const handleQuantityBlur = React.useCallback(() => {
      if (setQuantity) {
        const numValue = parseInt(quantityInput, 10);
        if (isNaN(numValue) || numValue < 0) {
          // Reset to current quantity if invalid
          setQuantityInput(item.quantity.toString());
          if (numValue < 0 || isNaN(numValue)) {
            setQuantity(item, 0);
          }
        } else {
          // Only update if the value actually changed
          if (numValue !== item.quantity) {
            setQuantity(item, numValue);
          }
        }
      } else {
        // Fallback: reset to current quantity if setQuantity not provided
        setQuantityInput(item.quantity.toString());
      }
    }, [quantityInput, item, setQuantity]);

    return (
      <View style={[styles.card, isModified && styles.cardModified, cardWidth ? { width: cardWidth } : {}]}>
        <View style={styles.cardImageContainer}>
          {imageLoading && !imageFailed && (
            <Animated.View 
              style={[
                styles.cardImagePlaceholder, 
                { opacity: imagePulseAnim }
              ]} 
            />
          )}
          {imageFailed ? (
            <View style={styles.cardImagePlaceholderError}>
              <Text style={styles.cardImagePlaceholderText}>Picture not found</Text>
            </View>
          ) : (
            <Image
              source={{ uri: imageUrl }}
              style={[styles.cardImage, imageLoading && styles.cardImageLoading]}
              contentFit="contain"
              cachePolicy="disk"
              onLoad={() => {
                setImageLoading(false);
              }}
              onError={() => {
                if (!imageError) {
                  // Primary image failed, try fallback
                  setImageError(true);
                  setImageLoading(false);
                } else {
                  // Both images failed
                  setImageFailed(true);
                  setImageLoading(false);
                }
              }}
            ></Image>
          )}
        </View>
        <View style={styles.cardInfoContainer}>
          <View style={styles.cardInfo}>
            <Text style={[styles.text, styles.title]}>{item.cardName}</Text>
            <Text style={[styles.text, styles.setName]}>{item.setName}</Text>
            <View style={styles.cardDetails}>
              <Text style={[styles.text, styles.rarity]}>{item.rarity}</Text>
              <Text style={[styles.text, styles.number]}>#{item.number}</Text>
            </View>
            <Text style={[styles.text, styles.price]}>
              Market Price: ${item.price}
            </Text>
            {existingQuantity > 0 && (
              <View style={styles.existingQuantityContainer}>
                <Text style={[styles.text, styles.existingQuantity]}>
                  In Collection: {existingQuantity}
                </Text>
              </View>
            )}
          </View>
          <View style={styles.cardControls}>
            <View style={styles.controlsRow}>
              {deleteCard && (
                <IconButton
                  icon="delete"
                  onPress={() => {
                    console.log("Pressed delete");
                    return alert(
                      `Are you sure you want to delete\n${item.cardName} of rarity ${item.rarity}?`,
                      "This action cannot be undone.",
                      [
                        { text: "Cancel", style: "cancel" },
                        { text: "OK", onPress: () => deleteCard(item) },
                      ],
                      { cancelable: false }
                    );
                  }}
                ></IconButton>
              )}
              <IconButton
                icon="clear"
                onPress={handleClear}
                tooltip="Reset the number of cards to be added"
              ></IconButton>
              <IconButton
                icon="remove"
                onPress={handleDecrease}
                tooltip="Reduce quantity by 1"
              ></IconButton>
              <View style={styles.quantityInputContainer}>
                <TextInput
                  value={quantityInput}
                  onChangeText={handleQuantityChange}
                  onBlur={handleQuantityBlur}
                  onSubmitEditing={handleQuantityBlur}
                  keyboardType="numeric"
                  returnKeyType="done"
                  style={styles.quantityInput}
                  selectTextOnFocus={true}
                />
              </View>
              <IconButton
                icon="add"
                onPress={handleIncrease}
                tooltip="Increase quantity by 1"
              ></IconButton>
            </View>
          </View>
        </View>
      </View>
    );
  },
  (prevProps, nextProps) => {
    // Custom comparison function for better performance
    return (
      prevProps.item.id === nextProps.item.id &&
      prevProps.item.quantity === nextProps.item.quantity &&
      prevProps.isModified === nextProps.isModified &&
      prevProps.existingQuantity === nextProps.existingQuantity
    );
  }
);

type CardListProps = {
  cards: CardsState[];
  numColumns?: number;
  increaseQuantity: (card: CardsState) => void;
  decreaseQuantity: (card: CardsState) => void;
  clearQuantity: (card: CardsState) => void;
  setQuantity?: (card: CardsState, quantity: number) => void;
  deleteQuantity?: (card: CardsState) => void;
  isCardModified?: (card: CardsState) => boolean;
  getExistingQuantity?: (card: CardsState) => number;
  showPlaceholders?: boolean;
};

export const CardList = ({
  cards,
  numColumns: propNumColumns,
  increaseQuantity,
  decreaseQuantity,
  clearQuantity,
  setQuantity,
  deleteQuantity,
  isCardModified,
  getExistingQuantity,
  showPlaceholders = false,
}: CardListProps) => {
  // Use state to track screen dimensions for responsive updates
  const [screenData, setScreenData] = useState(Dimensions.get("window"));
  
  // Animation for placeholder pulsating effect
  const pulseAnim = useRef(new Animated.Value(0.5)).current;
  
  useEffect(() => {
    const subscription = Dimensions.addEventListener("change", ({ window }) => {
      setScreenData(window);
    });
    return () => subscription?.remove();
  }, []);

  // Start pulsating animation when placeholders are shown
  useEffect(() => {
    if (showPlaceholders) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: false,
          }),
          Animated.timing(pulseAnim, {
            toValue: 0.5,
            duration: 1000,
            useNativeDriver: false,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(0.5);
    }
  }, [showPlaceholders, pulseAnim]);
  
  // Calculate responsive card width and number of columns based on screen width
  const screenWidth = screenData.width;
  // Account for set list container (13% width) and gap (15px) from setSearch layout
  const setListWidth = screenWidth * 0.13;
  const containerGap = 15;
  const availableWidth = screenWidth - setListWidth - containerGap;
  
  // Minimum card width to maintain readability (adjust as needed)
  // Using a larger min width to ensure fewer cards on smaller screens
  const minCardWidth = 380;
  const cardGap = 10; // Gap between cards in the row
  
  // Calculate how many cards can fit, with a maximum of 4
  const maxColumns = 4;
  // Calculate based on minimum width needed per card
  // Each card needs minCardWidth + gap space (except the last one doesn't need trailing gap)
  let calculatedColumns = Math.floor((availableWidth + cardGap) / (minCardWidth + cardGap));
  calculatedColumns = Math.min(calculatedColumns, maxColumns);
  calculatedColumns = Math.max(calculatedColumns, 1); // At least 1 column
  
  // Always use calculated value for responsive behavior (ignore prop)
  const numColumns = calculatedColumns;
  
  // Calculate actual card width based on the number of columns
  const cardWidth = Math.floor((availableWidth - (cardGap * (numColumns - 1))) / numColumns);

  const renderItem = React.useCallback(
    ({ item }: { item: CardsState }) => (
      <Card
        key={item.id}
        item={item}
        increaseQuantity={increaseQuantity}
        decreaseQuantity={decreaseQuantity}
        clearQuantity={clearQuantity}
        setQuantity={setQuantity}
        deleteCard={deleteQuantity}
        isModified={isCardModified ? isCardModified(item) : false}
        existingQuantity={getExistingQuantity ? getExistingQuantity(item) : 0}
        cardWidth={cardWidth}
      />
    ),
    [increaseQuantity, decreaseQuantity, clearQuantity, setQuantity, deleteQuantity, isCardModified, getExistingQuantity, cardWidth, numColumns]
  );

  const keyExtractor = React.useCallback((item: CardsState) => `${item.id}-${item.number}-${item.rarity}`, []);

  const renderPlaceholder = React.useCallback(
    ({ index }: { item: CardsState; index: number }) => (
      <Animated.View 
        style={[
          styles.card, 
          styles.placeholderCard, 
          { 
            width: cardWidth,
            opacity: pulseAnim,
          }
        ]}
      >
        <View style={styles.cardImageContainer}>
          <Animated.View style={[styles.placeholderImage, { opacity: pulseAnim }]} />
        </View>
        <View style={styles.cardInfoContainer}>
          <View style={styles.cardInfo}>
            <Animated.View style={[styles.placeholderText, { opacity: pulseAnim }]} />
            <Animated.View style={[styles.placeholderText, styles.placeholderTextShort, { opacity: pulseAnim }]} />
            <Animated.View style={[styles.placeholderText, styles.placeholderTextShort, { opacity: pulseAnim }]} />
            <Animated.View style={[styles.placeholderText, styles.placeholderTextShort, { opacity: pulseAnim }]} />
          </View>
          <View style={styles.cardControls}>
            <View style={styles.placeholderActions}>
              <Animated.View style={[styles.placeholderButton, { opacity: pulseAnim }]} />
              <Animated.View style={[styles.placeholderButton, { opacity: pulseAnim }]} />
              <Animated.View style={[styles.placeholderButton, { opacity: pulseAnim }]} />
              <Animated.View style={[styles.placeholderButton, { opacity: pulseAnim }]} />
              <Animated.View style={[styles.placeholderButton, { opacity: pulseAnim }]} />
            </View>
          </View>
        </View>
      </Animated.View>
    ),
    [cardWidth, pulseAnim]
  );

  // Generate placeholder data if showPlaceholders is true
  const placeholderData = showPlaceholders 
    ? Array.from({ length: numColumns * 3 }, (_, i) => ({ id: `placeholder-${i}` } as CardsState))
    : [];

  const dataToRender = showPlaceholders ? placeholderData : cards;

  return (
    <FlatList
      key={`flatlist-${numColumns}-${showPlaceholders ? 'placeholder' : 'cards'}`}
      data={dataToRender}
      renderItem={showPlaceholders ? renderPlaceholder : renderItem}
      keyExtractor={showPlaceholders ? (_, index) => `placeholder-${index}` : keyExtractor}
      numColumns={numColumns}
      columnWrapperStyle={numColumns > 1 ? styles.row : undefined}
      removeClippedSubviews={true}
      maxToRenderPerBatch={10}
      updateCellsBatchingPeriod={50}
      initialNumToRender={10}
      windowSize={10}
    ></FlatList>
  );
};

export const OwnedCardList = () => {
  const searchedCards = useAppSelector(selectCards);
  const dispatch = useAppDispatch();
  const [triggerGetCardsFromSet] = useLazyGetCardsFromSetQuery(); // For migration

  const [searchSet, setSearchSet] = useState("");
  const [setName, setSetName] = useState("All");
  const [searchCardName, setSearchCardName] = useState("");
  const [isSetSearchFocused, setIsSetSearchFocused] = useState(false);
  const [isCardSearchFocused, setIsCardSearchFocused] = useState(false);
  const [selectedCardType, setSelectedCardType] = useState<string[]>([]);
  const [selectedRarity, setSelectedRarity] = useState<string[]>([]);
  const [isCardTypeDropdownOpen, setIsCardTypeDropdownOpen] = useState(false);
  const [isRarityDropdownOpen, setIsRarityDropdownOpen] = useState(false);
  const cardTypeDropdownRef = useRef<View>(null);
  const rarityDropdownRef = useRef<View>(null);
  const [cardTypeDropdownLayout, setCardTypeDropdownLayout] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const [rarityDropdownLayout, setRarityDropdownLayout] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const [setCodeMap, setSetCodeMap] = useState<Map<string, string>>(new Map());

  const [setList, setSetList] = useState<SetList[]>([]);

  // Load set code map from YGOPRODeck API
  useEffect(() => {
    const loadSetCodeMap = async () => {
      try {
        const SET_CODE_CACHE_KEY = "YGOPRODECK_SET_CODES";
        const CACHE_DURATION = 7 * 24 * 60 * 60 * 1000; // 7 days

        // Check cache first
        const cached = localStorage.getItem(SET_CODE_CACHE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached) as { map: [string, string][]; timestamp: number };
          const now = Date.now();
          if (now - parsed.timestamp < CACHE_DURATION) {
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
          SET_CODE_CACHE_KEY,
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

  // One-time migration to update existing cards with metadata (cardType, setCode)
  useEffect(() => {
    const MIGRATION_KEY = "CARD_METADATA_MIGRATION_COMPLETE";
    
    // Check if migration has already run
    const migrationComplete = localStorage.getItem(MIGRATION_KEY);
    if (migrationComplete === "true") {
      return;
    }

    // Only run if we have cards and set code map is loaded
    if (searchedCards.length === 0 || setCodeMap.size === 0) {
      return;
    }

    const runMigration = async () => {
      try {
        // Get all unique set names from owned cards that are missing metadata
        // Only update cards that are completely missing cardType (not just empty array)
        const cardsNeedingUpdate = searchedCards.filter(card => 
          card.cardType === undefined || (Array.isArray(card.cardType) && card.cardType.length === 0) || !card.setCode
        );
        
        if (cardsNeedingUpdate.length === 0) {
          // All cards already have metadata, mark migration as complete
          localStorage.setItem(MIGRATION_KEY, "true");
          return;
        }

        const uniqueSetNames = Array.from(new Set(cardsNeedingUpdate.map(card => card.setName)));
        
        // Fetch cards for each set and update metadata
        const allCardsWithMetadata: CardsState[] = [];
        
        for (const setName of uniqueSetNames) {
          try {
            // Use RTK Query lazy trigger to fetch cards for this set
            const result = await triggerGetCardsFromSet(setName);
            
            if (result.data && result.data.length > 0) {
              // The data is already transformed by RTK Query, so we can use it directly
              allCardsWithMetadata.push(...result.data);
            }
            
            // Small delay to avoid rate limiting
            await new Promise(resolve => setTimeout(resolve, 500));
          } catch (error) {
            console.error(`Error fetching cards for set ${setName}:`, error);
          }
        }
        
        // Update all matching cards in the collection
        if (allCardsWithMetadata.length > 0) {
          dispatch(updateCardsMetadata(allCardsWithMetadata));
          console.log(`Migration: Updated ${allCardsWithMetadata.length} cards with metadata`);
        } else {
          console.log("Migration: No cards with metadata found to update");
        }
        
        // Mark migration as complete
        localStorage.setItem(MIGRATION_KEY, "true");
        console.log("Card metadata migration completed");
      } catch (error) {
        console.error("Error during card metadata migration:", error);
      }
    };

    // Run migration after a short delay to ensure set code map is loaded
    const timeoutId = setTimeout(() => {
      runMigration();
    }, 2000);

    return () => clearTimeout(timeoutId);
  }, [searchedCards, setCodeMap, dispatch, triggerGetCardsFromSet]);

  useEffect(() => {
    const map = new Map<string, number>();
    let totalQuantity = 0;

    searchedCards.forEach((card) => {
      const prev = map.get(card.setName) || 0;
      map.set(card.setName, prev + card.quantity);
      totalQuantity += card.quantity;
    });

    const sets = Array.from(map.entries()).map(([name, quantity]) => ({
      name,
      quantity,
    }));

    setSetList([{ name: "All", quantity: totalQuantity }, ...sets]);
  }, [searchedCards]);

  // Extract unique card types from ALL cards (for left side filter)
  const allCardTypes = useMemo(() => {
    const cardTypeSet = new Set<string>();
    searchedCards.forEach((card) => {
      if (card.cardType && card.cardType.length > 0) {
        card.cardType.forEach((type) => {
          if (type) {
            cardTypeSet.add(type);
          }
        });
      }
    });
    return Array.from(cardTypeSet).sort();
  }, [searchedCards]);

  // Check if ANY cards have cardType data (for showing the filter)
  const hasAnyCardTypes = useMemo(() => {
    return searchedCards.some((card) => card.cardType && card.cardType.length > 0);
  }, [searchedCards]);

  // Extract unique card types from the filtered cards (for right side filter)
  // Also consider selectedCardType filter when determining available types
  const availableCardTypes = useMemo(() => {
    let cardsToConsider = searchedCards;
    if (setName !== "All" && setName !== "") {
      cardsToConsider = searchedCards.filter(
        (searchedCard) => searchedCard.setName === setName
      );
    }
    if (searchCardName !== "") {
      cardsToConsider = cardsToConsider.filter((card) =>
        card.cardName.toLowerCase().includes(searchCardName.toLowerCase())
      );
    }
    // Also filter by selected rarities if any are selected
    if (selectedRarity.length > 0) {
      cardsToConsider = cardsToConsider.filter((card) => {
        return selectedRarity.some(selected => 
          card.rarity?.toLowerCase() === selected.toLowerCase()
        ) || false;
      });
    }

    const cardTypeSet = new Set<string>();
    cardsToConsider.forEach((card) => {
      if (card.cardType && card.cardType.length > 0) {
        card.cardType.forEach((type) => {
          if (type) {
            cardTypeSet.add(type);
          }
        });
      }
    });
    return Array.from(cardTypeSet).sort();
  }, [searchedCards, setName, searchCardName, selectedRarity]);

  // Extract unique rarities from the filtered cards, filtered by selected card type
  const availableRarities = useMemo(() => {
    let cardsToConsider = searchedCards;
    if (setName !== "All" && setName !== "") {
      cardsToConsider = searchedCards.filter(
        (searchedCard) => searchedCard.setName === setName
      );
    }
    if (searchCardName !== "") {
      cardsToConsider = cardsToConsider.filter((card) =>
        card.cardName.toLowerCase().includes(searchCardName.toLowerCase())
      );
    }

    const raritySet = new Set<string>();
    cardsToConsider.forEach((card) => {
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
        // No card type selected, show all rarities
        if (card.rarity) {
          raritySet.add(card.rarity);
        }
      }
    });
    return Array.from(raritySet).sort();
  }, [searchedCards, setName, searchCardName, selectedCardType]);

  // Filter cards based on all criteria
  const filteredCards = useMemo(() => {
    let filtered = searchedCards;
    
    // Filter by set name
    if (setName !== "All" && setName !== "") {
      filtered = filtered.filter(
        (searchedCard) => searchedCard.setName === setName
      );
    }

    // Filter by card name search
    if (searchCardName !== "") {
      filtered = filtered.filter((card) =>
        card.cardName.toLowerCase().includes(searchCardName.toLowerCase())
      );
    }

    // Filter by card type (multiple selections)
    if (selectedCardType.length > 0) {
      filtered = filtered.filter((card) => {
        return card.cardType?.some(type => 
          selectedCardType.some(selected => 
            type.toLowerCase() === selected.toLowerCase()
          )
        ) || false;
      });
    }

    // Filter by rarity (multiple selections)
    if (selectedRarity.length > 0) {
      filtered = filtered.filter((card) => {
        return selectedRarity.some(selected => 
          card.rarity?.toLowerCase() === selected.toLowerCase()
        ) || false;
      });
    }

    return filtered;
  }, [searchedCards, setName, searchCardName, selectedCardType, selectedRarity]);

  // Reset filters when set name changes
  useEffect(() => {
    setSelectedCardType([]);
    setSelectedRarity([]);
  }, [setName]);

  // Reset rarity when card type changes
  useEffect(() => {
    setSelectedRarity([]);
  }, [selectedCardType]);

  const handleIncreaseQuantity = React.useCallback((card: CardsState) => {
    dispatch(increaseQuantity(card.id));
  }, [dispatch]);

  const handleDecreaseQuantity = React.useCallback((card: CardsState) => {
    dispatch(decreaseQuantity(card.id));
  }, [dispatch]);

  const handleClearQuantity = React.useCallback((card: CardsState) => {
    dispatch(clearQuantity(card.id));
  }, [dispatch]);

  const handleDeleteCard = React.useCallback((card: CardsState) => {
    dispatch(deleteCard(card));
  }, [dispatch]);

  const handleDeleteAllCards = React.useCallback(() => {
    Alert.alert(
      "Delete All Cards",
      "Are you sure you want to delete all cards? This action cannot be undone.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete All",
          style: "destructive",
          onPress: () => {
            dispatch(deleteAllCards());
          },
        },
      ]
    );
  }, [dispatch]);

  const handleExportCSV = React.useCallback(() => {
    if (Platform.OS === "web") {
      const csv = exportToCSV(searchedCards);
      downloadFile(csv, 'yugioh-cards-export.csv', 'text/csv');
    } else {
      Alert.alert("Not Supported", "CSV export is currently only available on web.");
    }
  }, [searchedCards]);

  const handleExportJSON = React.useCallback(() => {
    if (Platform.OS === "web") {
      const json = exportToJSON(searchedCards);
      downloadFile(json, 'yugioh-cards-export.json', 'application/json');
    } else {
      Alert.alert("Not Supported", "JSON export is currently only available on web.");
    }
  }, [searchedCards]);

  return (
    <View style={styles.ownedCardListContainer}>
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle}>Owned Cards</Text>
        <View style={styles.headerButtons}>
          <CSVImport />
          <TouchableOpacity
            style={styles.exportButton}
            onPress={handleExportCSV}
          >
            <MaterialIcons name="file-download" size={18} color="#000" />
            <Text style={styles.exportButtonText}>Export CSV</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.exportButton}
            onPress={handleExportJSON}
          >
            <MaterialIcons name="file-download" size={18} color="#000" />
            <Text style={styles.exportButtonText}>Export JSON</Text>
          </TouchableOpacity>
        </View>
      </View>
      <View style={styles.setListContainer}>
        <TouchableOpacity
          style={styles.deleteAllButton}
          onPress={handleDeleteAllCards}
        >
          <MaterialIcons name="delete-sweep" size={20} color="#fff" />
          <Text style={styles.deleteAllButtonText}>Delete All Cards</Text>
        </TouchableOpacity>
        <TextInput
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
          onFocus={() => setIsSetSearchFocused(true)}
          onBlur={() => setIsSetSearchFocused(false)}
        ></TextInput>
        <FlatList
          data={searchSet.length === 0 ? setList : setList.filter(set => 
            set.name === "All" || set.name.toLowerCase().includes(searchSet.toLowerCase())
          )}
          renderItem={({ item }) => {
            return (
              <TouchableOpacity
                onPress={() => setSetName(item.name)}
                style={[
                  styles.setItem,
                  item.name === setName && styles.setItemSelected,
                ]}
              >
                <View style={styles.setItemContent}>
                  <Text
                    style={[
                      styles.setItemText,
                      item.name === setName && styles.setItemTextSelected,
                    ]}
                  >
                    {item.name}
                  </Text>
                  <View style={styles.setItemMetadata}>
                    {setCodeMap.get(item.name) && (
                      <Text
                        style={[
                          styles.setCodeText,
                          item.name === setName && styles.setCodeTextSelected,
                        ]}
                      >
                        {setCodeMap.get(item.name)}
                      </Text>
                    )}
                    <Text
                      style={[
                        styles.setCountText,
                        item.name === setName && styles.setCountTextSelected,
                      ]}
                    >
                      {item.quantity} cards
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
          style={styles.setList}
        ></FlatList>
      </View>
      <View style={styles.contentContainer}>
        <View style={styles.cardContainer}>
        <TextInput
          style={[
            styles.searchText,
            isCardSearchFocused && styles.searchTextFocused,
            Platform.OS === "web" && ({
              outline: "none",
            } as any),
            Platform.OS === "web" && isCardSearchFocused && ({
              outline: "1px solid #fff",
              outlineOffset: "-1px",
            } as any),
          ]}
          placeholder="Search for a card"
          placeholderTextColor="#888"
          onChangeText={(newText) => setSearchCardName(newText)}
          defaultValue={searchCardName}
          onFocus={() => setIsCardSearchFocused(true)}
          onBlur={() => setIsCardSearchFocused(false)}
        ></TextInput>
        {(hasAnyCardTypes || availableRarities.length > 0) && (
          <View style={styles.filterRowContainer}>
            {hasAnyCardTypes && (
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
          </View>
        )}
        {filteredCards.length > 0 && (
          <CardList
            cards={filteredCards}
            increaseQuantity={handleIncreaseQuantity}
            decreaseQuantity={handleDecreaseQuantity}
            clearQuantity={handleClearQuantity}
            deleteQuantity={handleDeleteCard}
          ></CardList>
        )}
        </View>
      </View>
      {/* Card Type Dropdown */}
      {isCardTypeDropdownOpen && hasAnyCardTypes && cardTypeDropdownLayout.width > 0 && (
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
                maxHeight: 200,
              },
            ]}
            pointerEvents="auto"
          >
            <FlatList
              data={[
                { value: "__CLEAR_ALL__", label: "Clear All", isClearAll: true },
                ...(availableCardTypes.length > 0 ? availableCardTypes : allCardTypes).map(type => ({ value: type, label: type, isClearAll: false }))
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
                maxHeight: 200,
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
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#25292e",
    flexDirection: "row",
  },
  ownedCardListContainer: {
    flex: 1,
    backgroundColor: "#25292e",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#464C55",
    gap: 12,
  },
  headerTitle: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "600",
  },
  headerButtons: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  exportButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#ffd33d",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    ...Platform.select({
      web: {
        cursor: "pointer",
        transition: "all 0.2s ease",
      },
    }),
  },
  exportButtonText: {
    color: "#000",
    fontSize: 13,
    fontWeight: "600",
  },
  contentContainer: {
    flex: 1,
    flexDirection: "row",
    gap: 15,
  },
  setListContainer: {
    width: "13%",
    flexShrink: 0,
  },
  setList: {
    flex: 1,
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
  },
  text: {
    color: "#fff",
    paddingBottom: 4,
  },
  title: {
    fontWeight: "bold",
    fontSize: 18,
    marginBottom: 4,
    color: "#fff",
  },
  setName: {
    fontSize: 14,
    color: "#ccc",
    marginBottom: 6,
  },
  cardDetails: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 8,
  },
  rarity: {
    fontSize: 13,
    color: "#ffd33d",
    fontWeight: "500",
  },
  number: {
    fontSize: 13,
    color: "#888",
  },
  price: {
    fontWeight: "600",
    fontSize: 15,
    color: "#4CAF50",
    marginTop: 4,
  },
  existingQuantityContainer: {
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.1)",
  },
  existingQuantity: {
    color: "#90EE90",
    fontStyle: "italic",
    fontSize: 13,
    fontWeight: "500",
  },
  card: {
    backgroundColor: "#1a1a1a",
    paddingLeft: 12,
    paddingRight: 0,
    position: "relative",
    minHeight: 250,
    flexDirection: "row",
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#464C55",
    marginBottom: 12,
    ...Platform.select({
      web: {
        boxShadow: "0 2px 8px rgba(0, 0, 0, 0.3)",
        transition: "all 0.2s ease",
      },
      default: {
        elevation: 3,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
      },
    }),
  },
  cardModified: {
    backgroundColor: "#2a3d2a",
    borderColor: "#4a7c4a",
    borderRadius: 12,
    ...Platform.select({
      web: {
        boxShadow: "0 4px 12px rgba(76, 175, 80, 0.3)",
      },
      default: {
        elevation: 5,
        shadowColor: "#4CAF50",
        shadowOpacity: 0.3,
      },
    }),
  },
  cardImageContainer: {
    flexBasis: 170,
    overflow: "hidden",
    backgroundColor: "transparent",
    marginRight: 12,
    paddingTop: 12,
    paddingBottom: 12,
    position: "relative",
  },
  cardImage: {
    width: "100%",
    height: "100%",
  },
  cardImageLoading: {
    opacity: 0,
  },
  cardImagePlaceholder: {
    position: "absolute",
    width: "100%",
    backgroundColor: "#2a2a2a",
    borderRadius: 4,
    top: 12,
    left: 0,
    bottom: 12,
    zIndex: 1,
  },
  cardImagePlaceholderError: {
    position: "absolute",
    width: "100%",
    backgroundColor: "#2a2a2a",
    borderRadius: 4,
    top: 12,
    left: 0,
    bottom: 12,
    zIndex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  cardImagePlaceholderText: {
    color: "#888",
    fontSize: 12,
    fontWeight: "500",
    textAlign: "center",
  },
  cardInfoContainer: {
    flex: 1,
    paddingLeft: 12,
    paddingRight: 12,
    paddingTop: 12,
    paddingBottom: 12,
    flexDirection: "column",
    justifyContent: "space-between",
  },
  cardInfo: {
    flexShrink: 1,
    marginBottom: 12,
  },
  cardControls: {
    marginTop: "auto",
    width: "100%",
    flexShrink: 0,
  },
  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 1,
    gap: 4,
  },
  quantityInputContainer: {
    justifyContent: "center",
    alignItems: "center",
    width: 50,
    paddingHorizontal: 4,
  },
  quantityInput: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
    textAlignVertical: "center",
    width: 45,
    minWidth: 45,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.4)",
    borderRadius: 6,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
  },
  button: {
    backgroundColor: "#444",
    borderRadius: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  buttonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "bold",
  },
  row: {
    justifyContent: "space-evenly", // evenly distribute cards
    marginBottom: 10,
  },
  placeholderCard: {
    opacity: 0.5,
  },
  placeholderImage: {
    width: "100%",
    height: "100%",
    backgroundColor: "#2a2a2a",
    borderRadius: 8,
  },
  placeholderText: {
    height: 16,
    backgroundColor: "#2a2a2a",
    borderRadius: 4,
    marginBottom: 8,
    width: "100%",
  },
  placeholderTextShort: {
    width: "60%",
  },
  placeholderActions: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 4,
  },
  placeholderButton: {
    width: 40,
    height: 40,
    backgroundColor: "#2a2a2a",
    borderRadius: 4,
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
  dropdownOverlay: {
    zIndex: 10000,
    ...Platform.select({
      web: {
        position: "fixed",
      },
      default: {},
    }),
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
  leftSideFilterContainer: {
    marginTop: 15,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: "#464C55",
  },
  leftSideFilterLabel: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 8,
    textAlign: "center",
  },
  leftSideFilterList: {
    maxHeight: 200,
  },
  leftSideFilterItem: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    marginBottom: 4,
    backgroundColor: "#1a1a1a",
    borderWidth: 1,
    borderColor: "#464C55",
  },
  leftSideFilterItemSelected: {
    backgroundColor: "#ffd33d",
    borderColor: "#ffd33d",
  },
  leftSideFilterItemText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "500",
    textAlign: "center",
  },
  leftSideFilterItemTextSelected: {
    color: "#000",
    fontWeight: "600",
  },
  deleteAllButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#dc3545",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    marginBottom: 10,
    ...Platform.select({
      web: {
        cursor: "pointer",
        transition: "all 0.2s ease",
      },
    }),
  },
  deleteAllButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },
});
