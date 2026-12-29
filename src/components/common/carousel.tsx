"use client";

import * as React from "react";
import {
  Carousel,
  type CarouselApi,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import AutoScroll from "embla-carousel-auto-scroll";
import { Progress } from "@/components/ui/progress";
import Image from "next/image";
import Link from "next/link";

interface promotions {
  id: string;
  createdAt: Date;
  description: string;
  imageUrl: string;
  title: string;
  linkUrl: string;
  isActive: boolean;
}

interface CarouselWithProgressProps {
  promotions: promotions[];
}

const baseUrl = process.env.NEXT_PUBLIC_URL;

export default function CarouselWithProgress({
  promotions,
}: CarouselWithProgressProps) {
  const [api, setApi] = React.useState<CarouselApi>();
  const [current, setCurrent] = React.useState(0);
  const [count, setCount] = React.useState(0);

  const progress = (current * 100) / count;

  React.useEffect(() => {
    if (!api) {
      return;
    }

    setCount(api.scrollSnapList().length);
    setCurrent(api.selectedScrollSnap() + 1);

    api.on("select", () => {
      setCurrent(api.selectedScrollSnap() + 1);
    });
  }, [api]);

  return (
    <div className="w-full py-4">
      <Carousel
        className="w-full"
        setApi={setApi}
        plugins={[
          AutoScroll({
            speed: 0.4,
            startDelay: 0,
            stopOnInteraction: false,
          }),
        ]}
        opts={{
          align: "start",
          loop: true,
        }}
      >
        <CarouselContent className="gap-0">
          {promotions.map((promotion) => (
    
            <CarouselItem key={promotion.id} className="pl-0">
              <Link href={promotion.linkUrl}>
                <Image
                  alt={promotion.title}
                  className="size-full object-fill sm:max-h-[668px]"
                  src={promotion.imageUrl}
                  width={1920}
                  height={1080}
                  unoptimized
                />
              </Link>
            </CarouselItem>
          ))}

        </CarouselContent>
      </Carousel>
      <Progress className="mx-auto mt-5 h-2 w-24" value={progress} />
    </div>
  );
}
