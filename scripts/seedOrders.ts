import mongoose from "mongoose";
import dotenv from "dotenv";
import crypto from "crypto";

import OrderModel, { type IOrderItem } from "#db/models/order.model.js";
import UserModel, { type UserDocument } from "#db/models/user.model.js";
import ProductModel, {
  type ProductDocument,
} from "#db/models/product.model.js";
import {
  ORDER_STATUS,
  PAYMENT_STATUS,
  SHIPPING_STATUS,
} from "#constants/index.js";

dotenv.config();

const ADDRESSES = [
  {
    address: "Sapthagiri Nagar",
    city: "Madanapalle",
    state: "Andhra Pradesh",
    pincode: "517325",
    phone: "+919876543210",
  },
  {
    address: "NGO Colony",
    city: "Kadapa",
    state: "Andhra Pradesh",
    pincode: "516001",
    phone: "+919876543211",
  },
  {
    address: "Brodipet",
    city: "Guntur",
    state: "Andhra Pradesh",
    pincode: "522002",
    phone: "+919876543212",
  },
  {
    address: "MVP Colony",
    city: "Visakhapatnam",
    state: "Andhra Pradesh",
    pincode: "530017",
    phone: "+919876543213",
  },
  {
    address: "Auto Nagar",
    city: "Vijayawada",
    state: "Andhra Pradesh",
    pincode: "520007",
    phone: "+919876543214",
  },
  {
    address: "Balaji Colony",
    city: "Tirupati",
    state: "Andhra Pradesh",
    pincode: "517501",
    phone: "+919876543215",
  },
];

type OrderType =
  | "DELIVERED"
  | "SHIPPED"
  | "CONFIRMED"
  | "CANCELLED"
  | "REFUNDED";

const ORDER_DISTRIBUTION: { type: OrderType; count: number }[] = [
  { type: "DELIVERED", count: 45 },
  { type: "SHIPPED", count: 5 },
  { type: "CONFIRMED", count: 5 },
  { type: "CANCELLED", count: 3 },
  { type: "REFUNDED", count: 2 },
];

const ORDER_STATUS_CONFIGS = {
  DELIVERED: {
    orderStatus: ORDER_STATUS.CONFIRMED,
    paymentStatus: PAYMENT_STATUS.PAID,
    shippingStatus: SHIPPING_STATUS.DELIVERED,
    isStockReverted: false,
  },
  SHIPPED: {
    orderStatus: ORDER_STATUS.CONFIRMED,
    paymentStatus: PAYMENT_STATUS.PAID,
    shippingStatus: SHIPPING_STATUS.SHIPPED,
    isStockReverted: false,
  },
  CONFIRMED: {
    orderStatus: ORDER_STATUS.CONFIRMED,
    paymentStatus: PAYMENT_STATUS.PAID,
    shippingStatus: SHIPPING_STATUS.PENDING,
    isStockReverted: false,
  },
  CANCELLED: {
    orderStatus: ORDER_STATUS.CANCELLED,
    paymentStatus: PAYMENT_STATUS.REFUND_PENDING,
    shippingStatus: SHIPPING_STATUS.CANCELLED,
    isStockReverted: true,
  },
  REFUNDED: {
    orderStatus: ORDER_STATUS.CANCELLED,
    paymentStatus: PAYMENT_STATUS.REFUNDED,
    shippingStatus: SHIPPING_STATUS.CANCELLED,
    isStockReverted: true,
  },
} as const;

const getRandomItem = <T>(arr: T[]): T =>
  arr[Math.floor(Math.random() * arr.length)];

const getRandomDate = (): Date => {
  const start = new Date("2024-01-01").getTime();
  const end = new Date().getTime();
  return new Date(start + Math.random() * (end - start));
};

function selectRandomProducts(products: ProductDocument[]): ProductDocument[] {
  const count = Math.min(Math.floor(Math.random() * 3) + 1, products.length);
  return [...products].sort(() => Math.random() - 0.5).slice(0, count);
}

function buildOrderSnapshot(products: ProductDocument[]): {
  snapshot: IOrderItem[];
  subTotal: number;
} {
  const selectedProducts = selectRandomProducts(products);

  let subTotal = 0;
  const snapshot: IOrderItem[] = selectedProducts.map((product) => {
    const quantity = Math.floor(Math.random() * 3) + 1;
    const lineTotal = quantity * product.price;
    subTotal += lineTotal;

    return {
      productId: product._id,
      quantity,
      unitPrice: product.price,
      name: product.name,
      imageUrl: product.images?.[0] || "",
      lineTotal,
    };
  });

  return { snapshot, subTotal };
}

function buildStatusHistories(
  userId: string,
  createdAt: Date,
  orderStatus: string,
  paymentStatus: string,
  shippingStatus: string,
) {
  const createdAtMs = createdAt.getTime();

  return {
    orderStatusHistory: [
      { status: "CREATED", at: createdAt, by: userId },
      { status: orderStatus, at: new Date(createdAtMs + 60000), by: userId },
    ],
    shippingStatusHistory: [
      {
        status: shippingStatus,
        at: new Date(createdAtMs + 120000),
        by: userId,
      },
    ],
    paymentStatusHistory: [
      { status: "PENDING", at: createdAt, by: userId },
      { status: paymentStatus, at: new Date(createdAtMs + 30000), by: userId },
    ],
  };
}

function createSingleMockOrder(
  type: OrderType,
  users: UserDocument[],
  products: ProductDocument[],
) {
  const user = getRandomItem(users);
  const address = getRandomItem(ADDRESSES);
  const config = ORDER_STATUS_CONFIGS[type];
  const createdAt = getRandomDate();
  const userId = user._id.toString();

  const { snapshot, subTotal } = buildOrderSnapshot(products);
  const histories = buildStatusHistories(
    userId,
    createdAt,
    config.orderStatus,
    config.paymentStatus,
    config.shippingStatus,
  );

  return {
    currency: "INR",
    userId,
    email: user.email,
    orderSnapshot: snapshot,
    subTotal,
    isStockReverted: config.isStockReverted,
    orderStatus: config.orderStatus,
    paymentStatus: config.paymentStatus,
    shippingStatus: config.shippingStatus,
    paymentDetails: {
      poePaymentId: `poe_${crypto.randomUUID()}`,
      gateway: "razorpay",
      paymentMethod: "card",
      failureCode: null,
      failureReason: null,
      failureDescription: null,
    },
    ...histories,
    shippingAddress: {
      name: user.name,
      address: address.address,
      city: address.city,
      state: address.state,
      country: "India",
      pincode: address.pincode,
      phone: address.phone,
    },
    createdAt,
    updatedAt: new Date(createdAt.getTime() + 180000),
  };
}

async function seedOrders(): Promise<number> {
  console.log("Fetching regular users...");
  const users = await UserModel.find({
    role: { $nin: ["admin", "demo-admin"] },
  });

  if (users.length === 0) {
    console.warn(
      "⚠ No regular users found in DB! Please seed users before seeding orders.",
    );
    return 0;
  }
  console.log(`✓ Found ${users.length} eligible user(s).`);

  console.log("Fetching products...");
  const products = await ProductModel.find({});
  if (products.length === 0) {
    console.warn(
      "⚠ No products found in DB! Please seed products before seeding orders.",
    );
    return 0;
  }
  console.log(`✓ Found ${products.length} eligible product(s).`);

  console.log("\nGenerating mock orders based on distribution plan...");
  const orders: any[] = [];
  for (const { type, count } of ORDER_DISTRIBUTION) {
    for (let i = 0; i < count; i++) {
      orders.push(createSingleMockOrder(type, users, products));
    }
    console.log(`  - Generated ${count} [${type}] orders`);
  }

  console.log(`\nClearing existing orders collection...`);
  await OrderModel.deleteMany({});

  console.log(`Inserting ${orders.length} orders into database...`);
  await OrderModel.create(orders);

  console.log(`✓ Inserted ${orders.length} mock orders successfully.`);
  return orders.length;
}

async function runSeeder(): Promise<void> {
  if (!process.env.MONGO_URI) {
    console.error("Error: MONGO_URI is not defined in environment variables");
    process.exit(1);
  }

  try {
    console.log("Connecting to MongoDB...");
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB successfully.\n");

    await seedOrders();

    await mongoose.disconnect();
    console.log("\nDatabase connection closed.");
    process.exit(0);
  } catch (err) {
    console.error("Failed to seed orders:", err);
    process.exit(1);
  }
}

if (process.argv[1]?.includes("seedOrders")) {
  runSeeder();
}

export {
  selectRandomProducts,
  buildOrderSnapshot,
  buildStatusHistories,
  createSingleMockOrder,
  seedOrders,
  runSeeder,
};
