/**
 * The categories a new account starts with. From then on they are ordinary ones. A
 * migration added the same ones to the accounts that existed before.
 */
export const INITIAL_CATEGORIES = [
  { type: "EXPENSE", name: "Essentials", slug: "essentials", color: "#3B82F6" },
  { type: "EXPENSE", name: "Groceries", slug: "groceries", color: "#22C55E" },
  { type: "EXPENSE", name: "Food & Drinks", slug: "food-drinks", color: "#F59E0B" },
  { type: "EXPENSE", name: "Food Delivery", slug: "food-delivery", color: "#F97316" },
  { type: "EXPENSE", name: "Transportation", slug: "transportation", color: "#06B6D4" },
  { type: "EXPENSE", name: "Shopping", slug: "shopping", color: "#EC4899" },
  { type: "EXPENSE", name: "Health & Fitness", slug: "health-fitness", color: "#EF4444" },
  { type: "EXPENSE", name: "Subscriptions", slug: "subscriptions", color: "#8B5CF6" },
  { type: "EXPENSE", name: "Travel", slug: "travel", color: "#14B8A6" },
  { type: "EXPENSE", name: "Education", slug: "education", color: "#6366F1" },
  {
    type: "EXPENSE",
    name: "Gifts & Donations",
    slug: "gifts-donations",
    color: "#E879F9",
  },
  { type: "EXPENSE", name: "Other", slug: "other", color: "#64748B" },
  {
    type: "INCOME",
    name: "Salary & Contracting",
    slug: "salary-contracting",
    color: "#22C55E",
  },
  {
    type: "INCOME",
    name: "Freelance & Side Projects",
    slug: "freelance-side-projects",
    color: "#84CC16",
  },
  { type: "INCOME", name: "Other Income", slug: "other-income", color: "#64748B" },
];
