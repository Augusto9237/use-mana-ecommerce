"use client";

import { LogInIcon, LogOutIcon, MapPinHouse, MenuIcon, Package, Search, Settings } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { authClient } from "@/lib/auth-client";

import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { Button } from "../ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "../ui/sheet";

import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu"

import { Cart } from "./cart";
import { InputSearch } from "./input-search";
import { AuthenticationModal } from "./authentication-modal";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

type genderTable = {
  id: string;
  name: string;
  createdAt: Date;
};

type collectionTable = {
  id: string;
  name: string;
  slug: string;
  createdAt: Date;
};

interface HeaderProps {
  genreProducts: genderTable[];
  collectionProducts: collectionTable[];
}


export const Header = ({ genreProducts, collectionProducts }: HeaderProps) => {
  const pathname = usePathname();
  const { data: session } = authClient.useSession();

  if (pathname.startsWith("/admin")) {
    return null;
  }

  return (
    <div className="fixed top-0 inset-x-0 w-full flex z-50 flex-col">
      <header className="p-5 backdrop-blur-md bg-card/70 w-full border-b border-border/50">
        <div className="flex items-center gap-3 justify-between mx-auto w-full max-w-screen-xl xl:px-5">
          <Link href="/" className="h-9 max-w-36 overflow-hidden flex">
            <Image
              src="/logo-lg.png"
              alt="Use Mana Logo"
              width={112}
              height={74}
              className="object-cover"
            />
          </Link>


          <div className="max-sm:hidden w-full max-w-sm">
            <InputSearch />
          </div>


          <div className="flex items-center gap-3 md:gap-6 ">
            <DropdownMenu>
              <DropdownMenuTrigger asChild className="sm:hidden">
                <Button size="icon" variant="outline">
                  <Search />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center" className="w-[100dvw] bg-card/70 backdrop-blur-md border-0 px-5 py-2 mt-5 ring-0 rounded-none sm:hidden">
                <InputSearch />
              </DropdownMenuContent>
            </DropdownMenu>
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" className="hover:bg-foreground">
                  <MenuIcon />
                </Button>
              </SheetTrigger>
              <SheetContent>
                <SheetHeader>
                  <SheetTitle className="text-muted-foreground">Menu</SheetTitle>
                </SheetHeader>
                <div className="px-5">
                  {session?.user ? (
                    <>
                      <div className="flex flex-col gap-6">
                        <div className="flex justify-between">
                          <div className="flex items-center gap-3">
                            <Avatar>
                              <AvatarImage
                                src={session?.user?.image as string | undefined}
                              />
                              <AvatarFallback>
                                {session?.user?.name?.split(" ")?.[0]?.[0]}
                                {session?.user?.name?.split(" ")?.[1]?.[0]}
                              </AvatarFallback>
                            </Avatar>

                            <div>
                              <h3 className="font-semibold">{session?.user?.name}</h3>
                              <span className="text-muted-foreground block text-xs">
                                {session?.user?.email}
                              </span>
                            </div>
                          </div>
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() => authClient.signOut()}
                          >
                            <LogOutIcon />
                          </Button>
                        </div>
                        <Link href="/my-orders" className="flex items-center gap-3 font-semibold">
                          <Package />
                          Meus Pedidos
                        </Link>

                        <Link href="/addreses" className="flex items-center gap-3 font-semibold">
                          <MapPinHouse />
                          Meus Endereços
                        </Link>

                        {session?.user?.role === "admin" && (
                          <Link href="/admin" className="flex items-center gap-3 font-semibold text-primary">
                            <Settings />
                            Painel Admin
                          </Link>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center justify-between">
                      <h2 className="font-semibold">Olá. Faça seu login!</h2>
                      <AuthenticationModal />
                    </div>
                  )}
                </div>
              </SheetContent>
            </Sheet>
            <Cart />
          </div>
        </div>
      </header>

      <div className="flex relative backdrop-blur-md bg-card/70 mx-auto w-full shadow-md">
        <div className="flex w-full gap-2  mx-auto w-full max-w-screen-xl px-5 py-1">
          <NavigationMenu>
            <NavigationMenuList className="gap-2">
              <NavigationMenuItem>
                <NavigationMenuTrigger className="h-7">Coleções</NavigationMenuTrigger>
                <NavigationMenuContent>
                  {collectionProducts.map((collection) => (
                    <NavigationMenuLink key={collection.id} href={`/collections/${collection.slug}`}>
                      {collection.name}
                    </NavigationMenuLink>
                  ))}
                </NavigationMenuContent>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>
          <NavigationMenu>
            <NavigationMenuList className="gap-2">
              <NavigationMenuItem>
                <NavigationMenuTrigger className="h-7">Gênero</NavigationMenuTrigger>
                <NavigationMenuContent>
                  {genreProducts.map((genre) => (
                    <NavigationMenuLink key={genre.id}>{genre.name}</NavigationMenuLink>
                  ))}
                </NavigationMenuContent>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>
          <Link href="/offers" className="flex items-center gap-2 font-semibold text-primary">
            <span>Ofertas</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
