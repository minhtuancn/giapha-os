import { View, StyleSheet } from 'react-native';
import TreeView from '../../src/components/tree/TreeView';

export default function TabIndex() {
  return (
    <View style={styles.container}>
      <TreeView />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
});
