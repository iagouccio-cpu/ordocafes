import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect, useMemo, useState, FormEvent } from "react";
import { Loader2, Plus, Download, Trash2, Search, Pencil, MessageCircle, ExternalLink } from "lucide-react";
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
}

interface ProductVariant {
  id: string;
  product_id: string;
  weight_grams: number | null;
  price_cents: number;
  grind: string | null;
  active: boolean;
}

interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  notes: string | null;
  created_at: string;
}

interface Sale {
  id: string;
  customer_id: string;
  sale_date: string;
  product: string;
  quantity: number;
  unit_price: number | null;
  total: number;
  channel: string | null;
  payment_method: string | null;
  notes: string | null;
  created_at: string;
  customers?: { name: string; email: string | null; phone: string | null } | null;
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
  const [tab, setTab] = useState("vendas");
  const [sales, setSales] = useState<Sale[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [productVariants, setProductVariants] = useState<ProductVariant[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [orderItems, setOrderItems] = useState<OrderItemRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    const [salesRes, custRes, prodRes, varRes, ordersRes, orderItemsRes] = await Promise.all([
      supabase
        .from("sales")
        .select("*, customers(name,email,phone)")
        .order("sale_date", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase.from("customers").select("*").order("name", { ascending: true }),
      supabase.from("products").select("*").order("name"),
      supabase.from("product_variants").select("*").order("price_cents"),
      supabase.from("orders").select("*").order("created_at", { ascending: false }),
      supabase.from("order_items").select("*"),
    ]);
    if (salesRes.error) setError(salesRes.error.message);
    if (custRes.error) setError(custRes.error.message);
    setSales((salesRes.data as Sale[]) ?? []);
    setCustomers((custRes.data as Customer[]) ?? []);
    setProducts((prodRes.data as Product[]) ?? []);
    setProductVariants((varRes.data as ProductVariant[]) ?? []);
    setOrders((ordersRes.data as OrderRow[]) ?? []);
    setOrderItems((orderItemsRes.data as OrderItemRow[]) ?? []);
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
              Vendas & Clientes
            </h1>
            <p className="mt-2 text-sm text-ink/70">
              Registre vendas, mantenha sua base de clientes e exporte para
              campanhas de remarketing.
            </p>
          </div>
        </header>

        {error && (
          <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="vendas">Vendas</TabsTrigger>
            <TabsTrigger value="pedidos">Pedidos</TabsTrigger>
            <TabsTrigger value="clientes">Clientes</TabsTrigger>
            <TabsTrigger value="remarketing">Remarketing</TabsTrigger>
            <TabsTrigger value="produtos">Produtos</TabsTrigger>
          </TabsList>

          <TabsContent value="vendas" className="mt-6">
            <SalesTab
              sales={sales}
              customers={customers}
              loading={loading}
              onChanged={loadAll}
            />
          </TabsContent>

          <TabsContent value="pedidos" className="mt-6">
            <OrdersTab
              orders={orders}
              items={orderItems}
              loading={loading}
              onChanged={loadAll}
            />
          </TabsContent>

          <TabsContent value="clientes" className="mt-6">
            <CustomersTab
              customers={customers}
              loading={loading}
              onChanged={loadAll}
            />
          </TabsContent>

          <TabsContent value="remarketing" className="mt-6">
            <RemarketingTab customers={customers} sales={sales} />
          </TabsContent>

          <TabsContent value="produtos" className="mt-6">
            <ProductsTab
              products={products}
              variants={productVariants}
              loading={loading}
              onChanged={loadAll}
            />
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}

/* ========== VENDAS ========== */

function SalesTab({
  sales,
  customers,
  loading,
  onChanged,
}: {
  sales: Sale[];
  customers: Customer[];
  loading: boolean;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Customer | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sales;
    return sales.filter(
      (s) =>
        s.product.toLowerCase().includes(q) ||
        s.customers?.name.toLowerCase().includes(q) ||
        s.customers?.email?.toLowerCase().includes(q) ||
        s.customers?.phone?.toLowerCase().includes(q),
    );
  }, [sales, search]);

  const total = filtered.reduce((acc, s) => acc + Number(s.total), 0);

  const onDelete = async (id: string) => {
    if (!confirm("Excluir esta venda?")) return;
    const { error } = await supabase.from("sales").delete().eq("id", id);
    if (error) alert(error.message);
    else onChanged();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/50" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por produto ou cliente"
            className="pl-9"
          />
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" /> Nova venda
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Registrar venda</DialogTitle>
            </DialogHeader>
            <SaleForm
              customers={customers}
              onDone={() => {
                setOpen(false);
                onChanged();
              }}
            />
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base">
            {filtered.length} venda{filtered.length === 1 ? "" : "s"} • Total{" "}
            {brl(total)}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-ink/70">
              <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-ink/70">Nenhuma venda registrada ainda.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Produto</TableHead>
                    <TableHead className="text-right">Qtd</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Canal</TableHead>
                    <TableHead>Pagamento</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell>{fmtDate(s.sale_date)}</TableCell>
                      <TableCell>
                        <div className="font-medium">
                          {s.customers?.name ?? "—"}
                        </div>
                        <div className="text-xs text-ink/60">
                          {s.customers?.phone ?? s.customers?.email ?? ""}
                        </div>
                      </TableCell>
                      <TableCell>{s.product}</TableCell>
                      <TableCell className="text-right">{s.quantity}</TableCell>
                      <TableCell className="text-right">
                        {brl(Number(s.total))}
                      </TableCell>
                      <TableCell>{s.channel ?? "—"}</TableCell>
                      <TableCell>{s.payment_method ?? "—"}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => onDelete(s.id)}
                          aria-label="Excluir"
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
    </div>
  );
}

function SaleForm({
  customers,
  onDone,
}: {
  customers: Customer[];
  onDone: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [saleDate, setSaleDate] = useState(today);
  const [customerMode, setCustomerMode] = useState<"existing" | "new">(
    customers.length > 0 ? "existing" : "new",
  );
  const [customerId, setCustomerId] = useState<string>(customers[0]?.id ?? "");
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [product, setProduct] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unitPrice, setUnitPrice] = useState("");
  const [total, setTotal] = useState("");
  const [channel, setChannel] = useState("");
  const [payment, setPayment] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // auto-calc total when unit price and qty are set
  useEffect(() => {
    const q = parseFloat(quantity);
    const u = parseFloat(unitPrice);
    if (!Number.isNaN(q) && !Number.isNaN(u)) {
      setTotal((q * u).toFixed(2));
    }
  }, [quantity, unitPrice]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setSubmitting(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const uid = sess.session?.user.id ?? null;

      let cid = customerId;
      if (customerMode === "new") {
        if (!newName.trim()) throw new Error("Informe o nome do cliente.");
        const { data, error } = await supabase
          .from("customers")
          .insert({
            name: newName.trim(),
            email: newEmail.trim() || null,
            phone: newPhone.trim() || null,
            created_by: uid,
          })
          .select("id")
          .single();
        if (error) throw error;
        cid = data.id;
      }
      if (!cid) throw new Error("Selecione ou cadastre um cliente.");
      if (!product.trim()) throw new Error("Informe o produto.");
      const totalNum = parseFloat(total);
      if (Number.isNaN(totalNum)) throw new Error("Informe o valor total.");

      const { error } = await supabase.from("sales").insert({
        customer_id: cid,
        sale_date: saleDate,
        product: product.trim(),
        quantity: parseFloat(quantity) || 1,
        unit_price: unitPrice ? parseFloat(unitPrice) : null,
        total: totalNum,
        channel: channel.trim() || null,
        payment_method: payment.trim() || null,
        notes: notes.trim() || null,
        created_by: uid,
      });
      if (error) throw error;
      onDone();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Erro ao salvar.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm">
          <span className="mb-1 block text-ink/70">Data</span>
          <Input
            type="date"
            value={saleDate}
            onChange={(e) => setSaleDate(e.target.value)}
            required
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-ink/70">Canal</span>
          <Input
            list="channels"
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            placeholder="WhatsApp, Instagram, loja…"
          />
          <datalist id="channels">
            <option value="WhatsApp" />
            <option value="Instagram" />
            <option value="Loja" />
            <option value="Site" />
            <option value="Indicação" />
          </datalist>
        </label>
      </div>

      <div className="rounded-md border border-ink/10 p-3">
        <div className="mb-2 flex gap-3 text-sm">
          <label className="flex items-center gap-1">
            <input
              type="radio"
              checked={customerMode === "existing"}
              onChange={() => setCustomerMode("existing")}
              disabled={customers.length === 0}
            />
            Cliente existente
          </label>
          <label className="flex items-center gap-1">
            <input
              type="radio"
              checked={customerMode === "new"}
              onChange={() => setCustomerMode("new")}
            />
            Novo cliente
          </label>
        </div>
        {customerMode === "existing" ? (
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
            required
          >
            <option value="">Selecione…</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} {c.phone ? `— ${c.phone}` : ""}
              </option>
            ))}
          </select>
        ) : (
          <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
            <Input
              placeholder="Nome *"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              required
            />
            <Input
              placeholder="Email"
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
            />
            <Input
              placeholder="Telefone"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
            />
          </div>
        )}
      </div>

      <label className="block text-sm">
        <span className="mb-1 block text-ink/70">Produto *</span>
        <Input
          value={product}
          onChange={(e) => setProduct(e.target.value)}
          placeholder="Ex: Café Catuaí 250g — torra média"
          required
        />
      </label>

      <div className="grid grid-cols-3 gap-3">
        <label className="text-sm">
          <span className="mb-1 block text-ink/70">Qtd</span>
          <Input
            type="number"
            step="0.01"
            min="0"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-ink/70">Preço unit.</span>
          <Input
            type="number"
            step="0.01"
            min="0"
            value={unitPrice}
            onChange={(e) => setUnitPrice(e.target.value)}
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-ink/70">Total *</span>
          <Input
            type="number"
            step="0.01"
            min="0"
            value={total}
            onChange={(e) => setTotal(e.target.value)}
            required
          />
        </label>
      </div>

      <label className="block text-sm">
        <span className="mb-1 block text-ink/70">Forma de pagamento</span>
        <Input
          list="payments"
          value={payment}
          onChange={(e) => setPayment(e.target.value)}
          placeholder="Pix, Cartão, Dinheiro…"
        />
        <datalist id="payments">
          <option value="Pix" />
          <option value="Cartão de crédito" />
          <option value="Cartão de débito" />
          <option value="Dinheiro" />
          <option value="Boleto" />
        </datalist>
      </label>

      <label className="block text-sm">
        <span className="mb-1 block text-ink/70">Observações</span>
        <Textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </label>

      {err && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {err}
        </p>
      )}

      <div className="flex justify-end">
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Salvar venda
        </Button>
      </div>
    </form>
  );
}

/* ========== CLIENTES ========== */

function CustomersTab({
  customers,
  loading,
  onChanged,
}: {
  customers: Customer[];
  loading: boolean;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Customer | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.phone?.toLowerCase().includes(q),
    );
  }, [customers, search]);

  const onDelete = async (id: string) => {
    if (!confirm("Excluir este cliente? (vendas vinculadas impedem exclusão)"))
      return;
    const { error } = await supabase.from("customers").delete().eq("id", id);
    if (error) alert(error.message);
    else onChanged();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/50" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente"
            className="pl-9"
          />
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" /> Novo cliente
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Cadastrar cliente</DialogTitle>
            </DialogHeader>
            <CustomerForm
              onDone={() => {
                setOpen(false);
                onChanged();
              }}
            />
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-ink/70">
              <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-ink/70">Nenhum cliente cadastrado.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Telefone</TableHead>
                    <TableHead>Notas</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell>{c.email ?? "—"}</TableCell>
                      <TableCell>{c.phone ?? "—"}</TableCell>
                      <TableCell className="max-w-xs truncate">
                        {c.notes ?? ""}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setEditing(c)}
                            aria-label="Editar"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => onDelete(c.id)}
                            aria-label="Excluir"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar cliente</DialogTitle>
          </DialogHeader>
          {editing && (
            <CustomerForm
              initial={editing}
              onDone={() => {
                setEditing(null);
                onChanged();
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CustomerForm({
  onDone,
  initial,
}: {
  onDone: () => void;
  initial?: Customer;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        notes: notes.trim() || null,
      };
      if (initial) {
        const { error } = await supabase
          .from("customers")
          .update(payload)
          .eq("id", initial.id);
        if (error) throw error;
      } else {
        const { data: sess } = await supabase.auth.getSession();
        const uid = sess.session?.user.id ?? null;
        const { error } = await supabase
          .from("customers")
          .insert({ ...payload, created_by: uid });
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
    <form onSubmit={onSubmit} className="space-y-3">
      <Input
        placeholder="Nome *"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />
      <Input
        placeholder="Email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <Input
        placeholder="Telefone / WhatsApp"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
      />
      <Textarea
        placeholder="Observações (origem, preferências…)"
        rows={3}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      {err && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {err}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Salvar
        </Button>
      </div>
    </form>
  );
}

/* ========== REMARKETING ========== */

interface CustomerStats extends Customer {
  totalSpent: number;
  orderCount: number;
  lastPurchase: string | null;
  daysSinceLast: number | null;
  avgTicket: number;
}

function RemarketingTab({
  customers,
  sales,
}: {
  customers: Customer[];
  sales: Sale[];
}) {
  const [minDays, setMinDays] = useState("");
  const [minTotal, setMinTotal] = useState("");
  const [productFilter, setProductFilter] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [template, setTemplate] = useState(
    "Oi {primeiro_nome}, tudo bem? Aqui é da Ordo Cafés ☕ Vi que faz um tempinho que você não pede seu café — separei novidades pra você. Posso te mandar?",
  );
  const [waOpen, setWaOpen] = useState(false);
  const [waIndex, setWaIndex] = useState(0);
  const [waSent, setWaSent] = useState<Set<string>>(new Set());

  const stats: CustomerStats[] = useMemo(() => {
    const map = new Map<string, Sale[]>();
    for (const s of sales) {
      const arr = map.get(s.customer_id) ?? [];
      arr.push(s);
      map.set(s.customer_id, arr);
    }
    const now = new Date();
    return customers.map((c) => {
      const cs = map.get(c.id) ?? [];
      const totalSpent = cs.reduce((a, s) => a + Number(s.total), 0);
      const orderCount = cs.length;
      const lastPurchase = cs.reduce<string | null>(
        (a, s) => (a == null || s.sale_date > a ? s.sale_date : a),
        null,
      );
      const daysSinceLast = lastPurchase
        ? Math.floor(
            (now.getTime() - new Date(lastPurchase).getTime()) /
              (1000 * 60 * 60 * 24),
          )
        : null;
      return {
        ...c,
        totalSpent,
        orderCount,
        lastPurchase,
        daysSinceLast,
        avgTicket: orderCount > 0 ? totalSpent / orderCount : 0,
      };
    });
  }, [customers, sales]);

  const filtered = useMemo(() => {
    return stats
      .filter((s) => {
        if (minDays) {
          const d = parseInt(minDays);
          if (s.daysSinceLast == null || s.daysSinceLast < d) return false;
        }
        if (minTotal) {
          const m = parseFloat(minTotal);
          if (s.totalSpent < m) return false;
        }
        if (productFilter.trim()) {
          const q = productFilter.trim().toLowerCase();
          const cs = sales.filter((sa) => sa.customer_id === s.id);
          if (!cs.some((sa) => sa.product.toLowerCase().includes(q)))
            return false;
        }
        return true;
      })
      .sort((a, b) => b.totalSpent - a.totalSpent);
  }, [stats, minDays, minTotal, productFilter, sales]);

  const withPhone = useMemo(
    () => filtered.filter((c) => !!c.phone && selected.has(c.id)),
    [filtered, selected],
  );

  const toggleAll = () => {
    const eligible = filtered.filter((c) => !!c.phone).map((c) => c.id);
    const allSelected = eligible.every((id) => selected.has(id));
    setSelected(allSelected ? new Set() : new Set(eligible));
  };

  const toggleOne = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const normalizePhone = (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (!digits) return "";
    if (digits.startsWith("55")) return digits;
    if (digits.length <= 11) return "55" + digits;
    return digits;
  };

  const renderMessage = (c: CustomerStats) => {
    const first = (c.name || "").trim().split(/\s+/)[0] ?? "";
    return template
      .replaceAll("{nome}", c.name)
      .replaceAll("{primeiro_nome}", first);
  };

  const waLinkFor = (c: CustomerStats) => {
    const phone = normalizePhone(c.phone ?? "");
    return `https://wa.me/${phone}?text=${encodeURIComponent(renderMessage(c))}`;
  };

  const startWhatsApp = () => {
    if (withPhone.length === 0) return;
    setWaIndex(0);
    setWaSent(new Set());
    setWaOpen(true);
  };

  const exportCsv = () => {
    const header = [
      "nome",
      "email",
      "telefone",
      "total_gasto",
      "num_compras",
      "ticket_medio",
      "ultima_compra",
      "dias_desde_ultima",
      "notas",
    ];
    const rows = filtered.map((c) => [
      c.name,
      c.email ?? "",
      c.phone ?? "",
      c.totalSpent.toFixed(2),
      c.orderCount,
      c.avgTicket.toFixed(2),
      c.lastPurchase ?? "",
      c.daysSinceLast ?? "",
      (c.notes ?? "").replace(/\n/g, " "),
    ]);
    const csv = [header, ...rows]
      .map((r) =>
        r
          .map((v) => {
            const s = String(v ?? "");
            return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
          })
          .join(","),
      )
      .join("\n");
    const blob = new Blob(["\ufeff" + csv], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `clientes-remarketing-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filtros</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <label className="text-sm">
              <span className="mb-1 block text-ink/70">
                Sem comprar há (dias)
              </span>
              <Input
                type="number"
                value={minDays}
                onChange={(e) => setMinDays(e.target.value)}
                placeholder="ex: 45"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-ink/70">
                Total gasto mínimo (R$)
              </span>
              <Input
                type="number"
                value={minTotal}
                onChange={(e) => setMinTotal(e.target.value)}
                placeholder="ex: 100"
              />
            </label>
            <label className="text-sm md:col-span-2">
              <span className="mb-1 block text-ink/70">Comprou produto</span>
              <Input
                value={productFilter}
                onChange={(e) => setProductFilter(e.target.value)}
                placeholder="ex: Catuaí"
              />
            </label>
          </div>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              onClick={exportCsv}
              className="gap-2"
              disabled={filtered.length === 0}
            >
              <Download className="h-4 w-4" /> Exportar CSV ({filtered.length})
            </Button>
            <Button
              onClick={startWhatsApp}
              className="gap-2"
              disabled={withPhone.length === 0}
            >
              <MessageCircle className="h-4 w-4" /> Disparar WhatsApp ({withPhone.length})
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Mensagem do WhatsApp</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Textarea
            rows={4}
            value={template}
            onChange={(e) => setTemplate(e.target.value)}
          />
          <p className="text-xs text-ink/60">
            Variáveis disponíveis: <code>{"{nome}"}</code>,{" "}
            <code>{"{primeiro_nome}"}</code>. O envio abre uma janela do WhatsApp
            por cliente (você confirma o envio em cada uma).
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          {filtered.length === 0 ? (
            <p className="text-sm text-ink/70">Nenhum cliente nesse filtro.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <input
                        type="checkbox"
                        aria-label="Selecionar todos"
                        checked={
                          filtered.filter((c) => !!c.phone).length > 0 &&
                          filtered
                            .filter((c) => !!c.phone)
                            .every((c) => selected.has(c.id))
                        }
                        onChange={toggleAll}
                      />
                    </TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Contato</TableHead>
                    <TableHead className="text-right">Compras</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Ticket médio</TableHead>
                    <TableHead>Última</TableHead>
                    <TableHead className="text-right">Dias</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <input
                          type="checkbox"
                          aria-label={`Selecionar ${c.name}`}
                          disabled={!c.phone}
                          checked={selected.has(c.id)}
                          onChange={() => toggleOne(c.id)}
                        />
                      </TableCell>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell>
                        <div className="text-xs">{c.email ?? ""}</div>
                        <div className="text-xs text-ink/60">
                          {c.phone ?? ""}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {c.orderCount}
                      </TableCell>
                      <TableCell className="text-right">
                        {brl(c.totalSpent)}
                      </TableCell>
                      <TableCell className="text-right">
                        {brl(c.avgTicket)}
                      </TableCell>
                      <TableCell>
                        {c.lastPurchase ? fmtDate(c.lastPurchase) : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        {c.daysSinceLast ?? "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={waOpen} onOpenChange={setWaOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Envio WhatsApp ({waIndex + 1} de {withPhone.length})
            </DialogTitle>
          </DialogHeader>
          {withPhone.length > 0 && waIndex < withPhone.length ? (
            (() => {
              const c = withPhone[waIndex];
              return (
                <div className="space-y-3">
                  <div className="rounded-md border border-ink/10 p-3 text-sm">
                    <div className="font-medium">{c.name}</div>
                    <div className="text-ink/60">{c.phone}</div>
                  </div>
                  <div className="rounded-md bg-ink/5 p-3 text-sm whitespace-pre-wrap">
                    {renderMessage(c)}
                  </div>
                  <div className="flex flex-wrap justify-between gap-2">
                    <Button
                      variant="outline"
                      onClick={() => setWaIndex((i) => Math.min(i + 1, withPhone.length))}
                    >
                      Pular
                    </Button>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        className="gap-2"
                        onClick={() => {
                          window.open(waLinkFor(c), "_blank", "noopener,noreferrer");
                          const next = new Set(waSent);
                          next.add(c.id);
                          setWaSent(next);
                        }}
                      >
                        <ExternalLink className="h-4 w-4" /> Abrir WhatsApp
                      </Button>
                      <Button
                        onClick={() => setWaIndex((i) => i + 1)}
                        disabled={!waSent.has(c.id)}
                      >
                        Próximo
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="space-y-3">
              <p className="text-sm">
                Pronto! {waSent.size} mensagem{waSent.size === 1 ? "" : "s"}{" "}
                aberta{waSent.size === 1 ? "" : "s"} no WhatsApp.
              </p>
              <div className="flex justify-end">
                <Button onClick={() => setWaOpen(false)}>Fechar</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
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
          <DialogContent className="max-w-md">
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
                <div>
                  <CardTitle className="text-base">{p.name}</CardTitle>
                  {p.description && (
                    <p className="mt-1 text-sm text-ink/60 line-clamp-2">{p.description}</p>
                  )}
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
                          <TableHead>Variante</TableHead>
                          <TableHead className="text-right">Peso</TableHead>
                          <TableHead className="text-right">Preço</TableHead>
                          <TableHead>Ativo</TableHead>
                          <TableHead></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {variantsByProduct(p.id).map((v) => (
                          <TableRow key={v.id}>
                            <TableCell>
                              <select
                                value={v.grind ?? ""}
                                onChange={(e) => updateVariantGrind(v.id, (e.target.value || null) as "moido" | "graos" | null)}
                                className="h-8 rounded-md border border-input bg-transparent px-2 text-sm"
                              >
                                <option value="">Padrão</option>
                                <option value="moido">Moído</option>
                                <option value="graos">Grãos</option>
                              </select>
                            </TableCell>
                            <TableCell className="text-right">
                              <WeightEditor
                                weightGrams={v.weight_grams ?? 0}
                                onSave={(w) => updateVariantWeight(v.id, w)}
                              />
                            </TableCell>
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
  const [description, setDescription] = useState(initial?.description ?? "");
  const [imageUrl, setImageUrl] = useState(initial?.image_url ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setSubmitting(true);
    try {
      const slug = name.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const payload = {
        name: name.trim(),
        slug,
        description: description.trim() || null,
        image_url: imageUrl.trim() || null,
      };
      if (initial) {
        const { error } = await supabase.from("products").update(payload).eq("id", initial.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("products").insert([payload]);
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
    <form onSubmit={onSubmit} className="space-y-3">
      <label className="block text-sm">
        <span className="mb-1 block text-ink/70">Nome *</span>
        <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Ex: Amber" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-ink/70">Descrição</span>
        <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descrição do produto" />
      </label>
      <label className="block text-sm">
        <span className="mb-1 block text-ink/70">URL da imagem</span>
        <Input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://..." />
      </label>
      {err && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      <div className="flex justify-end">
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Salvar
        </Button>
      </div>
    </form>
  );
}

function VariantForm({
  productId,
  onDone,
}: {
  productId: string;
  onDone: () => void;
}) {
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
      const w = weightGrams ? parseInt(weightGrams) : 0;
      if (!w) { setErr("Informe um peso válido."); setSubmitting(false); return; }
      const { error } = await supabase.from("product_variants").insert([{
        product_id: productId,
        weight_grams: w,
        price_cents: price,
        grind: grind || null,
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
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm">
          <span className="mb-1 block text-ink/70">Peso (g)</span>
          <Input type="number" min="0" value={weightGrams} onChange={(e) => setWeightGrams(e.target.value)} placeholder="200" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-ink/70">Preço (R$) *</span>
          <Input type="number" step="0.01" min="0" value={priceBrl} onChange={(e) => setPriceBrl(e.target.value)} placeholder="55.00" required />
        </label>
      </div>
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
  const [updatingId, setUpdatingId] = useState<string | null>(null);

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
    return orders.filter((o) => {
      if (filterStatus !== "all" && o.status !== filterStatus) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.ship_full_name?.toLowerCase().includes(q) ||
        o.ship_phone?.toLowerCase().includes(q) ||
        o.ship_city?.toLowerCase().includes(q)
      );
    });
  }, [orders, search, filterStatus]);

  const updateStatus = async (id: string, status: string) => {
    setUpdatingId(id);
    const { error } = await supabase
      .from("orders")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", id);
    setUpdatingId(null);
    if (error) {
      alert("Erro ao atualizar: " + error.message);
      return;
    }
    onChanged();
  };

  const markPaid = (id: string) => updateStatus(id, "paid");

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-ink/60">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando pedidos…
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/50" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por #pedido, cliente, cidade"
            className="pl-9"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="rounded-md border border-ink/20 bg-white px-3 py-2 text-sm"
        >
          <option value="all">Todos os status</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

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
                        <p className="text-ink/60 text-xs mt-1">
                          {o.shipping_method === "pickup"
                            ? "Retirada no Faria Lima Plaza"
                            : "Entrega — Valor fixo Brasil"}
                          {" · "}
                          {o.payment_method === "pix" ? "PIX" : (o.payment_method ?? "—")}
                        </p>
                      </div>
                      <ul className="text-sm text-ink/80">
                        {orderItems.map((it) => (
                          <li key={it.id}>
                            {it.quantity}× {it.product_name} — {it.variant_label}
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
                          {updatingId === o.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : null}
                          Marcar como pago
                        </Button>
                      )}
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
