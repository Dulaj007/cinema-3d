"use client";

import { Check, TriangleAlert } from "lucide-react";
import { usePathname } from "next/navigation";
import {
  createContext,
  startTransition,
  useActionState,
  useContext,
  useEffect,
  useId,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { State } from "./state";

export type Action = (state: State, data: FormData) => Promise<State>;

const Form_ = createContext<{ state: State; busy: boolean }>({ state: {}, busy: false });

/**
 * A form that talks to one action. What somebody typed stays when there is a mistake, which the
 * built-in way would throw away.
 */
export function Form({
  action,
  children,
  className = "grid gap-5",
  reset,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  /** Empties the form after success, for lists where the next one is added right away. */
  reset?: boolean;
}) {
  const [state, run, busy] = useActionState(async (before: State, data: FormData) => {
    const after = await action(before, data);
    tell(after ?? {});
    return after;
  }, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const wrong = Object.keys(state.fields ?? {})[0];
    if (wrong)
      form.current?.querySelector<HTMLElement>(`[name="${CSS.escape(wrong)}"]`)?.focus();
    if (state.ok && reset) form.current?.reset();
  }, [state, reset]);
  return (
    <Form_ value={{ state, busy }}>
      <form
        ref={form}
        noValidate
        className={className}
        onSubmit={(event) => {
          event.preventDefault();
          const button = (event.nativeEvent as SubmitEvent).submitter;
          const data = new FormData(event.currentTarget, button);
          startTransition(() => run(data));
        }}
      >
        {children}
      </form>
    </Form_>
  );
}

let said: State = {};
const listeners = new Set<() => void>();
const tell = (state: State) => {
  said = state;
  listeners.forEach((listener) => listener());
};
const listen = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/**
 * Says what happened, and leaves by itself when it went well. It stands outside of the forms,
 * because many of them are gone once they have done their work.
 */
export function Toast() {
  const state = useSyncExternalStore(
    listen,
    () => said,
    () => said,
  );
  useEffect(() => {
    if (!state.ok) return;
    const timer = setTimeout(() => tell({}), 4000);
    return () => clearTimeout(timer);
  }, [state]);
  // A mistake belongs to the page where it was made.
  const path = usePathname();
  useEffect(() => {
    if (said.error) tell({});
  }, [path]);
  const text = state.ok ?? state.error;
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[70]"
    >
      {text && (
        <p
          className={`pop mx-auto flex w-fit max-w-lg items-center gap-2.5 rounded-2xl px-4.5 py-3 text-[15px] font-medium shadow-2xl ${state.ok ? "bg-[#1d3a2b] text-[#b9f5d2]" : "bg-[#4a1526] text-[#ffc2d1]"}`}
        >
          {state.ok ? (
            <Check className="size-5 shrink-0" aria-hidden />
          ) : (
            <TriangleAlert className="size-5 shrink-0" aria-hidden />
          )}
          {text}
        </p>
      )}
    </div>
  );
}

const box =
  "border-strong bg-night aria-invalid:border-rose w-full rounded-xl border px-3.5 text-[16px] outline-offset-0 placeholder:text-faint disabled:opacity-50";

interface FieldProps {
  name: string;
  label: string;
  hint?: ReactNode;
  className?: string;
}

/** Label, hint and mistake around any kind of field. */
function Field({
  name,
  label,
  hint,
  className = "",
  children,
}: FieldProps & { children: (props: object) => ReactNode }) {
  const id = useId();
  const { state } = useContext(Form_);
  const wrong = state.fields?.[name];
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-medium">
        {label}
      </label>
      {children({
        id,
        name,
        "aria-invalid": wrong ? true : undefined,
        "aria-describedby": hint || wrong ? `${id}-note` : undefined,
      })}
      {(wrong || hint) && (
        <p
          id={`${id}-note`}
          className={`mt-1.5 text-[14px] leading-snug ${wrong ? "text-[#ff8ba5]" : "text-faint"}`}
        >
          {wrong ?? hint}
        </p>
      )}
    </div>
  );
}

export function Text({
  name,
  label,
  hint,
  className,
  ...rest
}: FieldProps & Omit<React.ComponentProps<"input">, "name" | "className">) {
  return (
    <Field {...{ name, label, hint, className }}>
      {(props) => <input {...props} {...rest} className={`${box} h-12`} />}
    </Field>
  );
}

export function Area({
  name,
  label,
  hint,
  className,
  rows = 4,
  ...rest
}: FieldProps & Omit<React.ComponentProps<"textarea">, "name" | "className">) {
  return (
    <Field {...{ name, label, hint, className }}>
      {(props) => (
        <textarea
          {...props}
          {...rest}
          rows={rows}
          className={`${box} block py-3 leading-relaxed`}
        />
      )}
    </Field>
  );
}

export function Choice({
  name,
  label,
  hint,
  className,
  children,
  ...rest
}: FieldProps & Omit<React.ComponentProps<"select">, "name" | "className">) {
  return (
    <Field {...{ name, label, hint, className }}>
      {(props) => (
        <select {...props} {...rest} className={`${box} h-12`}>
          {children}
        </select>
      )}
    </Field>
  );
}

export function Switch({
  name,
  label,
  hint,
  className = "",
  ...rest
}: FieldProps & Omit<React.ComponentProps<"input">, "name" | "className">) {
  return (
    <label className={`flex cursor-pointer items-start gap-3.5 ${className}`}>
      <input type="checkbox" name={name} {...rest} className="switch mt-0.5" />
      <span className="min-w-0">
        <span className="block text-[15px] font-medium">{label}</span>
        {hint && (
          <span className="text-faint mt-0.5 block text-[14px] leading-snug">{hint}</span>
        )}
      </span>
    </label>
  );
}

/** Sends the form. With `sure` it asks once more before it does. */
export function Submit({
  children,
  sure,
  quiet,
  className = "",
  ...rest
}: {
  sure?: string;
  quiet?: boolean;
} & React.ComponentProps<"button">) {
  const { busy } = useContext(Form_);
  return (
    <button
      type="submit"
      disabled={busy}
      aria-busy={busy}
      onClick={(event) => {
        if (sure && !confirm(sure)) event.preventDefault();
      }}
      {...rest}
      className={`${quiet ? "ghost min-h-11 px-4 text-[15px]" : "cta min-w-32"} disabled:opacity-60 ${className}`}
    >
      {children}
    </button>
  );
}

/** One button that does one thing. */
export function Do({
  action,
  values = {},
  children,
  ...rest
}: {
  action: Action;
  values?: Record<string, string>;
  sure?: string;
} & React.ComponentProps<"button">) {
  return (
    <Form action={action} className="contents">
      {Object.entries(values).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <Submit quiet {...rest}>
        {children}
      </Submit>
    </Form>
  );
}
