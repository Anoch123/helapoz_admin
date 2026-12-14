
import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { CreateShopInventoryLocationInput } from "@/lib/validations/shop-inventory-location.validation";

export class ShopInventoryLocationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ShopInventoryLocationError";
  }
}


export async function getShopInventoryLocations(shopId: string) {
  const supabase = createAdminClient();

  const [
    { data: locations, error: locationError },
    { data: purchases, error: purchaseError },
  ] = await Promise.all([
    supabase
      .from("inventory_locations")
      .select(`
        id,
        shop_id,
        location_code,
        name,
        description,
        location_type,
        status,
        is_default,
        allow_negative_stock,
        created_at,
        updated_at
      `)
      .eq("shop_id", shopId)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: true }),

    supabase
      .from("shop_inventory_location_purchases")
      .select(`
        id,
        shop_id,
        location_id,
        invoice_id,
        location_code,
        name,
        description,
        location_type,
        allow_negative_stock,
        one_time_price,
        monthly_price,
        currency,
        status,
        purchased_at,
        activated_at,
        archived_at,
        cancelled_at,
        created_at,
        updated_at
      `)
      .eq("shop_id", shopId)
      .order("created_at", { ascending: false }),
  ]);

  if (locationError) {
    console.error("Get inventory locations error:", locationError);
    throw new ShopInventoryLocationError(
      "Unable to retrieve inventory locations.",
    );
  }

  if (purchaseError) {
    console.error("Get inventory location purchases error:", purchaseError);
    throw new ShopInventoryLocationError(
      "Unable to retrieve inventory location purchase records.",
    );
  }

  const invoiceIds = [
    ...new Set(
      (purchases ?? [])
        .map((purchase) => purchase.invoice_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  let invoices: {
    id: string;
    invoice_number: string | null;
    status: string;
    issued_at: string | null;
    due_at: string | null;
    paid_at: string | null;
  }[] = [];

  if (invoiceIds.length > 0) {
    const { data, error: invoiceError } = await supabase
      .from("invoices")
      .select(`
        id,
        invoice_number,
        status,
        issued_at,
        due_at,
        paid_at
      `)
      .in("id", invoiceIds)
      .eq("shop_id", shopId);

    if (invoiceError) {
      console.error(
        "Get inventory location purchase invoices error:",
        invoiceError,
      );

      throw new ShopInventoryLocationError(
        "Unable to retrieve inventory location invoice details.",
      );
    }

    invoices = data ?? [];
  }

  const invoiceMap = new Map(
    invoices.map((invoice) => [invoice.id, invoice]),
  );

  const purchaseHistory = (purchases ?? []).map((purchase) => ({
    ...purchase,
    invoice: purchase.invoice_id
      ? invoiceMap.get(purchase.invoice_id) ?? null
      : null,
  }));

  return {
    locations: locations ?? [],
    purchases: purchaseHistory,
  };
}

export async function createShopInventoryLocationPurchase({
  shopId,
  superAdminId,
  input,
}: {
  shopId: string;
  superAdminId: string;
  input: CreateShopInventoryLocationInput;
}) {
  const supabase = createAdminClient();

  const { data, error } = await supabase.rpc(
    "create_inventory_location_purchase",
    {
      p_shop_id: shopId,
      p_location_code: input.locationCode,
      p_name: input.name,
      p_description: input.description ?? null,
      p_location_type: input.locationType,
      p_allow_negative_stock: input.allowNegativeStock,
      p_created_by: superAdminId,
    },
  );

  if (error) {
    console.error("Create inventory location purchase RPC error:", error);

    const message = error.message ?? "";

    const knownErrors: Record<string, string> = {
      SHOP_NOT_FOUND: "Shop not found.",
      SHOP_ARCHIVED: "Cannot add an inventory location to an archived shop.",
      DEFAULT_INVENTORY_LOCATION_NOT_FOUND:
        "The shop does not have an active default inventory location.",
      LOCATION_CODE_ALREADY_EXISTS:
        "This inventory location code is already in use.",
      INVENTORY_LOCATION_PRICING_NOT_CONFIGURED:
        "Inventory location pricing has not been configured.",
      SUBSCRIPTION_NOT_FOUND:
        "No subscription was found for this shop.",
      LOCATION_CODE_REQUIRED: "Location code is required.",
      LOCATION_NAME_REQUIRED: "Location name is required.",
      INVALID_LOCATION_TYPE: "Invalid inventory location type.",
    };

    const knownError = Object.entries(knownErrors).find(([code]) =>
      message.includes(code),
    );

    if (knownError) {
      throw new ShopInventoryLocationError(knownError[1]);
    }

    throw new ShopInventoryLocationError(
      "Unable to create the inventory location purchase.",
    );
  }

  const result = Array.isArray(data) ? data[0] : data;

  if (!result) {
    throw new ShopInventoryLocationError(
      "The inventory location purchase returned no result.",
    );
  }

  return result;
}



export async function archiveShopInventoryLocation({
  shopId,
  locationId,
}: {
  shopId: string;
  locationId: string;
}) {
  const supabase = createAdminClient();

  const { data, error } = await supabase.rpc(
    "archive_inventory_location",
    {
      p_shop_id: shopId,
      p_location_id: locationId,
    },
  );

  if (error) {
    console.error("Archive inventory location RPC error:", error);

    const knownErrors: Record<string, string> = {
      LOCATION_NOT_FOUND: "Inventory location not found.",
      DEFAULT_LOCATION_CANNOT_BE_ARCHIVED:
        "The default inventory location cannot be archived.",
      LOCATION_ALREADY_ARCHIVED:
        "This inventory location is already archived.",
      ACTIVE_DEFAULT_LOCATION_NOT_FOUND:
        "An active default inventory location could not be found.",
    };

    const knownError = Object.entries(knownErrors).find(([code]) =>
      error.message?.includes(code),
    );

    throw new ShopInventoryLocationError(
      knownError?.[1] ?? "Unable to archive the inventory location.",
    );
  }

  return data;
}

export async function reactivateShopInventoryLocation({
  shopId,
  locationId,
}: {
  shopId: string;
  locationId: string;
}) {
  const supabase = createAdminClient();

  const { data, error } = await supabase.rpc(
    "reactivate_inventory_location",
    {
      p_shop_id: shopId,
      p_location_id: locationId,
    },
  );

  if (error) {
    console.error("Reactivate inventory location RPC error:", error);

    const knownErrors: Record<string, string> = {
      LOCATION_NOT_FOUND: "Inventory location not found.",
      DEFAULT_LOCATION_NOT_REACTIVATABLE:
        "The default inventory location cannot be reactivated.",
      LOCATION_ALREADY_ACTIVE:
        "This inventory location is already active.",
      LOCATION_PURCHASE_NOT_FOUND:
        "The inventory location purchase record was not found.",
      LOCATION_PURCHASE_NOT_ARCHIVED:
        "The inventory location purchase is not archived.",
    };

    const knownError = Object.entries(knownErrors).find(([code]) =>
      error.message?.includes(code),
    );

    throw new ShopInventoryLocationError(
      knownError?.[1] ?? "Unable to reactivate the inventory location.",
    );
  }

  return data;
}
