import { TouchableOpacity, StyleSheet, Text } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import Tooltip from "./Tooltip";

type Props = {
  icon: keyof typeof MaterialIcons.glyphMap;
  onPress: () => void;
  tooltip?: string;
};

export default function IconButton({ icon, onPress, tooltip }: Props) {
  const button = (
    <TouchableOpacity style={styles.iconButton} onPress={onPress}>
      <MaterialIcons name={icon} size={24} color="#fff" />
    </TouchableOpacity>
  );

  if (tooltip) {
    return <Tooltip text={tooltip}>{button}</Tooltip>;
  }

  return button;
}

const styles = StyleSheet.create({
  iconButton: {
    justifyContent: "center",
    alignItems: "center",
  },
  iconButtonLabel: {
    color: "#fff",
    marginTop: 12,
  },
});
