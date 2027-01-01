"use client";

import { Camera, CameraOff, Check, CircleAlert, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { check, take, undo } from "@/app/admin/(panel)/door/actions";
import { rupees } from "@/lib/site";
import { clock, dayAt, monthDay, rightNow, timeAt } from "@/lib/time";
import type { Checked, Place, Result } from "@/server/door";

const WORDS: Record<Result, { title: string; tone: "good" | "warn" | "bad" }> = {
  in: { title: "Come in", tone: "good" },
  again: { title: "Used already", tone: "bad" },
  pay: { title: "Not paid yet", tone: "warn" },
  other: { title: "Another film", tone: "warn" },
  gone: { title: "Not valid any more", tone: "bad" },
  sample: { title: "Only a sample", tone: "bad" },
  unknown: { title: "Unknown code", tone: "bad" },
};
const TONES = {
  good: "bg-[#1f8a4c] text-white",
  warn: "bg-[#ffcf8a] text-night",
  bad: "bg-[#b3243c] text-white",
};
const ICONS = { good: Check, warn: CircleAlert, bad: X };

/** A high sound for yes, a low one twice for no. At the door nobody looks at the phone. */
function beep(tone: keyof typeof TONES) {
  try {
    const audio = (sound ??= new AudioContext());
    const at = audio.currentTime;
    const notes = tone === "good" ? [880] : tone === "warn" ? [440] : [220, 220];
    notes.forEach((pitch, i) => {
      const voice = audio.createOscillator();
      const volume = audio.createGain();
      voice.frequency.value = pitch;
      volume.gain.setValueAtTime(0.15, at + i * 0.18);
      volume.gain.exponentialRampToValueAtTime(0.001, at + i * 0.18 + 0.15);
      voice.connect(volume).connect(audio.destination);
      voice.start(at + i * 0.18);
      voice.stop(at + i * 0.18 + 0.16);
    });
  } catch {}
  navigator.vibrate?.(tone === "good" ? 60 : [80, 60, 80]);
}
let sound: AudioContext | undefined;

/** Reads tickets with the camera or from what somebody types. */
export function Door({ place }: { place: Place }) {
  const [answer, setAnswer] = useState<Checked>();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [scanning, setScanning] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const waiting = useRef(false);

  const ask = useCallback(async (question: () => Promise<Checked>) => {
    if (waiting.current) return;
    waiting.current = true;
    setBusy(true);
    setProblem("");
    try {
      const found = await question();
      setAnswer(found);
      beep(WORDS[found.result].tone);
    } catch {
      setProblem("There is no connection right now. Please try again.");
    }
    waiting.current = false;
    setBusy(false);
  }, []);
  const read = useCallback((text: string) => ask(() => check(text, place)), [ask, place]);

  return (
    <div className="grid items-start gap-4 md:grid-cols-2 md:gap-5">
      <div className="grid gap-3">
        <Scanner on={scanning} onRead={read} onEnd={() => setScanning(false)} />
        <button
          type="button"
          onClick={() => {
            // Sound is only allowed after a tap.
            sound ??= new AudioContext();
            setScanning(!scanning);
          }}
          className={scanning ? "ghost" : "cta"}
        >
          {scanning ? (
            <CameraOff className="size-5" aria-hidden />
          ) : (
            <Camera className="size-5" aria-hidden />
          )}
          {scanning ? "Stop the camera" : "Start the camera"}
        </button>
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const text = field.current!.value.trim();
            if (!text) return;
            read(text);
            field.current!.value = "";
          }}
        >
          <label className="min-w-0 flex-1">
            <span className="sr-only">Code of the ticket</span>
            <input
              ref={field}
              name="code"
              autoComplete="off"
              autoCapitalize="characters"
              placeholder="Or type the code: C3-…"
              className="border-strong bg-panel h-13 w-full rounded-xl border px-4 text-[17px] uppercase placeholder:normal-case"
            />
          </label>
          <button type="submit" disabled={busy} className="ghost">
            Check
          </button>
        </form>
      </div>
      {/* On a phone the answer is above the camera, where the eyes are. */}
      <div aria-live="assertive" className="order-first md:order-none">
        {problem && <p className="text-[#ff8ba5]">{problem}</p>}
        {answer ? (
          <Answer
            key={`${answer.code}-${answer.result}-${answer.used}`}
            answer={answer}
            busy={busy}
            onUndo={async () => {
              await undo(answer.code);
              setAnswer(undefined);
            }}
            onAnyway={() => ask(() => check(answer.code, place, true))}
            onTake={(method) => ask(() => take(answer.code, method, place))}
          />
        ) : (
          !problem && (
            <p className="text-soft border-line hidden rounded-2xl border border-dashed p-8 text-center md:block">
              The answer appears here.
            </p>
          )
        )}
      </div>
    </div>
  );
}

function Answer({
  answer,
  busy,
  onUndo,
  onAnyway,
  onTake,
}: {
  answer: Checked;
  busy: boolean;
  onUndo: () => void;
  onAnyway: () => void;
  onTake: (method: "cash" | "card") => void;
}) {
  const { result, used, due } = answer;
  const { title, tone } = WORDS[result];
  const Icon = ICONS[tone];
  const button =
    "min-h-12 flex-1 rounded-xl bg-black/20 px-4 font-semibold whitespace-nowrap disabled:opacity-60";
  return (
    <section className={`pop rounded-3xl p-6 ${TONES[tone]}`}>
      <div className="flex items-center gap-4">
        <Icon className="size-12 shrink-0" strokeWidth={2.6} aria-hidden />
        <div>
          <h2 className="text-4xl">{title}</h2>
          {result === "again" && used && (
            <p className="text-lg font-medium">
              {dayAt(used) === dayAt(rightNow()) ? "Today" : monthDay(dayAt(used))} at{" "}
              {clock(timeAt(used))}
            </p>
          )}
        </div>
      </div>
      {answer.film ? (
        <dl className="mt-5 grid gap-1.5 text-lg leading-snug">
          <dt className="sr-only">Seats</dt>
          <dd className="font-display text-3xl font-bold">
            {answer.seats}
            <span className="ml-3 font-sans text-lg font-medium opacity-80">
              {answer.people} {answer.people === 1 ? "person" : "people"}
            </span>
          </dd>
          <dt className="sr-only">Film</dt>
          <dd>{answer.film}</dd>
          <dt className="sr-only">Show</dt>
          <dd>
            {answer.when}, {answer.where}
          </dd>
          {answer.food && (
            <>
              <dt className="sr-only">Snacks</dt>
              <dd className="font-semibold">
                {answer.food}, {answer.toSeat ? "to the seat" : "at the counter"}
              </dd>
            </>
          )}
          <dt className="sr-only">Ticket</dt>
          <dd className="opacity-80">
            {[answer.name, answer.code, answer.test && "test ticket"]
              .filter(Boolean)
              .join(", ")}
          </dd>
        </dl>
      ) : (
        <p className="mt-4 text-lg break-all">{answer.code}</p>
      )}
      {result === "in" && (
        <div className="mt-5 flex">
          <button type="button" disabled={busy} onClick={onUndo} className={button}>
            That was a mistake
          </button>
        </div>
      )}
      {result === "other" && (
        <div className="mt-5 flex">
          <button type="button" disabled={busy} onClick={onAnyway} className={button}>
            Let in anyway
          </button>
        </div>
      )}
      {result === "pay" && due !== undefined && (
        <>
          <p className="font-display mt-4 text-3xl font-bold">{rupees(due)}</p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => onTake("cash")}
              className={button}
            >
              Cash received
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onTake("card")}
              className={button}
            >
              Paid by card
            </button>
          </div>
        </>
      )}
    </section>
  );
}

interface Detector {
  detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
}

/** The reader of the browser where there is one, and a small library where there is none. */
async function reader(): Promise<(video: HTMLVideoElement) => Promise<string>> {
  const { BarcodeDetector } = window as unknown as {
    BarcodeDetector?: {
      new (options: { formats: string[] }): Detector;
      getSupportedFormats: () => Promise<string[]>;
    };
  };
  if ((await BarcodeDetector?.getSupportedFormats())?.includes("qr_code")) {
    const detector = new BarcodeDetector!({ formats: ["qr_code"] });
    return async (video) => (await detector.detect(video))[0]?.rawValue ?? "";
  }
  const { default: jsqr } = await import("jsqr");
  const canvas = document.createElement("canvas");
  const pen = canvas.getContext("2d", { willReadFrequently: true })!;
  return async (video) => {
    const size = Math.min(video.videoWidth, video.videoHeight);
    const width = (canvas.width = canvas.height = Math.min(480, size));
    pen.drawImage(
      video,
      (video.videoWidth - size) / 2,
      (video.videoHeight - size) / 2,
      size,
      size,
      0,
      0,
      width,
      width,
    );
    const { data } = pen.getImageData(0, 0, width, width);
    return jsqr(data, width, width, { inversionAttempts: "dontInvert" })?.data ?? "";
  };
}

/** The camera. It reads on and on, so the next ticket needs no tap. */
function Scanner({
  on,
  onRead,
  onEnd,
}: {
  on: boolean;
  onRead: (text: string) => void;
  onEnd: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    if (!on) return;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let over = false;
    let last = "";
    let seen = 0;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1280 } },
        });
      } catch {
        setProblem(
          "The camera is not allowed here. Allow it in the browser, or type the code.",
        );
        return onEnd();
      }
      if (over) return stream.getTracks().forEach((track) => track.stop());
      setProblem("");
      video.current!.srcObject = stream;
      await video.current!.play().catch(() => {});
      const read = await reader();
      const look = async () => {
        if (over) return;
        const text =
          video.current!.readyState >= 2
            ? await read(video.current!).catch(() => "")
            : "";
        const now = Date.now();
        // The same ticket stays in the picture for a while, and it counts once.
        if (text && (text !== last || now - seen > 3000) && !over) onRead(text);
        if (text) [last, seen] = [text, now];
        timer = setTimeout(look, 120);
      };
      look();
    })();
    return () => {
      over = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [on, onRead, onEnd]);

  return (
    <div
      className={`bg-panel relative aspect-square w-full overflow-hidden rounded-3xl md:block md:aspect-[4/3] ${on || problem ? "" : "hidden"}`}
    >
      <video
        ref={video}
        muted
        playsInline
        className={`size-full object-cover ${on ? "" : "opacity-0"}`}
      />
      {on ? (
        <div
          aria-hidden
          className="absolute inset-[18%] rounded-3xl border-4 border-white/80 shadow-[0_0_0_100vmax_#0006]"
        />
      ) : (
        <p className="text-soft absolute inset-0 grid place-content-center p-8 text-center">
          {problem || "Hold the code of a ticket in front of the camera."}
        </p>
      )}
    </div>
  );
}
