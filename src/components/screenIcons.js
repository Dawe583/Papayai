import { createContext } from "react";
import {
  Activity, ArrowLeftRight, BriefcaseBusiness, ChartNoAxesCombined, CheckSquare,
  Coins, Flame, FolderArchive, GitCompareArrows, HandCoins, HardDrive, Inbox,
  Landmark, LayoutDashboard, PieChart, ReceiptText, Rocket, Search, Settings,
  SlidersHorizontal, Star, TrendingUp, Users, Wallet,
} from "lucide-react";

/* Stejna ikona v navigaci, vyhledavani, nahledu doku i prazdnem stavu. */
export const SCREEN_ICONS = {
  dashboard: LayoutDashboard, growth: Rocket, jobs: BriefcaseBusiness,
  tasks: CheckSquare, clients: Users, documents: FolderArchive,
  activity: Activity, insights: ChartNoAxesCombined, tax: Landmark,
  cash: Wallet, expenses: ReceiptText, collections: HandCoins, assets: HardDrive,
  portfolio: PieChart, markets: TrendingUp, trends: Flame, screener: SlidersHorizontal,
  compare: GitCompareArrows, watchlist: Star, converter: ArrowLeftRight,
  search: Search, settings: Settings, coin: Coins,
};

export const CurrentScreenIcon = createContext(Inbox);
