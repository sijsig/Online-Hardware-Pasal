import { Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';
import { colors } from '@/src/theme';
import { useCart } from '@/src/cart/cart-provider';

export default function TabLayout() {
  const cart = useCart();
  return <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.green, tabBarInactiveTintColor: colors.muted, tabBarStyle: { height: 66, paddingTop: 7, paddingBottom: 7, backgroundColor: colors.white, borderTopColor: colors.line, elevation: 12, shadowColor: '#193823', shadowOpacity: 0.08, shadowRadius: 12 }, tabBarLabelStyle: { fontSize: 10, fontWeight: '700' }, tabBarHideOnKeyboard: true }}>
    <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ({ color }) => <TabIcon color={color} glyph="⌂" /> }} />
    <Tabs.Screen name="search" options={{ title: 'Search', tabBarIcon: ({ color }) => <TabIcon color={color} glyph="⌕" /> }} />
    <Tabs.Screen name="cart" options={{ title: 'Cart', tabBarBadge: cart.count > 0 ? cart.count : undefined, tabBarBadgeStyle: { backgroundColor: colors.green, color: colors.white, fontSize: 9 }, tabBarIcon: ({ color }) => <TabIcon color={color} glyph="▱" /> }} />
    <Tabs.Screen name="orders" options={{ title: 'Orders', tabBarIcon: ({ color }) => <TabIcon color={color} glyph="▤" /> }} />
    <Tabs.Screen name="account" options={{ title: 'More', tabBarIcon: ({ color }) => <TabIcon color={color} glyph="•••" /> }} />
    <Tabs.Screen name="wishlist" options={{ href: null }} />
    <Tabs.Screen name="chat" options={{ href: null }} />
    <Tabs.Screen name="loyalty" options={{ href: null }} />
  </Tabs>;
}

function TabIcon({ color, glyph }: { color: ColorValue; glyph: string }) {
  return <Text accessibilityElementsHidden style={{ fontSize: glyph === '•••' ? 17 : 22, lineHeight: 25, color: String(color), fontWeight: '700' }}>{glyph}</Text>;
}
