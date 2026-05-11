"use client";

import * as React from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Sidebar } from "@/components/layout/sidebar";
import { SearchBox } from "@/components/layout/search-box";
import { ModeToggle } from "@/components/mode-toggle";

export function Topbar({ action }: { action?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <Sheet>
        <SheetTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Mở menu"
            />
          }
        >
          <Menu className="size-5" />
        </SheetTrigger>
        <SheetContent side="left" className="w-64 p-4">
          <SheetTitle className="sr-only">Điều hướng</SheetTitle>
          <Sidebar />
        </SheetContent>
      </Sheet>

      <SearchBox />

      <div className="ml-auto flex items-center gap-2">
        {action}
        <ModeToggle />
      </div>
    </header>
  );
}
