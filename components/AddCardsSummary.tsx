import { Modal, View, Text, Pressable, StyleSheet, ScrollView } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useRouter } from "expo-router";
import { CardsState } from "@/features/cards/cardSlice";

type Props = {
  isVisible: boolean;
  onClose: () => void;
  addedCards: CardsState[];
  totalCards: number;
};

export default function AddCardsSummary({
  isVisible,
  onClose,
  addedCards,
  totalCards,
}: Props) {
  const router = useRouter();

  const handleGoToHome = () => {
    onClose();
    router.push("/(tabs)/");
  };

  return (
    <Modal animationType="fade" transparent={true} visible={isVisible}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>Cards Added Successfully</Text>
            <Pressable onPress={onClose} style={styles.closeButton}>
              <MaterialIcons name="close" color="#fff" size={24} />
            </Pressable>
          </View>
          <View style={styles.contentContainer}>
            <Text style={styles.summaryText}>
              Added {totalCards} card{totalCards !== 1 ? "s" : ""} to your collection
            </Text>
            <ScrollView style={styles.scrollView}>
              {addedCards.map((card, index) => (
                <View key={`${card.id}-${card.number}-${card.rarity}-${index}`} style={styles.cardItem}>
                  <Text style={styles.cardName}>{card.cardName}</Text>
                  <View style={styles.cardDetails}>
                    <Text style={styles.cardDetail}>
                      {card.setName} • {card.rarity} • #{card.number}
                    </Text>
                    <Text style={styles.quantity}>Qty: {card.quantity}</Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
          <View style={styles.buttonContainer}>
            <Pressable style={styles.homeButton} onPress={handleGoToHome}>
              <MaterialIcons name="home" color="#fff" size={20} />
              <Text style={styles.homeButtonText}>Go to Home</Text>
            </Pressable>
            <Pressable style={styles.okButton} onPress={onClose}>
              <Text style={styles.okButtonText}>OK</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    backgroundColor: "#25292e",
    borderRadius: 18,
    width: "90%",
    maxWidth: 500,
    maxHeight: "80%",
    overflow: "hidden",
  },
  titleContainer: {
    backgroundColor: "#464C55",
    paddingHorizontal: 20,
    paddingVertical: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  title: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
  },
  closeButton: {
    padding: 4,
  },
  contentContainer: {
    padding: 20,
    flex: 1,
  },
  summaryText: {
    color: "#fff",
    fontSize: 16,
    marginBottom: 15,
    textAlign: "center",
  },
  scrollView: {
    maxHeight: 300,
  },
  cardItem: {
    backgroundColor: "#1a1a1a",
    padding: 12,
    borderRadius: 8,
    marginBottom: 10,
  },
  cardName: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 6,
  },
  cardDetails: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardDetail: {
    color: "#ccc",
    fontSize: 14,
    flex: 1,
  },
  quantity: {
    color: "#90EE90",
    fontSize: 14,
    fontWeight: "bold",
    marginLeft: 10,
  },
  buttonContainer: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: "#464C55",
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  homeButton: {
    backgroundColor: "#ffd33d",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  homeButtonText: {
    color: "#000",
    fontSize: 16,
    fontWeight: "bold",
  },
  okButton: {
    backgroundColor: "#666",
    paddingVertical: 12,
    paddingHorizontal: 30,
    borderRadius: 8,
    flex: 1,
  },
  okButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    textAlign: "center",
  },
});

