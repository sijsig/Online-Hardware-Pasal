"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type CatalogProduct = { id: string; name: string; brand: string | null; unit: string };
type VendorCategory = { id: string; name: string; parent_id: string | null };
type ProductSubmission = { id: string; product_id: string | null; product_name: string; price: number | string; stock_quantity: number; status: "pending" | "approved" | "rejected"; admin_note: string | null; created_at: string };
type InventoryItem = {
  id: string;
  product_id: string;
  product_name: string;
  brand: string | null;
  unit: string;
  vendor_sku: string | null;
  price: number | string;
  stock_quantity: number;
  reserved_quantity: number;
  is_active: boolean;
  approval_status: "pending" | "approved" | "rejected";
  updated_at: string;
};

function inventoryError(message: string) {
  const normalized = message.toLowerCase();
  if (message.includes("42501") || normalized.includes("not allowed")) return "Your account cannot manage this shop's inventory.";
  if (normalized.includes("reserved")) return "Stock cannot be reduced below the quantity reserved for current orders.";
  if (normalized.includes("valid product price") || normalized.includes("valid stock quantity")) return "Enter a valid positive price and a whole-number stock quantity.";
  if (normalized.includes("unavailable")) return "This catalog product is unavailable. Refresh and try another product.";
  return "We could not save this inventory item. Check the values and try again.";
}

function approvalStatusLabel(status: string): string {
  switch (status) {
    case "approved": return "Approved";
    case "pending": return "Pending Review";
    case "rejected": return "Rejected";
    default: return status;
  }
}

function approvalStatusClass(status: string): string {
  switch (status) {
    case "approved": return "status-approved";
    case "pending": return "status-pending";
    case "rejected": return "status-rejected";
    default: return "";
  }
}

function InventoryRow({ item, vendorId, canManage, commissionRate }: { item: InventoryItem; vendorId: string; canManage: boolean; commissionRate: number }) {
  const router = useRouter();
  const [price, setPrice] = useState(String(item.price));
  const [stock, setStock] = useState(String(item.stock_quantity));
  const [sku, setSku] = useState(item.vendor_sku ?? "");
  const [isActive, setIsActive] = useState(item.is_active);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const commission = Number(item.price) * commissionRate;
  const canEdit = canManage && item.approval_status === "approved";

  async function save() {
    const priceValue = Number(price);
    const stockValue = Number(stock);
    if (!Number.isFinite(priceValue) || priceValue <= 0 || !Number.isInteger(stockValue) || stockValue < 0) {
      setMessage("Enter a price above Rs. 0 and stock as a whole number of 0 or more.");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const { error } = await createClient().rpc("vendor_upsert_inventory", {
        p_vendor_id: vendorId,
        p_product_id: item.product_id,
        p_price: priceValue,
        p_stock_quantity: stockValue,
        p_is_active: isActive,
        p_vendor_sku: sku.trim() || undefined,
      });
      if (error) throw error;
      setMessage("Saved.");
      router.refresh();
    } catch (error) {
      console.error("Could not save vendor inventory:", error);
      setMessage(error instanceof Error ? inventoryError(error.message) : "Could not save this item.");
    } finally {
      setSaving(false);
    }
  }

  const availableStock = Math.max(0, item.stock_quantity - item.reserved_quantity);
  const statusClass = approvalStatusClass(item.approval_status);
  const statusLabel = approvalStatusLabel(item.approval_status);

  return (
    <article className="inventory-row">
      <header className="inventory-row-header">
        <div className="inventory-product-info">
          <div className="product-main">
            <strong>{item.product_name}</strong>
            <span className="product-meta">
              {[item.brand, `Sold by ${item.unit}`].filter(Boolean).join(" · ")}
            </span>
          </div>
          {item.vendor_sku && <span className="product-sku">SKU: {item.vendor_sku}</span>}
        </div>
        <span className={`inventory-status-badge ${statusClass}`}>{statusLabel}</span>
      </header>

      <div className="inventory-commission-breakdown">
        <span>Per unit: Customer price <strong>Rs. {Number(item.price).toLocaleString("en-NP", { maximumFractionDigits: 2 })}</strong></span>
        <span>Platform commission ({(commissionRate * 100).toFixed(1)}%) <strong>Rs. {commission.toLocaleString("en-NP", { maximumFractionDigits: 2 })}</strong></span>
        <span>Estimated shop amount <strong>Rs. {(Number(item.price) - commission).toLocaleString("en-NP", { maximumFractionDigits: 2 })}</strong></span>
      </div>

      <div className="inventory-fields">
        <label className="field-group">
          <span className="field-label">Price (NPR)</span>
          <input 
            aria-label={`${item.product_name} price`} 
            type="number" 
            min="0.01" 
            step="0.01" 
            inputMode="decimal" 
            value={price} 
            disabled={!canEdit || saving} 
            onChange={(event) => setPrice(event.target.value)} 
            placeholder="e.g. 750"
          />
        </label>
        <label className="field-group">
          <span className="field-label">Physical Stock</span>
          <input 
            aria-label={`${item.product_name} physical stock`} 
            type="number" 
            min="0" 
            step="1" 
            inputMode="numeric" 
            value={stock} 
            disabled={!canEdit || saving} 
            onChange={(event) => setStock(event.target.value)} 
            placeholder="e.g. 12"
          />
        </label>
        <label className="field-group">
          <span className="field-label">Shop SKU</span>
          <input 
            aria-label={`${item.product_name} shop SKU`} 
            maxLength={100} 
            value={sku} 
            disabled={!canEdit || saving} 
            onChange={(event) => setSku(event.target.value)} 
            placeholder="Optional"
          />
        </label>
      </div>

      <footer className="inventory-row-footer">
        <div className="stock-summary">
          <span className="stock-detail">
            <span className="stock-reserved">{item.reserved_quantity}</span> reserved
          </span>
          <span className="stock-available">{availableStock} available</span>
        </div>
        
        <div className="row-actions">
          {canEdit ? (
            <>
              <label className="inventory-toggle">
                <input 
                  type="checkbox" 
                  checked={isActive} 
                  disabled={saving} 
                  onChange={(event) => setIsActive(event.target.checked)} 
                />
                <span className="toggle-label">Available to customers</span>
              </label>
              <button 
                type="button" 
                className="btn-primary" 
                disabled={saving} 
                onClick={() => void save()}
              >
                {saving ? "Saving…" : "Save Changes"}
              </button>
            </>
          ) : item.approval_status === "pending" ? (
            <span className="inventory-read-only">Admin review required before listing</span>
          ) : (
            <span className="inventory-read-only">Read only — approved items only</span>
          )}
        </div>
      </footer>

      {message && (
        <p className={`inventory-message ${message === "Saved." ? "success" : "error"}`} role="status">
          {message}
        </p>
      )}
    </article>
  );
}

export function VendorInventory({
  vendorId,
  inventory,
  submissions,
  categories,
  commissionRate,
  canManage,
  page,
  totalPages,
}: {
  vendorId: string;
  inventory: InventoryItem[];
  submissions: ProductSubmission[];
  categories: VendorCategory[];
  commissionRate: number;
  canManage: boolean;
  page: number;
  totalPages: number;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<CatalogProduct[]>([]);
  const [selected, setSelected] = useState<CatalogProduct | null>(null);
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [selectedSku, setSelectedSku] = useState("");
  const [newName, setNewName] = useState("");
  const [newCategoryId, setNewCategoryId] = useState("");
  const [newBrand, setNewBrand] = useState("");
  const [newModel, setNewModel] = useState("");
  const [newUnit, setNewUnit] = useState("each");
  const [newPrice, setNewPrice] = useState("");
  const [newStock, setNewStock] = useState("");
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const knownProductIds = useMemo(() => new Set(inventory.map((item) => item.product_id)), [inventory]);

  useEffect(() => {
    const query = search.trim();
    if (!canManage || query.length < 2) return;
    let current = true;
    const timeout = window.setTimeout(async () => {
      setSearching(true);
      const safeQuery = query.replace(/[%_]/g, " ");
      const { data, error } = await createClient()
        .from("products")
        .select("id, name, brand, unit")
        .eq("is_active", true)
        .ilike("name", `%${safeQuery}%`)
        .order("name")
        .limit(10);
      if (!current) return;
      if (error) {
        console.error("Catalog product search failed:", error.message);
        setMessage("Product search is temporarily unavailable. Try again in a moment.");
        setResults([]);
      } else {
        setResults((data ?? []) as CatalogProduct[]);
        setMessage("");
      }
      setSearching(false);
    }, 250);
    return () => { current = false; window.clearTimeout(timeout); };
  }, [canManage, search]);

  function chooseCatalogProduct(product: CatalogProduct) {
    setMessage("");
    setSelected(product);
    setPrice("");
    setStock("");
    setSelectedSku("");
  }

  async function addOrUpdateListing() {
    if (!selected) return;
    const priceValue = Number(price);
    const stockValue = Number(stock);
    if (!Number.isFinite(priceValue) || priceValue <= 0 || !Number.isInteger(stockValue) || stockValue < 0) {
      setMessage("Enter a price above Rs. 0 and stock as a whole number of 0 or more.");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const { error } = await createClient().rpc("submit_vendor_product", {
        p_vendor_id: vendorId,
        p_product_id: selected.id,
        p_unit: selected.unit,
        p_price: priceValue,
        p_stock_quantity: stockValue,
        p_vendor_sku: selectedSku.trim() || undefined,
      });
      if (error) throw error;
      setSelected(null);
      setSearch("");
      setPrice("");
      setStock("");
      setSelectedSku("");
      setMessage(`${selected.name} was submitted for admin approval. It will appear in the marketplace after approval.`);
      router.refresh();
    } catch (error) {
      console.error("Could not list catalog product:", error);
      setMessage(error instanceof Error ? inventoryError(error.message) : "Could not add this product to your shop.");
    } finally {
      setSaving(false);
    }
  }

  async function submitNewProduct() {
    const priceValue = Number(newPrice);
    const stockValue = Number(newStock);
    if (newName.trim().length < 2 || !newCategoryId || !Number.isFinite(priceValue) || priceValue <= 0 || !Number.isInteger(stockValue) || stockValue < 0) {
      setMessage("Enter a product name, category, price above Rs. 0, and a whole-number stock quantity.");
      return;
    }
    setSaving(true); setMessage("");
    try {
      const { error } = await createClient().rpc("submit_vendor_product", {
        p_vendor_id: vendorId,
        p_product_name: newName.trim(),
        p_category_id: newCategoryId,
        p_brand: newBrand.trim() || undefined,
        p_model: newModel.trim() || undefined,
        p_unit: newUnit.trim() || "each",
        p_price: priceValue,
        p_stock_quantity: stockValue,
      });
      if (error) throw error;
      setNewName(""); setNewCategoryId(""); setNewBrand(""); setNewModel(""); setNewUnit("each"); setNewPrice(""); setNewStock("");
      setMessage("Product submitted for admin approval. It will appear in the marketplace after approval.");
      router.refresh();
    } catch (error) {
      console.error("Could not submit new vendor product:", error);
      setMessage(error instanceof Error ? inventoryError(error.message) : "Could not submit this product for review.");
    } finally { setSaving(false); }
  }

  return (
    <section className="vendor-inventory-section" id="inventory" aria-label="Shop inventory">
      <div className="vendor-section-header">
        <div>
          <p className="section-kicker">Shop Catalog</p>
          <h2>Inventory & Pricing</h2>
          <p className="section-description">New products appear to customers after admin approval. Price changes on approved listings take effect immediately.</p>
        </div>
        <span className="inventory-count">{inventory.length} items</span>
      </div>

      {canManage && (
        <div className="inventory-add-panel">
          <div className="panel-header">
            <h3>List a Product for Your Shop</h3>
          </div>
          
          <div className="search-group">
            <label className="search-label">
              <span>Search Product Catalog</span>
              <input 
                type="search" 
                value={search} 
                onChange={(event) => { setSearch(event.target.value); setSelected(null); }} 
                placeholder="Try 'drill', 'pipe', or 'screw'" 
                maxLength={80}
              />
            </label>
            {search.trim().length >= 2 && (
              <div className="search-results" aria-live="polite">
                {searching ? (
                  <p className="searching-text">Searching catalog…</p>
                ) : results.filter((product) => !knownProductIds.has(product.id)).length ? (
                  results.filter((product) => !knownProductIds.has(product.id)).map((product) => (
                    <button 
                      type="button" 
                      key={product.id} 
                      className="search-result-item"
                      onClick={() => chooseCatalogProduct(product)}
                    >
                      <span className="result-name">{product.name}</span>
                      <span className="result-meta">
                        {product.brand ? ` · ${product.brand}` : ""}
                        <small>Sold by {product.unit}</small>
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="no-results">No matching active catalog products found. You can submit a new product below.</p>
                )}
              </div>
            )}
          </div>

          {selected && (
            <div className="add-form">
              <div className="selected-product">
                <strong>{selected.name}</strong>
                <span className="selected-meta">{selected.brand ? ` · ${selected.brand}` : ""} · Sold by {selected.unit}</span>
              </div>
              <div className="form-row">
                <label className="field-group">
                  <span className="field-label">Price (NPR)</span>
                  <input 
                    type="number" 
                    min="0.01" 
                    step="0.01" 
                    inputMode="decimal" 
                    value={price} 
                    onChange={(event) => setPrice(event.target.value)} 
                    placeholder="e.g. 750" 
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Physical Stock</span>
                  <input 
                    type="number" 
                    min="0" 
                    step="1" 
                    inputMode="numeric" 
                    value={stock} 
                    onChange={(event) => setStock(event.target.value)} 
                    placeholder="e.g. 12" 
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Shop SKU</span>
                  <input 
                    maxLength={100} 
                    value={selectedSku} 
                    onChange={(event) => setSelectedSku(event.target.value)} 
                    placeholder="Optional" 
                  />
                </label>
              </div>
              <CommissionBreakdown price={price} commissionRate={commissionRate} />
              <button 
                type="button" 
                className="btn-primary" 
                disabled={saving} 
                onClick={() => void addOrUpdateListing()}
              >
                {saving ? "Submitting…" : "Submit for Admin Approval"}
              </button>
            </div>
          )}

          <div className="new-product-form">
            <h4>Product Not in the Catalog?</h4>
            <div className="form-grid">
              <label className="field-group">
                <span className="field-label">Product Name</span>
                <input 
                  value={newName} 
                  onChange={(event) => setNewName(event.target.value)} 
                  maxLength={160} 
                  placeholder="e.g. 20mm PVC elbow" 
                />
              </label>
              <label className="field-group">
                <span className="field-label">Category</span>
                <select value={newCategoryId} onChange={(event) => setNewCategoryId(event.target.value)}>
                  <option value="">Choose a category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </select>
              </label>
              <label className="field-group">
                <span className="field-label">Brand <span className="optional">Optional</span></span>
                <input 
                  value={newBrand} 
                  onChange={(event) => setNewBrand(event.target.value)} 
                  maxLength={100} 
                />
              </label>
              <label className="field-group">
                <span className="field-label">Model <span className="optional">Optional</span></span>
                <input 
                  value={newModel} 
                  onChange={(event) => setNewModel(event.target.value)} 
                  maxLength={100} 
                />
              </label>
              <label className="field-group">
                <span className="field-label">Unit</span>
                <input 
                  value={newUnit} 
                  onChange={(event) => setNewUnit(event.target.value)} 
                  maxLength={32} 
                  placeholder="each, meter, bag" 
                />
              </label>
              <label className="field-group">
                <span className="field-label">Price (NPR)</span>
                <input 
                  type="number" 
                  min="0.01" 
                  step="0.01" 
                  value={newPrice} 
                  onChange={(event) => setNewPrice(event.target.value)} 
                />
              </label>
              <label className="field-group">
                <span className="field-label">Physical Stock</span>
                <input 
                  type="number" 
                  min="0" 
                  step="1" 
                  value={newStock} 
                  onChange={(event) => setNewStock(event.target.value)} 
                />
              </label>
            </div>
            <CommissionBreakdown price={newPrice} commissionRate={commissionRate} />
            <button 
              type="button" 
              className="btn-primary" 
              disabled={saving} 
              onClick={() => void submitNewProduct()}
            >
              {saving ? "Submitting…" : "Submit New Product for Approval"}
            </button>
          </div>

          {message && (
            <p className={`panel-message ${message.includes("submitted") || message.includes("Saved") ? "success" : "error"}`} role="status">
              {message}
            </p>
          )}
        </div>
      )}

      {submissions.length > 0 && (
        <section className="vendor-submissions">
          <h3>Product Approval Requests</h3>
          {submissions.map((submission) => (
            <article key={submission.id} className="submission-card">
              <div className="submission-info">
                <strong>{submission.product_name}</strong>
                <span className="submission-meta">
                  Rs. {Number(submission.price).toLocaleString("en-NP")} · 
                  {submission.stock_quantity} in stock · 
                  {new Date(submission.created_at).toLocaleDateString("en-NP", { dateStyle: "medium" })}
                </span>
                {submission.admin_note && (
                  <small className="admin-note">Admin note: {submission.admin_note}</small>
                )}
              </div>
              <span className={`submission-status status-${submission.status}`}>{submission.status}</span>
            </article>
          ))}
        </section>
      )}

      {inventory.length ? (
        <div className="inventory-list" role="list">
          {inventory.map((item) => (
            <InventoryRow 
              key={`${item.id}-${item.updated_at}`} 
              item={item} 
              vendorId={vendorId} 
              canManage={canManage} 
              commissionRate={commissionRate} 
            />
          ))}
        </div>
      ) : (
        <div className="vendor-inventory-empty">
          <span className="empty-icon" aria-hidden="true">▤</span>
          <h3>No Approved Inventory Yet</h3>
          <p>Submit products above. Approved listings will be visible to customers near your shop.</p>
        </div>
      )}

      {totalPages > 1 && (
        <nav className="inventory-pagination" aria-label="Inventory pages">
          <span>Page {page} of {totalPages}</span>
          <div className="pagination-controls">
            {page > 1 && (
              <Link href={`/vendor?shop=${vendorId}&page=${page - 1}#inventory`} className="btn-secondary">
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link href={`/vendor?shop=${vendorId}&page=${page + 1}#inventory`} className="btn-primary">
                Next
              </Link>
            )}
          </div>
        </nav>
      )}
    </section>
  );
}

function CommissionBreakdown({ price, commissionRate }: { price: string; commissionRate: number }) {
  const amount = Number(price);
  if (!Number.isFinite(amount) || amount <= 0) {
    return <p className="commission-placeholder">Commission estimate appears here after you enter a price.</p>;
  }
  const commission = Math.round(amount * commissionRate * 100) / 100;
  return (
    <p className="commission-breakdown">
      Estimated per unit: Customer price <strong>Rs. {amount.toLocaleString("en-NP", { maximumFractionDigits: 2 })}</strong> · 
      Platform commission ({(commissionRate * 100).toFixed(1)}%) <strong>Rs. {commission.toLocaleString("en-NP", { maximumFractionDigits: 2 })}</strong> · 
      Estimated shop amount <strong>Rs. {(amount - commission).toLocaleString("en-NP", { maximumFractionDigits: 2 })}</strong>. 
      Final commission is based on the completed order subtotal.
    </p>
  );
}
