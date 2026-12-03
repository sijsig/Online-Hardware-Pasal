import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { AppButton, Field, Notice, PageHeader, Screen, SectionTitle } from '@/src/components/ui';
import { ProductCard } from '@/src/components/product-card';
import { getCategories, getFriendlyError, requestLocation, searchProducts, getSearchSuggestions, type Coordinates, type NearbyProduct, type Category, type SearchFilters } from '@/src/marketplace';
import { colors } from '@/src/theme';

export default function SearchScreen() {
  const params = useLocalSearchParams<{ category?: string }>();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<Array<{product_id: string; product_name: string; brand?: string; model?: string; category_slug?: string}>>([]);
  const [category, setCategory] = useState<string | null>(params.category ?? null);
  const [point, setPoint] = useState<Coordinates | null>(null);
  const [results, setResults] = useState<NearbyProduct[]>([]);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<SearchFilters>({
    in_stock_only: true,
    radius_meters: 10000,
    limit: 40,
  });
  const [categories, setCategories] = useState<Category[]>([]);
  const selectedCategory = categories.find((item) => item.slug === category);

  useEffect(() => { setCategory(params.category ?? null); }, [params.category]);
  useEffect(() => { getCategories().then(setCategories).catch(console.error); }, []);

  const visibleResults = useMemo(() => 
    category ? results.filter((item) => item.category_slug === category) : results, 
    [results, category]
  );

  // Debounced suggestions
  useEffect(() => {
    if (!query || query.length < 2) { setSuggestions([]); return; }
    const timer = setTimeout(async () => {
      try { setSuggestions(await getSearchSuggestions(query, 5)); } catch {}
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  async function locate() {
    setLoadingLocation(true); setError('');
    try { const next = await requestLocation(); setPoint(next); await runSearch(next); }
    catch (e) { setError(getFriendlyError(e)); }
    finally { setLoadingLocation(false); }
  }

  async function runSearch(location = point) {
    if (!location) { setError('Share your location to find nearby shops.'); return; }
    setLoadingSearch(true); setError(''); setSearched(true); setSuggestions([]);
    try { setResults(await searchProducts(query, location, { ...filters, category_id: selectedCategory?.id })); }
    catch (e) { setError(getFriendlyError(e)); }
    finally { setLoadingSearch(false); }
  }

  function updateFilter<K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) {
    setFilters(prev => ({ ...prev, [key]: value }));
  }

  return <Screen>
    <PageHeader eyebrow="Local product search" title="Find it nearby" subtitle="See live offers from shops in your delivery area." />
    
    <Field 
      label="What do you need?" 
      value={query} 
      onChangeText={setQuery} 
      placeholder="Try drill, screws, tap..." 
      returnKeyType="search" 
      onSubmitEditing={() => void runSearch()} 
    />
    
    {suggestions.length > 0 && (
      <View style={{ gap: 4, marginBottom: 8 }}>
        {suggestions.map((s) => (
          <Pressable key={s.product_id} onPress={() => { setQuery(s.product_name); setSuggestions([]); runSearch(); }}>
            <Text style={{ color: colors.ink, paddingVertical: 6 }}>{s.product_name}{s.brand ? ` · ${s.brand}` : ''}{s.model ? ` · ${s.model}` : ''}</Text>
          </Pressable>
        ))}
      </View>
    )}

    {category ? <Pressable onPress={() => setCategory(null)}><Text style={{ color: colors.green, fontWeight: '800' }}>Category filter active · Clear filter ×</Text></Pressable> : null}

    <Pressable onPress={() => setShowFilters(!showFilters)}>
      <Text style={{ color: colors.green, fontWeight: '800', marginVertical: 8 }}>
        {showFilters ? 'Hide filters' : 'Filters'} 
        {(filters.min_price || filters.max_price || filters.in_stock_only === false) ? ' ✓' : ''}
      </Text>
    </Pressable>

    {showFilters && (
      <View style={{ gap: 12, padding: 12, backgroundColor: '#fafafa', borderRadius: 12, marginBottom: 8 }}>
        <SectionTitle title="Price Range" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Field 
            label="Min (NPR)" 
            value={String(filters.min_price ?? '')} 
            onChangeText={(v) => updateFilter('min_price', v ? Number(v) : undefined)} 
            placeholder="0" 
            keyboardType="numeric" 
            style={{ flex: 1 }}
          />
          <Field 
            label="Max (NPR)" 
            value={String(filters.max_price ?? '')} 
            onChangeText={(v) => updateFilter('max_price', v ? Number(v) : undefined)} 
            placeholder="Any" 
            keyboardType="numeric" 
            style={{ flex: 1 }}
          />
        </View>
        
        <SectionTitle title="Availability" />
        <Pressable onPress={() => updateFilter('in_stock_only', !filters.in_stock_only)}>
          <Text style={{ color: filters.in_stock_only ? colors.green : colors.muted, fontWeight: '800' }}>
            {filters.in_stock_only ? '✓ ' : '○ '}In stock only
          </Text>
        </Pressable>

        <SectionTitle title="Search Radius" />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ width: 60, color: colors.muted }}>{Math.round((filters.radius_meters ?? 10000) / 1000)} km</Text>
          <Pressable onPress={() => updateFilter('radius_meters', 2000)} style={{ flex: 1, padding: 4, backgroundColor: filters.radius_meters === 2000 ? colors.green : '#eee', borderRadius: 8, alignItems: 'center' }}>
            <Text style={{ color: filters.radius_meters === 2000 ? 'white' : colors.ink, fontWeight: '700' }}>2 km</Text>
          </Pressable>
          <Pressable onPress={() => updateFilter('radius_meters', 5000)} style={{ flex: 1, padding: 4, backgroundColor: filters.radius_meters === 5000 ? colors.green : '#eee', borderRadius: 8, alignItems: 'center' }}>
            <Text style={{ color: filters.radius_meters === 5000 ? 'white' : colors.ink, fontWeight: '700' }}>5 km</Text>
          </Pressable>
          <Pressable onPress={() => updateFilter('radius_meters', 10000)} style={{ flex: 1, padding: 4, backgroundColor: filters.radius_meters === 10000 ? colors.green : '#eee', borderRadius: 8, alignItems: 'center' }}>
            <Text style={{ color: filters.radius_meters === 10000 ? 'white' : colors.ink, fontWeight: '700' }}>10 km</Text>
          </Pressable>
          <Pressable onPress={() => updateFilter('radius_meters', 25000)} style={{ flex: 1, padding: 4, backgroundColor: filters.radius_meters === 25000 ? colors.green : '#eee', borderRadius: 8, alignItems: 'center' }}>
            <Text style={{ color: filters.radius_meters === 25000 ? 'white' : colors.ink, fontWeight: '700' }}>25 km</Text>
          </Pressable>
        </View>

        <AppButton title="Clear all filters" variant="quiet" onPress={() => setFilters({ in_stock_only: true, radius_meters: 10000, limit: 40 })} />
      </View>
    )}

    {point ? <Notice tone="success">Using your current location. Results are limited to nearby shops.</Notice> : <Notice>Share your location and we&apos;ll find shops that can deliver to you.</Notice>}
    {error ? <Notice tone="error">{error}</Notice> : null}
    <AppButton title={point ? 'Search nearby shops' : 'Use my location and search'} loading={loadingLocation || loadingSearch} onPress={() => point ? void runSearch() : void locate()} />
    
    {loadingSearch ? <ActivityIndicator color={colors.green} /> : searched ? visibleResults.length ? (
      <View style={{ gap: 11 }}>
        <Text style={{ color: colors.muted, fontSize: 12 }}>
          {visibleResults.length} nearby offers, sorted by relevance, stock, distance, delivery time and price
        </Text>
        {visibleResults.map((item) => <ProductCard key={item.vendor_product_id} product={item} />)}
      </View>
    ) : <Notice>No nearby shop has this product in stock. Try a broader search or expand your search area.</Notice> : null}
  </Screen>;
}
