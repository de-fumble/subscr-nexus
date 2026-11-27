import { AlertTriangle, ArrowLeftRight, Banknote, CreditCard, LayoutDashboard, RotateCcw, Settings, TrendingUp, Users, Wallet } from "lucide-react";
import type { TourStep } from "./GuidedTour";

/** Sidebar items are tagged nav:<url>, bottom bar tabs mnav:<url> */
const nav = (url: string) => [`nav:${url}`, `mnav:${url}`];

/** The core of Recurra, in the order a new organisation tends to need it */
export const RECURRA_TOUR: TourStep[] = [
  {
    id: "welcome",
    icon: LayoutDashboard,
    title: "Welcome to Recurra",
    body: "A quick look at the parts of Recurra you'll use most. It takes about a minute. Use the arrow keys or the buttons to move through it.",
  },
  {
    id: "revenue",
    icon: Wallet,
    targets: ["overview-hero"],
    title: "Your revenue at a glance",
    body: "Total revenue is everything customers have paid you, minus refunds. Hide figures when you're sharing your screen, or export a monthly revenue spreadsheet from here.",
  },
  {
    id: "kpis",
    icon: Users,
    targets: ["overview-kpis"],
    title: "Today's numbers",
    body: "Active subscriptions and payment issues. Tap any card to jump straight to the people or payments behind it.",
  },
  {
    id: "collections",
    icon: TrendingUp,
    targets: ["overview-collections"],
    title: "Collections and plans",
    body: "See what you've collected over the last 7, 30 or 90 days, and which plans bring the money in.",
  },
  {
    id: "plans",
    icon: CreditCard,
    targets: nav("/plans"),
    title: "Plans",
    body: "Create subscription plans that bill customers automatically every day, week, month or year. Share a plan's link or your Plans Hub so customers can subscribe.",
  },
  {
    id: "payments",
    icon: Banknote,
    targets: nav("/payments"),
    title: "Standard Payments",
    body: "Reusable payment links for one-off charges, like a fee or a deposit. Quick Checkout makes an instant QR code for a customer standing in front of you.",
  },
  {
    id: "transactions",
    icon: ArrowLeftRight,
    targets: nav("/dashboard/transactions"),
    title: "All Transactions",
    body: "Every payment in one list, with refunds shown against the payment they belong to. Search, filter and download it as a spreadsheet.",
  },
  {
    id: "failed",
    icon: AlertTriangle,
    targets: nav("/dashboard/failed-payments"),
    title: "Failed payments",
    body: "Declined cards and abandoned checkouts, so you can follow up. The Auto Retry Queue charges failed subscriptions again for you.",
  },
  {
    id: "refunds",
    icon: RotateCcw,
    targets: nav("/dashboard/refunds"),
    title: "Refund Monitor",
    body: "Track refunds and their status. Only refunds that go through are taken off your revenue.",
  },
  {
    id: "subscribers",
    icon: Users,
    targets: nav("/dashboard/subscribers"),
    title: "Subscribers",
    body: "Everyone subscribed to your plans: their status, when they next pay and their payment history.",
  },
  {
    id: "analytics",
    icon: TrendingUp,
    targets: nav("/dashboard/analytics"),
    title: "Analytics",
    body: "Monthly revenue, recurring revenue, churn and revenue per subscriber, with an AI report that explains what's changing.",
  },
  {
    id: "settings",
    icon: Settings,
    targets: nav("/dashboard/settings"),
    title: "Settings",
    body: "Connect your Paystack keys, or request Recurra's platform key, before you take payments. Your organisation details and verification live here too.",
  },
];
