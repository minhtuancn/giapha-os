import { Tabs } from 'react-native';
// Note: React Native does not have a Tabs component. expo-router has Tabs component.
import { Tabs as ExpoTabs } from 'expo-router';

export default function TabsLayout() {
  return (
    <ExpoTabs>
      <ExpoTabs.Screen name="index" options={{ title: 'Home' }} />
    </ExpoTabs>
  );
}
