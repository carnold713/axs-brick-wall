"use client";

import dynamic from "next/dynamic";
import { LoadingVeil } from "./LoadingVeil";

/** The 3D layer is a client-only enhancement — never server-rendered. */
export const WallClient = dynamic(
  () => import("./WallExperience").then((m) => m.WallExperience),
  { ssr: false, loading: () => <LoadingVeil done={false} /> },
);
