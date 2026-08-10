import type { LucideIcon } from "lucide-react";
import { BanknoteIcon, HandCoinsIcon, WalletIcon } from "lucide-react";

import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatCashMoney } from "@/lib/cash/cash-transaction-display";
import type { CashBalances } from "@/lib/cash/compute-cash-balances";

export function CashDrawerSummaryCards({ balances }: { balances: CashBalances }) {
  const cards: {
    label: string;
    value: string;
    amount: number;
    icon: LucideIcon;
  }[] = [
    {
      label: "Total Cash",
      value: formatCashMoney(balances.totalCash),
      amount: balances.totalCash,
      icon: WalletIcon,
    },
    {
      label: "Drawer Cash",
      value: formatCashMoney(balances.drawerCash),
      amount: balances.drawerCash,
      icon: BanknoteIcon,
    },
    {
      label: "Total Deposited",
      value: formatCashMoney(balances.netOwnerDeposit),
      amount: balances.netOwnerDeposit,
      icon: HandCoinsIcon,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-3 dark:*:data-[slot=card]:bg-card">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Card key={card.label} className="@container/card">
            <CardHeader>
              <CardDescription className="flex items-center gap-1.5">
                <Icon className="size-4 shrink-0" aria-hidden />
                {card.label}
              </CardDescription>
              <CardTitle
                className={`text-2xl font-semibold tabular-nums @[250px]/card:text-3xl ${
                  card.amount < 0 ? "text-destructive" : ""
                }`}
              >
                {card.value}
              </CardTitle>
            </CardHeader>
          </Card>
        );
      })}
    </div>
  );
}
