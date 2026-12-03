import { useState, useEffect, useCallback } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { AppButton, Card, Field, Notice, PageHeader, Screen, SectionTitle } from '@/src/components/ui';
import { useAuth } from '@/src/auth/auth-provider';
import { getCategories, getFriendlyError, type Category } from '@/src/marketplace';
import { supabase } from '@/src/lib/supabase';
import { colors } from '@/src/theme';

type SetupStep = 'details' | 'delivery' | 'categories' | 'hours' | 'bank' | 'complete';

type ShopData = {
  name: string;
  phone: string;
  email: string;
  address_line: string;
  city: string;
  district: string | null;
  province: string | null;
  description: string;
  delivery_radius_meters: number;
  base_delivery_fee: number;
  estimated_delivery_minutes: number;
  categories: string[];
  opening_hours: Record<string, { open: string; close: string; closed: boolean }>;
  account_name: string;
  bank_account: string;
  bank_name: string;
  bank_branch: string;
  pan_number: string;
  vat_number: string;
};

function normalizeOpeningHours(value: unknown): ShopData['opening_hours'] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).flatMap(([day, entry]) => {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) return [];
    const hours = entry as Record<string, unknown>;
    if (typeof hours.open !== 'string' || typeof hours.close !== 'string' || typeof hours.closed !== 'boolean') return [];
    return [[day, { open: hours.open, close: hours.close, closed: hours.closed }]];
  }));
}

const stepConfig: { key: SetupStep; title: string; subtitle: string; icon: string }[] = [
  { key: 'details', title: 'Shop Details', subtitle: 'Basic information about your shop', icon: '🏪' },
  { key: 'delivery', title: 'Delivery Settings', subtitle: 'Configure delivery area and fees', icon: '🚚' },
  { key: 'categories', title: 'Product Categories', subtitle: 'Select categories you sell', icon: '🔧' },
  { key: 'hours', title: 'Opening Hours', subtitle: 'Set your business hours', icon: '🕐' },
  { key: 'bank', title: 'Bank Details', subtitle: 'For receiving payouts', icon: '🏦' },
  { key: 'complete', title: 'Complete', subtitle: 'Review and submit', icon: '✅' },
];

const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function VendorSetupWizard() {
  const { session, profile, refreshProfile } = useAuth();
  const [currentStep, setCurrentStep] = useState<SetupStep>('details');
  const [stepIndex, setStepIndex] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [shopData, setShopData] = useState<ShopData>({
    name: '', phone: '', email: '', address_line: '', city: '', district: null, province: null,
    description: '', delivery_radius_meters: 5000, base_delivery_fee: 100,
    estimated_delivery_minutes: 60, categories: [], opening_hours: {}, account_name: '', bank_account: '', bank_name: '',
    bank_branch: '', pan_number: '', vat_number: '',
  });

  useEffect(() => { getCategories().then(setCategories).catch(console.error); }, []);

  useFocusEffect(useCallback(() => {
    if (!session) { router.push('/login'); return; }
    if (!profile || profile.role === 'customer') { router.push('/vendor-apply'); return; }
    
    // Load existing shop data
    void loadShopData();
  }, [session, profile]));

  async function loadShopData() {
    if (!session?.user.id) return;
    try {
      const { data: shop, error } = await supabase
        .from('vendors')
        .select('*')
        .eq('owner_id', session.user.id)
        .maybeSingle();
      
      if (error) throw error;
      if (shop) {
        const [{ data: vendorCategories }, { data: payoutAccount }] = await Promise.all([
          supabase.from('vendor_categories').select('category_id').eq('vendor_id', shop.id),
          supabase.from('vendor_payout_accounts')
            .select('account_name, account_number, bank_name, bank_branch, pan_number, vat_number')
            .eq('vendor_id', shop.id)
            .maybeSingle(),
        ]);
        setShopData(prev => ({
          ...prev,
          name: shop.name || '',
          phone: shop.phone || '',
          email: shop.email || '',
          address_line: shop.address_line || '',
          city: shop.city || '',
          district: shop.district || null,
          province: shop.province || null,
          description: shop.description || '',
          delivery_radius_meters: shop.delivery_radius_meters || 5000,
          base_delivery_fee: shop.base_delivery_fee || 100,
          estimated_delivery_minutes: shop.estimated_delivery_minutes || 60,
          categories: (vendorCategories || []).map(item => item.category_id),
          opening_hours: normalizeOpeningHours(shop.opening_hours),
          account_name: payoutAccount?.account_name || '',
          bank_account: payoutAccount?.account_number || '',
          bank_name: payoutAccount?.bank_name || '',
          bank_branch: payoutAccount?.bank_branch || '',
          pan_number: payoutAccount?.pan_number || '',
          vat_number: payoutAccount?.vat_number || '',
        }));
      }
    } catch (e) {
      console.error('Failed to load shop data:', e);
    }
  }

  function updateShopData(updates: Partial<ShopData>) {
    setShopData(prev => ({ ...prev, ...updates }));
  }

  function nextStep() {
    if (stepIndex < stepConfig.length - 1) {
      setStepIndex(stepIndex + 1);
      setCurrentStep(stepConfig[stepIndex + 1].key);
    }
  }

  function prevStep() {
    if (stepIndex > 0) {
      setStepIndex(stepIndex - 1);
      setCurrentStep(stepConfig[stepIndex - 1].key);
    }
  }

  async function saveStep(): Promise<boolean> {
    setSaving(true);
    setError('');
    try {
      if (!session?.user.id) throw new Error('Sign in to save shop details.');
      const { data: vendor, error: vendorError } = await supabase
        .from('vendors')
        .update({
          name: shopData.name,
          phone: shopData.phone,
          email: shopData.email,
          address_line: shopData.address_line,
          city: shopData.city,
          district: shopData.district,
          province: shopData.province,
          description: shopData.description,
          delivery_radius_meters: shopData.delivery_radius_meters,
          base_delivery_fee: shopData.base_delivery_fee,
          estimated_delivery_minutes: shopData.estimated_delivery_minutes,
          opening_hours: shopData.opening_hours,
        })
        .eq('owner_id', session.user.id)
        .select('id')
        .single();
      if (vendorError) throw vendorError;

      const { error: clearCategoriesError } = await supabase
        .from('vendor_categories')
        .delete()
        .eq('vendor_id', vendor.id);
      if (clearCategoriesError) throw clearCategoriesError;
      if (shopData.categories.length > 0) {
        const { error: categoriesError } = await supabase.from('vendor_categories').insert(
          shopData.categories.map(categoryId => ({ vendor_id: vendor.id, category_id: categoryId })),
        );
        if (categoriesError) throw categoriesError;
      }

      if (currentStep === 'bank' || currentStep === 'complete') {
        const { error: payoutError } = await supabase.from('vendor_payout_accounts').upsert({
          vendor_id: vendor.id,
          account_name: shopData.account_name.trim(),
          account_number: shopData.bank_account.trim(),
          bank_name: shopData.bank_name.trim(),
          bank_branch: shopData.bank_branch.trim() || null,
          pan_number: shopData.pan_number.trim(),
          vat_number: shopData.vat_number.trim() || null,
        }, { onConflict: 'vendor_id' });
        if (payoutError) throw payoutError;
      }
      return true;
    } catch (e) {
      setError(getFriendlyError(e));
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function completeSetup() {
    if (await saveStep()) {
      await refreshProfile();
      router.replace('/vendor');
    }
  }

  async function goToNextStep() {
    if (await saveStep()) nextStep();
  }

  // Step validation
  function canProceed(): boolean {
    switch (currentStep) {
      case 'details':
        return !!shopData.name.trim() && !!shopData.phone.trim() && !!shopData.address_line.trim() && !!shopData.city.trim();
      case 'delivery':
        return shopData.delivery_radius_meters > 0 && shopData.base_delivery_fee >= 0;
      case 'categories':
        return shopData.categories.length > 0;
      case 'hours':
        return Object.keys(shopData.opening_hours).length > 0;
      case 'bank':
        return !!shopData.account_name.trim() && !!shopData.bank_account.trim() && !!shopData.bank_name.trim() && !!shopData.pan_number.trim();
      default:
        return true;
    }
  }

  const step = stepConfig[stepIndex];

  return (
    <Screen>
      {/* Progress Indicator */}
      <View style={{ flexDirection: 'row', paddingHorizontal: 16, paddingTop: 8, gap: 4 }}>
        {stepConfig.map((s, i) => (
          <View key={s.key} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            <View style={{
              width: 28, height: 28, borderRadius: 14, borderWidth: 2,
              borderColor: i <= stepIndex ? colors.green : colors.line,
              backgroundColor: i < stepIndex ? colors.green : 'transparent',
              alignItems: 'center', justifyContent: 'center',
            }}>
              {i < stepIndex ? <Text style={{ color: 'white', fontSize: 14 }}>✓</Text> :
               i === stepIndex ? <Text style={{ color: colors.green, fontSize: 12, fontWeight: '900' }}>{i + 1}</Text> :
               <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '900' }}>{i + 1}</Text>}
            </View>
            <Text style={{
              fontSize: 9, fontWeight: i <= stepIndex ? '800' : '500',
              color: i <= stepIndex ? colors.ink : colors.muted,
            }}>{s.title}</Text>
          </View>
        ))}
      </View>

      <PageHeader eyebrow="Shop Setup Wizard" title={step.title} subtitle={step.subtitle} />

      {error ? <Notice tone="error">{error}</Notice> : null}

      {/* Step Content */}
      {currentStep === 'details' && (
        <>
          <SectionTitle title="Basic Information" />
          <Field label="Shop Name" value={shopData.name} onChangeText={(v) => updateShopData({ name: v })} placeholder="e.g. Sijan Hardware" autoCapitalize="words" />
          <Field label="Phone" value={shopData.phone} onChangeText={(v) => updateShopData({ phone: v })} placeholder="98XXXXXXXX" keyboardType="phone-pad" />
          <Field label="Email" value={shopData.email} onChangeText={(v) => updateShopData({ email: v })} placeholder="shop@example.com" keyboardType="email-address" />
          
          <SectionTitle title="Address" />
          <Field label="Street Address" value={shopData.address_line} onChangeText={(v) => updateShopData({ address_line: v })} placeholder="Tole, road, landmark" />
          <Field label="City / Municipality" value={shopData.city} onChangeText={(v) => updateShopData({ city: v })} placeholder="Kathmandu" />
          <Field label="District (optional)" value={shopData.district || ''} onChangeText={(v) => updateShopData({ district: v || null })} placeholder="Kathmandu" />
          <Field label="Province (optional)" value={shopData.province || ''} onChangeText={(v) => updateShopData({ province: v || null })} placeholder="Bagmati" />
          
          <SectionTitle title="Description" />
          <Field label="About your shop" value={shopData.description} onChangeText={(v) => updateShopData({ description: v })} placeholder="Products and services you offer" multiline />
        </>
      )}

      {currentStep === 'delivery' && (
        <>
          <SectionTitle title="Delivery Area" />
          <Notice>Set the maximum distance you can deliver. Customers beyond this radius won't see your shop.</Notice>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ width: 60, color: colors.muted }}>{shopData.delivery_radius_meters / 1000} km</Text>
            <Pressable onPress={() => updateShopData({ delivery_radius_meters: 2000 })} style={{ flex: 1, padding: 12, backgroundColor: shopData.delivery_radius_meters === 2000 ? colors.green : '#eee', borderRadius: 8, alignItems: 'center' }}>
              <Text style={{ color: shopData.delivery_radius_meters === 2000 ? 'white' : colors.ink, fontWeight: '700' }}>2 km</Text>
            </Pressable>
            <Pressable onPress={() => updateShopData({ delivery_radius_meters: 5000 })} style={{ flex: 1, padding: 12, backgroundColor: shopData.delivery_radius_meters === 5000 ? colors.green : '#eee', borderRadius: 8, alignItems: 'center' }}>
              <Text style={{ color: shopData.delivery_radius_meters === 5000 ? 'white' : colors.ink, fontWeight: '700' }}>5 km</Text>
            </Pressable>
            <Pressable onPress={() => updateShopData({ delivery_radius_meters: 10000 })} style={{ flex: 1, padding: 12, backgroundColor: shopData.delivery_radius_meters === 10000 ? colors.green : '#eee', borderRadius: 8, alignItems: 'center' }}>
              <Text style={{ color: shopData.delivery_radius_meters === 10000 ? 'white' : colors.ink, fontWeight: '700' }}>10 km</Text>
            </Pressable>
            <Pressable onPress={() => updateShopData({ delivery_radius_meters: 25000 })} style={{ flex: 1, padding: 12, backgroundColor: shopData.delivery_radius_meters === 25000 ? colors.green : '#eee', borderRadius: 8, alignItems: 'center' }}>
              <Text style={{ color: shopData.delivery_radius_meters === 25000 ? 'white' : colors.ink, fontWeight: '700' }}>25 km</Text>
            </Pressable>
          </View>
          
          <SectionTitle title="Delivery Fee & Time" />
          <Field label="Base Delivery Fee (NPR)" value={String(shopData.base_delivery_fee)} onChangeText={(v) => updateShopData({ base_delivery_fee: v ? Number(v) : 0 })} keyboardType="numeric" placeholder="100" />
          <Field label="Estimated Delivery Time (minutes)" value={String(shopData.estimated_delivery_minutes)} onChangeText={(v) => updateShopData({ estimated_delivery_minutes: v ? Number(v) : 60 })} keyboardType="numeric" placeholder="60" />
        </>
      )}

      {currentStep === 'categories' && (
        <>
          <SectionTitle title="Product Categories" />
          <Notice>Select all categories your shop sells. This helps customers find you.</Notice>
          {categories.filter(c => c.parent_id === null).map((category) => (
            <Pressable key={category.id} onPress={() => {
              const selected = shopData.categories.includes(category.id);
              updateShopData({
                categories: selected
                  ? shopData.categories.filter(c => c !== category.id)
                  : [...shopData.categories, category.id],
              });
            }}>
              <Card style={{ borderColor: shopData.categories.includes(category.id) ? colors.green : colors.line, borderWidth: shopData.categories.includes(category.id) ? 2 : 1 }}>
                <Text style={{ color: shopData.categories.includes(category.id) ? colors.green : colors.ink, fontWeight: '800' }}>
                  {shopData.categories.includes(category.id) ? '✓ ' : '○ '}{category.name}
                </Text>
              </Card>
            </Pressable>
          ))}
        </>
      )}

      {currentStep === 'hours' && (
        <>
          <SectionTitle title="Opening Hours" />
          <Notice>Set your opening hours for each day. Leave closed for days you're not open.</Notice>
          {days.map((day, i) => {
            const hours = shopData.opening_hours[day] || { open: '09:00', close: '18:00', closed: false };
            return (
              <Card key={day} style={{ marginBottom: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={{ width: 40, fontWeight: '700', color: colors.ink }}>{dayLabels[i]}</Text>
                  <Pressable onPress={() => {
                    updateShopData({
                      opening_hours: {
                        ...shopData.opening_hours,
                        [day]: { ...hours, closed: !hours.closed },
                      },
                    });
                  }}>
                    <Text style={{
                      paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8,
                      backgroundColor: hours.closed ? '#fee2e2' : '#dcfce7',
                      color: hours.closed ? '#dc2626' : '#16a34a',
                      fontWeight: '700',
                    }}>
                      {hours.closed ? 'Closed' : 'Open'}
                    </Text>
                  </Pressable>
                </View>
                {!hours.closed && (
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, marginLeft: 48 }}>
                    <Field label="Open" value={hours.open} onChangeText={(v) => updateShopData({ opening_hours: { ...shopData.opening_hours, [day]: { ...hours, open: v } } })} style={{ width: 100 }} />
                    <Field label="Close" value={hours.close} onChangeText={(v) => updateShopData({ opening_hours: { ...shopData.opening_hours, [day]: { ...hours, close: v } } })} style={{ width: 100 }} />
                  </View>
                )}
              </Card>
            );
          })}
        </>
      )}

      {currentStep === 'bank' && (
        <>
          <SectionTitle title="Bank Details for Payouts" />
          <Notice>Required for receiving payouts. Your PAN is mandatory for tax purposes in Nepal.</Notice>
          <Field label="Account Holder Name" value={shopData.account_name} onChangeText={(v) => updateShopData({ account_name: v })} placeholder="Name on the bank account" />
          <Field label="Bank Name" value={shopData.bank_name} onChangeText={(v) => updateShopData({ bank_name: v })} placeholder="e.g. Nabil Bank" />
          <Field label="Branch" value={shopData.bank_branch} onChangeText={(v) => updateShopData({ bank_branch: v })} placeholder="e.g. Thamel Branch" />
          <Field label="Account Number" value={shopData.bank_account} onChangeText={(v) => updateShopData({ bank_account: v })} placeholder="Account number" />
          <Field label="PAN Number" value={shopData.pan_number} onChangeText={(v) => updateShopData({ pan_number: v })} placeholder="XXXXXXXX" autoCapitalize="characters" />
          <Field label="VAT Registration (optional)" value={shopData.vat_number} onChangeText={(v) => updateShopData({ vat_number: v })} placeholder="VAT registration number" />
        </>
      )}

      {currentStep === 'complete' && (
        <>
          <SectionTitle title="Review Your Setup" />
          <Card>
            <Text style={{ color: colors.ink, fontWeight: '800' }}>{shopData.name}</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>{shopData.address_line}, {shopData.city}</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>{shopData.phone} · {shopData.email}</Text>
          </Card>
          <Card style={{ marginTop: 12 }}>
            <Text style={{ color: colors.ink, fontWeight: '800' }}>Delivery: {shopData.delivery_radius_meters / 1000} km · Rs. {shopData.base_delivery_fee} · ~{shopData.estimated_delivery_minutes} min</Text>
          </Card>
          <Card style={{ marginTop: 12 }}>
            <Text style={{ color: colors.ink, fontWeight: '800' }}>Categories: {shopData.categories.length} selected</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>{categories.filter(c => shopData.categories.includes(c.id)).map(c => c.name).join(', ')}</Text>
          </Card>
          <Card style={{ marginTop: 12 }}>
            <Text style={{ color: colors.ink, fontWeight: '800' }}>Opening Hours: {Object.keys(shopData.opening_hours).filter(d => !shopData.opening_hours[d].closed).length} days open</Text>
          </Card>
          <Card style={{ marginTop: 12 }}>
            <Text style={{ color: colors.ink, fontWeight: '800' }}>Bank: {shopData.bank_name}</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>{shopData.account_name} · Account: {shopData.bank_account} · PAN: {shopData.pan_number}</Text>
          </Card>
        </>
      )}

      {/* Navigation Buttons */}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 16, paddingHorizontal: 16 }}>
        {stepIndex > 0 && (
          <AppButton title="Back" variant="quiet" onPress={prevStep} style={{ flex: 1 }} />
        )}
        {currentStep === 'complete' ? (
          <AppButton title="Complete Setup" loading={saving} onPress={completeSetup} style={{ flex: 1 }} />
        ) : (
          <AppButton title="Next" loading={saving} disabled={!canProceed()} onPress={goToNextStep} style={{ flex: 1 }} />
        )}
      </View>
    </Screen>
  );
}
