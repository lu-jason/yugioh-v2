import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Alert,
} from "react-native";
import { useAppDispatch } from "@/app/hooks";
import { addCards, CardsState } from "@/features/cards/cardSlice";
import { parseCSV, generateCardId, CSVRow } from "@/utils/csvParser";
import { searchCardByName } from "@/utils/cardSearch";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";

interface CSVImportProps {
  onImportComplete?: (importedCount: number) => void;
}

export const CSVImport: React.FC<CSVImportProps> = ({ onImportComplete }) => {
  const dispatch = useAppDispatch();
  const [isImporting, setIsImporting] = useState(false);

  const handleFileSelect = async () => {
    if (Platform.OS === "web") {
      // Create a file input element
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".csv";
      input.onchange = async (e: Event) => {
        const target = e.target as HTMLInputElement;
        const file = target.files?.[0];
        if (file) {
          await processFile(file);
        }
      };
      input.click();
    } else {
      // For mobile, you would use expo-document-picker here
      Alert.alert("Not Supported", "CSV import is currently only available on web. Please use the web version.");
    }
  };

  const processFile = async (file: File) => {
    setIsImporting(true);
    try {
      const text = await file.text();
      const csvRows = parseCSV(text);

      if (csvRows.length === 0) {
        Alert.alert("Error", "No valid cards found in CSV file.");
        setIsImporting(false);
        return;
      }

      // Convert CSV rows to CardsState - search for each card first
      const cards: CardsState[] = [];
      let searchedCount = 0;
      let foundCount = 0;
      let notFoundCount = 0;

      for (const row of csvRows) {
        // Parse quantity
        const quantity = parseInt(row.Qty) || 1;
        
        // Parse price (remove $ and commas)
        const priceStr = row.Price.replace(/[$,]/g, '').trim();
        const csvPrice = parseFloat(priceStr) || 0;

        // Parse card type (can be comma-separated or single value)
        const csvCardType = row["Card Type"]
          ? row["Card Type"].split(',').map(t => t.trim()).filter(t => t !== '')
          : [];

        // Search for the card in the API
        searchedCount++;
        const apiCard = await searchCardByName(
          row.Name,
          row.Set || undefined,
          row.Rarity || undefined
        );

        if (apiCard) {
          // Use API card data, but override quantity and price from CSV
          foundCount++;
          cards.push({
            ...apiCard,
            quantity,
            price: csvPrice > 0 ? csvPrice : apiCard.price, // Use CSV price if provided, otherwise API price
            // Merge card types if CSV has them
            cardType: csvCardType.length > 0 
              ? [...(apiCard.cardType || []), ...csvCardType].filter((v, i, a) => a.indexOf(v) === i) // Remove duplicates
              : apiCard.cardType,
          });
        } else {
          // Card not found in API, use CSV data with generated ID
          // Group all unfound cards into a single set
          notFoundCount++;
          const id = generateCardId(row.Name, row.Set, row.Rarity);
          cards.push({
            id,
            cardName: row.Name,
            rarity: row.Rarity || '-',
            setName: 'Unfound cards', // Group all unfound cards into this set
            quantity,
            price: csvPrice,
            cardType: csvCardType.length > 0 ? csvCardType : undefined,
            number: '', // CSV doesn't have card number
          } as CardsState);
        }

        // Small delay to avoid rate limiting
        if (searchedCount < csvRows.length) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }

      // Add cards to store
      dispatch(addCards(cards));

      const importedCount = cards.length;
      const message = `Successfully imported ${importedCount} card${importedCount !== 1 ? 's' : ''} from CSV.\n\n` +
        `Found in API: ${foundCount}\n` +
        `Not found (using CSV data): ${notFoundCount}`;
      
      Alert.alert("Import Complete", message, [{ text: "OK" }]);

      if (onImportComplete) {
        onImportComplete(importedCount);
      }
    } catch (error) {
      console.error("Error importing CSV:", error);
      Alert.alert("Error", `Failed to import CSV: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <TouchableOpacity
      style={[styles.importButton, isImporting && styles.importButtonDisabled]}
      onPress={handleFileSelect}
      disabled={isImporting}
    >
      <MaterialIcons name="upload-file" size={18} color="#000" />
      <Text style={styles.importButtonText}>
        {isImporting ? "Importing..." : "Import CSV"}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  importButton: {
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
  importButtonDisabled: {
    opacity: 0.6,
    ...Platform.select({
      web: {
        cursor: "not-allowed",
      },
    }),
  },
  importButtonText: {
    color: "#000",
    fontSize: 13,
    fontWeight: "600",
  },
});

