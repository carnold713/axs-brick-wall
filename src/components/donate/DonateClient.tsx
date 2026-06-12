"use client";

import dynamic from "next/dynamic";
import { LoadingVeil } from "@/components/wall/LoadingVeil";

export const DonateClient = dynamic(
  () => import("./DonationExperience").then((m) => m.DonationExperience),
  { ssr: false, loading: () => <LoadingVeil done={false} /> },
);
