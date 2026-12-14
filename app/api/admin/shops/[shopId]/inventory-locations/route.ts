
import { NextRequest, NextResponse } from "next/server";

import { requireSuperAdmin } from "@/lib/auth/require-super-admin";
import { AuthorizationError } from "@/lib/auth/auth-errors";
import {
  createShopInventoryLocationPurchase,
  getShopInventoryLocations,
  ShopInventoryLocationError,
} from "@/lib/services/shop-inventory-location.service";
import { createShopInventoryLocationSchema } from "@/lib/validations/shop-inventory-location.validation";
import {
  archiveShopInventoryLocation,
  reactivateShopInventoryLocation,
} from "@/lib/services/shop-inventory-location.service";

type RouteContext = {
  params: Promise<{ shopId: string }>;
};

export async function GET(
  _request: NextRequest,
  { params }: RouteContext,
) {
  try {
    await requireSuperAdmin();

    const { shopId } = await params;

    const data = await getShopInventoryLocations(shopId);

    return NextResponse.json({
      success: true,
      message: "Inventory locations retrieved successfully.",
      data,
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json(
        {
          success: false,
          message: error.message,
        },
        { status: error.statusCode },
      );
    }

    if (error instanceof ShopInventoryLocationError) {
      return NextResponse.json(
        {
          success: false,
          message: error.message,
        },
        { status: 400 },
      );
    }

    console.error("Get shop inventory locations API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve inventory locations.",
      },
      { status: 500 },
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: RouteContext,
) {
  try {
    const { user } = await requireSuperAdmin();

    const { shopId } = await params;

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid request body.",
        },
        { status: 400 },
      );
    }

    const validation =
      createShopInventoryLocationSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Please check the submitted inventory location details.",
          errors: {
            fieldErrors: Object.fromEntries(
              validation.error.issues
                .filter((issue) => issue.path.length > 0)
                .map((issue) => [
                  issue.path.join("."),
                  issue.message,
                ]),
            ),
          },
        },
        { status: 400 },
      );
    }

    const result = await createShopInventoryLocationPurchase({
      shopId,
      superAdminId: user.id,
      input: validation.data,
    });

    const isPendingPayment =
      result.purchase_status === "PENDING_PAYMENT";

    return NextResponse.json(
      {
        success: true,
        message: isPendingPayment
          ? "Inventory location purchase created. Payment is required before activation."
          : "Inventory location created and activated successfully.",
        data: result,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json(
        {
          success: false,
          message: error.message,
        },
        { status: error.statusCode },
      );
    }

    if (error instanceof ShopInventoryLocationError) {
      const notFoundMessages = ["Shop not found."];

      const status = notFoundMessages.includes(error.message)
        ? 404
        : 400;

      return NextResponse.json(
        {
          success: false,
          message: error.message,
        },
        { status },
      );
    }

    console.error("Create shop inventory location API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to create the inventory location purchase.",
      },
      { status: 500 },
    );
  }
}



export async function PATCH(
  request: NextRequest,
  { params }: RouteContext,
) {
  try {
    await requireSuperAdmin();

    const { shopId } = await params;

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid request body.",
        },
        { status: 400 },
      );
    }

    if (
      typeof body !== "object" ||
      body === null ||
      !("locationId" in body) ||
      !("action" in body)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Location ID and action are required.",
        },
        { status: 400 },
      );
    }

    const { locationId, action } = body as {
      locationId: unknown;
      action: unknown;
    };

    if (
      typeof locationId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        locationId,
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid inventory location ID.",
        },
        { status: 400 },
      );
    }

    if (action !== "ARCHIVE" && action !== "REACTIVATE") {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid inventory location action.",
        },
        { status: 400 },
      );
    }

    const result =
      action === "ARCHIVE"
        ? await archiveShopInventoryLocation({
            shopId,
            locationId,
          })
        : await reactivateShopInventoryLocation({
            shopId,
            locationId,
          });

    return NextResponse.json({
      success: true,
      message:
        action === "ARCHIVE"
          ? "Inventory location archived successfully."
          : "Inventory location reactivated successfully.",
      data: result,
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json(
        {
          success: false,
          message: error.message,
        },
        { status: error.statusCode },
      );
    }

    if (error instanceof ShopInventoryLocationError) {
      return NextResponse.json(
        {
          success: false,
          message: error.message,
        },
        { status: 400 },
      );
    }

    console.error("Update shop inventory location API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to update the inventory location.",
      },
      { status: 500 },
    );
  }
}
