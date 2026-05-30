export const products = [
  { id: 1,  name: "Espresso",           category: "Coffee",    price: 4500,  cost: 1200, image: "☕", stock: 100, unit: "cups" },
  { id: 2,  name: "Americano",          category: "Coffee",    price: 5500,  cost: 1400, image: "🫖", stock: 100, unit: "cups" },
  { id: 3,  name: "Latte",              category: "Coffee",    price: 8000,  cost: 2200, image: "☕", stock: 100, unit: "cups" },
  { id: 4,  name: "Cappuccino",         category: "Coffee",    price: 7500,  cost: 2000, image: "☕", stock: 100, unit: "cups" },
  { id: 5,  name: "Flat White",         category: "Coffee",    price: 8500,  cost: 2400, image: "🍶", stock: 100, unit: "cups" },
  { id: 6,  name: "Mocha",              category: "Coffee",    price: 9000,  cost: 2800, image: "🍫", stock: 100, unit: "cups" },
  { id: 7,  name: "Caramel Macchiato",  category: "Coffee",    price: 10000, cost: 3200, image: "🍯", stock: 100, unit: "cups" },
  { id: 8,  name: "Cold Brew",          category: "Coffee",    price: 9500,  cost: 2500, image: "🥤", stock: 100, unit: "cups" },
  { id: 9,  name: "Milk Tea",            category: "Tea",       price: 7000,  cost: 1800, image: "🧋", stock: 100, unit: "cups" },
  { id: 10, name: "Matcha Latte",       category: "Tea",       price: 9000,  cost: 3000, image: "🍵", stock: 100, unit: "cups" },
  { id: 11, name: "Jasmine Tea",        category: "Tea",       price: 5000,  cost: 1000, image: "🌸", stock: 100, unit: "cups" },
  { id: 12, name: "Oolong Tea",         category: "Tea",       price: 5500,  cost: 1200, image: "🫖", stock: 100, unit: "cups" },
  { id: 13, name: "Mango Smoothie",     category: "Smoothies", price: 8500,  cost: 2800, image: "🥭", stock: 100, unit: "cups" },
  { id: 14, name: "Berry Blast",        category: "Smoothies", price: 9000,  cost: 3000, image: "🍓", stock: 100, unit: "cups" },
  { id: 15, name: "Green Detox",        category: "Smoothies", price: 9500,  cost: 3200, image: "🥝", stock: 100, unit: "cups" },
  { id: 16, name: "Chocolate Brownie",  category: "Desserts",  price: 7000,  cost: 2000, image: "🍫", stock: 30,  unit: "pcs"  },
  { id: 17, name: "Cheesecake Slice",   category: "Desserts",  price: 9000,  cost: 2800, image: "🍰", stock: 20,  unit: "pcs"  },
  { id: 18, name: "Croissant",          category: "Snacks",    price: 5000,  cost: 1500, image: "🥐", stock: 25,  unit: "pcs"  },
  { id: 19, name: "Banana Bread",       category: "Snacks",    price: 6000,  cost: 1800, image: "🍞", stock: 18,  unit: "pcs"  },
  { id: 20, name: "Avocado Toast",      category: "Snacks",    price: 10000, cost: 3500, image: "🥑", stock: 12,  unit: "pcs"  },
];

export const categories = ["All", "Coffee", "Tea", "Smoothies", "Desserts", "Snacks"];

export const ingredients = [
  { id: 1,  name: "Coffee Beans (Arabica)", unit: "kg",     stock: 4.5, minStock: 3,   maxStock: 15,   cost: 85000,  supplier: "Highland Roasters", expiry: "2026-06-15" },
  { id: 2,  name: "Whole Milk",             unit: "L",      stock: 8,   minStock: 10,  maxStock: 30,   cost: 6500,   supplier: "Fresh Farm Co.",    expiry: "2026-06-02" },
  { id: 3,  name: "Oat Milk",               unit: "L",      stock: 3.5, minStock: 5,   maxStock: 20,   cost: 12000,  supplier: "Plant Bliss",       expiry: "2026-07-10" },
  { id: 4,  name: "Sugar (White)",          unit: "kg",     stock: 12,  minStock: 5,   maxStock: 25,   cost: 4500,   supplier: "Sweet Supply",      expiry: "2027-01-01" },
  { id: 5,  name: "Vanilla Syrup",          unit: "bottle", stock: 3,   minStock: 4,   maxStock: 12,   cost: 28000,  supplier: "Monin KH",          expiry: "2026-12-01" },
  { id: 6,  name: "Caramel Syrup",          unit: "bottle", stock: 2,   minStock: 4,   maxStock: 12,   cost: 28000,  supplier: "Monin KH",          expiry: "2026-12-01" },
  { id: 7,  name: "Chocolate Syrup",        unit: "bottle", stock: 1,   minStock: 3,   maxStock: 10,   cost: 26000,  supplier: "Monin KH",          expiry: "2026-11-15" },
  { id: 8,  name: "Matcha Powder",          unit: "kg",     stock: 0.8, minStock: 1,   maxStock: 5,    cost: 120000, supplier: "Japan Green Co.",   expiry: "2026-09-01" },
  { id: 9,  name: "Ice",                    unit: "kg",     stock: 25,  minStock: 15,  maxStock: 50,   cost: 800,    supplier: "Ice Plus",          expiry: "2026-05-29" },
  { id: 10, name: "Paper Cups (Medium)",    unit: "pcs",    stock: 180, minStock: 200, maxStock: 1000, cost: 250,    supplier: "PackRight",         expiry: null },
  { id: 11, name: "Paper Cups (Large)",     unit: "pcs",    stock: 95,  minStock: 150, maxStock: 800,  cost: 350,    supplier: "PackRight",         expiry: null },
  { id: 12, name: "Cup Lids",               unit: "pcs",    stock: 320, minStock: 300, maxStock: 1500, cost: 120,    supplier: "PackRight",         expiry: null },
  { id: 13, name: "Whipping Cream",         unit: "L",      stock: 2.5, minStock: 3,   maxStock: 10,   cost: 22000,  supplier: "Fresh Farm Co.",    expiry: "2026-06-03" },
  { id: 14, name: "Cocoa Powder",           unit: "kg",     stock: 1.2, minStock: 1,   maxStock: 5,    cost: 38000,  supplier: "Choco World",       expiry: "2026-10-01" },
  { id: 15, name: "Plastic Cups",          unit: "pcs",    stock: 150, minStock: 100, maxStock: 500,  cost: 150,    supplier: "PackRight",         expiry: null },
];

export const hourlyData = [
  { hour: "6AM",  orders: 12, revenue: 86400  },
  { hour: "7AM",  orders: 28, revenue: 201600 },
  { hour: "8AM",  orders: 45, revenue: 324000 },
  { hour: "9AM",  orders: 38, revenue: 273600 },
  { hour: "10AM", orders: 22, revenue: 158400 },
  { hour: "11AM", orders: 18, revenue: 129600 },
  { hour: "12PM", orders: 35, revenue: 252000 },
  { hour: "1PM",  orders: 30, revenue: 216000 },
  { hour: "2PM",  orders: 20, revenue: 144000 },
  { hour: "3PM",  orders: 25, revenue: 180000 },
  { hour: "4PM",  orders: 42, revenue: 302400 },
  { hour: "5PM",  orders: 48, revenue: 345600 },
  { hour: "6PM",  orders: 35, revenue: 252000 },
  { hour: "7PM",  orders: 22, revenue: 158400 },
  { hour: "8PM",  orders: 14, revenue: 100800 },
  { hour: "9PM",  orders: 8,  revenue: 57600  },
];

export const weeklyRevenue = [
  { day: "Mon", revenue: 1010400, orders: 112 },
  { day: "Tue", revenue: 942000,  orders: 98  },
  { day: "Wed", revenue: 1104000, orders: 124 },
  { day: "Thu", revenue: 1368000, orders: 148 },
  { day: "Fri", revenue: 1752000, orders: 192 },
  { day: "Sat", revenue: 1944000, orders: 210 },
  { day: "Sun", revenue: 1656000, orders: 178 },
];

export const monthlyRevenue = [
  { month: "Jan", revenue: 34200000, profit: 11760000 },
  { month: "Feb", revenue: 31440000, profit: 10560000 },
  { month: "Mar", revenue: 37200000, profit: 13440000 },
  { month: "Apr", revenue: 35760000, profit: 12480000 },
  { month: "May", revenue: 39000000, profit: 14160000 },
  { month: "Jun", revenue: 40920000, profit: 15120000 },
];

export const topProducts = [
  { name: "Latte",             sales: 342, revenue: 2736000, trend: 12  },
  { name: "Cappuccino",        sales: 298, revenue: 2235000, trend: 8   },
  { name: "Americano",         sales: 276, revenue: 1518000, trend: -3  },
  { name: "Caramel Macchiato", sales: 245, revenue: 2450000, trend: 18  },
  { name: "Matcha Latte",      sales: 198, revenue: 1782000, trend: 24  },
];

export const categoryRevenue = [
  { name: "Coffee",    value: 58, color: "#C8965A" },
  { name: "Tea",       value: 18, color: "#10B981" },
  { name: "Smoothies", value: 12, color: "#3B82F6" },
  { name: "Desserts",  value: 7,  color: "#F59E0B" },
  { name: "Snacks",    value: 5,  color: "#8B5CF6" },
];

export const aiInsights = [
  {
    id: 1,
    type: "trend",
    priority: "high",
    icon: "📈",
    title: "Friday Latte Surge",
    description: "Latte sales increase by 35% every Friday afternoon (3–6 PM). Consider preparing extra milk and espresso shots.",
    action: "Pre-brew 20 extra shots from 2:30 PM on Fridays",
    impact: "+280,000 ៛ (~$68) potential revenue",
  },
  {
    id: 2,
    type: "waste",
    priority: "medium",
    icon: "💡",
    title: "Reduce Milk Waste After 7 PM",
    description: "Milk usage drops 60% after 7 PM but staff continue preparing full batches. Smaller batches advised.",
    action: "Prepare 50% smaller milk batches after 7 PM",
    impact: "-34,000 ៛ (~$8.3) / week waste reduction",
  },
  {
    id: 3,
    type: "stock",
    priority: "high",
    icon: "⚠️",
    title: "Chocolate Syrup Critical",
    description: "Chocolate syrup is unusually high this week — 2.3× above average. Current stock lasts ~2 days.",
    action: "Order 6 bottles immediately from Monin KH",
    impact: "Prevent stockout in 48 hours",
  },
  {
    id: 4,
    type: "opportunity",
    priority: "medium",
    icon: "🎯",
    title: "Matcha Underpromotion",
    description: "Matcha products generate a 67% profit margin but receive minimal promotional placement. Sales growing 24% month-over-month.",
    action: "Feature Matcha Latte as 'Special of the Week'",
    impact: "+420,000 ៛ (~$102) estimated monthly revenue",
  },
  {
    id: 5,
    type: "forecast",
    priority: "low",
    icon: "🔮",
    title: "Tomorrow's Ingredient Forecast",
    description: "Based on tomorrow being Friday + expected weather (28°C), Cold Brew and Smoothie demand will spike ~40%.",
    action: "Increase ice stock by 15 kg and prep 3 extra smoothie base portions",
    impact: "Avoid 12 potential lost sales",
  },
  {
    id: 6,
    type: "analysis",
    priority: "low",
    icon: "📊",
    title: "Slow Seller: Green Detox",
    description: "Green Detox Smoothie averages only 3 sales/day vs 18 for Mango Smoothie. High ingredient cost reduces its contribution.",
    action: "Consider bundling with Avocado Toast or offering a trial discount",
    impact: "Improve utilization of spinach & celery stock",
  },
];

export const customers = [
  { id: 1, name: "Sophea Phal",     phone: "012-234-5678", email: "sophea@gmail.com",   points: 1240, tier: "Gold",     visits: 87,  lastVisit: "2026-05-28", totalSpent: 1542000, favoriteItem: "Caramel Macchiato" },
  { id: 2, name: "Dara Meng",       phone: "089-876-5432", email: "dara@mail.com",       points: 850,  tier: "Silver",   visits: 54,  lastVisit: "2026-05-27", totalSpent: 985000,  favoriteItem: "Americano"         },
  { id: 3, name: "Chanthy Ros",     phone: "062-345-6789", email: "chanthy@gmail.com",   points: 2100, tier: "Platinum", visits: 143, lastVisit: "2026-05-28", totalSpent: 2875000, favoriteItem: "Latte"             },
  { id: 4, name: "Bopha Keo",       phone: "095-111-2233", email: "bopha@mail.com",      points: 320,  tier: "Bronze",   visits: 22,  lastVisit: "2026-05-24", totalSpent: 384000,  favoriteItem: "Matcha Latte"       },
  { id: 5, name: "Virak Chea",      phone: "087-654-3210", email: "virak@gmail.com",     points: 1560, tier: "Gold",     visits: 105, lastVisit: "2026-05-28", totalSpent: 1920000, favoriteItem: "Cold Brew"          },
  { id: 6, name: "Sreymom Lim",     phone: "091-223-3445", email: "sreymom@mail.com",    points: 480,  tier: "Silver",   visits: 31,  lastVisit: "2026-05-26", totalSpent: 562000,  favoriteItem: "Milk Tea"      },
];

export const recentOrders = [
  { id: "ORD-1042", time: "14:32", items: ["Latte", "Croissant"],              total: 13000, payment: "QR",   table: "T3"      },
  { id: "ORD-1041", time: "14:28", items: ["Americano", "Americano"],          total: 11000, payment: "Cash", table: "Takeaway" },
  { id: "ORD-1040", time: "14:15", items: ["Matcha Latte", "Cheesecake Slice"],total: 18000, payment: "Card", table: "T1"      },
  { id: "ORD-1039", time: "14:02", items: ["Cold Brew"],                       total: 9500,  payment: "QR",   table: "Takeaway" },
  { id: "ORD-1038", time: "13:55", items: ["Caramel Macchiato", "Banana Bread"],total: 16000, payment: "Cash", table: "T5"      },
];

export const heatmapData = [
  { day: "Mon", "6AM": 2, "8AM": 8,  "10AM": 5, "12PM": 7,  "2PM": 4, "4PM": 9,  "6PM": 7,  "8PM": 3 },
  { day: "Tue", "6AM": 3, "8AM": 9,  "10AM": 4, "12PM": 8,  "2PM": 5, "4PM": 8,  "6PM": 6,  "8PM": 2 },
  { day: "Wed", "6AM": 2, "8AM": 10, "10AM": 6, "12PM": 9,  "2PM": 6, "4PM": 10, "6PM": 8,  "8PM": 3 },
  { day: "Thu", "6AM": 4, "8AM": 12, "10AM": 7, "12PM": 11, "2PM": 7, "4PM": 11, "6PM": 9,  "8PM": 4 },
  { day: "Fri", "6AM": 5, "8AM": 14, "10AM": 8, "12PM": 10, "2PM": 8, "4PM": 15, "6PM": 12, "8PM": 6 },
  { day: "Sat", "6AM": 6, "8AM": 16, "10AM": 9, "12PM": 14, "2PM": 10,"4PM": 16, "6PM": 13, "8PM": 7 },
  { day: "Sun", "6AM": 5, "8AM": 13, "10AM": 8, "12PM": 12, "2PM": 9, "4PM": 13, "6PM": 11, "8PM": 5 },
];
