import mongoose from "mongoose";
const { Schema, models, model } = mongoose;
export const User = models.User || model("User", new Schema({
  name: String, email: { type: String, unique: true }, hash: String,
  role: { type: String, enum: ["owner","manager","cashier","stock"], default: "cashier" },
  extra: [String], denied: [String], active: { type: Boolean, default: true }
}, { timestamps: true }));
const P = new Schema({
  sku: { type: String, unique: true }, name: String, brand: String, size: String, master: String, wholesale: { type: Number, default: 0 }, unit: { type: String, default: "pc" },
  pattern: String, category: String, price: Number, cost: Number,
  stock: { type: Number, default: 0, min: 0 }, reorderLevel: { type: Number, default: 4 },
  image: String
}, { timestamps: true });
P.index({ name: "text", brand: "text", size: "text", sku: "text" });
P.index({ brand: 1, size: 1 }); P.index({ master: 1, name: 1 });
export const Product = models.Product || model("Product", P);
export const Customer = models.Customer || model("Customer", new Schema({
  name: { type: String, required: true },
  phone: { type: String, default: "" },
  address: { type: String, default: "" },
  tag: { type: String, enum: ["Retail", "Garage", "Fleet", "Mechanic"], default: "Retail" },
  notes: { type: String, default: "" },
  preferredPriceList: { type: String, enum: ["retail", "wholesale"], default: "retail" },
  totalDue: { type: Number, default: 0, min: 0 }
}, { timestamps: true }));

export const Counter = models.Counter || model("Counter", new Schema({
  _id: String,
  seq: { type: Number, default: 0 },
}));

export const DuePayment = models.DuePayment || model("DuePayment", new Schema({
  customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true },
  amount: { type: Number, required: true },
  method: { type: String, default: "cash" },
  note: { type: String, default: "" },
  allocations: [{ sale: Schema.Types.ObjectId, amount: Number }],
  by: Schema.Types.ObjectId
}, { timestamps: true }));

export const Sale = models.Sale || model("Sale", new Schema({
  billNumber: { type: String, unique: true, sparse: true },
  items: [{
    product: Schema.Types.ObjectId,
    name: String,
    qty: Number,
    returnedQty: { type: Number, default: 0 },
    listPrice: Number,
    price: Number,
    cost: Number,
    priceList: { type: String, default: "retail" },
    priceChangedBy: Schema.Types.ObjectId,
  }],
  subtotal: Number,
  discount: { type: Number, default: 0 },
  total: Number,
  status: { type: String, default: "completed" },
  voidedBy: Schema.Types.ObjectId,
  voidedAt: Date,
  voidReason: String,
  paid: { type: Number, default: 0 },
  due: { type: Number, default: 0 },
  payments: [{ method: { type: String, default: "cash" }, amount: { type: Number, default: 0 }, at: { type: Date, default: Date.now } }],
  dueDate: Date,
  reminderDate: Date,
  requestId: { type: String, unique: true, sparse: true },
  customer: Schema.Types.ObjectId,
  customerName: String,
  method: { type: String, default: "cash" }, kind: { type: String, default: "retail" }, by: Schema.Types.ObjectId
}, { timestamps: true }));

export const StockLog = models.StockLog || model("StockLog", new Schema({ product: Schema.Types.ObjectId, productId: Schema.Types.ObjectId, qty: Number, cost: Number, kind: String, note: { type: String, default: "" }, by: Schema.Types.ObjectId }, { timestamps: true }));
