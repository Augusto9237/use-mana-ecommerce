"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Input } from "@/components/ui/input";

export function OrderPeriodFilter() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const month = searchParams.get("month") || "";

  const handleMonthChange = (month: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (month) {
      params.set("month", month);
    } else {
      params.delete("month");
    }
    if (params.has("page")) params.set("page", "1");
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  return (
    <Input
      aria-label="Filtrar por mês"
      type="month"
      value={month}
      onChange={(event) => handleMonthChange(event.target.value)}
      className="w-full max-sm:max-w-[120px] bg-border md:w-[180px] dark:text-white dark:[&::-webkit-calendar-picker-indicator]:invert"
    />
  );
}