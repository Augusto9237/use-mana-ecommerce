"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface OrderPeriodFilterProps
  extends Omit<React.ComponentProps<"input">, "type" | "value" | "onChange"> {
  className?: string;
}

export function OrderPeriodFilter({
  className,
  ...props
}: OrderPeriodFilterProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const month = searchParams.get("month") || "";

  const handleMonthChange = (nextMonth: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (nextMonth) {
      params.set("month", nextMonth);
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
      className={cn(
        "w-full max-sm:max-w-10 bg-border md:w-[180px] dark:text-white dark:[&::-webkit-calendar-picker-indicator]:invert",
        className
      )}
      {...props}
    />
  );
}