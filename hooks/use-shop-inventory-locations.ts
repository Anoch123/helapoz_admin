"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export interface ShopInventoryLocation {
  id: string;
  shop_id: string;
  location_code: string;
  name: string;
  description: string | null;
  location_type: string;
  status: string;
  is_default: boolean;
  allow_negative_stock: boolean;
  created_at: string;
  updated_at: string;
}

export interface ShopInventoryLocationInvoice {
  id: string;
  invoice_number: string | null;
  status: string;
  issued_at: string | null;
  due_at: string | null;
  paid_at: string | null;
}

export interface ShopInventoryLocationPurchase {
  id: string;
  shop_id: string;
  location_id: string | null;
  invoice_id: string | null;
  location_code: string;
  name: string;
  description: string | null;
  location_type: string;
  allow_negative_stock: boolean;
  one_time_price: number;
  monthly_price: number;
  currency: string;
  status: string;
  purchased_at: string | null;
  activated_at: string | null;
  archived_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
  invoice: ShopInventoryLocationInvoice | null;
}

export interface CreateShopInventoryLocationInput {
  locationCode: string;
  name: string;
  description?: string | null;
  locationType: "STORE" | "WAREHOUSE" | "BRANCH" | "OTHER";
  allowNegativeStock: boolean;
}

interface InventoryLocationsResponse {
  success: boolean;
  message: string;
  data?: {
    locations: ShopInventoryLocation[];
    purchases: ShopInventoryLocationPurchase[];
  };
}

interface CreateLocationResponse {
  success: boolean;
  message: string;
  data?: {
    purchase_id: string;
    invoice_id: string | null;
    invoice_number: string | null;
    location_id: string | null;
    purchase_status: string;
    one_time_price: number;
    monthly_price: number;
    currency: string;
  };
  errors?: {
    fieldErrors?: Record<string, string>;
  };
}

export type UpdateInventoryLocationAction = "ARCHIVE" | "REACTIVATE";

interface UpdateLocationResponse {
  success: boolean;
  message: string;
  data?: unknown;
}

async function readApiResponse<T>(response: Response): Promise<T> {
  const responseText = await response.text();

  try {
    return JSON.parse(responseText) as T;
  } catch {
    console.error("Non-JSON API response:", {
      status: response.status,
      url: response.url,
      redirected: response.redirected,
      contentType: response.headers.get("content-type"),
      responsePreview: responseText.slice(0, 500),
    });

    throw new Error(
      `The API returned an unexpected response (HTTP ${response.status}). Check the API route or authentication redirect.`,
    );
  }
}

export function useShopInventoryLocations(shopId: string) {
  const router = useRouter();

  const [locations, setLocations] = useState<ShopInventoryLocation[]>([]);
  const [purchases, setPurchases] = useState<ShopInventoryLocationPurchase[]>(
    [],
  );

  const [isLoading, setIsLoading] = useState(true);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadLocations = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/admin/shops/${shopId}/inventory-locations`,
        {
          method: "GET",
          cache: "no-store",
        },
      );

      const result =
        await readApiResponse<InventoryLocationsResponse>(response);

      if (!response.ok || !result.success || !result.data) {
        throw new Error(
          result.message || "Unable to retrieve inventory locations.",
        );
      }

      setLocations(result.data.locations);
      setPurchases(result.data.purchases);

      return {
        success: true,
        message: result.message,
      };
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Something went wrong while retrieving inventory locations.";

      setError(message);

      return {
        success: false,
        message,
      };
    } finally {
      setIsLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    void loadLocations();
  }, [loadLocations]);

  async function createLocation(data: CreateShopInventoryLocationInput) {
    setIsPending(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/admin/shops/${shopId}/inventory-locations`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(data),
        },
      );

      const result = await readApiResponse<CreateLocationResponse>(response);

      if (!response.ok || !result.success) {
        return {
          success: false,
          message: result.message || "Unable to create inventory location.",
          fieldErrors: result.errors?.fieldErrors ?? {},
        };
      }

      await loadLocations();
      router.refresh();

      return {
        success: true,
        message: result.message,
        fieldErrors: {},
        data: result.data,
      };
    } catch {
      const message =
        "Something went wrong while creating the inventory location.";

      setError(message);

      return {
        success: false,
        message,
        fieldErrors: {},
      };
    } finally {
      setIsPending(false);
    }
  }

  async function updateLocation(
    locationId: string,
    action: UpdateInventoryLocationAction,
  ) {
    setIsPending(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/admin/shops/${shopId}/inventory-locations`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            locationId,
            action,
          }),
        },
      );

      const result = await readApiResponse<UpdateLocationResponse>(response);

      if (!response.ok || !result.success) {
        return {
          success: false,
          message: result.message || "Unable to update inventory location.",
        };
      }

      await loadLocations();
      router.refresh();

      return {
        success: true,
        message: result.message,
      };
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Something went wrong while updating the inventory location.";

      setError(message);

      return {
        success: false,
        message,
      };
    } finally {
      setIsPending(false);
    }
  }

  return {
    locations,
    purchases,
    isLoading,
    isPending,
    error,
    loadLocations,
    createLocation,
    updateLocation,
  };
}
