"use client";

import { submitWith } from "@/lib/forms";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { CopyPlus, Loader2, Minus, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Field, MoneyInput } from "@/components/admin/field";
import { formatARS } from "@/lib/format";
import { cn } from "@/lib/utils";
import { FlowerFields } from "../flores/flower-fields";
import { copyYesterday, createQuickFlower, updateStock } from "./actions";

export type StockRow = {
  id: string;
  name: string;
  color_name: string | null;
  color_hex: string | null;
  photo_url: string | null;
  base_price: number;
  loaded: number;
  available: number;
  price: number;
  loadedToday: boolean;
};

type Change = { delta?: number; available?: number; price?: number };

const DEBOUNCE_MS = 500;

/**
 * Carga del stock del día pensada para el celular: +/- con debounce (se manda la
 * suma de los toques), cantidad escrita, precio del día y alta rápida de flores.
 * La pantalla es optimista; el servidor responde con el valor real (que puede
 * diferir si entró un pedido en el medio) y se reconcilia.
 */
export function StockBoard({
  floristId,
  dateLabel,
  initialRows,
  canCopyYesterday,
}: {
  floristId: string;
  dateLabel: string;
  initialRows: StockRow[];
  canCopyYesterday: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initialRows);
  const [prevInitial, setPrevInitial] = useState(initialRows);
  if (initialRows !== prevInitial) {
    // Llegaron datos frescos del servidor (copiar de ayer, flor nueva, error): se toman como verdad.
    setPrevInitial(initialRows);
    setRows(initialRows);
  }

  const [query, setQuery] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [copying, startCopy] = useTransition();

  const pending = useRef(new Map<string, number>());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const inflight = useRef(new Map<string, number>());

  function patch(id: string, p: Partial<StockRow>) {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
  }

  async function send(id: string, change: Change) {
    inflight.current.set(id, (inflight.current.get(id) ?? 0) + 1);
    const res = await updateStock({ flower_id: id, ...change });
    const left = (inflight.current.get(id) ?? 1) - 1;
    inflight.current.set(id, left);
    if (!res.ok) {
      toast.error(res.error);
      router.refresh();
      return;
    }
    // Solo se pisa con el valor del servidor si no hay más cambios en camino.
    if (left === 0 && !pending.current.has(id)) {
      patch(id, {
        available: res.row.qty_available,
        loaded: res.row.qty_loaded,
        price: res.row.price,
        loadedToday: true,
      });
    }
  }

  function flush(id: string) {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    const delta = pending.current.get(id);
    pending.current.delete(id);
    if (delta) void send(id, { delta });
  }

  function flushAll() {
    for (const id of [...pending.current.keys()]) flush(id);
  }

  function bump(row: StockRow, d: number) {
    const next = row.available + d;
    if (next < 0) return;
    patch(row.id, { available: next, loaded: row.loaded + d, loadedToday: true });
    pending.current.set(row.id, (pending.current.get(row.id) ?? 0) + d);
    clearTimeout(timers.current.get(row.id));
    timers.current.set(row.id, setTimeout(() => flush(row.id), DEBOUNCE_MS));
  }

  function setAvailable(row: StockRow, value: number) {
    // Lo escrito manda: se descartan los +/- que no salieron todavía.
    clearTimeout(timers.current.get(row.id));
    timers.current.delete(row.id);
    pending.current.delete(row.id);
    patch(row.id, { available: value, loadedToday: true });
    void send(row.id, { available: value });
  }

  function setPrice(row: StockRow, price: number) {
    patch(row.id, { price, loadedToday: true });
    void send(row.id, { price });
  }

  // Si se va de la pantalla o la app pasa a segundo plano, mandar lo pendiente.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") flushAll();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      flushAll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleCopy() {
    flushAll();
    startCopy(async () => {
      const res = await copyYesterday();
      if (!res.ok) toast.error(res.error);
      else if (res.count === 0) toast("No había stock anterior para copiar");
      else toast.success(res.count === 1 ? "Se copió 1 flor" : `Se copiaron ${res.count} flores`);
    });
  }

  const q = query.trim().toLowerCase();
  const visible = q
    ? rows.filter((r) => `${r.name} ${r.color_name ?? ""}`.toLowerCase().includes(q))
    : rows;
  const totalStems = rows.reduce((s, r) => s + r.available, 0);
  const withStock = rows.filter((r) => r.available > 0).length;

  return (
    <div className="space-y-5 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Stock de hoy</h1>
          <p className="text-sm text-muted-foreground first-letter:uppercase">
            {dateLabel} · {withStock} {withStock === 1 ? "flor" : "flores"} · {totalStems} tallos disponibles
          </p>
        </div>
        <div className="flex gap-2">
          {canCopyYesterday && (
            <Button variant="outline" onClick={handleCopy} disabled={copying}>
              {copying ? <Loader2 className="animate-spin" /> : <CopyPlus />} Copiar stock de ayer
            </Button>
          )}
          <Button onClick={() => setSheetOpen(true)} className="hidden sm:inline-flex">
            <Plus /> Nueva flor
          </Button>
        </div>
      </div>

      {rows.length > 8 && (
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar flor o color"
            className="h-10 bg-background pl-9"
            aria-label="Buscar flor"
          />
        </div>
      )}

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-background p-10 text-center">
          <p className="font-heading text-xl">Todavía no cargaste flores</p>
          <p className="mt-1 text-sm text-muted-foreground">Agregá las que trabajás y después cargás cuántas hay cada día.</p>
          <Button className="mt-4" onClick={() => setSheetOpen(true)}>
            <Plus /> Agregar la primera
          </Button>
        </div>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-background">
          {visible.map((row) => (
            <StockItem
              key={row.id}
              row={row}
              onBump={(d) => bump(row, d)}
              onSetAvailable={(v) => setAvailable(row, v)}
              onSetPrice={(p) => setPrice(row, p)}
            />
          ))}
          {visible.length === 0 && <li className="p-6 text-center text-sm text-muted-foreground">No hay flores con “{query}”.</li>}
        </ul>
      )}

      {/* Botón flotante en el celular */}
      <Button
        size="lg"
        onClick={() => setSheetOpen(true)}
        className="fixed right-4 bottom-20 z-30 h-14 rounded-full px-5 shadow-lg sm:hidden"
      >
        <Plus /> Nueva flor
      </Button>

      <QuickFlowerSheet floristId={floristId} open={sheetOpen} onOpenChange={setSheetOpen} />
    </div>
  );
}

function StockItem({
  row,
  onBump,
  onSetAvailable,
  onSetPrice,
}: {
  row: StockRow;
  onBump: (d: number) => void;
  onSetAvailable: (v: number) => void;
  onSetPrice: (p: number) => void;
}) {
  const reserved = Math.max(0, row.loaded - row.available);
  const soldOut = row.loadedToday && row.available === 0;

  return (
    <li className="flex items-center gap-3 p-3">
      <div
        className="relative size-12 shrink-0 overflow-hidden rounded-xl border"
        style={{ backgroundColor: row.color_hex ?? "var(--secondary)" }}
      >
        {row.photo_url && <Image src={row.photo_url} alt="" fill sizes="48px" className="object-cover" />}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">
          {row.name} {row.color_name && <span className="font-normal text-muted-foreground">{row.color_name}</span>}
        </p>
        <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <PriceEditor price={row.price} basePrice={row.base_price} onSave={onSetPrice} />
          {reserved > 0 && <span>· {reserved} reservadas</span>}
          {!row.loadedToday && <span>· sin cargar</span>}
          {soldOut && <span className="font-medium text-destructive">· agotada</span>}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <Button
          variant="outline"
          size="icon"
          className="size-11 rounded-full"
          onClick={() => onBump(-1)}
          disabled={row.available === 0}
          aria-label={`Restar una ${row.name}`}
        >
          <Minus />
        </Button>
        <QtyInput value={row.available} muted={!row.loadedToday} name={row.name} onCommit={onSetAvailable} />
        <Button
          variant="outline"
          size="icon"
          className="size-11 rounded-full"
          onClick={() => onBump(1)}
          aria-label={`Sumar una ${row.name}`}
        >
          <Plus />
        </Button>
      </div>
    </li>
  );
}

function QtyInput({
  value,
  muted,
  name,
  onCommit,
}: {
  value: number;
  muted: boolean;
  name: string;
  onCommit: (v: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    if (draft === null) return;
    const n = Number(draft.replace(/\D/g, ""));
    setDraft(null);
    if (draft.trim() !== "" && Number.isFinite(n) && n !== value) onCommit(n);
  }

  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={`Cantidad de ${name}`}
      value={draft ?? String(value)}
      onFocus={(e) => {
        setDraft(String(value));
        e.currentTarget.select();
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setDraft(null);
          e.currentTarget.blur();
        }
      }}
      className={cn(
        "h-11 w-14 rounded-lg bg-transparent text-center text-lg font-semibold tabular-nums outline-none focus:bg-muted",
        muted && "text-muted-foreground/60",
      )}
    />
  );
}

function PriceEditor({ price, basePrice, onSave }: { price: number; basePrice: number; onSave: (p: number) => void }) {
  const [editing, setEditing] = useState(false);
  const changed = price !== basePrice;

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className={cn(
          "rounded underline decoration-dotted underline-offset-2 hover:text-foreground",
          changed && "font-medium text-primary",
        )}
        title={changed ? `Precio del día (base ${formatARS(basePrice)})` : "Cambiar el precio de hoy"}
      >
        {formatARS(price)} c/u
      </button>
    );
  }

  return (
    <form
      className="inline-flex"
      onSubmit={(e) => {
        e.preventDefault();
        const raw = String(new FormData(e.currentTarget).get("price") ?? "").replace(/\D/g, "");
        setEditing(false);
        if (raw !== "" && Number(raw) !== price) onSave(Number(raw));
      }}
    >
      <MoneyInput
        name="price"
        defaultValue={price}
        autoFocus
        aria-label="Precio de hoy por tallo"
        className="w-28"
        onBlur={(e) => e.currentTarget.form?.requestSubmit()}
        onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
      />
    </form>
  );
}

function QuickFlowerSheet({
  floristId,
  open,
  onOpenChange,
}: {
  floristId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [formKey, setFormKey] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [state, action, saving] = useActionState(
    async (prev: Awaited<ReturnType<typeof createQuickFlower>>, formData: FormData) => {
      const res = await createQuickFlower(prev, formData);
      if (res?.ok) {
        toast.success(res.message);
        onOpenChange(false);
        setFormKey((k) => k + 1);
        return null;
      }
      return res;
    },
    null,
  );
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="mx-auto max-h-[92dvh] max-w-lg overflow-y-auto rounded-t-2xl sm:bottom-4 sm:rounded-2xl">
        <SheetHeader>
          <SheetTitle className="text-xl">Nueva flor</SheetTitle>
          <SheetDescription>Queda en tu catálogo y, si ponés cantidad, ya cargada para hoy.</SheetDescription>
        </SheetHeader>
        <form key={formKey} onSubmit={submitWith(action)} className="grid gap-4 px-4">
          <FlowerFields floristId={floristId} errors={errors} onUploadingChange={setUploading} />
          <Field label="¿Cuántas hay hoy?" htmlFor="quick-qty" error={errors.qty}>
            <Input id="quick-qty" name="qty" inputMode="numeric" placeholder="0" className="h-10" autoComplete="off" />
          </Field>
          {state && !state.ok && !state.fieldErrors && <p className="text-sm text-destructive">{state.error}</p>}
          <SheetFooter className="px-0">
            <Button type="submit" size="lg" disabled={saving || uploading}>
              {saving && <Loader2 className="animate-spin" />} Guardar flor
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
