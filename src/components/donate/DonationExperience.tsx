"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import type { WallHonoree } from "@/lib/types";
import { BRANCHES, BRANCH_KEYS, type BranchKey } from "@/config/branches";
import { DONATION_TIERS, DEDICATION_MAX_LENGTH } from "@/config/site";
import { useWall } from "@/components/wall/useWall";
import { WallCanvas } from "@/components/wall/WallCanvas";
import { LoadingVeil } from "@/components/wall/LoadingVeil";
import { EmblemSVG } from "@/components/emblem/EmblemSVG";
import { PlaqueCard } from "@/components/fallback/PlaqueCard";
import { formatDollars } from "@/lib/format";

gsap.registerPlugin(useGSAP);

type Step = "who" | "branch" | "service" | "amount" | "review" | "done";
const NEW_STEPS: Step[] = ["who", "branch", "service", "amount", "review"];
const APPEND_STEPS: Step[] = ["amount", "review"];

interface FormState {
  firstName: string;
  lastName: string;
  rank: string;
  branch: BranchKey | null;
  serviceStart: string;
  serviceEnd: string;
  stillServing: boolean;
  dedication: string;
  donorName: string;
  amountCents: number | null;
  customAmount: string;
}

const BLANK: FormState = {
  firstName: "",
  lastName: "",
  rank: "",
  branch: null,
  serviceStart: "",
  serviceEnd: "",
  stillServing: false,
  dedication: "",
  donorName: "",
  amountCents: null,
  customAmount: "",
};

/**
 * The donation flow (§9): a focused multi-step form on a bronze signage panel
 * over the softly defocused wall — the wall stays visible the whole time,
 * because the wall is why they're here. Selecting a branch quietly re-themes
 * the wall behind the panel. Mock provider at launch: test mode, no charge.
 * On confirm, the brick-add ceremony plays with their actual brick.
 */
export function DonationExperience({
  honorees,
  appendTo,
}: {
  honorees: WallHonoree[];
  appendTo: WallHonoree | null;
}) {
  const initialFilter = appendTo ? appendTo.branch : "ALL";
  const { api, sim, tier, reducedMotion, webgl, filter, setFilter } = useWall(honorees, initialFilter);
  const [ready, setReady] = useState(false);
  const steps = appendTo ? APPEND_STEPS : NEW_STEPS;
  const [stepIdx, setStepIdx] = useState(0);
  const [form, setForm] = useState<FormState>(BLANK);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<WallHonoree | null>(null);
  const [ceremonyDone, setCeremonyDone] = useState(false);
  const idempotencyKey = useRef<string>(globalThis.crypto?.randomUUID?.() ?? `key_${Date.now()}_${Math.random()}`);
  const panelRef = useRef<HTMLDivElement>(null);
  const step: Step = result ? "done" : steps[stepIdx];

  // stone-slide transition between steps
  useGSAP(
    () => {
      if (reducedMotion || !panelRef.current) return;
      gsap.fromTo(
        panelRef.current.querySelector("[data-step-body]"),
        { x: 26, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.55, ease: "power3.out" },
      );
    },
    { dependencies: [step], scope: panelRef },
  );

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setError(null);
  };

  const amount = form.amountCents ?? (form.customAmount ? Math.round(parseFloat(form.customAmount) * 100) : null);

  const validateStep = (): string | null => {
    switch (step) {
      case "who":
        if (!form.firstName.trim() || !form.lastName.trim()) return "Please enter their first and last name.";
        return null;
      case "branch":
        if (!form.branch) return "Please choose their branch of service.";
        return null;
      case "service": {
        const s = form.serviceStart ? parseInt(form.serviceStart, 10) : null;
        const e = form.stillServing ? null : form.serviceEnd ? parseInt(form.serviceEnd, 10) : null;
        const yr = new Date().getFullYear();
        if (s !== null && (isNaN(s) || s < 1900 || s > yr)) return "Service start year looks out of range.";
        if (e !== null && s === null) return "Add a start year first.";
        if (e !== null && s !== null && (isNaN(e) || e < s || e > yr)) return "Service years look out of range.";
        if (form.dedication.length > DEDICATION_MAX_LENGTH) return `Dedications are limited to ${DEDICATION_MAX_LENGTH} characters.`;
        return null;
      }
      case "amount":
        if (!amount || isNaN(amount) || amount < 100) return "Please choose an amount of at least $1.";
        return null;
      default:
        return null;
    }
  };

  const next = () => {
    const err = validateStep();
    if (err) {
      setError(err);
      return;
    }
    setStepIdx((i) => Math.min(i + 1, steps.length - 1));
  };

  const back = () => setStepIdx((i) => Math.max(i - 1, 0));

  const chooseBranch = async (b: BranchKey) => {
    set("branch", b);
    // the killer micro-interaction: the wall quietly re-dresses itself behind the panel
    void setFilter(b);
  };

  const previewHonoree: WallHonoree = useMemo(
    () =>
      appendTo ?? {
        id: "preview",
        slug: "preview",
        firstName: form.firstName.trim() || "Your",
        lastName: form.lastName.trim() || "Honoree",
        branch: form.branch ?? "ARMY",
        rank: form.rank.trim() || null,
        serviceStart: form.serviceStart ? parseInt(form.serviceStart, 10) : null,
        serviceEnd: form.stillServing || !form.serviceEnd ? null : parseInt(form.serviceEnd, 10),
        dedication: form.dedication.trim() || null,
        brickRow: 0,
        brickCol: 0,
        createdAt: new Date().toISOString(),
        donorCount: 1,
      },
    [form, appendTo],
  );

  const confirm = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const body = appendTo
        ? {
            mode: "append",
            honoreeId: appendTo.id,
            donorName: form.donorName.trim() || null,
            amountCents: amount,
            idempotencyKey: idempotencyKey.current,
          }
        : {
            mode: "new",
            firstName: form.firstName.trim(),
            lastName: form.lastName.trim(),
            rank: form.rank.trim() || null,
            branch: form.branch,
            serviceStart: form.serviceStart ? parseInt(form.serviceStart, 10) : null,
            serviceEnd: form.stillServing || !form.serviceEnd ? null : parseInt(form.serviceEnd, 10),
            dedication: form.dedication.trim() || null,
            donorName: form.donorName.trim() || null,
            amountCents: amount,
            idempotencyKey: idempotencyKey.current,
          };
      const res = await fetch("/api/donations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Please try again.");
        setSubmitting(false);
        return;
      }
      const honoree: WallHonoree = data.honoree;
      setResult(honoree);

      // the signature moment, played with their actual brick
      if (webgl) {
        if (appendTo) {
          const i = sim.indexOf(honoree.id);
          if (i >= 0) {
            sim.honorees[i] = honoree; // refresh donor count
            await api.flyToBrick(i);
          }
        } else {
          if (sim.filter !== honoree.branch && sim.filter !== "ALL") {
            await setFilter(honoree.branch);
          }
          const i = sim.addHonoree(honoree, { seated: false });
          await api.playCeremony(i, { pullBack: false });
        }
      }
      setCeremonyDone(true);
    } catch {
      setError("Network error — please try again.");
      setSubmitting(false);
    }
  };

  const showPanel = !result || ceremonyDone;
  const blurred = !result;

  return (
    <div style={{ position: "fixed", inset: 0, overflow: "hidden" }}>
      {webgl && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            filter: blurred ? "blur(7px) brightness(0.72)" : "none",
            transition: "filter 1.2s var(--ease-stone)",
          }}
        >
          <WallCanvas
            api={api}
            tier={tier}
            filter={filter}
            reducedMotion={reducedMotion}
            interactive={!blurred}
            onSelect={() => {}}
            onReady={() => setReady(true)}
          />
        </div>
      )}
      {webgl !== false && <LoadingVeil done={ready} />}

      <header style={{ position: "absolute", top: 0, left: 0, right: 0, display: "flex", justifyContent: "space-between", alignItems: "center", padding: "1.1rem clamp(1rem,3vw,2.2rem)", zIndex: 11 }}>
        <Link href="/" className="masthead">The <em>Honor</em> Wall</Link>
        {!result && <Link href="/" className="btn-ghost" style={{ padding: "0.5em 1em" }}>Cancel</Link>}
      </header>

      {showPanel && (
        <div
          ref={panelRef}
          className="signage"
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            transform: "translate(-50%, -50%)",
            width: "min(560px, calc(100vw - 1.6rem))",
            maxHeight: "min(82vh, 760px)",
            overflowY: "auto",
            padding: "2rem clamp(1.2rem, 4vw, 2.4rem) 1.8rem",
            zIndex: 12,
          }}
        >
          {step !== "done" && (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "0.4rem" }}>
                <p className="eyebrow" style={{ margin: 0 }}>
                  {appendTo ? `Adding to the honor of ${appendTo.firstName} ${appendTo.lastName}` : "Honor someone who served"}
                </p>
                <span className="ui" style={{ fontSize: "0.65rem", opacity: 0.6, letterSpacing: "0.2em" }}>
                  {stepIdx + 1} / {steps.length}
                </span>
              </div>
              <div style={{ display: "flex", gap: 4, marginBottom: "1.6rem" }}>
                {steps.map((s, i) => (
                  <span key={s} style={{ flex: 1, height: 2, background: i <= stepIdx ? "var(--accent)" : "var(--hairline)", transition: "background 0.4s" }} />
                ))}
              </div>
            </>
          )}

          <div data-step-body>
            {step === "who" && (
              <StepWho form={form} set={set} />
            )}
            {step === "branch" && (
              <div>
                <h2 className="display" style={{ fontSize: "1.25rem", margin: "0 0 1.2rem" }}>Their branch</h2>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: "0.7rem" }}>
                  {BRANCH_KEYS.map((k) => {
                    const t = BRANCHES[k];
                    const active = form.branch === k;
                    return (
                      <button
                        key={k}
                        onClick={() => chooseBranch(k)}
                        aria-pressed={active}
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          gap: "0.5rem",
                          padding: "1rem 0.6rem 0.8rem",
                          borderRadius: 4,
                          border: `1px solid ${active ? t.secondary : "var(--hairline)"}`,
                          background: active ? "rgba(176,141,87,0.12)" : "rgba(22,24,28,0.4)",
                          transition: "border-color 0.3s, background 0.3s, transform 0.3s",
                          transform: active ? "translateY(-2px)" : "none",
                        }}
                      >
                        <EmblemSVG motif={t.emblem} size={44} color={t.secondary} strokeWidth={4} />
                        <span className="ui" style={{ fontSize: "0.7rem", letterSpacing: "0.16em", textTransform: "uppercase", color: active ? "var(--parchment-50)" : "var(--mortar-200)" }}>
                          {t.shortName}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {step === "service" && (
              <StepService form={form} set={set} />
            )}
            {step === "amount" && (
              <div>
                <h2 className="display" style={{ fontSize: "1.25rem", margin: "0 0 0.4rem" }}>Your gift</h2>
                <p style={{ margin: "0 0 1.2rem", fontSize: "0.9rem", opacity: 0.8 }}>
                  Every gift mortars a name into the wall, permanently.
                </p>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.7rem", marginBottom: "1rem" }}>
                  {DONATION_TIERS.map((t) => {
                    const active = form.amountCents === t.amountCents;
                    return (
                      <button
                        key={t.name}
                        aria-pressed={active}
                        onClick={() => {
                          set("amountCents", t.amountCents);
                          set("customAmount", "");
                        }}
                        style={{
                          padding: "1rem 0.5rem",
                          borderRadius: 4,
                          border: `1px solid ${active ? "var(--accent)" : "var(--hairline)"}`,
                          background: active ? "rgba(176,141,87,0.14)" : "rgba(22,24,28,0.4)",
                          transition: "border-color 0.3s, background 0.3s",
                        }}
                      >
                        <span className="display" style={{ display: "block", fontSize: "0.8rem", letterSpacing: "0.2em" }}>{t.name}</span>
                        <span className="ui" style={{ fontSize: "1.05rem", color: "var(--accent)" }}>{formatDollars(t.amountCents)}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="field">
                  <label htmlFor="custom-amount">Or a custom amount (USD)</label>
                  <input
                    id="custom-amount"
                    inputMode="decimal"
                    placeholder="e.g. 75"
                    value={form.customAmount}
                    onChange={(e) => {
                      set("customAmount", e.target.value.replace(/[^0-9.]/g, ""));
                      set("amountCents", null);
                    }}
                  />
                </div>
                <div className="field" style={{ marginTop: "1rem" }}>
                  <label htmlFor="donor-name">Your name, for the record (optional)</label>
                  <input
                    id="donor-name"
                    placeholder="e.g. The Calloway Family"
                    value={form.donorName}
                    maxLength={80}
                    onChange={(e) => set("donorName", e.target.value)}
                  />
                  <span className="hint">Shown as “Honored by …” — leave blank to remain anonymous.</span>
                </div>
              </div>
            )}
            {step === "review" && (
              <div>
                <h2 className="display" style={{ fontSize: "1.25rem", margin: "0 0 0.4rem" }}>
                  {appendTo ? "Review your tribute" : "Their plaque"}
                </h2>
                <p style={{ margin: "0 0 1.2rem", fontSize: "0.9rem", opacity: 0.8 }}>
                  {appendTo
                    ? "Your gift joins the others honoring this name."
                    : "This is how their plaque will read on the wall."}
                </p>
                <PlaqueCard honoree={previewHonoree} large />
                <div className="ui" style={{ display: "flex", justifyContent: "space-between", margin: "1.2rem 0 0", fontSize: "0.8rem", letterSpacing: "0.1em" }}>
                  <span style={{ opacity: 0.75 }}>Your gift</span>
                  <strong style={{ color: "var(--accent)" }}>{amount ? formatDollars(amount) : "—"}</strong>
                </div>
                {form.donorName.trim() && (
                  <div className="ui" style={{ display: "flex", justifyContent: "space-between", marginTop: "0.4rem", fontSize: "0.8rem", letterSpacing: "0.1em" }}>
                    <span style={{ opacity: 0.75 }}>From</span>
                    <span>{form.donorName.trim()}</span>
                  </div>
                )}
                <p className="ui" style={{ marginTop: "1.2rem", fontSize: "0.7rem", letterSpacing: "0.12em", color: "var(--patina-600)", textTransform: "uppercase" }}>
                  Test mode — no charge will be made
                </p>
              </div>
            )}
            {step === "done" && result && (
              <div style={{ textAlign: "center" }}>
                <p className="eyebrow">Mortared into the wall</p>
                <h2 className="display" style={{ fontSize: "1.5rem", margin: "0.4rem 0 1.2rem" }}>
                  {result.firstName} {result.lastName}
                </h2>
                <p style={{ fontSize: "0.95rem", opacity: 0.85, margin: "0 0 1.4rem" }}>
                  {appendTo
                    ? "Your tribute has been added to their honor."
                    : "Their brick is set. It will remain, exactly here, as the wall grows around it."}
                </p>
                <p className="ui" style={{ fontSize: "0.7rem", letterSpacing: "0.12em", color: "var(--patina-600)", textTransform: "uppercase", marginBottom: "1.4rem" }}>
                  Test mode — no charge was made
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                  <ShareButton slug={result.slug} name={`${result.firstName} ${result.lastName}`} />
                  <Link href={`/wall/${result.slug}`} className="btn-ghost" style={{ justifyContent: "center" }}>
                    Visit their brick
                  </Link>
                  <Link href="/" className="btn-ghost" style={{ justifyContent: "center" }}>
                    Return to the wall
                  </Link>
                </div>
              </div>
            )}
          </div>

          {error && <p className="field-error" role="alert" style={{ marginTop: "1rem" }}>{error}</p>}

          {step !== "done" && (
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "1.8rem" }}>
              <button className="btn-ghost" onClick={back} disabled={stepIdx === 0} style={{ visibility: stepIdx === 0 ? "hidden" : "visible" }}>
                Back
              </button>
              {step === "review" ? (
                <button className="btn-bronze" onClick={confirm} disabled={submitting}>
                  {submitting ? "Placing the brick…" : "Confirm — test mode"}
                </button>
              ) : (
                <button className="btn-bronze" onClick={next}>Continue</button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StepWho({ form, set }: { form: FormState; set: <K extends keyof FormState>(k: K, v: FormState[K]) => void }) {
  return (
    <div>
      <h2 className="display" style={{ fontSize: "1.25rem", margin: "0 0 1.2rem" }}>Who are you honoring?</h2>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.9rem" }}>
        <div className="field">
          <label htmlFor="first-name">First name</label>
          <input id="first-name" autoFocus value={form.firstName} maxLength={60} onChange={(e) => set("firstName", e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="last-name">Last name</label>
          <input id="last-name" value={form.lastName} maxLength={60} onChange={(e) => set("lastName", e.target.value)} />
        </div>
      </div>
      <div className="field" style={{ marginTop: "1rem" }}>
        <label htmlFor="rank">Rank (optional)</label>
        <input id="rank" placeholder="e.g. SGT, PO2, Capt" value={form.rank} maxLength={40} onChange={(e) => set("rank", e.target.value)} />
        <span className="hint">Shown small above their name on the plaque.</span>
      </div>
    </div>
  );
}

function StepService({ form, set }: { form: FormState; set: <K extends keyof FormState>(k: K, v: FormState[K]) => void }) {
  return (
    <div>
      <h2 className="display" style={{ fontSize: "1.25rem", margin: "0 0 1.2rem" }}>Their service</h2>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.9rem" }}>
        <div className="field">
          <label htmlFor="service-start">Service began (optional)</label>
          <input id="service-start" inputMode="numeric" placeholder="e.g. 1968" maxLength={4} value={form.serviceStart} onChange={(e) => set("serviceStart", e.target.value.replace(/\D/g, ""))} />
        </div>
        <div className="field">
          <label htmlFor="service-end">Service ended</label>
          <input
            id="service-end"
            inputMode="numeric"
            placeholder={form.stillServing ? "present" : "e.g. 1972"}
            maxLength={4}
            value={form.stillServing ? "" : form.serviceEnd}
            disabled={form.stillServing}
            onChange={(e) => set("serviceEnd", e.target.value.replace(/\D/g, ""))}
          />
        </div>
      </div>
      <label className="ui" style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginTop: "0.8rem", fontSize: "0.8rem", cursor: "pointer" }}>
        <input type="checkbox" checked={form.stillServing} onChange={(e) => set("stillServing", e.target.checked)} />
        Still serving (“–present”)
      </label>
      <div className="field" style={{ marginTop: "1.2rem" }}>
        <label htmlFor="dedication">Dedication (optional)</label>
        <textarea
          id="dedication"
          rows={2}
          maxLength={DEDICATION_MAX_LENGTH}
          placeholder="One line, engraved beneath their name."
          value={form.dedication}
          onChange={(e) => set("dedication", e.target.value)}
        />
        <span className="hint">{DEDICATION_MAX_LENGTH - form.dedication.length} characters remaining</span>
      </div>
    </div>
  );
}

function ShareButton({ slug, name }: { slug: string; name: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="btn-bronze"
      style={{ justifyContent: "center" }}
      onClick={async () => {
        const url = `${window.location.origin}/wall/${slug}`;
        if (navigator.share) {
          try {
            await navigator.share({ title: `In honor of ${name}`, url });
            return;
          } catch {
            /* dismissed */
          }
        }
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      }}
    >
      {copied ? "Link copied" : "Share their plaque"}
    </button>
  );
}
