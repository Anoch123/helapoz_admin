"use client";

import { FormEvent, useState } from "react";
import {
  CreateShopInventoryLocationInput,
  UpdateInventoryLocationAction,
  useShopInventoryLocations,
} from "@/hooks/use-shop-inventory-locations";

interface ShopInventoryLocationsProps {
  shopId: string;
}

const locationTypes = [
  { value: "STORE", label: "Store" },
  { value: "WAREHOUSE", label: "Warehouse" },
  { value: "BRANCH", label: "Branch" },
  { value: "OTHER", label: "Other" },
] as const;

function formatPrice(amount: number, currency: string) {
  return new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: currency || "LKR",
    minimumFractionDigits: 2,
  }).format(amount);
}

function formatDate(value: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-LK", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(date);
}

function StatusLabel({ status }: { status: string }) {
  const styles: Record<string, string> = {
    ACTIVE: "bg-green-100 text-green-800",
    PENDING_PAYMENT: "bg-yellow-100 text-yellow-800",
    ARCHIVED: "bg-gray-100 text-gray-700",
    CANCELLED: "bg-red-100 text-red-800",
    INACTIVE: "bg-gray-100 text-gray-700",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
        styles[status] ?? "bg-gray-100 text-gray-700"
      }`}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}

export function ShopInventoryLocations({
  shopId,
}: ShopInventoryLocationsProps) {
  const {
    locations,
    purchases,
    isLoading,
    isPending,
    error,
    createLocation,
    updateLocation,
  } = useShopInventoryLocations(shopId);

  const [showForm, setShowForm] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState<CreateShopInventoryLocationInput>({
    locationCode: "",
    name: "",
    description: "",
    locationType: "STORE",
    allowNegativeStock: false,
  });

  function updateField<K extends keyof CreateShopInventoryLocationInput>(
    field: K,
    value: CreateShopInventoryLocationInput[K],
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));

    setFieldErrors((current) => ({
      ...current,
      [field]: "",
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSuccessMessage(null);
    setFormError(null);
    setFieldErrors({});

    const result = await createLocation({
      ...form,
      locationCode: form.locationCode.trim().toUpperCase(),
      name: form.name.trim(),
      description: form.description?.trim() || null,
    });

    if (!result.success) {
      setFormError(result.message);
      setFieldErrors(result.fieldErrors);
      return;
    }

    setSuccessMessage(result.message);
    setForm({
      locationCode: "",
      name: "",
      description: "",
      locationType: "STORE",
      allowNegativeStock: false,
    });
    setShowForm(false);
  }

  async function handleLocationAction(
    locationId: string,
    action: UpdateInventoryLocationAction,
    locationName: string,
  ) {
    const isArchiving = action === "ARCHIVE";

    const confirmed = window.confirm(
      isArchiving
        ? `Are you sure you want to archive "${locationName}"?`
        : `Are you sure you want to reactivate "${locationName}"?`,
    );

    if (!confirmed) return;

    setSuccessMessage(null);
    setFormError(null);

    const result = await updateLocation(locationId, action);

    if (!result.success) {
      setFormError(result.message);
      return;
    }

    setSuccessMessage(result.message);
  }

  return (
    <section className="rounded-xl border bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Inventory Locations</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage this shop&apos;s stores, warehouses, and other stock
            locations.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowForm((current) => !current);
            setFormError(null);
            setFieldErrors({});
          }}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          {showForm ? "Cancel" : "Add Inventory Location"}
        </button>
      </div>

      <div className="space-y-6 p-5">
        {successMessage && (
          <div className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-800">
            {successMessage}
          </div>
        )}

        {(formError || error) && (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {formError || error}
          </div>
        )}

        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-lg border bg-gray-50 p-4"
          >
            <div>
              <h3 className="font-semibold">New Inventory Location</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                The location will be activated after the required one-time
                purchase payment is confirmed.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="locationCode"
                  className="mb-1 block text-sm font-medium"
                >
                  Location Code *
                </label>
                <input
                  id="locationCode"
                  value={form.locationCode}
                  onChange={(event) =>
                    updateField("locationCode", event.target.value)
                  }
                  placeholder="e.g. STORE-002"
                  maxLength={50}
                  required
                  className="w-full rounded-md border bg-white px-3 py-2 text-sm"
                />
                {fieldErrors.locationCode && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.locationCode}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="locationName"
                  className="mb-1 block text-sm font-medium"
                >
                  Location Name *
                </label>
                <input
                  id="locationName"
                  value={form.name}
                  onChange={(event) => updateField("name", event.target.value)}
                  placeholder="e.g. City Branch Store"
                  maxLength={150}
                  required
                  className="w-full rounded-md border bg-white px-3 py-2 text-sm"
                />
                {fieldErrors.name && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.name}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="locationType"
                  className="mb-1 block text-sm font-medium"
                >
                  Location Type
                </label>
                <select
                  id="locationType"
                  value={form.locationType}
                  onChange={(event) =>
                    updateField(
                      "locationType",
                      event.target
                        .value as CreateShopInventoryLocationInput["locationType"],
                    )
                  }
                  className="w-full rounded-md border bg-white px-3 py-2 text-sm"
                >
                  {locationTypes.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="locationDescription"
                  className="mb-1 block text-sm font-medium"
                >
                  Description
                </label>
                <input
                  id="locationDescription"
                  value={form.description ?? ""}
                  onChange={(event) =>
                    updateField("description", event.target.value)
                  }
                  placeholder="Optional description"
                  maxLength={1000}
                  className="w-full rounded-md border bg-white px-3 py-2 text-sm"
                />
                {fieldErrors.description && (
                  <p className="mt-1 text-xs text-red-600">
                    {fieldErrors.description}
                  </p>
                )}
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.allowNegativeStock}
                onChange={(event) =>
                  updateField("allowNegativeStock", event.target.checked)
                }
                className="h-4 w-4 rounded border-gray-300"
              />
              Allow negative stock at this location
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setShowForm(false)}
                className="rounded-md border bg-white px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isPending}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isPending ? "Processing..." : "Create Purchase"}
              </button>
            </div>
          </form>
        )}

        <div>
          <h3 className="mb-3 font-semibold">Current Locations</h3>

          {isLoading ? (
            <p className="text-sm text-muted-foreground">
              Loading inventory locations...
            </p>
          ) : locations.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No inventory locations found.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[650px] text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-600">
                  <tr>
                    <th className="px-4 py-3">Location</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Default</th>
                    <th className="px-4 py-3">Negative Stock</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {locations.map((location) => (
                    <tr key={location.id}>
                      <td className="px-4 py-3">
                        <p className="font-medium">{location.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {location.location_code}
                        </p>
                      </td>
                      <td className="px-4 py-3">{location.location_type}</td>
                      <td className="px-4 py-3">
                        <StatusLabel status={location.status} />
                      </td>
                      <td className="px-4 py-3">
                        {location.is_default ? "Yes" : "No"}
                      </td>
                      <td className="px-4 py-3">
                        {location.allow_negative_stock ? "Allowed" : "No"}
                      </td>
                      <td className="px-4 py-3">
                        {location.status === "ACTIVE" ? (
                          <button
                            type="button"
                            disabled={isPending || location.is_default}
                            onClick={() =>
                              handleLocationAction(
                                location.id,
                                "ARCHIVE",
                                location.name,
                              )
                            }
                            title={
                              location.is_default
                                ? "The default inventory location cannot be archived."
                                : "Archive inventory location"
                            }
                            className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Archive
                          </button>
                        ) : location.status === "ARCHIVED" ? (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              handleLocationAction(
                                location.id,
                                "REACTIVATE",
                                location.name,
                              )
                            }
                            className="rounded-md border border-green-200 px-3 py-1.5 text-xs font-medium text-green-700 hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Reactivate
                          </button>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            No actions available
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div>
          <div className="mb-3">
            <h3 className="font-semibold">Purchase History</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Review inventory location purchases, invoice details, payment
              status, and activation history.
            </p>
          </div>

          {isLoading ? (
            <p className="text-sm text-muted-foreground">
              Loading purchase history...
            </p>
          ) : purchases.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No additional inventory location purchases found.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[1250px] text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-600">
                  <tr>
                    <th className="px-4 py-3">Location</th>
                    <th className="px-4 py-3">One-time Fee</th>
                    <th className="px-4 py-3">Monthly Fee</th>
                    <th className="px-4 py-3">Purchase Status</th>
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-4 py-3">Requested</th>
                    <th className="px-4 py-3">Purchased</th>
                    <th className="px-4 py-3">Activated</th>
                    <th className="px-4 py-3">Archived</th>
                    <th className="px-4 py-3">Cancelled</th>
                  </tr>
                </thead>

                <tbody className="divide-y">
                  {purchases.map((purchase) => (
                    <tr key={purchase.id}>
                      <td className="px-4 py-3">
                        <p className="font-medium">{purchase.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {purchase.location_code}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {purchase.location_type}
                        </p>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        {formatPrice(
                          purchase.one_time_price,
                          purchase.currency,
                        )}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        {formatPrice(purchase.monthly_price, purchase.currency)}
                        <p className="mt-1 text-xs text-muted-foreground">
                          Per month
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        <StatusLabel status={purchase.status} />
                      </td>

                      <td className="px-4 py-3">
                        {purchase.invoice ? (
                          <div className="space-y-1">
                            <p className="font-medium">
                              {purchase.invoice.invoice_number ??
                                "Invoice available"}
                            </p>

                            <StatusLabel status={purchase.invoice.status} />

                            <p className="text-xs text-muted-foreground">
                              Issued: {formatDate(purchase.invoice.issued_at)}
                            </p>

                            <p className="text-xs text-muted-foreground">
                              Due: {formatDate(purchase.invoice.due_at)}
                            </p>

                            {purchase.invoice.paid_at && (
                              <p className="text-xs text-green-700">
                                Paid: {formatDate(purchase.invoice.paid_at)}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            No invoice
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        {formatDate(purchase.created_at)}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        {formatDate(purchase.purchased_at)}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        {formatDate(purchase.activated_at)}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        {formatDate(purchase.archived_at)}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        {formatDate(purchase.cancelled_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
