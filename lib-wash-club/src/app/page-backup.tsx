
"use client";

import { useState } from "react";

type Customer = {
  id: number;
  name: string;
  mobile: string;
  registration: string;
  make: string;
  model: string;
  vin: string;
  plan: "Basic" | "Premium";
};

export default function Home() {
  const [page, setPage] = useState("Dashboard");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [form, setForm] = useState({
    name: "",
    mobile: "",
    registration: "",
    make: "",
    model: "",
    vin: "",
    plan: "Basic" as "Basic" | "Premium",
  });

  function registerCustomer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const customer: Customer = {
      id: Date.now(),
      ...form,
    };

    setCustomers((previous) => [...previous, customer]);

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
  }

  const basicCount = customers.filter((c) => c.plan === "Basic").length;
  const premiumCount = customers.filter((c) => c.plan === "Premium").length;

  const weeklyRevenue = basicCount * 8 + premiumCount * 10.5;

  const menu = [
    "Dashboard",
    "Customers",
    "Subscriptions",
    "Weekly Washes",
    "Payments",
    "Customer Registration",
  ];

  return (
    <main className="min-h-screen bg-slate-100 text-slate-900">
      <div className="flex min-h-screen">
        <aside className="hidden w-64 bg-slate-950 p-6 text-white md:block">
          <h1 className="text-2xl font-bold">L.I.B</h1>
          <p className="mb-10 text-sm text-cyan-400">WASH CLUB</p>

          <nav className="space-y-2">
            {menu.map((item) => (
              <button
                key={item}
                onClick={() => setPage(item)}
                className={`w-full rounded-lg px-4 py-3 text-left text-sm ${
                  page === item
                    ? "bg-cyan-600 text-white"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                {item}
              </button>
            ))}
          </nav>
        </aside>

        <section className="flex-1 p-5 md:p-10">
          <header className="mb-8">
            <p className="text-sm text-slate-500">L.I.B WASH CLUB</p>
            <h2 className="text-3xl font-bold">{page}</h2>
            <p className="mt-2 text-slate-500">
              Customer and Subscription Management
            </p>
          </header>

          {page === "Dashboard" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  ["Total Customers", customers.length],
                  ["Basic Subscribers", basicCount],
                  ["Premium Subscribers", premiumCount],
                  ["Weekly Revenue", `$${weeklyRevenue.toFixed(2)}`],
                ].map(([label, value]) => (
                  <div key={String(label)} className="rounded-xl bg-white p-6 shadow-sm">
                    <p className="text-sm text-slate-500">{label}</p>
                    <p className="mt-3 text-3xl font-bold">{value}</p>
                  </div>
                ))}
              </div>

              <div className="mt-8 rounded-xl bg-white p-6 shadow-sm">
                <h3 className="mb-3 text-xl font-bold">Welcome to L.I.B WASH CLUB</h3>
                <p className="text-slate-600">
                  Manage your customers, weekly subscriptions, washes and payments.
                </p>
                <button
                  onClick={() => setPage("Customer Registration")}
                  className="mt-5 rounded-lg bg-cyan-600 px-5 py-3 font-semibold text-white hover:bg-cyan-700"
                >
                  + Register New Customer
                </button>
              </div>
            </>
          )}

          {page === "Customer Registration" && (
            <form onSubmit={registerCustomer} className="max-w-2xl space-y-4 rounded-xl bg-white p-6 shadow-sm">
              <h3 className="text-xl font-bold">Customer Registration</h3>

              {[
                ["name", "Full Name"],
                ["mobile", "Mobile Number"],
                ["registration", "Vehicle Registration"],
                ["make", "Vehicle Make"],
                ["model", "Vehicle Model"],
                ["vin", "Vehicle VIN"],
              ].map(([key, label]) => (
                <div key={key}>
                  <label className="mb-1 block text-sm font-medium">{label}</label>
                  <input
                    required={key !== "vin"}
                    value={form[key as keyof typeof form]}
                    onChange={(e) =>
                      setForm({ ...form, [key]: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 p-3 outline-none focus:border-cyan-600"
                    placeholder={label}
                  />
                </div>
              ))}

              <div>
                <label className="mb-1 block text-sm font-medium">Subscription Plan</label>
                <select
                  value={form.plan}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      plan: e.target.value as "Basic" | "Premium",
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 p-3"
                >
                  <option value="Basic">Basic - $8.00 per week</option>
                  <option value="Premium">Premium - $10.50 per week</option>
                </select>
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-cyan-600 p-3 font-bold text-white hover:bg-cyan-700"
              >
                Register Customer
              </button>
            </form>
          )}

          {page === "Customers" && (
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <h3 className="mb-5 text-xl font-bold">Registered Customers ({customers.length})</h3>
              {customers.length === 0 ? (
                <p className="text-slate-500">No customers registered yet.</p>
              ) : (
                <div className="space-y-4">
                  {customers.map((customer) => (
                    <div key={customer.id} className="rounded-lg border p-4">
                      <h4 className="font-bold">{customer.name}</h4>
                      <p className="text-sm text-slate-600">Mobile: {customer.mobile}</p>
                      <p className="text-sm text-slate-600">
                        Vehicle: {customer.make} {customer.model}
                      </p>
                      <p className="text-sm text-slate-600">
                        Registration: {customer.registration}
                      </p>
                      <p className="text-sm font-semibold text-cyan-700">
                        {customer.plan} - ${customer.plan === "Basic" ? "8.00" : "10.50"}/week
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
                <p className="my-3 text-3xl font-bold">$8.00 <span className="text-sm font-normal">/ week</span></p>
                <p>Interior, exterior, vacuum and dashboard.</p>
                <p className="mt-4 font-semibold">{basicCount} subscribers</p>
              </div>
              <div className="rounded-xl bg-white p-6 shadow-sm">
                <h3 className="text-xl font-bold">Premium</h3>
                <p className="my-3 text-3xl font-bold">$10.50 <span className="text-sm font-normal">/ week</span></p>
                <p>Interior, exterior, vacuum, tyre shine, windows, dashboard, wheels and freshener.</p>
                <p className="mt-4 font-semibold">{premiumCount} subscribers</p>
              </div>
            </div>
          )}

          {page === "Weekly Washes" && (
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <h3 className="text-xl font-bold">Weekly Wash Records</h3>
              <p className="mt-3 text-slate-500">
                Wash tracking will be connected to customer subscriptions in the next stage.
              </p>
            </div>
          )}

          {page === "Payments" && (
            <div className="rounded-xl bg-white p-6 shadow-sm">
              <h3 className="text-xl font-bold">Payment Management</h3>
              <p className="mt-3 text-slate-500">
                Weekly payment tracking and failed payment management will be added in the next stage.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
