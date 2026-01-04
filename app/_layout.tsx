import { Stack } from "expo-router";
import { Provider } from "react-redux";
import { store } from "./store";
import { LogBox, Platform } from "react-native";
import { useEffect } from "react";

// Suppress the pointerEvents deprecation warning from dependencies
LogBox.ignoreLogs([
  "props.pointerEvents is deprecated. Use style.pointerEvents",
]);

export default function RootLayout() {
  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      // Set page title
      document.title = "Yu-Gi-Oh! Card Tracker";
      
      // Inject custom scrollbar styles
      const style = document.createElement("style");
      style.textContent = `
        /* Custom scrollbar styling */
        *::-webkit-scrollbar {
          width: 10px;
          height: 10px;
        }
        *::-webkit-scrollbar-track {
          background: #25292e;
          border-radius: 5px;
        }
        *::-webkit-scrollbar-thumb {
          background: #666;
          border-radius: 5px;
        }
        *::-webkit-scrollbar-thumb:hover {
          background: #888;
        }
        /* Firefox scrollbar */
        * {
          scrollbar-width: thin;
          scrollbar-color: #666 #25292e;
        }
      `;
      document.head.appendChild(style);
      return () => {
        document.head.removeChild(style);
      };
    }
  }, []);

  return (
    <Provider store={store}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="+not-found" />
      </Stack>
    </Provider>
  );
}
