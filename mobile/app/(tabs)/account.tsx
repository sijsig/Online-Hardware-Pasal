import { Pressable, Text, View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { AppButton, Card, Notice, PageHeader, Screen } from '@/src/components/ui';
import { useAuth } from '@/src/auth/auth-provider';
import { colors, radius, spacing } from '@/src/theme';

const tools = [
  { title: 'Saved products', detail: 'Your wishlist', path: '/(tabs)/wishlist', icon: '♡' },
  { title: 'Messages', detail: 'Chat with marketplace support', path: '/(tabs)/chat', icon: '◌' },
  { title: 'Loyalty rewards', detail: 'Points, tiers and rewards', path: '/(tabs)/loyalty', icon: '✳' },
] as const;

export default function AccountScreen() {
  const { session, profile, signOut } = useAuth();
  return <Screen>
    <PageHeader eyebrow="Your marketplace" title="More" subtitle="Account details, saved products and marketplace tools." />
    {session ? <>
      <Card style={styles.profileCard}>
        <View style={styles.avatar}><Text style={styles.avatarText}>{(profile?.full_name || session.user.email || 'H').slice(0, 1).toUpperCase()}</Text></View>
        <View style={styles.profileCopy}>
          <Text style={styles.name}>{profile?.full_name || session.user.email}</Text>
          <Text style={styles.email}>{session.user.email}</Text>
          <Text style={styles.role}>{profile?.role?.replaceAll('_', ' ') ?? 'Loading role'}</Text>
        </View>
      </Card>
      <Text style={styles.groupTitle}>Your tools</Text>
      <View style={styles.toolList}>
        {tools.map((tool) => <Pressable key={tool.path} accessibilityRole="button" onPress={() => router.push(tool.path)} style={({ pressed }) => [styles.toolRow, pressed && styles.rowPressed]}>
          <View style={styles.toolIcon}><Text style={styles.toolGlyph}>{tool.icon}</Text></View>
          <View style={styles.toolCopy}><Text style={styles.toolTitle}>{tool.title}</Text><Text style={styles.toolDetail}>{tool.detail}</Text></View>
          <Text style={styles.arrow}>›</Text>
        </Pressable>)}
      </View>
      <Text style={styles.groupTitle}>Marketplace workspaces</Text>
      {profile?.role === 'vendor_owner' || profile?.role === 'vendor_staff' ? <AppButton title="Open shop dashboard" onPress={() => router.push('/vendor')} /> : null}
      {profile?.role === 'customer' ? <AppButton title="Apply to sell as a shop" variant="quiet" onPress={() => router.push('/vendor-apply')} /> : null}
      {profile?.role === 'rider' ? <AppButton title="Open rider dashboard" onPress={() => router.push('/rider')} /> : null}
      {profile?.role === 'admin' ? <AppButton title="Open admin review queue" onPress={() => router.push('/admin')} /> : null}
      <Card style={styles.privacyCard}><Text style={styles.privacyTitle}>Delivery & privacy</Text><Text style={styles.privacyCopy}>We use your location to find nearby shops and calculate delivery distance. You can manage location access in your phone settings.</Text></Card>
      <AppButton title="Sign out" variant="quiet" onPress={() => void signOut()} />
    </> : <>
      <Notice>Sign in to place orders, save products and keep delivery updates together.</Notice>
      <AppButton title="Sign in or create account" onPress={() => router.push('/login')} />
      <Text style={styles.groupTitle}>Explore marketplace tools</Text>
      <View style={styles.toolList}>
        {tools.map((tool) => <Pressable key={tool.path} accessibilityRole="button" onPress={() => router.push(tool.path)} style={({ pressed }) => [styles.toolRow, pressed && styles.rowPressed]}>
          <View style={styles.toolIcon}><Text style={styles.toolGlyph}>{tool.icon}</Text></View>
          <View style={styles.toolCopy}><Text style={styles.toolTitle}>{tool.title}</Text><Text style={styles.toolDetail}>{tool.detail}</Text></View>
          <Text style={styles.arrow}>›</Text>
        </Pressable>)}
      </View>
    </>}
  </Screen>;
}

const styles = StyleSheet.create({
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.lg },
  avatar: { width: 56, height: 56, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.greenSoft },
  avatarText: { color: colors.green, fontSize: 22, fontWeight: '800' },
  profileCopy: { flex: 1, gap: 3 },
  name: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  email: { color: colors.muted, fontSize: 12 },
  role: { color: colors.green, fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  groupTitle: { marginTop: spacing.sm, color: colors.ink, fontSize: 15, fontWeight: '800' },
  toolList: { overflow: 'hidden', borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, backgroundColor: colors.white },
  toolRow: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.line },
  rowPressed: { backgroundColor: colors.greenSoft },
  toolIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: colors.greenSoft },
  toolGlyph: { color: colors.green, fontSize: 20, fontWeight: '700' },
  toolCopy: { flex: 1, gap: 3 },
  toolTitle: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  toolDetail: { color: colors.muted, fontSize: 11 },
  arrow: { color: colors.muted, fontSize: 25 },
  privacyCard: { marginTop: spacing.sm, backgroundColor: '#f8faf7' },
  privacyTitle: { color: colors.ink, fontWeight: '800' },
  privacyCopy: { color: colors.muted, fontSize: 12, lineHeight: 18 },
});
