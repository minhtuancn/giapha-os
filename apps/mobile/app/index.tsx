import { View, Text, StyleSheet } from 'react-native';
import { Link } from 'expo-router';

export default function Index() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome to Gia Tộc Số Mobile</Text>
      <Link href="/(auth)/login" style={styles.link}>Go to Login</Link>
      <Link href="/(tabs)" style={styles.link}>Go to Tabs</Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  link: {
    marginTop: 10,
    fontSize: 18,
    color: 'blue',
  },
});
