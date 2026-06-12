"use client";

import dynamic from "next/dynamic";
import { LoadingVeil } from "@/components/wall/LoadingVeil";

export const PresentationLoader = dynamic(
  () => import("./PresentationClient").then((m) => m.PresentationClient),
  { ssr: false, loading: () => <LoadingVeil done={false} /> },
);
