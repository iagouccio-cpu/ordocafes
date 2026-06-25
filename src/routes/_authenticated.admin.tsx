import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback, FormEvent } from "react";
import { Loader2, Plus, Download, Trash2, Search, Pencil, MessageCircle, ExternalLink, ImagePlus, X, FileText, Eye, Clock, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Backoffice — Ordo" },
      { name: "robots", content: "noindex" },
    ],
  }),
  beforeLoad: async () => {
    const { data: sess } = await supabase.auth.getSession();
    const email = sess.session?.user.email;
    if (!email) {
      throw redirect({ to: "/login", search: { redirect: "/admin" } });
    }
    const ADMIN_EMAILS = [
      "iago.uccio@gmail.com",
      "iago.uccio+admin@gmail.com",
    ];
    if (!ADMIN_EMAILS.includes(email)) {
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", sess.session!.user.id);
      const isAdmin = (roles ?? []).some((r) => r.role === "admin");
      if (!isAdmin) throw redirect({ to: "/" });
    }
  },
  component: AdminPage,
});

interface Product {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  active: boolean;
  created_at: string;
  long_description: string | null;
  category: string;
  origin: string | null;
  altitude: string | null;
  process_method: string | null;
  variety: string | null;
  roast_level: string | null;
  tasting_notes: string | null;
  story: string | null;
}

interface ProductVariant {
  id: string;
  product_id: string;
  weight_grams: number | null;
  price_cents: number;
  grind: string | null;
  label?: string | null;
  active: boolean;
}

interface ManualCustomer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  notes: string | null;
  created_at: string;
}

const brl = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

interface OrderRow {
  id: string;
  user_id: string;
  status: string;
  subtotal_cents: number;
  shipping_cents: number;
  total_cents: number;
  shipping_method: string;
  shipping_service: string | null;
  tracking_code: string | null;
  ship_full_name: string | null;
  ship_phone: string | null;
  ship_zip: string | null;
  ship_street: string | null;
  ship_number: string | null;
  ship_complement: string | null;
  ship_neighborhood: string | null;
  ship_city: string | null;
  ship_state: string | null;
  payment_method: string | null;
  notes: string | null;
  created_at: string;
}

interface OrderItemRow {
  id: string;
  order_id: string;
  product_name: string;
  variant_label: string;
  unit_price_cents: number;
  quantity: number;
  subtotal_cents: number;
}

const fmtDate = (d: string) => {
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}`;
};

function AdminPage() {
  const [tab, setTab] = useState("pedidos");
  const [products, setProducts] = useState<Product[]>([]);
  const [productVariants, setProductVariants] = useState<ProductVariant[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [orderItems, setOrderItems] = useState<OrderItemRow[]>([]);
  const [manualCustomers, setManualCustomers] = useState<ManualCustomer[]>([]);
  const [userEmails, setUserEmails] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    const [prodRes, varRes, ordersRes, orderItemsRes, custRes, emailsRes] = await Promise.all([
      supabase.from("products").select("*").order("name"),
      supabase.from("product_variants").select("*").order("price_cents"),
      supabase.from("orders").select("*").order("created_at", { ascending: false }),
      supabase.from("order_items").select("*"),
      supabase.from("customers").select("*").order("name"),
      supabase.rpc("admin_user_emails"),
    ]);
    setProducts(((prodRes.data ?? []) as unknown as Product[]));
    setProductVariants(((varRes.data ?? []) as unknown as ProductVariant[]));
    setOrders((ordersRes.data as OrderRow[]) ?? []);
    setOrderItems((orderItemsRes.data as OrderItemRow[]) ?? []);
    setManualCustomers((custRes.data as ManualCustomer[]) ?? []);
    const emails: Record<string, string> = {};
    for (const row of (emailsRes.data ?? []) as { id: string; email: string }[]) {
      emails[row.id] = row.email;
    }
    setUserEmails(emails);
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
  }, []);

  return (
    <main className="min-h-screen bg-cream text-ink">
      <div className="mx-auto max-w-7xl px-5 py-10 md:px-8 md:py-14">
        <header className="mb-8 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.3em] text-ink/60">
              Backoffice
            </p>
            <h1 className="mt-1 text-3xl font-semibold md:text-4xl">
              Backoffice
            </h1>
            <p className="mt-2 text-sm text-ink/70">
              Pedidos, clientes e produtos da loja online.
            </p>
          </div>
        </header>

        {error && (
          <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <SummaryDashboard orders={orders} loading={loading} />

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="pedidos">Pedidos</TabsTrigger>
            <TabsTrigger value="clientes">Clientes</TabsTrigger>
            <TabsTrigger value="produtos">Produtos</TabsTrigger>
            <TabsTrigger value="blog">Blog</TabsTrigger>
          </TabsList>

          <TabsContent value="pedidos" className="mt-6">
            <OrdersTab
              orders={orders}
              items={orderItems}
              loading={loading}
              onChanged={loadAll}
            />
          </TabsContent>

          <TabsContent value="clientes" className="mt-6">
            <ClientesTab
              orders={orders}
              manualCustomers={manualCustomers}
              userEmails={userEmails}
              loading={loading}
              onChanged={loadAll}
            />
          </TabsContent>

          <TabsContent value="produtos" className="mt-6">
            <ProductsTab
              products={products}
              variants={productVariants}
              loading={loading}
              onChanged={loadAll}
            />
          </TabsContent>

          <TabsContent value="blog" className="mt-6">
            <BlogTab />
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}

/* ========== DASHBOARD ========== */

const localDate = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const orderLocalDate = (created_at: string) => localDate(new Date(created_at));

function SummaryDashboard({ orders, loading }: { orders: OrderRow[]; loading: boolean }) {
  const now = new Date();
  const todayStr = localDate(now);
  const weekAgo = localDate(new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000));
  const monthAgo = localDate(new Date(now.getFullYear(), now.getMonth(), 1));

  const isPaid = (status: string) => ["paid", "preparing", "shipped", "delivered"].includes(status);
  const paidOrders = orders.filter((o) => isPaid(o.status));

  const revenue = (from: string) =>
    paidOrders.filter((o) => orderLocalDate(o.created_at) >= from)
      .reduce((a, o) => a + o.total_cents / 100, 0);

  const salesCount = (from: string) =>
    paidOrders.filter((o) => orderLocalDate(o.created_at) >= from).length;

  const uniqueClients = new Set(paidOrders.map((o) => o.user_id)).size;

  const recurrentClients = (() => {
    const freq = new Map<string, number>();
    for (const o of paidOrders) freq.set(o.user_id, (freq.get(o.user_id) ?? 0) + 1);
    return [...freq.values()].filter((n) => n > 1).length;
  })();

  const periods = [
    { label: "Hoje", from: todayStr },
    { label: "7 dias", from: weekAgo },
    { label: "Este mês", from: monthAgo },
  ];

  if (loading) return null;

  return (
    <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {periods.map(({ label, from }) => {
        const total = revenue(from);
        const cnt = salesCount(from);
        return (
          <Card key={label}>
            <CardContent className="p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-ink/50">{label}</p>
              <p className="mt-1 text-xl font-bold">{brl(total)}</p>
              <p className="text-xs text-ink/60">{cnt} pedido{cnt !== 1 ? "s" : ""}</p>
            </CardContent>
          </Card>
        );
      })}
      <Card>
        <CardContent className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-ink/50">Total vendas</p>
          <p className="mt-1 text-xl font-bold">{paidOrders.length}</p>
          <p className="text-xs text-ink/60">pedidos confirmados</p>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-ink/50">Clientes</p>
          <p className="mt-1 text-xl font-bold">{uniqueClients}</p>
          <p className="text-xs text-ink/60">compraram ao menos 1×</p>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-ink/50">Recorrentes</p>
          <p className="mt-1 text-xl font-bold">{recurrentClients}</p>
          <p className="text-xs text-ink/60">compraram mais de 1×</p>
        </CardContent>
      </Card>
    </div>
  );
}

/* ========== CLIENTES ========== */

type ClienteSortKey = "totalSpent" | "lastPurchase" | "name" | "orderCount";
type FreqFilter = "all" | "once" | "recurrent";

interface OrderCustomer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  totalSpent: number;
  orderCount: number;
  lastPurchase: string | null;
  daysSinceLast: number | null;
  avgTicket: number;
  paymentMethods: string[];
}

function ClientesTab({
  orders,
  manualCustomers,
  userEmails,
  loading,
  onChanged,
}: {
  orders: OrderRow[];
  manualCustomers: ManualCustomer[];
  userEmails: Record<string, string>;
  loading: boolean;
  onChanged: () => void;
}) {
  const [search, setSearch] = useState("");
  const [minDays, setMinDays] = useState("");
  const [minTotal, setMinTotal] = useState("");
  const [freqFilter, setFreqFilter] = useState<FreqFilter>("all");
  const [sortKey, setSortKey] = useState<ClienteSortKey>("lastPurchase");
  const [sortAsc, setSortAsc] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [template, setTemplate] = useState(
    "Oi {primeiro_nome}, tudo bem? Aqui é da Ordo Cafés ☕ Vi que faz um tempinho que você não pede seu café — separei novidades pra você. Posso te mandar?",
  );
  const [waOpen, setWaOpen] = useState(false);
  const [waIndex, setWaIndex] = useState(0);
  const [waSent, setWaSent] = useState<Set<string>>(new Set());

  const customers: OrderCustomer[] = useMemo(() => {
    const map = new Map<string, OrderCustomer>();
    const now = new Date();
    for (const o of orders) {
      if (!["paid", "preparing", "shipped", "delivered"].includes(o.status)) continue;
      if (!o.ship_full_name) continue;
      const date = o.created_at.slice(0, 10);
      const existing = map.get(o.user_id);
      if (!existing) {
        map.set(o.user_id, {
          id: o.user_id,
          name: o.ship_full_name ?? "Sem nome",
          email: userEmails[o.user_id] ?? null,
          phone: o.ship_phone,
          totalSpent: o.total_cents / 100,
          orderCount: 1,
          lastPurchase: date,
          daysSinceLast: Math.floor((now.getTime() - new Date(date).getTime()) / (1000 * 60 * 60 * 24)),
          avgTicket: o.total_cents / 100,
          paymentMethods: o.payment_method ? [o.payment_method] : [],
        });
      } else {
        existing.totalSpent += o.total_cents / 100;
        existing.orderCount++;
        if (date > (existing.lastPurchase ?? "")) {
          existing.lastPurchase = date;
          existing.daysSinceLast = Math.floor((now.getTime() - new Date(date).getTime()) / (1000 * 60 * 60 * 24));
        }
        if (o.payment_method && !existing.paymentMethods.includes(o.payment_method)) existing.paymentMethods.push(o.payment_method);
        existing.avgTicket = existing.totalSpent / existing.orderCount;
      }
    }
    // Merge manual customers: add those whose phone doesn't already exist in online orders
    const usedPhones = new Set([...map.values()].map((c) => c.phone?.replace(/\D/g, "") ?? "").filter(Boolean));
    for (const mc of manualCustomers) {
      const normalized = mc.phone?.replace(/\D/g, "") ?? "";
      if (normalized && usedPhones.has(normalized)) continue;
      map.set("manual-" + mc.id, {
        id: "manual-" + mc.id,
        name: mc.name,
        email: mc.email,
        phone: mc.phone,
        totalSpent: 0,
        orderCount: 0,
        lastPurchase: null,
        daysSinceLast: null,
        avgTicket: 0,
        paymentMethods: [],
      });
    }
    return [...map.values()];
  }, [orders, manualCustomers, userEmails]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter((c) => {
        if (q && !c.name.toLowerCase().includes(q) && !c.phone?.includes(q)) return false;
        if (minDays && (c.daysSinceLast == null || c.daysSinceLast < parseInt(minDays))) return false;
        if (minTotal && c.totalSpent < parseFloat(minTotal)) return false;
        if (freqFilter === "once" && c.orderCount !== 1) return false;
        if (freqFilter === "recurrent" && c.orderCount < 2) return false;
        return true;
      })
      .sort((a, b) => {
        let diff = 0;
        if (sortKey === "name") diff = a.name.localeCompare(b.name);
        else if (sortKey === "totalSpent") diff = a.totalSpent - b.totalSpent;
        else if (sortKey === "orderCount") diff = a.orderCount - b.orderCount;
        else if (sortKey === "lastPurchase") diff = (a.lastPurchase ?? "").localeCompare(b.lastPurchase ?? "");
        return sortAsc ? diff : -diff;
      });
  }, [customers, search, minDays, minTotal, freqFilter, sortKey, sortAsc]);

  const withPhone = useMemo(() => filtered.filter((c) => !!c.phone && selected.has(c.id)), [filtered, selected]);

  const toggleSort = (key: ClienteSortKey) => {
    if (sortKey === key) setSortAsc((v) => !v);
    else { setSortKey(key); setSortAsc(false); }
  };
  const si = (key: ClienteSortKey) => sortKey === key ? (sortAsc ? " ↑" : " ↓") : "";

  const toggleAll = () => {
    const eligible = filtered.filter((c) => !!c.phone).map((c) => c.id);
    const allSel = eligible.every((id) => selected.has(id));
    setSelected(allSel ? new Set() : new Set(eligible));
  };

  const toggleOne = (id: string) => {
    const next = new Set(selected);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelected(next);
  };

  const normalizePhone = (raw: string) => {
    const d = raw.replace(/\D/g, "");
    return d.startsWith("55") ? d : "55" + d;
  };

  const renderMessage = (c: OrderCustomer) => {
    const first = c.name.trim().split(/\s+/)[0] ?? "";
    return template.replaceAll("{nome}", c.name).replaceAll("{primeiro_nome}", first);
  };

  const waLinkFor = (c: OrderCustomer) =>
    `https://wa.me/${normalizePhone(c.phone ?? "")}?text=${encodeURIComponent(renderMessage(c))}`;

  const exportCsv = () => {
    const header = ["nome", "email", "telefone", "total_gasto", "num_pedidos", "ticket_medio", "ultima_compra", "dias_desde_ultima", "pagamentos"];
    const rows = filtered.map((c) => [
      c.name, c.email ?? "", c.phone ?? "",
      c.totalSpent.toFixed(2), c.orderCount, c.avgTicket.toFixed(2),
      c.lastPurchase ?? "", c.daysSinceLast ?? "", c.paymentMethods.join(";"),
    ]);
    const csv = [header, ...rows].map((r) => r.map((v) => { const s = String(v ?? ""); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(",")).join("\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `clientes-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="pt-5 pb-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/50" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nome ou telefone" className="pl-9" />
            </div>
            <Input type="number" value={minDays} onChange={(e) => setMinDays(e.target.value)} placeholder="Sem comprar há (dias)" />
            <Input type="number" value={minTotal} onChange={(e) => setMinTotal(e.target.value)} placeholder="Total gasto mín. (R$)" />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-ink/50">Frequência:</span>
            {([["all", "Todos"], ["once", "1 pedido"], ["recurrent", "Recorrente"]] as [FreqFilter, string][]).map(([v, label]) => (
              <button key={v} type="button" onClick={() => setFreqFilter(v)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${freqFilter === v ? "border-ember bg-ember text-ember-foreground" : "border-border bg-background hover:bg-muted"}`}>
                {label}
              </button>
            ))}
            <span className="ml-auto text-xs text-ink/50">{filtered.length} cliente{filtered.length !== 1 ? "s" : ""}</span>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="gap-2" onClick={exportCsv} disabled={filtered.length === 0}>
          <Download className="h-4 w-4" /> Exportar CSV
        </Button>
        <Button className="gap-2" onClick={() => { setWaIndex(0); setWaSent(new Set()); setWaOpen(true); }} disabled={withPhone.length === 0}>
          <MessageCircle className="h-4 w-4" /> WhatsApp ({withPhone.length})
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-ink/70"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</div>
      ) : filtered.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-sm text-ink/60">Nenhum cliente encontrado.</CardContent></Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <input type="checkbox" aria-label="Selecionar todos"
                        checked={filtered.filter((c) => !!c.phone).length > 0 && filtered.filter((c) => !!c.phone).every((c) => selected.has(c.id))}
                        onChange={toggleAll} />
                    </TableHead>
                    <TableHead><button type="button" onClick={() => toggleSort("name")} className="font-medium hover:text-ember">Nome{si("name")}</button></TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Telefone</TableHead>
                    <TableHead className="text-right"><button type="button" onClick={() => toggleSort("orderCount")} className="font-medium hover:text-ember">Pedidos{si("orderCount")}</button></TableHead>
                    <TableHead className="text-right"><button type="button" onClick={() => toggleSort("totalSpent")} className="font-medium hover:text-ember">Total{si("totalSpent")}</button></TableHead>
                    <TableHead className="text-right">Ticket médio</TableHead>
                    <TableHead><button type="button" onClick={() => toggleSort("lastPurchase")} className="font-medium hover:text-ember">Último pedido{si("lastPurchase")}</button></TableHead>
                    <TableHead className="text-right">Dias</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <input type="checkbox" disabled={!c.phone} checked={selected.has(c.id)} onChange={() => toggleOne(c.id)} aria-label={`Selecionar ${c.name}`} />
                      </TableCell>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell className="text-xs text-ink/70">{c.email ?? "—"}</TableCell>
                      <TableCell className="text-xs text-ink/70">{c.phone ?? "—"}</TableCell>
                      <TableCell className="text-right">{c.orderCount}</TableCell>
                      <TableCell className="text-right">{brl(c.totalSpent)}</TableCell>
                      <TableCell className="text-right">{brl(c.avgTicket)}</TableCell>
                      <TableCell>{c.lastPurchase ? fmtDate(c.lastPurchase) : "—"}</TableCell>
                      <TableCell className="text-right">{c.daysSinceLast ?? "—"}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          {c.phone && (
                            <a href={`https://wa.me/${normalizePhone(c.phone)}`} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp">
                              <Button size="icon" variant="ghost"><MessageCircle className="h-4 w-4" /></Button>
                            </a>
                          )}
                          {c.id.startsWith("manual-") && (
                            <>
                              <Button size="icon" variant="ghost" onClick={() => setEditingId(c.id)} aria-label="Editar"><Pencil className="h-4 w-4" /></Button>
                              <Button size="icon" variant="ghost" onClick={async () => {
                                if (!confirm("Excluir este cliente?")) return;
                                const realId = c.id.replace("manual-", "");
                                const { error } = await supabase.from("customers").delete().eq("id", realId);
                                if (error) alert(error.message);
                                else onChanged();
                              }} aria-label="Excluir"><Trash2 className="h-4 w-4" /></Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {editingId && (() => {
        const realId = editingId.replace("manual-", "");
        const mc = manualCustomers.find((m) => m.id === realId);
        if (!mc) return null;
        return (
          <Dialog open onOpenChange={(o) => { if (!o) setEditingId(null); }}>
            <DialogContent>
              <DialogHeader><DialogTitle>Editar cliente</DialogTitle></DialogHeader>
              <CustomerForm initial={mc} onDone={() => { setEditingId(null); onChanged(); }} />
            </DialogContent>
          </Dialog>
        );
      })()}

      {selected.size > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Mensagem do WhatsApp</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <Textarea rows={3} value={template} onChange={(e) => setTemplate(e.target.value)} />
            <p className="text-xs text-ink/60">Variáveis: <code>{"{nome}"}</code>, <code>{"{primeiro_nome}"}</code>. Cada envio abre uma janela do WhatsApp.</p>
          </CardContent>
        </Card>
      )}

      <Dialog open={waOpen} onOpenChange={setWaOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Envio WhatsApp ({Math.min(waIndex + 1, withPhone.length)} de {withPhone.length})</DialogTitle>
          </DialogHeader>
          {withPhone.length > 0 && waIndex < withPhone.length ? (() => {
            const c = withPhone[waIndex];
            return (
              <div className="space-y-3">
                <div className="rounded-md border border-ink/10 p-3 text-sm">
                  <div className="font-medium">{c.name}</div>
                  <div className="text-ink/60">{c.phone}</div>
                </div>
                <div className="rounded-md bg-ink/5 p-3 text-sm whitespace-pre-wrap">{renderMessage(c)}</div>
                <div className="flex flex-wrap justify-between gap-2">
                  <Button variant="outline" onClick={() => setWaIndex((i) => Math.min(i + 1, withPhone.length))}>Pular</Button>
                  <div className="flex gap-2">
                    <Button variant="outline" className="gap-2" onClick={() => { window.open(waLinkFor(c), "_blank", "noopener,noreferrer"); setWaSent((s) => new Set([...s, c.id])); }}>
                      <ExternalLink className="h-4 w-4" /> Abrir WhatsApp
                    </Button>
                    <Button onClick={() => setWaIndex((i) => i + 1)} disabled={!waSent.has(c.id)}>Próximo</Button>
                  </div>
                </div>
              </div>
            );
          })() : (
            <div className="space-y-3">
              <p className="text-sm">Pronto! {waSent.size} mensagem{waSent.size !== 1 ? "s" : ""} aberta{waSent.size !== 1 ? "s" : ""} no WhatsApp.</p>
              <div className="flex justify-end"><Button onClick={() => setWaOpen(false)}>Fechar</Button></div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CustomerForm({ initial, onDone }: { initial: ManualCustomer; onDone: () => void }) {
  const [name, setName] = useState(initial.name);
  const [email, setEmail] = useState(initial.email ?? "");
  const [phone, setPhone] = useState(initial.phone ?? "");
  const [notes, setNotes] = useState(initial.notes ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setSubmitting(true);
    try {
      const { error } = await supabase.from("customers").update({
        name: name.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        notes: notes.trim() || null,
      }).eq("id", initial.id);
      if (error) throw error;
      onDone();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Erro ao salvar.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <Input placeholder="Nome *" value={name} onChange={(e) => setName(e.target.value)} required />
      <Input placeholder="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <Input placeholder="Telefone / WhatsApp" value={phone} onChange={(e) => setPhone(e.target.value)} />
      <Textarea placeholder="Observações" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      {err && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      <div className="flex justify-end">
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Salvar
        </Button>
      </div>
    </form>
  );
}

/* ========== PRODUTOS ========== */

function ProductsTab({
  products,
  variants,
  loading,
  onChanged,
}: {
  products: Product[];
  variants: ProductVariant[];
  loading: boolean;
  onChanged: () => void;
}) {
  const [openProduct, setOpenProduct] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [openVariant, setOpenVariant] = useState<string | null>(null);

  const variantsByProduct = (productId: string) =>
    variants.filter((v) => v.product_id === productId);

  const onDeleteProduct = async (id: string) => {
    if (!confirm("Excluir produto e todas as variantes?")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) alert(error.message);
    else onChanged();
  };

  const onDeleteVariant = async (id: string) => {
    if (!confirm("Excluir variante?")) return;
    const { error } = await supabase.from("product_variants").delete().eq("id", id);
    if (error) alert(error.message);
    else onChanged();
  };

  const toggleVariantActive = async (v: ProductVariant) => {
    await supabase.from("product_variants").update({ active: !v.active }).eq("id", v.id);
    onChanged();
  };

  const updateVariantPrice = async (id: string, priceCents: number) => {
    await supabase.from("product_variants").update({ price_cents: priceCents }).eq("id", id);
    onChanged();
  };

  const updateVariantWeight = async (id: string, weight: number) => {
    await supabase.from("product_variants").update({ weight_grams: weight }).eq("id", id);
    onChanged();
  };

  const updateVariantLabel = async (id: string, label: string | null) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (supabase.from("product_variants") as any).update({ label }).eq("id", id);
  };

  const updateVariantGrind = async (id: string, grind: "moido" | "graos" | null) => {
    await supabase.from("product_variants").update({ grind }).eq("id", id);
    onChanged();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Dialog open={openProduct} onOpenChange={setOpenProduct}>
          <DialogTrigger asChild>
            <Button className="gap-2" onClick={() => setEditingProduct(null)}>
              <Plus className="h-4 w-4" /> Novo produto
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingProduct ? "Editar produto" : "Novo produto"}</DialogTitle>
            </DialogHeader>
            <ProductForm
              initial={editingProduct ?? undefined}
              onDone={() => { setOpenProduct(false); setEditingProduct(null); onChanged(); }}
            />
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-ink/70">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
        </div>
      ) : products.length === 0 ? (
        <p className="text-sm text-ink/70">Nenhum produto cadastrado.</p>
      ) : (
        <div className="space-y-4">
          {products.map((p) => (
            <Card key={p.id}>
              <CardHeader className="flex-row items-start justify-between gap-4 pb-2">
                <div className="flex items-start gap-3">
                  {p.image_url ? (
                    <img
                      src={p.image_url}
                      alt={p.name}
                      className="h-14 w-14 shrink-0 rounded-md object-cover border border-border"
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md border border-dashed border-border bg-muted text-ink/30">
                      <ImagePlus className="h-5 w-5" />
                    </div>
                  )}
                  <div>
                    <CardTitle className="text-base">{p.name}</CardTitle>
                    {p.description && (
                      <p className="mt-1 text-sm text-ink/60 line-clamp-2">{p.description}</p>
                    )}
                    {(p.origin || p.tasting_notes) && (
                      <p className="mt-0.5 text-xs text-ink/40">
                        {[p.origin, p.tasting_notes].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Dialog
                    open={openVariant === p.id}
                    onOpenChange={(o) => setOpenVariant(o ? p.id : null)}
                  >
                    <DialogTrigger asChild>
                      <Button size="sm" variant="outline" className="gap-1 text-xs">
                        <Plus className="h-3 w-3" /> Variante
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-md">
                      <DialogHeader>
                        <DialogTitle>Nova variante — {p.name}</DialogTitle>
                      </DialogHeader>
                      <VariantForm
                        productId={p.id}
                        category={p.category}
                        onDone={() => { setOpenVariant(null); onChanged(); }}
                      />
                    </DialogContent>
                  </Dialog>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => { setEditingProduct(p); setOpenProduct(true); }}
                    aria-label="Editar"
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => onDeleteProduct(p.id)}
                    aria-label="Excluir"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {variantsByProduct(p.id).length === 0 ? (
                  <p className="text-sm text-ink/50">Nenhuma variante.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{p.category === "equipamento" ? "Label" : "Moagem"}</TableHead>
                          {p.category !== "equipamento" && <TableHead className="text-right">Peso</TableHead>}
                          <TableHead className="text-right">Preço</TableHead>
                          <TableHead>Ativo</TableHead>
                          <TableHead></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {variantsByProduct(p.id).map((v) => (
                          <TableRow key={v.id}>
                            <TableCell>
                              {p.category === "equipamento" ? (
                                <input
                                  type="text"
                                  value={v.label ?? ""}
                                  onChange={(e) => updateVariantLabel(v.id, e.target.value || null)}
                                  placeholder="Ex: 300ml, Preto"
                                  className="h-8 rounded-md border border-input bg-transparent px-2 text-sm w-32"
                                />
                              ) : (
                                <select
                                  value={v.grind ?? ""}
                                  onChange={(e) => updateVariantGrind(v.id, (e.target.value || null) as "moido" | "graos" | null)}
                                  className="h-8 rounded-md border border-input bg-transparent px-2 text-sm"
                                >
                                  <option value="">Padrão</option>
                                  <option value="moido">Moído</option>
                                  <option value="graos">Grãos</option>
                                </select>
                              )}
                            </TableCell>
                            {p.category !== "equipamento" && <TableCell className="text-right">
                              <WeightEditor
                                weightGrams={v.weight_grams ?? 0}
                                onSave={(w) => updateVariantWeight(v.id, w)}
                              />
                            </TableCell>}
                            <TableCell className="text-right">
                              <PriceEditor
                                priceCents={v.price_cents}
                                onSave={(cents) => updateVariantPrice(v.id, cents)}
                              />
                            </TableCell>
                            <TableCell>
                              <button
                                type="button"
                                onClick={() => toggleVariantActive(v)}
                                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${v.active ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-600"}`}
                              >
                                {v.active ? "Ativo" : "Inativo"}
                              </button>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => onDeleteVariant(v.id)}
                                aria-label="Excluir variante"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function ProductForm({
  onDone,
  initial,
}: {
  onDone: () => void;
  initial?: Product;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState(initial?.category ?? "cafe");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [longDescription, setLongDescription] = useState(initial?.long_description ?? "");
  const [origin, setOrigin] = useState(initial?.origin ?? "");
  const [altitude, setAltitude] = useState(initial?.altitude ?? "");
  const [processMethod, setProcessMethod] = useState(initial?.process_method ?? "");
  const [variety, setVariety] = useState(initial?.variety ?? "");
  const [roastLevel, setRoastLevel] = useState(initial?.roast_level ?? "");
  const [tastingNotes, setTastingNotes] = useState(initial?.tasting_notes ?? "");
  const [story, setStory] = useState(initial?.story ?? "");
  const [imageUrl, setImageUrl] = useState(initial?.image_url ?? "");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>(initial?.image_url ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const clearImage = () => {
    setImageFile(null);
    setImagePreview("");
    setImageUrl("");
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setSubmitting(true);
    try {
      let finalImageUrl: string | null = imageUrl.trim() || null;

      // Upload de imagem se um arquivo foi selecionado
      if (imageFile) {
        const ext = imageFile.name.split(".").pop() ?? "jpg";
        const path = `products/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from("product-images")
          .upload(path, imageFile, { upsert: true, contentType: imageFile.type });
        if (uploadErr) throw new Error(`Upload falhou: ${uploadErr.message}`);
        const { data: publicData } = supabase.storage.from("product-images").getPublicUrl(path);
        finalImageUrl = publicData.publicUrl;
      }

      const slug = name.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const payload = {
        name: name.trim(),
        slug,
        category,
        description: description.trim() || null,
        image_url: finalImageUrl,
        long_description: longDescription.trim() || null,
        origin: origin.trim() || null,
        altitude: altitude.trim() || null,
        process_method: processMethod.trim() || null,
        variety: variety.trim() || null,
        roast_level: roastLevel.trim() || null,
        tasting_notes: tastingNotes.trim() || null,
        story: story.trim() || null,
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const p = payload as any;
      if (initial) {
        const { error } = await supabase.from("products").update(p).eq("id", initial.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("products").insert([p]);
        if (error) throw error;
      }
      onDone();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Erro ao salvar.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {/* ── Básico ── */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-ink/40">Informações básicas</h3>
        <label className="block text-sm">
          <span className="mb-1 block text-ink/70">Categoria *</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
          >
            <option value="cafe">☕ Café</option>
            <option value="equipamento">🫙 Equipamento / Acessório</option>
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-ink/70">Nome *</span>
          <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder={category === "equipamento" ? "Ex: Prensa Francesa, V60" : "Ex: Amber"} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-ink/70">Descrição curta</span>
          <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Frase exibida na listagem e no topo da página" />
        </label>
      </div>

      {/* ── Imagem ── */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-ink/40">Imagem do produto</h3>
        {imagePreview ? (
          <div className="relative w-full overflow-hidden rounded-lg border border-border">
            <img src={imagePreview} alt="Preview" className="h-48 w-full object-cover" />
            <button
              type="button"
              onClick={clearImage}
              className="absolute right-2 top-2 rounded-full bg-white/90 p-1 shadow hover:bg-white"
              title="Remover imagem"
            >
              <X className="h-4 w-4 text-ink" />
            </button>
          </div>
        ) : (
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border py-8 text-sm text-ink/50 hover:border-ink/30 hover:text-ink/70 transition-colors">
            <ImagePlus className="h-8 w-8" />
            <span>Clique para selecionar uma imagem</span>
            <span className="text-xs">JPG, PNG ou WebP · máx. 5 MB</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImageChange}
              className="sr-only"
            />
          </label>
        )}
        <div className="flex items-center gap-2 pt-1">
          <div className="h-px flex-1 bg-border" />
          <span className="text-xs text-ink/40">ou cole uma URL</span>
          <div className="h-px flex-1 bg-border" />
        </div>
        <Input
          value={imageFile ? "" : imageUrl}
          onChange={(e) => { setImageUrl(e.target.value); setImagePreview(e.target.value); setImageFile(null); }}
          placeholder="https://..."
          disabled={!!imageFile}
        />
      </div>

      {/* ── Ficha técnica (só café) ── */}
      {category === "cafe" && <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-ink/40">Ficha técnica</h3>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            <span className="mb-1 block text-ink/70">Origem</span>
            <Input value={origin} onChange={(e) => setOrigin(e.target.value)} placeholder="Brasil · Minas Gerais" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-ink/70">Altitude</span>
            <Input value={altitude} onChange={(e) => setAltitude(e.target.value)} placeholder="1.100–1.300m" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-ink/70">Processo</span>
            <Input value={processMethod} onChange={(e) => setProcessMethod(e.target.value)} placeholder="Natural" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-ink/70">Variedade</span>
            <Input value={variety} onChange={(e) => setVariety(e.target.value)} placeholder="Bourbon, Catuaí" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-ink/70">Nível de torra</span>
            <Input value={roastLevel} onChange={(e) => setRoastLevel(e.target.value)} placeholder="Média" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-ink/70">Notas de degustação</span>
            <Input value={tastingNotes} onChange={(e) => setTastingNotes(e.target.value)} placeholder="Caramelo, chocolate, castanha" />
          </label>
        </div>
      </div>}

      {/* ── Conteúdo editorial ── */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-ink/40">Conteúdo editorial</h3>
        <label className="block text-sm">
          <span className="mb-1 block text-ink/70">Descrição longa</span>
          <Textarea rows={4} value={longDescription} onChange={(e) => setLongDescription(e.target.value)} placeholder="Texto completo exibido na página do produto..." />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-ink/70">História do lote</span>
          <Textarea rows={3} value={story} onChange={(e) => setStory(e.target.value)} placeholder="De onde vem, quem produziu, o que torna especial..." />
        </label>
      </div>

      {err && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      <div className="flex justify-end">
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Salvar produto
        </Button>
      </div>
    </form>
  );
}

function VariantForm({
  productId,
  category,
  onDone,
}: {
  productId: string;
  category: string;
  onDone: () => void;
}) {
  const isEquipment = category === "equipamento";
  const [label, setLabel] = useState("");
  const [weightGrams, setWeightGrams] = useState("");
  const [priceBrl, setPriceBrl] = useState("");
  const [grind, setGrind] = useState<"moido" | "graos" | "">("");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    const price = Math.round(parseFloat(priceBrl) * 100);
    if (isNaN(price) || price <= 0) { setErr("Informe um preço válido."); return; }
    setSubmitting(true);
    try {
      const w = weightGrams ? parseInt(weightGrams) : null;
      if (!isEquipment && !w) { setErr("Informe um peso válido."); setSubmitting(false); return; }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase.from("product_variants") as any).insert([{
        product_id: productId,
        weight_grams: w ?? 0,
        price_cents: price,
        grind: isEquipment ? null : (grind || null),
        label: isEquipment ? (label.trim() || null) : null,
      }]);
      if (error) throw error;
      onDone();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Erro ao salvar.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {isEquipment ? (
        <label className="block text-sm">
          <span className="mb-1 block text-ink/70">Nome da variante</span>
          <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex: 300ml, 600ml, Preto, Transparente" />
        </label>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm">
            <span className="mb-1 block text-ink/70">Peso (g) *</span>
            <Input type="number" min="0" value={weightGrams} onChange={(e) => setWeightGrams(e.target.value)} placeholder="200" />
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-ink/70">Preço (R$) *</span>
            <Input type="number" step="0.01" min="0" value={priceBrl} onChange={(e) => setPriceBrl(e.target.value)} placeholder="55.00" required />
          </label>
        </div>
      )}
      {isEquipment && (
        <label className="text-sm">
          <span className="mb-1 block text-ink/70">Preço (R$) *</span>
          <Input type="number" step="0.01" min="0" value={priceBrl} onChange={(e) => setPriceBrl(e.target.value)} placeholder="55.00" required />
        </label>
      )}
      {!isEquipment && (
        <label className="block text-sm">
          <span className="mb-1 block text-ink/70">Moagem</span>
          <select
            value={grind}
            onChange={(e) => setGrind(e.target.value as "moido" | "graos" | "")}
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
          >
            <option value="">Não se aplica</option>
            <option value="moido">Moído</option>
            <option value="graos">Grãos</option>
          </select>
        </label>
      )}
      {err && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      <div className="flex justify-end">
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Salvar variante
        </Button>
      </div>
    </form>
  );
}

const brlCents = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function WeightEditor({
  weightGrams,
  onSave,
}: {
  weightGrams: number;
  onSave: (g: number) => Promise<void> | void;
}) {
  const initial = weightGrams ? String(weightGrams) : "";
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(0);

  useEffect(() => { setValue(initial); }, [initial]);

  const commit = async () => {
    const parsed = parseInt(value, 10);
    if (isNaN(parsed) || parsed <= 0) { setValue(initial); return; }
    if (parsed === weightGrams) return;
    setSaving(true);
    try {
      await onSave(parsed);
      setSavedAt(Date.now());
    } finally {
      setSaving(false);
    }
  };

  const showCheck = savedAt > 0 && Date.now() - savedAt < 2000;

  return (
    <div className="flex items-center justify-end gap-1.5">
      <Input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") setValue(initial);
        }}
        disabled={saving}
        inputMode="numeric"
        className="h-8 w-20 text-right text-sm"
      />
      <span className="text-xs text-ink/50">g</span>
      {saving && <Loader2 className="h-3.5 w-3.5 animate-spin text-ink/50" />}
      {showCheck && !saving && <span className="text-green-600 text-xs">✓</span>}
    </div>
  );
}

function PriceEditor({
  priceCents,
  onSave,
}: {
  priceCents: number;
  onSave: (cents: number) => Promise<void> | void;
}) {
  const initial = (priceCents / 100).toFixed(2).replace(".", ",");
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(0);

  // Resync if the prop changes from outside
  useEffect(() => { setValue(initial); }, [initial]);

  const commit = async () => {
    const parsed = parseFloat(value.replace(",", "."));
    if (isNaN(parsed) || parsed < 0) { setValue(initial); return; }
    const cents = Math.round(parsed * 100);
    if (cents === priceCents) return;
    setSaving(true);
    try {
      await onSave(cents);
      setSavedAt(Date.now());
    } finally {
      setSaving(false);
    }
  };

  const showCheck = savedAt > 0 && Date.now() - savedAt < 2000;

  return (
    <div className="flex items-center justify-end gap-1.5">
      <span className="text-xs text-ink/50">R$</span>
      <Input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") setValue(initial);
        }}
        disabled={saving}
        inputMode="decimal"
        className="h-8 w-24 text-right text-sm"
      />
      {saving && <Loader2 className="h-3.5 w-3.5 animate-spin text-ink/50" />}
      {showCheck && !saving && <span className="text-green-600 text-xs">✓</span>}
    </div>
  );
}
/* ========== PEDIDOS ========== */

const ORDER_STATUSES = [
  { value: "pending_payment", label: "Aguardando pagamento" },
  { value: "paid", label: "Pago" },
  { value: "preparing", label: "Preparando" },
  { value: "shipped", label: "Enviado" },
  { value: "delivered", label: "Entregue" },
  { value: "canceled", label: "Cancelado" },
];

const statusLabel = (s: string) =>
  ORDER_STATUSES.find((o) => o.value === s)?.label ?? s;

const statusBadgeClass = (s: string) => {
  switch (s) {
    case "pending_payment":
      return "bg-amber-100 text-amber-900 border-amber-300";
    case "paid":
      return "bg-emerald-100 text-emerald-900 border-emerald-300";
    case "preparing":
      return "bg-blue-100 text-blue-900 border-blue-300";
    case "shipped":
      return "bg-indigo-100 text-indigo-900 border-indigo-300";
    case "delivered":
      return "bg-green-100 text-green-900 border-green-300";
    case "canceled":
      return "bg-red-100 text-red-900 border-red-300";
    default:
      return "bg-ink/10 text-ink border-ink/20";
  }
};

type OrderSortKey = "created_at" | "total_cents" | "ship_full_name" | "status";

function OrdersTab({
  orders,
  items,
  loading,
  onChanged,
}: {
  orders: OrderRow[];
  items: OrderItemRow[];
  loading: boolean;
  onChanged: () => void;
}) {
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterPayment, setFilterPayment] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortKey, setSortKey] = useState<OrderSortKey>("created_at");
  const [sortAsc, setSortAsc] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [distances, setDistances] = useState<Map<string, number | null>>(new Map());
  const [trackingInputs, setTrackingInputs] = useState<Map<string, string>>(new Map());
  const [localCarrier, setLocalCarrier] = useState<Map<string, string>>(new Map());
  const [savingShipping, setSavingShipping] = useState<string | null>(null);

  interface ShipOption { id: string; service_name: string; company_name: string; price_cents: number; delivery_days: number | null; }
  const [shipOptions, setShipOptions] = useState<Map<string, ShipOption[]>>(new Map());
  const [loadingOptions, setLoadingOptions] = useState<string | null>(null);
  const [selectedService, setSelectedService] = useState<Map<string, string>>(new Map());
  const [generatingLabel, setGeneratingLabel] = useState<string | null>(null);
  const [labelUrls, setLabelUrls] = useState<Map<string, string>>(new Map());

  // Coordenadas da Cunha Gago 198, Pinheiros, SP
  const ORIGIN = { lat: -23.5629, lng: -46.6827 };
  const LOCAL_RADIUS_KM = 8;

  function haversine(lat1: number, lng1: number, lat2: number, lng2: number) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  useEffect(() => {
    const zips = [...new Set(
      orders
        .filter((o) => o.shipping_method !== "retirada" && o.shipping_method !== "pickup" && o.ship_zip)
        .map((o) => o.ship_zip!)
    )];
    const zipToKm = new Map<string, number | null>();

    Promise.all(
      zips.map(async (zip) => {
        const clean = zip.replace(/\D/g, "");
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/search?postalcode=${clean}&country=BR&format=json&limit=1`,
            { headers: { "User-Agent": "OrdoCafes/1.0 (contato@ordocafes.com.br)" } }
          );
          const data = await res.json();
          if (data[0]) {
            const km = haversine(ORIGIN.lat, ORIGIN.lng, parseFloat(data[0].lat), parseFloat(data[0].lon));
            zipToKm.set(zip, km);
          } else {
            zipToKm.set(zip, null);
          }
        } catch {
          zipToKm.set(zip, null);
        }
      })
    ).then(() => {
      const orderDistances = new Map<string, number | null>();
      for (const o of orders) {
        if (!o.ship_zip || o.shipping_method === "retirada" || o.shipping_method === "pickup") continue;
        orderDistances.set(o.id, zipToKm.get(o.ship_zip) ?? null);
      }
      setDistances(orderDistances);
    });
  }, [orders]);

  const fetchShipOptions = async (order: OrderRow) => {
    if (!order.ship_zip) return;
    setLoadingOptions(order.id);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await supabase.functions.invoke("calculate-shipping", {
        body: { zip_code: order.ship_zip, items: [{ weight_grams: 300, quantity: 1 }] },
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (res.data?.options) {
        setShipOptions((m) => new Map(m).set(order.id, res.data.options));
      }
    } catch (e) {
      alert("Erro ao buscar opções: " + (e as Error).message);
    } finally {
      setLoadingOptions(null);
    }
  };

  const generateLabel = async (orderId: string) => {
    const serviceId = selectedService.get(orderId);
    if (!serviceId) return;
    setGeneratingLabel(orderId);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await supabase.functions.invoke("generate-label", {
        body: { order_id: orderId, service_id: parseInt(serviceId) },
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      if (res.error || !res.data?.ok) {
        alert("Erro ao gerar etiqueta: " + JSON.stringify(res.data ?? res.error));
        return;
      }
      if (res.data.label_url) {
        setLabelUrls((m) => new Map(m).set(orderId, res.data.label_url));
        window.open(res.data.label_url, "_blank");
      }
      onChanged();
    } catch (e) {
      alert("Erro: " + (e as Error).message);
    } finally {
      setGeneratingLabel(null);
    }
  };

  const saveShipping = async (orderId: string, tracking: string, carrier?: string) => {
    setSavingShipping(orderId);
    const update: Record<string, string | null> = {
      tracking_code: tracking || null,
      status: "shipped",
      updated_at: new Date().toISOString(),
    };
    if (carrier) update.shipping_service = carrier;
    const { error } = await supabase.from("orders").update(update).eq("id", orderId);
    setSavingShipping(null);
    if (error) { alert("Erro ao salvar: " + error.message); return; }
    onChanged();
  };

  const itemsByOrder = useMemo(() => {
    const map = new Map<string, OrderItemRow[]>();
    for (const it of items) {
      const arr = map.get(it.order_id) ?? [];
      arr.push(it);
      map.set(it.order_id, arr);
    }
    return map;
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders
      .filter((o) => {
        if (o.status === "canceled") return false;
        if (filterStatus !== "all" && o.status !== filterStatus) return false;
        if (filterPayment && o.payment_method !== filterPayment) return false;
        if (dateFrom && o.created_at.slice(0, 10) < dateFrom) return false;
        if (dateTo && o.created_at.slice(0, 10) > dateTo) return false;
        if (!q) return true;
        return (
          o.id.toLowerCase().includes(q) ||
          o.ship_full_name?.toLowerCase().includes(q) ||
          o.ship_phone?.toLowerCase().includes(q) ||
          o.ship_city?.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        let diff = 0;
        if (sortKey === "created_at") diff = a.created_at.localeCompare(b.created_at);
        else if (sortKey === "total_cents") diff = a.total_cents - b.total_cents;
        else if (sortKey === "ship_full_name") diff = (a.ship_full_name ?? "").localeCompare(b.ship_full_name ?? "");
        else if (sortKey === "status") diff = a.status.localeCompare(b.status);
        return sortAsc ? diff : -diff;
      });
  }, [orders, search, filterStatus, filterPayment, dateFrom, dateTo, sortKey, sortAsc]);

  const totalFiltered = filtered.filter((o) => o.status !== "canceled").reduce((a, o) => a + o.total_cents / 100, 0);

  const toggleSort = (key: OrderSortKey) => {
    if (sortKey === key) setSortAsc((v) => !v);
    else { setSortKey(key); setSortAsc(false); }
  };
  const si = (key: OrderSortKey) => sortKey === key ? (sortAsc ? " ↑" : " ↓") : "";

  const updateStatus = async (id: string, status: string) => {
    setUpdatingId(id);
    const { error } = await supabase
      .from("orders")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", id);
    setUpdatingId(null);
    if (error) { alert("Erro ao atualizar: " + error.message); return; }
    onChanged();
  };

  const markPaid = (id: string) => updateStatus(id, "paid");

  if (loading) {
    return <div className="flex items-center gap-2 text-ink/60"><Loader2 className="h-4 w-4 animate-spin" /> Carregando pedidos…</div>;
  }

  return (
    <div className="space-y-4">
      {/* Filtros */}
      <Card>
        <CardContent className="pt-4 pb-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative sm:col-span-2 lg:col-span-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/50" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="#pedido, cliente, cidade" className="pl-9" />
            </div>
            <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="h-9 rounded-md border border-input bg-transparent px-3 text-sm">
              <option value="all">Todos os status</option>
              {ORDER_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <select value={filterPayment} onChange={(e) => setFilterPayment(e.target.value)} className="h-9 rounded-md border border-input bg-transparent px-3 text-sm">
              <option value="">Todos os pagamentos</option>
              <option value="card">Cartão</option>
              <option value="pix">PIX</option>
            </select>
            <div className="flex min-w-0 gap-2">
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="min-w-0 text-sm" title="De" />
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="min-w-0 text-sm" title="Até" />
            </div>
          </div>
          <p className="mt-2 text-xs text-ink/50">{filtered.length} pedido{filtered.length !== 1 ? "s" : ""} • {brl(totalFiltered)} (excl. cancelados)</p>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-ink/60">
            Nenhum pedido encontrado.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((o) => {
            const orderItems = itemsByOrder.get(o.id) ?? [];
            const shortId = o.id.slice(0, 8).toUpperCase();
            return (
              <Card key={o.id}>
                <CardContent className="p-5">
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-semibold">
                          #{shortId}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass(o.status)}`}
                        >
                          {statusLabel(o.status)}
                        </span>
                        <span className="text-xs text-ink/60">
                          {new Date(o.created_at).toLocaleString("pt-BR")}
                        </span>
                      </div>
                      <div className="text-sm">
                        <p className="font-medium">
                          {o.ship_full_name ?? "—"}
                        </p>
                        <p className="text-ink/70">
                          {o.ship_phone ?? "—"}
                          {o.ship_city && ` · ${o.ship_city}/${o.ship_state}`}
                        </p>
                        {(o.shipping_method !== "retirada" && o.shipping_method !== "pickup") && (o.ship_street || o.ship_zip) && (
                          <p className="text-xs text-ink/60 mt-0.5">
                            {[
                              o.ship_street && `${o.ship_street}${o.ship_number ? `, ${o.ship_number}` : ""}`,
                              o.ship_complement,
                              o.ship_neighborhood,
                              o.ship_zip,
                            ].filter(Boolean).join(" · ")}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          {(o.shipping_method === "retirada" || o.shipping_method === "pickup") ? (
                            <span className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold bg-blue-50 border-blue-300 text-blue-700">
                              🏠 Retirada em Pinheiros
                            </span>
                          ) : (() => {
                            const km = distances.get(o.id);
                            const isLocal = km !== undefined && km !== null && km <= LOCAL_RADIUS_KM;
                            return (
                              <>
                                <span className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold bg-orange-50 border-orange-300 text-orange-700">
                                  📦 {o.shipping_service ?? "Enviar via frete"}
                                </span>
                                {km !== undefined && km !== null && (
                                  <span className={`text-xs font-medium ${isLocal ? "text-green-700" : "text-ink/50"}`}>
                                    📍 {km.toFixed(1)} km {isLocal ? "· perto!" : ""}
                                  </span>
                                )}
                              </>
                            );
                          })()}
                          <span className="text-xs text-ink/50">
                            {o.payment_method === "pix" ? "PIX" : (o.payment_method ?? "—")}
                          </span>
                        </div>
                      </div>
                      <ul className="text-sm text-ink/80">
                        {orderItems.map((it) => (
                          <li key={it.id}>
                            {it.quantity}× {it.variant_label.startsWith(it.product_name) ? it.variant_label : `${it.product_name} — ${it.variant_label}`}
                            {" · "}
                            <span className="text-ink/60">{brl(it.subtotal_cents / 100)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex flex-col items-stretch gap-2 md:items-end">
                      <p className="text-lg font-semibold">
                        {brl(o.total_cents / 100)}
                      </p>
                      {o.status === "pending_payment" && (
                        <Button
                          size="sm"
                          className="gap-2 bg-emerald-600 hover:bg-emerald-700"
                          onClick={() => markPaid(o.id)}
                          disabled={updatingId === o.id}
                        >
                          {updatingId === o.id ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                          Marcar como pago
                        </Button>
                      )}
                      {/* Painel de envio — só para pedidos de frete pagos */}
                      {(o.shipping_method !== "retirada" && o.shipping_method !== "pickup") &&
                        ["paid", "preparing"].includes(o.status) && (() => {
                          const km = distances.get(o.id);
                          const isLocal = km !== undefined && km !== null && km <= LOCAL_RADIUS_KM;
                          const tracking = trackingInputs.get(o.id) ?? o.tracking_code ?? "";
                          const carrier = localCarrier.get(o.id) ?? "";
                          return (
                            <div className="w-full rounded-md border border-ink/10 bg-ink/[0.03] p-3 space-y-2 md:min-w-[220px]">
                              {isLocal && (
                                <>
                                  <p className="text-xs font-semibold text-green-700">📍 Entrega local</p>
                                  <select
                                    value={carrier}
                                    onChange={(e) => setLocalCarrier((m) => new Map(m).set(o.id, e.target.value))}
                                    className="w-full rounded border border-ink/20 bg-white px-2 py-1.5 text-xs"
                                  >
                                    <option value="">Como vai enviar?</option>
                                    <option value="Uber Flash">🚗 Uber Flash</option>
                                    <option value="Entrega pessoal">🚶 Entrega pessoal</option>
                                  </select>
                                  <Button
                                    size="sm"
                                    className="w-full gap-1 bg-green-600 hover:bg-green-700 text-xs"
                                    disabled={!carrier || savingShipping === o.id}
                                    onClick={() => saveShipping(o.id, "", carrier)}
                                  >
                                    {savingShipping === o.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                                    Confirmar envio
                                  </Button>
                                </>
                              )}
                              {(() => {
                                const options = shipOptions.get(o.id);
                                const labelUrl = labelUrls.get(o.id);
                                return (
                                  <>
                                    <p className="text-xs font-semibold text-orange-700">📦 Gerar etiqueta{isLocal ? " (frete)" : ""}</p>
                                    {!options ? (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="w-full text-xs"
                                        disabled={loadingOptions === o.id}
                                        onClick={() => fetchShipOptions(o)}
                                      >
                                        {loadingOptions === o.id ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
                                        Buscar opções de frete
                                      </Button>
                                    ) : (
                                      <>
                                        <select
                                          value={selectedService.get(o.id) ?? ""}
                                          onChange={(e) => setSelectedService((m) => new Map(m).set(o.id, e.target.value))}
                                          className="w-full rounded border border-ink/20 bg-white px-2 py-1.5 text-xs"
                                        >
                                          <option value="">Escolha o serviço</option>
                                          {options.map((opt) => (
                                            <option key={opt.id} value={opt.id}>
                                              {opt.company_name} {opt.service_name} · {brl(opt.price_cents / 100)}{opt.delivery_days ? ` · ${opt.delivery_days}d` : ""}
                                            </option>
                                          ))}
                                        </select>
                                        <Button
                                          size="sm"
                                          className="w-full gap-1 bg-orange-600 hover:bg-orange-700 text-xs"
                                          disabled={!selectedService.get(o.id) || generatingLabel === o.id}
                                          onClick={() => generateLabel(o.id)}
                                        >
                                          {generatingLabel === o.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                                          Gerar etiqueta
                                        </Button>
                                        {labelUrl && (
                                          <a href={labelUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-ember hover:underline text-center">
                                            🖨️ Reimprimir etiqueta
                                          </a>
                                        )}
                                      </>
                                    )}
                                  </>
                                );
                              })()}
                            </div>
                          );
                        })()
                      }
                      <select
                        value={o.status}
                        disabled={updatingId === o.id}
                        onChange={(e) => updateStatus(o.id, e.target.value)}
                        className="rounded-md border border-ink/20 bg-white px-2 py-1.5 text-xs"
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                      {o.ship_phone && (
                        <a
                          href={`https://wa.me/55${o.ship_phone.replace(/\D/g, "")}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-ember hover:underline"
                        >
                          <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                        </a>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ========== BLOG ========== */

interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  cover_image_url: string | null;
  read_time: string;
  author: string;
  featured: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

const EMPTY_POST: Omit<BlogPost, "id" | "created_at" | "updated_at"> = {
  slug: "",
  title: "",
  excerpt: "",
  content: "",
  category: "Geral",
  cover_image_url: "",
  read_time: "5 min",
  author: "Ordo Cafés Especiais",
  featured: false,
  published_at: null,
};

function BlogTab() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<BlogPost | null>(null);
  const [form, setForm] = useState(EMPTY_POST);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [scheduleMode, setScheduleMode] = useState<"now" | "schedule" | "draft">("draft");
  const [scheduleDate, setScheduleDate] = useState("");

  const loadPosts = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("blog_posts")
      .select("*")
      .order("created_at", { ascending: false });
    setPosts(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { loadPosts(); }, [loadPosts]);

  function openNew() {
    setEditing(null);
    setForm(EMPTY_POST);
    setScheduleMode("draft");
    setScheduleDate("");
    setDialogOpen(true);
  }

  function openEdit(post: BlogPost) {
    setEditing(post);
    setForm({
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt,
      content: post.content,
      category: post.category,
      cover_image_url: post.cover_image_url ?? "",
      read_time: post.read_time,
      author: post.author,
      featured: post.featured,
      published_at: post.published_at,
    });
    if (!post.published_at) {
      setScheduleMode("draft");
      setScheduleDate("");
    } else if (new Date(post.published_at) > new Date()) {
      setScheduleMode("schedule");
      setScheduleDate(post.published_at.slice(0, 16));
    } else {
      setScheduleMode("now");
      setScheduleDate("");
    }
    setDialogOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);

    let published_at: string | null = null;
    if (scheduleMode === "now") {
      published_at = new Date().toISOString();
    } else if (scheduleMode === "schedule" && scheduleDate) {
      published_at = new Date(scheduleDate).toISOString();
    }

    const payload = {
      ...form,
      cover_image_url: form.cover_image_url || null,
      published_at,
    };

    if (editing) {
      await supabase.from("blog_posts").update(payload).eq("id", editing.id);
    } else {
      await supabase.from("blog_posts").insert(payload);
    }

    setSaving(false);
    setDialogOpen(false);
    loadPosts();
  }

  async function handleDelete(id: string) {
    await supabase.from("blog_posts").delete().eq("id", id);
    setDeleteId(null);
    loadPosts();
  }

  function statusBadge(post: BlogPost) {
    if (!post.published_at) {
      return <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Rascunho</span>;
    }
    if (new Date(post.published_at) > new Date()) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
          <Clock className="h-3 w-3" />
          Agendado {new Date(post.published_at).toLocaleDateString("pt-BR")}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-700 dark:bg-green-900/30 dark:text-green-300">
        <Eye className="h-3 w-3" /> Publicado
      </span>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">Artigos do Blog</h2>
          <p className="text-sm text-muted-foreground">{posts.length} artigos · publique, agende ou salve rascunhos</p>
        </div>
        <Button onClick={openNew} className="gap-2">
          <Plus className="h-4 w-4" /> Novo artigo
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : posts.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-16 text-center">
          <FileText className="h-8 w-8 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">Nenhum artigo ainda. Crie o primeiro!</p>
          <Button onClick={openNew} variant="outline" className="mt-4 gap-2">
            <Plus className="h-4 w-4" /> Criar artigo
          </Button>
        </div>
      ) : (
        <div className="rounded-xl border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Título</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {posts.map((post) => (
                <TableRow key={post.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{post.title}</p>
                      <p className="text-xs text-muted-foreground">/blog/{post.slug}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">{post.category}</span>
                  </TableCell>
                  <TableCell>{statusBadge(post)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      {post.published_at && new Date(post.published_at) <= new Date() && (
                        <a
                          href={`https://ordocafes.com.br/blog/${post.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-ember"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => openEdit(post)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeleteId(post.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Edit / Create Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar artigo" : "Novo artigo"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-medium">Título *</label>
                <Input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Como preparar um bom café em casa"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Slug (URL) *</label>
                <Input
                  required
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase().replace(/\s+/g, "-") })}
                  placeholder="como-preparar-cafe-em-casa"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-medium">Categoria</label>
                <Input
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder="Método, Origem, Cuidados…"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Tempo de leitura</label>
                <Input
                  value={form.read_time}
                  onChange={(e) => setForm({ ...form, read_time: e.target.value })}
                  placeholder="5 min"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Autor</label>
                <Input
                  value={form.author}
                  onChange={(e) => setForm({ ...form, author: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">URL da imagem de capa</label>
              <Input
                value={form.cover_image_url ?? ""}
                onChange={(e) => setForm({ ...form, cover_image_url: e.target.value })}
                placeholder="https://..."
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Resumo (excerpt) *</label>
              <Textarea
                required
                rows={2}
                value={form.excerpt}
                onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
                placeholder="Uma frase que resume o artigo para o índice do blog"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Conteúdo (HTML) *</label>
              <Textarea
                required
                rows={12}
                className="font-mono text-xs"
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                placeholder="<p>Texto do artigo em HTML…</p>"
              />
              <p className="text-xs text-muted-foreground">Cole HTML direto ou use o script de geração por IA.</p>
            </div>

            {/* Publication mode */}
            <div className="space-y-2">
              <label className="text-xs font-medium">Publicação</label>
              <div className="flex gap-2">
                {(["draft", "now", "schedule"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setScheduleMode(mode)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      scheduleMode === mode
                        ? "border-ember bg-ember text-ember-foreground"
                        : "border-border bg-background hover:bg-muted"
                    }`}
                  >
                    {mode === "draft" ? "Salvar como rascunho" : mode === "now" ? "Publicar agora" : "Agendar"}
                  </button>
                ))}
              </div>
              {scheduleMode === "schedule" && (
                <Input
                  type="datetime-local"
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  required
                />
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving} className="gap-2">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {saving ? "Salvando…" : editing ? "Salvar alterações" : "Criar artigo"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-sm rounded-2xl bg-card p-6 shadow-xl">
            <h3 className="font-bold">Excluir artigo?</h3>
            <p className="mt-2 text-sm text-muted-foreground">Esta ação não pode ser desfeita.</p>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDeleteId(null)}>Cancelar</Button>
              <Button variant="destructive" onClick={() => handleDelete(deleteId)}>Excluir</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
