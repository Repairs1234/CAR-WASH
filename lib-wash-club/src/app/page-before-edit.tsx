"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Customer = {
  id: string;
  name: string;
  mobile: string;
  registration: string;
  make: string;
  model: string;
  vin: string;
  plan: string;
};

const BASIC_ID = "609a9a84-8f76-4603-9385-67b0f911d9c8";
const PREMIUM_ID = "dcfced64-b804-451e-a104-2920f1e831ec";

export default function Home() {
  const router = useRouter();
  const [page, setPage] = useState("Dashboard");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const filteredCustomers = customers.filter((customer) => {
    const search = searchTerm.toLowerCase().trim();
    return (
      customer.name.toLowerCase().includes(search) ||
      customer.mobile.toLowerCase().includes(search) ||
      customer.registration.toLowerCase().includes(search)
    );
  });

  const [form, setForm] = useState({
    name: "",
    mobile: "",
    registration: "",
    make: "",
    model: "",
    vin: "",
    plan: "Basic",
  });

  useEffect(() => {
    let active = true;

    async function loadCustomers() {
      setLoading(true);
      setError("");

      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

      if (sessionError || !sessionData.session) {
        router.replace("/login");
        return;
      }

      const [customerResult, vehicleResult, subscriptionResult, planResult] =
        await Promise.all([
          supabase.from("customers").select("id, full_name, mobile"),
          supabase.from("vehicles").select("id, customer_id, registration, make, model, vin"),
          supabase.from("subscriptions").select("customer_id, vehicle_id, plan_id, status"),
          supabase.from("plans").select("id, name"),
        ]);

      if (!active) return;

      const queryError =
        customerResult.error ||
        vehicleResult.error ||
        subscriptionResult.error ||
        planResult.error;

      if (queryError) {
        setError("Could not load records: " + queryError.message);
        setLoading(false);
        return;
      }

      const vehicleRows = vehicleResult.data ?? [];
      const subscriptionRows = subscriptionResult.data ?? [];
      const planRows = planResult.data ?? [];

      const records: Customer[] = (customerResult.data ?? []).map((customer) => {
        const vehicle = vehicleRows.find(
          (item) => item.customer_id === customer.id
        );
        const subscription = subscriptionRows.find(
          (item) => item.customer_id === customer.id && item.status === "active"
        );
        const plan = planRows.find(
          (item) => item.id === subscription?.plan_id
        );

        return {
          id: customer.id,
          name: customer.full_name,
          mobile: customer.mobile,
          registration: vehicle?.registration ?? "",
          make: vehicle?.make ?? "",
          model: vehicle?.model ?? "",
          vin: vehicle?.vin ?? "",
          plan: plan?.name ?? "No active plan",
        };
      });

      setCustomers(records);
      setLoading(false);
    }

    loadCustomers();

    return () => {
      active = false;
    };
  }, [router, refreshKey]);

  function updateForm(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function registerCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (
      !form.name.trim() ||
      !form.mobile.trim() ||
      !form.registration.trim() ||
      !form.make.trim() ||
      !form.model.trim()
    ) {
      setError("Please complete all required fields.");
      return;
    }

    setSaving(true);
    const selectedPlan = form.plan === "Premium" ? PREMIUM_ID : BASIC_ID;

    const { error: registerError } = await supabase.rpc(
      "register_wash_club_customer",
      {
        p_full_name: form.name.trim(),
        p_mobile: form.mobile.trim(),
        p_registration: form.registration.trim(),
        p_make: form.make.trim(),
        p_model: form.model.trim(),
        p_vin: form.vin.trim(),
        p_plan_id: selectedPlan,
      }
    );

    setSaving(false);

    if (registerError) {
      setError("Registration failed: " + registerError.message);
      return;
    }

    setSuccess("Customer, vehicle and subscription saved successfully!");
    setForm({
      name: "",
      mobile: "",
      registration: "",
      make: "",
      model: "",
      vin: "",
      plan: "Basic",
    });
    setPage("Customers");
    setRefreshKey((current) => current + 1);
  }

  const menuItems = [
    "Dashboard",
    "Customers",
    "Subscriptions",
    "Weekly Washes",
    "Payments",
    "Customer Registration",
  ];

  return (
    <main className="min-h-screen bg-gray-100 text-gray-900">
      <div className="flex min-h-screen flex-col md:flex-row">
        <aside className="w-full bg-slate-900 p-5 text-white md:w-64">
          <h1 className="mb-1 text-2xl font-bold">L.I.B WASH CLUB</h1>
          <p className="mb-7 text-sm text-slate-300">
            Customer & Subscription Management
          </p>
          <nav className="flex flex-wrap gap-2 md:flex-col">
            {menuItems.map((item) => (
              <button
                key={item}
                onClick={() => {
                  setPage(item);
                  setError("");
                  setSuccess("");
                }}
                className={`rounded-lg px-4 py-3 text-left text-sm ${
                  page === item
                    ? "bg-blue-600 text-white"
                    : "bg-slate-800 text-slate-200 hover:bg-slate-700"
                }`}
              >
                {item}
              </button>
            ))}
          </nav>
        </aside>

        <section className="flex-1 p-5 md:p-8">
          <header className="mb-7">
            <h2 className="text-2xl font-bold">{page}</h2>
            <p className="mt-1 text-sm text-gray-500">
              L.I.B WASH CLUB management system
            </p>
          </header>

          {error && (
            <div className="mb-5 rounded-lg border border-red-300 bg-red-50 p-4 text-red-700">
              {error}
            </div>
          )}
          {success && (
            <div className="mb-5 rounded-lg border border-green-300 bg-green-50 p-4 text-green-700">
              {success}
            </div>
          )}

          {page === "Dashboard" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-xl bg-white p-6 shadow-sm">
                  <p className="text-sm text-gray-500">Registered Customers</p>
                  <p className="mt-2 text-3xl font-bold">{customers.length}</p>
                </div>
                <div className="rounded-xl bg-white p-6 shadow-sm">
                  <p className="text-sm text-gray-500">Basic Plan</p>
                  <p className="mt-2 text-3xl font-bold">$8</p>
                  <p className="text-sm text-gray-500">Per week</p>
                </div>
                <div className="rounded-xl bg-white p-6 shadow-sm">
                  <p className="text-sm text-gray-500">Premium Plan</p>
                  <p className="mt-2 text-3xl font-bold">$10.50</p>
                  <p className="text-sm text-gray-500">Per week</p>
                </div>
              </div>
              <div className="mt-7 rounded-xl bg-white p-6 shadow-sm">
                <h3 className="mb-3 text-lg font-semibold">
                  Welcome to L.I.B WASH CLUB
                </h3>
                <p className="text-gray-600">
                  Manage customers, vehicles, subscriptions, weekly washes
                  and payments from one place.
                </p>
                <button
                  onClick={() => setPage("Customer Registration")}
                  className="mt-5 rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
                >
                  Register a Customer
                </button>
              </div>
            </>
          )}

          {page === "Customer Registration" && (
            <div className="max-w-2xl rounded-xl bg-white p-6 shadow-sm">
              <h3 className="mb-5 text-lg font-semibold">
                Customer Registration
              </h3>
              <form onSubmit={registerCustomer} className="space-y-4">
                <div>
                  <label className="mb-1 block text-sm font-medium">Full Name *</label>
                  <input required value={form.name} onChange={(e) => updateForm("name", e.target.value)} className="w-full rounded-lg border border-gray-300 p-3" placeholder="Customer full name" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Mobile Number *</label>
                  <input required value={form.mobile} onChange={(e) => updateForm("mobile", e.target.value)} className="w-full rounded-lg border border-gray-300 p-3" placeholder="Mobile number" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Vehicle Registration *</label>
                  <input required value={form.registration} onChange={(e) => updateForm("registration", e.target.value)} className="w-full rounded-lg border border-gray-300 p-3" placeholder="Registration number" />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium">Vehicle Make *</label>
                    <input required value={form.make} onChange={(e) => updateForm("make", e.target.value)} className="w-full rounded-lg border border-gray-300 p-3" placeholder="Toyota" />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium">Vehicle Model *</label>
                    <input required value={form.model} onChange={(e) => updateForm("model", e.target.value)} className="w-full rounded-lg border border-gray-300 p-3" placeholder="Hilux" />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">VIN (Optional)</label>
                  <input value={form.vin} onChange={(e) => updateForm("vin", e.target.value)} className="w-full rounded-lg border border-gray-300 p-3" placeholder="Vehicle identification number" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium">Subscription Plan *</label>
                  <select value={form.plan} onChange={(e) => updateForm("plan", e.target.value)} className="w-full rounded-lg border border-gray-300 p-3">
                    <option value="Basic">Basic - $8 per week</option>
                    <option value="Premium">Premium - $10.50 per week</option>
                  </select>
                </div>
                <button type="submit" disabled={saving} className="w-full rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                  {saving ? "Saving customer..." : "Register Customer"}
                </button>
              </form>
            </div>
          )}

          {page === "Customers" && (
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-lg font-semibold">Registered Customers</h3>
                <button onClick={() => setPage("Customer Registration")} className="rounded-lg bg-blue-600 px-4 py-2 text-white">
                  Add Customer
                </button>
              </div>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by name, mobile or registration..."
                className="mb-4 w-full rounded-lg border border-gray-300 p-3"
              />
              {loading ? (
                <p className="text-gray-500">Loading customers...</p>
              ) : filteredCustomers.length === 0 ? (
                <p className="text-gray-500">
                  {customers.length === 0
                    ? "No customers registered yet."
                    : "No customers match your search."}
                </p>
              ) : (
                <div className="space-y-4">
                  {filteredCustomers.map((customer) => (
                    <div key={customer.id} className="rounded-lg border border-gray-200 p-4">
                      <h4 className="font-semibold">{customer.name}</h4>
                      <p className="text-sm text-gray-600">Mobile: {customer.mobile}</p>
                      <p className="text-sm text-gray-600">Vehicle: {customer.make} {customer.model}</p>
                      <p className="text-sm text-gray-600">Registration: {customer.registration}</p>
                      {customer.vin && <p className="text-sm text-gray-600">VIN: {customer.vin}</p>}
                      <p className="mt-2 text-sm font-medium text-blue-700">
                        Subscription: {customer.plan}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {page === "Subscriptions" && (
            <div className="grid gap-5 md:grid-cols-2">
              <div className="rounded-xl bg-white p-6 shadow-sm">
                <h3 className="text-xl font-bold">Basic</h3>
                <p className="my-3 text-3xl font-bold">$8</p>
                <p className="text-sm text-gray-500">Per week</p>
                <ul className="mt-4 list-inside list-disc space-y-2 text-gray-600">
                  <li>Interior wash</li>
                  <li>Exterior wash</li>
                  <li>Vacuum</li>
                  <li>Dashboard</li>
                </ul>
              </div>
              <div className="rounded-xl bg-white p-6 shadow-sm">
                <h3 className="text-xl font-bold">Premium</h3>
                <p className="my-3 text-3xl font-bold">$10.50</p>
                <p className="text-sm text-gray-500">Per week</p>
                <ul className="mt-4 list-inside list-disc space-y-2 text-gray-600">
                  <li>Interior and exterior wash</li>
                  <li>Vacuum</li>
                  <li>Tyre shine</li>
                  <li>Windows and dashboard</li>
                  <li>Wheels and freshener</li>
                </ul>
              </div>
            </div>
          )}

          {page === "Weekly Washes" && (
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <h3 className="mb-2 text-lg font-semibold">Weekly Washes</h3>
              <p className="text-gray-600">
                Weekly wash tracking will be added here. Each active
                subscription allows one wash per week.
              </p>
            </div>
          )}

          {page === "Payments" && (
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <h3 className="mb-2 text-lg font-semibold">Payments</h3>
              <p className="text-gray-600">
                Payment records and payment status will be added here.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
