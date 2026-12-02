import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { Link, router } from 'expo-router';
import { AppButton, Card, Field, Notice, PageHeader, Screen, SectionTitle } from '@/src/components/ui';
import { useAuth } from '@/src/auth/auth-provider';
import { supabase } from '@/src/lib/supabase';
import { colors } from '@/src/theme';

const CSV_TEMPLATE = `product_name,category,price,stock_quantity,unit,brand,model,vendor_sku
"Demo Drill Machine","tools",5500,10,each,"Demo Brand","DM-500","DRILL-500"
"Demo Hammer","hand-tools",850,20,each,"Demo Brand","H-500","HAMMER-500"`;

interface ParsedProduct {
  product_name: string;
  category: string;
  price: number;
  stock_quantity: number;
  unit: string;
  brand?: string;
  model?: string;
  vendor_sku?: string;
  errors: string[];
}

export default function BulkImportScreen() {
  const { profile } = useAuth();
  const [csvText, setCsvText] = useState(CSV_TEMPLATE);
  const [parsed, setParsed] = useState<ParsedProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  function parseCSV(text: string): ParsedProduct[] {
    const lines = text.trim().split('\n');
    if (lines.length < 2) return [];
    
    const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
    const results: ParsedProduct[] = [];
    
    for (let i = 1; i < lines.length; i++) {
      const values = parseCSVLine(lines[i]);
      if (values.length !== headers.length) {
        results.push({ errors: [`Row ${i}: Column count mismatch`] } as any);
        continue;
      }
      
      const row: any = {};
      headers.forEach((h, idx) => row[h] = values[idx]?.trim().replace(/^"|"$/g, ''));
      
      const errors: string[] = [];
      if (!row.product_name) errors.push('Product name required');
      if (!row.category) errors.push('Category required');
      if (!Number.isFinite(Number(row.price)) || Number(row.price) <= 0) errors.push('Valid price required');
      if (!Number.isFinite(Number(row.stock_quantity)) || Number(row.stock_quantity) < 0) errors.push('Valid stock required');
      if (!row.unit) errors.push('Unit required');
      
      results.push({
        product_name: row.product_name,
        category: row.category,
        price: Number(row.price) || 0,
        stock_quantity: Number(row.stock_quantity) || 0,
        unit: row.unit,
        brand: row.brand,
        model: row.model,
        vendor_sku: row.vendor_sku,
        errors,
      });
    }
    return results;
  }

  function parseCSVLine(line: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"' && (i === 0 || line[i-1] !== '\\')) {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(current);
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current);
    return result;
  }

  function handleTextChange(text: string) {
    setCsvText(text);
    const parsedProducts = parseCSV(text);
    setParsed(parsedProducts);
  }

  async function importProducts() {
    if (!profile?.id) { Alert.alert('Error', 'Vendor profile not found'); return; }
    if (!parsed.length) { Alert.alert('Error', 'No valid products to import'); return; }
    
    const validProducts = parsed.filter(p => p.errors.length === 0);
    if (!validProducts.length) { Alert.alert('Error', 'All products have errors'); return; }
    
    setLoading(true); setError(''); setSuccess('');
    
    try {
      const { data: shop, error: shopError } = await supabase
        .from('vendors')
        .select('id')
        .eq('owner_id', profile.id)
        .maybeSingle();
      if (shopError) throw shopError;
      if (!shop) throw new Error('No vendor account found for this profile');

      const categories = new Set(validProducts.map(p => p.category.toLowerCase()));
      const { data: cats, error: catError } = await supabase
        .from('categories')
        .select('id, slug')
        .in('slug', Array.from(categories));
      if (catError) throw catError;
      const catMap = new Map((cats ?? []).map(c => [c.slug, c.id]));
      const unknownCategories = [...categories].filter((category) => !catMap.has(category));
      if (unknownCategories.length) throw new Error(`Unknown categories: ${unknownCategories.join(', ')}`);

      const { data: submissions, error: submissionError } = await supabase
        .from('vendor_product_submissions')
        .insert(validProducts.map((product) => ({
          vendor_id: shop.id,
          submitted_by: profile.id,
          category_id: catMap.get(product.category.toLowerCase())!,
          product_name: product.product_name,
          brand: product.brand || null,
          model: product.model || null,
          unit: product.unit,
          price: product.price,
          stock_quantity: product.stock_quantity,
          vendor_sku: product.vendor_sku || null,
          status: 'pending',
        })))
        .select('id');
      if (submissionError) throw submissionError;
      
      setSuccess(`${submissions?.length ?? 0} product listing requests submitted for review.`);
      setCsvText(CSV_TEMPLATE);
      setParsed([]);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return <Screen>
    <PageHeader eyebrow="Vendor tools" title="Bulk Import Products" subtitle="Upload CSV to add multiple products at once" />
    {error ? <Notice tone="error">{error}</Notice> : null}
    {success ? <Notice tone="success">{success}</Notice> : null}

    <SectionTitle title="CSV Template" />
    <Card style={{ padding: 12 }}>
      <Text style={{ fontSize: 11, color: colors.muted, fontFamily: 'monospace' }}>
        product_name,category,price,stock_quantity,unit,brand,model,vendor_sku
        "Demo Drill Machine","tools",5500,10,each,"Demo Brand","DM-500","DRILL-500"
        "Demo Hammer","hand-tools",850,20,each,"Demo Brand","H-500","HAMMER-500"
      </Text>
    </Card>
    <AppButton title="Download template" variant="quiet" onPress={() => Alert.alert('Copy the template above', 'Paste into Excel/Sheets, fill data, export as CSV')} />

    <SectionTitle title="Paste CSV data" />
    <Field
      label="CSV content"
      value={csvText}
      onChangeText={handleTextChange}
      multiline
      numberOfLines={15}
      placeholder={CSV_TEMPLATE}
      style={{ fontFamily: 'monospace', fontSize: 11 }}
    />

    <SectionTitle title="Preview" />
    <ScrollView contentContainerStyle={{ gap: 8 }}>
      {parsed.map((p, i) => (
        <Card key={i} style={{ padding: 12, backgroundColor: p.errors.length ? colors.redSoft : colors.white, borderColor: p.errors.length ? colors.red : colors.line }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontWeight: '800', color: colors.ink }}>{p.product_name || `Row ${i+1}`}</Text>
            <Text style={{ fontSize: 11, color: p.errors.length ? colors.red : colors.green, fontWeight: '800' }}>
              {p.errors.length ? 'Has errors' : 'Ready'}
            </Text>
          </View>
          <Text style={{ color: colors.muted, fontSize: 11 }}>{p.category} · Rs. {p.price} · {p.stock_quantity} {p.unit}</Text>
          {p.errors.length && (
            <Text style={{ color: colors.red, fontSize: 10, marginTop: 4 }}>
              {p.errors.join(', ')}
            </Text>
          )}
        </Card>
      ))}
    </ScrollView>

    <View style={{ flexDirection: 'row', gap: 8 }}>
      <AppButton title={loading ? 'Importing...' : `Import ${parsed.filter(p => !p.errors.length).length} products`} loading={loading} onPress={importProducts} disabled={loading || !parsed.filter(p => !p.errors.length).length} />
      <AppButton title="Clear" variant="quiet" onPress={() => { setCsvText(CSV_TEMPLATE); setParsed([]); }} />
    </View>
  </Screen>;
}

function handleTextChange(text: string) {
  // This is defined inside the component
}
