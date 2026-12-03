import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, router } from 'expo-router';
import { AppButton, Card, Notice, Screen, SectionTitle } from '@/src/components/ui';
import { getCategories, getFriendlyError, type Category } from '@/src/marketplace';
import { colors, radius, spacing } from '@/src/theme';
import { isSupabaseConfigured } from '@/src/lib/supabase';

const categoryIcons: Record<string, string> = { tools: '⚒', fasteners: '⌘', plumbing: '◉', electrical: 'ϟ', 'paint-supplies': '◒', 'building-materials': '▦', safety: '◇', bathroom: '◍', 'locks-security': '⌑', gardening: '❋' };

export default function HomeScreen() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError('');
    getCategories()
      .then((data) => { if (active) setCategories(data); })
      .catch((cause: unknown) => { if (active) setError(getFriendlyError(cause)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retryKey]);
  const mainCategories = categories.filter((category) => category.parent_id === null).slice(0, 8);
  return <Screen>
    <View style={styles.masthead}>
      <View style={styles.brandMark}><Text style={styles.brandMarkText}>H</Text></View>
      <View style={styles.brandCopy}><Text style={styles.brandName}>hardware<Text style={styles.brandAccent}>pasal</Text></Text><Text style={styles.brandCaption}>Local shops. Delivered to you.</Text></View>
      <Link href="/(tabs)/account" accessibilityLabel="Open more and account" style={styles.profileButton}>◉</Link>
    </View>

    <View style={styles.hero}>
      <View style={styles.heroBadge}><View style={styles.liveDot} /><Text style={styles.heroEyebrow}>YOUR NEIGHBORHOOD MARKETPLACE</Text></View>
      <Text style={styles.heroTitle}>Build something.{"\n"}<Text style={styles.heroAccent}>We’ll bring the rest.</Text></Text>
      <Text style={styles.heroDescription}>Compare real prices and stock from hardware shops near you.</Text>
      <AppButton title="Find hardware nearby  →" variant="secondary" onPress={() => router.push('/(tabs)/search')} />
      <View style={styles.heroFootnote}><Text style={styles.heroFootnoteText}>Nearby offers · Shop-by-shop delivery</Text><Text style={styles.spark}>✳</Text></View>
    </View>

    {!isSupabaseConfigured ? <Notice tone="error">Connect the mobile app to Supabase by creating mobile/.env from mobile/.env.example before browsing live data.</Notice> : null}

    <SectionTitle title="Shop by category" action={<Pressable accessibilityRole="button" onPress={() => router.push('/(tabs)/search')}><Text style={styles.exploreLink}>Explore all  →</Text></Pressable>} />
    {loading ? <ActivityIndicator accessibilityLabel="Loading categories" color={colors.green} /> : error ? <Card style={styles.categoryError}><Text style={styles.supportingText}>{error}</Text><AppButton title="Try again" variant="quiet" onPress={() => setRetryKey((key) => key + 1)} /></Card> : mainCategories.length ? <View style={styles.categoryGrid}>{mainCategories.map((category) => <Pressable accessibilityRole="button" accessibilityLabel={`Browse ${category.name}`} key={category.id} onPress={() => router.push({ pathname: '/(tabs)/search', params: { category: category.slug } })} style={({ pressed }) => [styles.categoryCard, pressed && styles.pressed]}>
      <View style={styles.categoryIcon}><Text style={styles.categoryGlyph}>{categoryIcons[category.slug] ?? '▦'}</Text></View><Text numberOfLines={2} style={styles.categoryName}>{category.name}</Text><Text style={styles.categoryArrow}>↗</Text>
    </Pressable>)}</View> : <Card><Text style={styles.supportingText}>Categories will appear here once the database is seeded.</Text></Card>}

    <SectionTitle title="A better way to shop local" />
    <Card style={styles.benefitCard}><View style={styles.benefitIcon}><Text style={styles.benefitGlyph}>⌕</Text></View><View style={styles.benefitCopy}><Text style={styles.benefitTitle}>Compare before you buy</Text><Text style={styles.supportingText}>Check live prices and stock from independent neighborhood shops.</Text></View></Card>
    <Card style={styles.benefitCard}><View style={[styles.benefitIcon, styles.deliveryIcon]}><Text style={styles.benefitGlyph}>↗</Text></View><View style={styles.benefitCopy}><Text style={styles.benefitTitle}>Know what delivery costs</Text><Text style={styles.supportingText}>See shop distance and delivery estimates before checkout.</Text></View></Card>
  </Screen>;
}

const styles = StyleSheet.create({
  masthead: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  brandMark: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: colors.green },
  brandMarkText: { color: colors.white, fontSize: 22, fontWeight: '900', letterSpacing: -2 },
  brandCopy: { flex: 1, gap: 1 },
  brandName: { color: colors.greenDark, fontSize: 15, fontWeight: '900', letterSpacing: -0.6 },
  brandAccent: { color: '#769334' },
  brandCaption: { color: colors.muted, fontSize: 10 },
  profileButton: { width: 42, height: 42, textAlign: 'center', textAlignVertical: 'center', overflow: 'hidden', borderWidth: 1, borderColor: colors.line, borderRadius: radius.full, color: colors.green, fontSize: 20, lineHeight: 40 },
  hero: { gap: 13, padding: 22, borderRadius: radius.lg, backgroundColor: colors.greenDark },
  heroBadge: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  liveDot: { width: 7, height: 7, borderRadius: radius.full, backgroundColor: colors.lime },
  heroEyebrow: { color: '#d0e0d1', fontSize: 9, fontWeight: '800', letterSpacing: 1.1 },
  heroTitle: { marginTop: 2, color: colors.white, fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -1.1 },
  heroAccent: { color: colors.lime },
  heroDescription: { maxWidth: 330, color: '#d6e3d8', fontSize: 13, lineHeight: 19 },
  heroFootnote: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#ffffff28', paddingTop: 10 },
  heroFootnoteText: { color: '#c5d7c9', fontSize: 10 },
  spark: { color: colors.lime, fontSize: 19 },
  exploreLink: { color: colors.green, fontSize: 12, fontWeight: '700' },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  categoryError: { gap: spacing.sm },
  categoryCard: { position: 'relative', width: '48%', minHeight: 118, flexGrow: 1, justifyContent: 'space-between', padding: 13, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, backgroundColor: colors.white },
  pressed: { backgroundColor: colors.greenSoft, transform: [{ scale: 0.985 }] },
  categoryIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: colors.greenSoft },
  categoryGlyph: { color: colors.green, fontSize: 24, fontWeight: '700' },
  categoryName: { maxWidth: '90%', marginTop: 11, color: colors.ink, fontSize: 12, fontWeight: '800' },
  categoryArrow: { position: 'absolute', right: 13, bottom: 13, color: colors.muted, fontSize: 13 },
  benefitCard: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  benefitIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: colors.greenSoft },
  deliveryIcon: { backgroundColor: '#f1f3e4' },
  benefitGlyph: { color: colors.green, fontSize: 23, fontWeight: '700' },
  benefitCopy: { flex: 1, gap: 4 },
  benefitTitle: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  supportingText: { color: colors.muted, fontSize: 12, lineHeight: 18 },
});
