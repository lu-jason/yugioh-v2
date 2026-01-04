import React, { useState, useCallback } from "react";
import { View, Text, StyleSheet, Platform } from "react-native";

type TooltipProps = {
  text: string;
  children: React.ReactNode;
};

export default function Tooltip({ text, children }: TooltipProps) {
  const [showTooltip, setShowTooltip] = useState(false);

  const handleMouseEnter = useCallback(() => {
    setShowTooltip(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    setShowTooltip(false);
  }, []);

  if (Platform.OS === "web") {
    // For web, show tooltip on hover
    return (
      <View
        style={styles.container}
        // @ts-ignore - web-only props
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        {children}
        {showTooltip && (
          <View
            style={[
              styles.tooltip,
              Platform.OS === "web" && {
                // @ts-ignore - web-only CSS
                transform: "translateX(-50%)",
                pointerEvents: "none",
              },
            ]}
          >
            <Text
              style={[
                styles.tooltipText,
                Platform.OS === "web" && {
                  // @ts-ignore - web-only CSS
                  whiteSpace: "nowrap",
                },
              ]}
            >
              {text}
            </Text>
          </View>
        )}
      </View>
    );
  }

  // For native, use accessibility label
  return (
    <View
      accessibilityLabel={text}
      accessibilityRole="button"
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "relative",
  },
  tooltip: {
    position: "absolute",
    bottom: "100%",
    left: "50%",
    marginBottom: 5,
    backgroundColor: "#333",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    zIndex: 1000,
    transform: [{ translateX: -50 }],
  },
  tooltipText: {
    color: "#fff",
    fontSize: 12,
  },
});

