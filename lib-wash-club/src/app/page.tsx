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
  vehicleId: string;
  subscriptionId: string;
};

type SubscriptionRecord = {
  id: string;
  customerName: string;
  mobile: string;
  registration: string;
  plan: string;
  weeklyPrice: number;
  status: string;
  startDate: string | null;
  nextBillingDate: string | null;
};

type WashRecord = {
  id: string;
  subscriptionId: string;
  customerName: string;
  registration: string;
  plan: string;
  washDate: string;
  weekStart: string;
  status: string;
  notes: string | null;
};

type StaffMember = {
  user_id: string;
  full_name: string;
  role: string;
  active: boolean;
  created_at: string;
};

type PaymentRecord = {
  id: string;
  subscriptionId: string;
  customerName: string;
  registration: string;
  plan: string;
  amount: number;
  paymentDate: string | null;
  weekStart: string;
  status: string;
  reference: string | null;
  recordedByName: string | null;
  recordedAt: string | null;
};

type PaymentActivityRecord = {
  id: string;
  paymentId: string | null;
  action: string;
  oldStatus: string | null;
  newStatus: string | null;
  changedByName: string | null;
  changedAt: string;
  customerName: string;
  registration: string;
  amount: number | null;
};

const BASIC_ID = "609a9a84-8f76-4603-9385-67b0f911d9c8";
const PREMIUM_ID = "dcfced64-b804-451e-a104-2920f1e831ec";

function getMondayDateString() {
  const date = new Date();
  const daysSinceMonday = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - daysSinceMonday);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export default function Home() {
  const router = useRouter();
  const [page, setPage] = useState("Dashboard");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [statementCustomerId, setStatementCustomerId] = useState("");
  const [archivedCustomers, setArchivedCustomers] = useState<Customer[]>([]);
  const [subscriptionRecords, setSubscriptionRecords] = useState<SubscriptionRecord[]>([]);
  const [paymentRecords, setPaymentRecords] = useState<PaymentRecord[]>([]);
  const [paymentActivityRecords, setPaymentActivityRecords] = useState<PaymentActivityRecord[]>([]);
  const [activitySearch, setActivitySearch] = useState("");
  const [activityTypeFilter, setActivityTypeFilter] = useState("all");
  const [activityDateFrom, setActivityDateFrom] = useState("");
  const [activityDateTo, setActivityDateTo] = useState("");
  const [washRecords, setWashRecords] = useState<WashRecord[]>([]);
  const [currentWeekStart, setCurrentWeekStart] = useState("");
  const [currentMonth, setCurrentMonth] = useState("");
  const [latestMonth, setLatestMonth] = useState("");
  const [editingWashId, setEditingWashId] = useState<string | null>(null);
  const [washStatusFilter, setWashStatusFilter] = useState("all");
  const [washCustomerFilter, setWashCustomerFilter] = useState("");
  const [subscriptionSearchTerm, setSubscriptionSearchTerm] = useState("");
  const [subscriptionStatusFilter, setSubscriptionStatusFilter] = useState("all");
  const [washForm, setWashForm] = useState({
    subscriptionId: "",
    washDate: "",
    weekStart: "",
    status: "completed",
    notes: "",
  });
  const [paymentForm, setPaymentForm] = useState({
    subscriptionId: "",
    weekStart: "",
    status: "paid",
    paymentDate: "",
    reference: "",
  });


  useEffect(() => {
    const now = new Date();
    setCurrentWeekStart(getMondayDateString());
    const month = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
    setCurrentMonth(month);
    setLatestMonth(month);
    setPaymentForm((current) => ({
      ...current,
      weekStart: current.weekStart || getMondayDateString(),
    }));
  }, []);

  const [staffRole, setStaffRole] = useState<string | null>(null);
  const [staffUserId, setStaffUserId] = useState<string | null>(null);
  const [staffName, setStaffName] = useState<string | null>(null);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [staffForm, setStaffForm] = useState({
    full_name: "",
    email: "",
    password: "",
    role: "staff",
  });
  const [resetStaffId, setResetStaffId] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resettingPassword, setResettingPassword] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    mobile: "",
    registration: "",
    make: "",
    model: "",
    vin: "",
    plan: "Basic",
  });

  const filteredCustomers = customers.filter((customer) => {
    const search = searchTerm.toLowerCase().trim();
    return (
      customer.name.toLowerCase().includes(search) ||
      customer.mobile.toLowerCase().includes(search) ||
      customer.registration.toLowerCase().includes(search)
    );
  });

  const selectedStatementCustomer = customers.find((customer) => customer.id === statementCustomerId);
  const statementSubscription = subscriptionRecords.find((subscription) => subscription.id === selectedStatementCustomer?.subscriptionId);
  const statementPayments = paymentRecords.filter((payment) => payment.subscriptionId === selectedStatementCustomer?.subscriptionId);
  const statementWashes = washRecords.filter((wash) => wash.subscriptionId === selectedStatementCustomer?.subscriptionId);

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

      const { data: refreshedSessionData, error: refreshError } =
        await supabase.auth.refreshSession();

      if (refreshError || !refreshedSessionData.session) {
        router.replace("/login");
        return;
      }

      if (
        refreshedSessionData.session.user.app_metadata?.must_change_password === true
      ) {
        router.replace("/change-password");
        return;
      }

      const { data: staffProfile, error: staffProfileError } = await supabase
        .from("staff_profiles")
        .select("role, full_name")
        .eq("user_id", refreshedSessionData.session.user.id)
        .eq("active", true)
        .maybeSingle();

      if (staffProfileError) {
        setError("Staff permission error: " + staffProfileError.message);
        setLoading(false);
        return;
      }

      if (!active) return;

      setStaffRole(staffProfile?.role ?? null);
      setStaffUserId(refreshedSessionData.session.user.id);
      setStaffName(staffProfile?.full_name ?? null);

      const [customerResult, vehicleResult, subscriptionResult, planResult, paymentResult, washResult] =
        await Promise.all([
          supabase.from("customers").select("id, full_name, mobile").eq("archived", false),
          supabase.from("vehicles").select("id, customer_id, registration, make, model, vin"),
          supabase.from("subscriptions").select("id, customer_id, vehicle_id, plan_id, status, start_date, next_billing_date"),
          supabase.from("plans").select("id, name, weekly_price"),
          supabase.from("payments").select("id, subscription_id, amount, payment_date, week_start, status, payment_reference, recorded_by_name, recorded_at").order("week_start", { ascending: false }),
          supabase.from("wash_records").select("id, subscription_id, vehicle_id, wash_date, week_start, status, notes").order("wash_date", { ascending: false }),
        ]);

      const archivedCustomerResult =
        staffProfile?.role === "admin" || staffProfile?.role === "manager"
          ? await supabase.from("customers").select("id, full_name, mobile").eq("archived", true)
          : { data: [], error: null };

      if (!active) return;

      const queryError =
        customerResult.error ||
        archivedCustomerResult.error ||
        vehicleResult.error ||
        subscriptionResult.error ||
        planResult.error ||
        paymentResult.error ||
        washResult.error;

      if (queryError) {
        setError("Could not load records: " + queryError.message);
        setLoading(false);
        return;
      }

      const vehicleRows = vehicleResult.data ?? [];
      const subscriptionRows = subscriptionResult.data ?? [];
      const planRows = planResult.data ?? [];
      const paymentRows = paymentResult.data ?? [];
      const washRows = washResult.data ?? [];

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
          vehicleId: vehicle?.id ?? "",
          subscriptionId: subscription?.id ?? "",
        };
      });

      const archivedRecords: Customer[] = (archivedCustomerResult.data ?? []).map((customer) => {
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
          vehicleId: vehicle?.id ?? "",
          subscriptionId: subscription?.id ?? "",
        };
      });

      const subscriptionDisplayRecords: SubscriptionRecord[] =
        subscriptionRows.flatMap((subscription) => {
          const customer = (customerResult.data ?? []).find(
            (item) => item.id === subscription.customer_id
          );

          if (!customer) return [];

          const vehicle = vehicleRows.find(
            (item) =>
              item.id === subscription.vehicle_id &&
              item.customer_id === customer.id
          );

          const plan = planRows.find(
            (item) => item.id === subscription.plan_id
          );

          return [{
            id: subscription.id,
            customerName: customer.full_name,
            mobile: customer.mobile,
            registration: vehicle?.registration ?? "",
            plan: plan?.name ?? "Unknown plan",
            weeklyPrice: Number(plan?.weekly_price ?? 0),
            status: subscription.status ?? "Unknown",
            startDate: subscription.start_date,
            nextBillingDate: subscription.next_billing_date,
          }];
        });

      const paymentDisplayRecords: PaymentRecord[] = paymentRows.map((payment) => {
        const subscription = subscriptionRows.find(
          (item) => item.id === payment.subscription_id
        );

        const customer = [
          ...(customerResult.data ?? []),
          ...(archivedCustomerResult.data ?? []),
        ].find((item) => item.id === subscription?.customer_id);

        const vehicle = vehicleRows.find(
          (item) => item.id === subscription?.vehicle_id
        );

        const plan = planRows.find(
          (item) => item.id === subscription?.plan_id
        );

        return {
          id: payment.id,
          subscriptionId: payment.subscription_id,
          customerName: customer?.full_name ?? "Unknown customer",
          registration: vehicle?.registration ?? "Not recorded",
          plan: plan?.name ?? "Unknown plan",
          amount: Number(payment.amount),
          paymentDate: payment.payment_date,
          weekStart: payment.week_start,
          status: payment.status,
          reference: payment.payment_reference,
          recordedByName: payment.recorded_by_name,
          recordedAt: payment.recorded_at,
        };
      });

      const washDisplayRecords: WashRecord[] = washRows.map((wash) => {
        const subscription = subscriptionRows.find(
          (item) => item.id === wash.subscription_id
        );

        const customer = [
          ...(customerResult.data ?? []),
          ...(archivedCustomerResult.data ?? []),
        ].find((item) => item.id === subscription?.customer_id);

        const vehicle = vehicleRows.find(
          (item) => item.id === wash.vehicle_id
        );

        const plan = planRows.find(
          (item) => item.id === subscription?.plan_id
        );

        return {
          id: wash.id,
          subscriptionId: wash.subscription_id,
          customerName: customer?.full_name ?? "Unknown customer",
          registration: vehicle?.registration ?? "Not recorded",
          plan: plan?.name ?? "Unknown plan",
          washDate: wash.wash_date,
          weekStart: wash.week_start,
          status: wash.status,
          notes: wash.notes,
        };
      });

      setWashRecords(washDisplayRecords);
      setCustomers(records);
      setArchivedCustomers(archivedRecords);
      setSubscriptionRecords(subscriptionDisplayRecords);
      setPaymentRecords(paymentDisplayRecords);
      setLoading(false);
    }

    loadCustomers();

    return () => {
      active = false;
    };
  }, [router, refreshKey]);

  useEffect(() => {
    if (staffRole !== "admin" && staffRole !== "manager") {
      setPaymentActivityRecords([]);
      return;
    }

    let cancelled = false;

    async function loadPaymentActivity() {
      const { data, error } = await supabase
        .from("payment_activity")
        .select("id, payment_id, action, old_status, new_status, changed_by_name, changed_at")
        .order("changed_at", { ascending: false });

      if (cancelled) return;

      if (error) {
        setError("Could not load payment activity: " + error.message);
        return;
      }

      const records: PaymentActivityRecord[] = (data ?? []).map((activity) => {
        const payment = paymentRecords.find(
          (item) => item.id === activity.payment_id
        );

        return {
          id: activity.id,
          paymentId: activity.payment_id,
          action: activity.action,
          oldStatus: activity.old_status,
          newStatus: activity.new_status,
          changedByName: activity.changed_by_name,
          changedAt: activity.changed_at,
          customerName: payment?.customerName ?? "Payment record unavailable",
          registration: payment?.registration ?? "Not recorded",
          amount: payment?.amount ?? null,
        };
      });

      setPaymentActivityRecords(records);
    }

    loadPaymentActivity();

    return () => {
      cancelled = true;
    };
  }, [staffRole, refreshKey, paymentRecords]);

  useEffect(() => {
    if (page !== "Staff Management" || (staffRole !== "admin" && staffRole !== "manager")) return;
    let cancelled = false;
    async function loadStaff() {
      setError("");
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session) {
        if (!cancelled) setError("Your session has expired. Please log in again.");
        return;
      }
      const response = await fetch("/api/staff", {
        headers: { Authorization: `Bearer ${data.session.access_token}` },
      });
      const result = await response.json();
      if (!response.ok) {
        if (!cancelled) setError(result.error ?? "Could not load staff.");
        return;
      }
      if (!cancelled) setStaffMembers(result.staff ?? []);
    }
    loadStaff();
    return () => { cancelled = true; };
  }, [page, staffRole]);

  async function recordPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (staffRole !== "admin" && staffRole !== "manager") {
      setError("Only managers and administrators can record payments.");
      return;
    }

    const selectedSubscription = subscriptionRecords.find(
      (subscription) =>
        subscription.id === paymentForm.subscriptionId &&
        subscription.status.toLowerCase() === "active"
    );

    if (!selectedSubscription) {
      setError("Please select an active subscription.");
      return;
    }

    if (!paymentForm.weekStart) {
      setError("Please select the week starting date.");
      return;
    }

    if (!["pending", "paid", "failed", "refunded"].includes(paymentForm.status)) {
      setError("Please select a valid payment status.");
      return;
    }

    setSaving(true);

    const { error: paymentError } = await supabase.from("payments").insert({
      subscription_id: selectedSubscription.id,
      amount: selectedSubscription.weeklyPrice,
      week_start: paymentForm.weekStart,
      status: paymentForm.status,
      payment_date: paymentForm.paymentDate || null,
      payment_reference: paymentForm.reference.trim() || null,
      recorded_by: staffUserId,
      recorded_by_name: staffName,
      recorded_at: new Date().toISOString(),
    });

    setSaving(false);

    if (paymentError) {
      if (paymentError.code === "23505") {
        setError("A payment record already exists for this subscription and week. Update the existing record instead.");
      } else {
        setError("Unable to record payment: " + paymentError.message);
      }
      return;
    }

    setSuccess("Payment record saved successfully.");
    setPaymentForm({
      subscriptionId: "",
      weekStart: getMondayDateString(),
      status: "paid",
      paymentDate: "",
      reference: "",
    });
    setRefreshKey((current) => current + 1);
  }

  async function createStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (staffRole !== "admin") {
      setError("Only administrators can create staff accounts.");
      return;
    }

    const { data, error } = await supabase.auth.getSession();

    if (error || !data.session) {
      setError("Your session has expired. Please log in again.");
      return;
    }

    const response = await fetch("/api/staff", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${data.session.access_token}`,
      },
      body: JSON.stringify(staffForm),
    });

    const result = await response.json();

    if (!response.ok) {
      setError(result.error ?? "Could not create staff account.");
      return;
    }

    setSuccess("Staff account created successfully.");
    setStaffForm({
      full_name: "",
      email: "",
      password: "",
      role: "staff",
    });
    const refreshed = await fetch("/api/staff", {
      headers: { Authorization: `Bearer ${data.session.access_token}` },
    });
    const refreshedResult = await refreshed.json();
    if (refreshed.ok) setStaffMembers(refreshedResult.staff ?? []);
  }

  async function updateStaff(
    user_id: string,
    updates: { role?: string; active?: boolean }
  ) {
    setError("");
    setSuccess("");

    if (staffRole !== "admin") {
      setError("Only administrators can update staff accounts.");
      return;
    }

    const { data, error } = await supabase.auth.getSession();

    if (error || !data.session) {
      setError("Your session has expired. Please log in again.");
      return;
    }

    const response = await fetch("/api/staff", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${data.session.access_token}`,
      },
      body: JSON.stringify({ user_id, ...updates }),
    });

    const result = await response.json();

    if (!response.ok) {
      setError(result.error ?? "Could not update staff account.");
      return;
    }

    setStaffMembers((current) =>
      current.map((member) =>
        member.user_id === user_id ? result.staff : member
      )
    );

    setSuccess("Staff details updated successfully.");
  }

  async function resetStaffPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (staffRole !== "admin") {
      setError("Only administrators can reset staff passwords.");
      return;
    }

    if (!resetStaffId || resetPassword.length < 8) {
      setError("Select a staff member and enter a password of at least 8 characters.");
      return;
    }

    setResettingPassword(true);

    try {
      const { data, error } = await supabase.auth.getSession();

      if (error || !data.session) {
        setError("Your session has expired. Please log in again.");
        return;
      }

      const response = await fetch("/api/staff/reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.session.access_token}`,
        },
        body: JSON.stringify({
          user_id: resetStaffId,
          password: resetPassword,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error ?? "Could not reset staff password.");
        return;
      }

      setSuccess("Temporary password set. Give it directly to the staff member.");
      setResetPassword("");
      setResetStaffId("");
    } catch {
      setError("Could not contact the server. Please try again.");
    } finally {
      setResettingPassword(false);
    }
  }

  async function recordWash(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const selectedSubscription = subscriptionRecords.find(
      (subscription) =>
        subscription.id === washForm.subscriptionId &&
        subscription.status.toLowerCase() === "active"
    );

    if (!selectedSubscription) {
      setError("Please select an active subscription.");
      return;
    }

    if (!washForm.washDate || !washForm.weekStart) {
      setError("Please select the wash date and week starting date.");
      return;
    }

    if (!["completed", "cancelled"].includes(washForm.status)) {
      setError("Please select a valid wash status.");
      return;
    }

    const washDate = new Date(washForm.washDate + "T12:00:00");
    const weekStart = new Date(washForm.weekStart + "T12:00:00");
    const day = weekStart.getDay();

    if (day !== 1) {
      setError("The week starting date must be a Monday.");
      return;
    }

    const daysFromStart = Math.floor(
      (washDate.getTime() - weekStart.getTime()) / 86400000
    );

    if (daysFromStart < 0 || daysFromStart > 6) {
      setError("The wash date must fall within the selected Monday-to-Sunday week.");
      return;
    }

    if (washForm.status === "completed") {
      const paymentPaid = paymentRecords.some(
        (payment) =>
          payment.subscriptionId === selectedSubscription.id &&
          payment.weekStart === washForm.weekStart &&
          payment.status.toLowerCase() === "paid"
      );

      if (!paymentPaid) {
        setError("Payment is required before a weekly wash can be completed.");
        return;
      }

      const existingCompletedWash = washRecords.some(
        (wash) =>
          wash.subscriptionId === selectedSubscription.id &&
          wash.weekStart === washForm.weekStart &&
          wash.status.toLowerCase() === "completed" &&
          wash.id !== editingWashId
      );

      if (existingCompletedWash) {
        setError("This subscription has already used its weekly wash allowance.");
        return;
      }
    }

    setSaving(true);

    const washData = {
      subscription_id: selectedSubscription.id,
      vehicle_id: customers.find(
        (customer) => customer.subscriptionId === selectedSubscription.id
      )?.vehicleId,
      wash_date: washForm.washDate,
      week_start: washForm.weekStart,
      status: washForm.status,
      notes: washForm.notes.trim() || null,
    };

    const { error: washError } = editingWashId
      ? await supabase.from("wash_records").update(washData).eq("id", editingWashId)
      : await supabase.from("wash_records").insert(washData);

    setSaving(false);

    if (washError) {
      if (washError.code === "23505") {
        setError("A wash record already exists for this subscription and week.");
      } else {
        setError("Unable to record wash: " + washError.message);
      }
      return;
    }

    setSuccess(editingWashId ? "Wash record updated successfully." : "Wash record saved successfully.");
    setEditingWashId(null);
    setWashForm({
      subscriptionId: "",
      washDate: "",
      weekStart: "",
      status: "completed",
      notes: "",
    });
    setRefreshKey((current) => current + 1);
  }

  async function deleteWash(id: string) {
    if (staffRole !== "admin" && staffRole !== "manager") {
      setError("Only managers and administrators can delete wash records.");
      return;
    }

    if (!window.confirm("Are you sure you want to delete this wash record?")) {
      return;
    }

    setError("");
    setSuccess("");
    setSaving(true);

    const { error: deleteError } = await supabase
      .from("wash_records")
      .delete()
      .eq("id", id);

    setSaving(false);

    if (deleteError) {
      setError("Unable to delete wash: " + deleteError.message);
      return;
    }

    if (editingWashId === id) {
      setEditingWashId(null);
      setWashForm({
        subscriptionId: "",
        washDate: "",
        weekStart: "",
        status: "completed",
        notes: "",
      });
    }

    setSuccess("Wash record deleted successfully.");
    setRefreshKey((current) => current + 1);
  }

  function startEditWash(record: WashRecord) {
    setEditingWashId(record.id);
    setWashForm({
      subscriptionId: record.subscriptionId,
      washDate: record.washDate,
      weekStart: record.weekStart,
      status: record.status,
      notes: record.notes ?? "",
    });
    setError("");
    setSuccess("");
  }

  async function updatePaymentStatus(
    event: FormEvent<HTMLFormElement>,
    payment: PaymentRecord
  ) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (staffRole !== "admin" && staffRole !== "manager") {
      setError("Only managers and administrators can update payments.");
      return;
    }

    const formData = new FormData(event.currentTarget);
    const status = String(formData.get("status") ?? "");

    if (!["pending", "paid", "failed", "refunded"].includes(status)) {
      setError("Please select a valid payment status.");
      return;
    }

    setSaving(true);

    const { error: updateError } = await supabase
      .from("payments")
      .update({
        status,
        recorded_at: new Date().toISOString(),
      })
      .eq("id", payment.id);

    setSaving(false);

    if (updateError) {
      setError("Unable to update payment: " + updateError.message);
      return;
    }

    setSuccess("Payment status updated successfully.");
    setRefreshKey((current) => current + 1);
  }

  async function recordOutstandingPayment(subscription: SubscriptionRecord) {
    setError("");
    setSuccess("");

    if (staffRole !== "admin" && staffRole !== "manager") {
      setError("Only managers and administrators can record payments.");
      return;
    }

    if (!staffUserId) {
      setError("Unable to identify the staff member. Please sign in again.");
      return;
    }

    if (subscription.status.toLowerCase() !== "active") {
      setError("Only active subscriptions can receive payments.");
      return;
    }

    setSaving(true);

    const { data: existingPayment, error: lookupError } = await supabase
      .from("payments")
      .select("id")
      .eq("subscription_id", subscription.id)
      .eq("week_start", currentWeekStart)
      .maybeSingle();

    if (lookupError) {
      setSaving(false);
      setError("Unable to check the existing payment: " + lookupError.message);
      return;
    }

    const today = new Date();
    const paymentDate = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0"),
    ].join("-");

    let paymentError;

    if (existingPayment) {
      const result = await supabase
        .from("payments")
        .update({
          status: "paid",
          payment_date: paymentDate,
          recorded_by: staffUserId,
          recorded_by_name: staffName,
          recorded_at: new Date().toISOString(),
        })
        .eq("id", existingPayment.id);

      paymentError = result.error;
    } else {
      const result = await supabase
        .from("payments")
        .insert({
          subscription_id: subscription.id,
          amount: subscription.weeklyPrice,
          week_start: currentWeekStart,
          status: "paid",
          payment_date: paymentDate,
          payment_reference: null,
          recorded_by: staffUserId,
          recorded_by_name: staffName,
          recorded_at: new Date().toISOString(),
        });

      paymentError = result.error;
    }

    setSaving(false);

    if (paymentError) {
      setError("Unable to record payment: " + paymentError.message);
      return;
    }

    setSuccess("Payment recorded successfully for " + subscription.customerName + ".");
    setRefreshKey((current) => current + 1);
  }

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

  function startEditing(customer: Customer) {
    if (staffRole !== "admin" && staffRole !== "manager") {
      setError("You do not have permission to edit customers.");
      return;
    }

    setEditingCustomerId(customer.id);
    setEditForm({
      name: customer.name,
      mobile: customer.mobile,
      registration: customer.registration,
      make: customer.make,
      model: customer.model,
      vin: customer.vin,
      plan: customer.plan === "Premium" ? "Premium" : "Basic",
    });
    setError("");
    setSuccess("");
  }

  async function saveCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (staffRole !== "admin" && staffRole !== "manager") {
      setError("You do not have permission to update customers.");
      return;
    }

    setError("");
    setSuccess("");

    const customer = customers.find((item) => item.id === editingCustomerId);
    if (!customer) {
      setError("Could not find this customer.");
      return;
    }

    if (!editForm.name.trim() || !editForm.mobile.trim() ||
        !editForm.registration.trim() || !editForm.make.trim() ||
        !editForm.model.trim()) {
      setError("Please complete all required fields.");
      return;
    }

    if (!customer.vehicleId || !customer.subscriptionId) {
      setError("The vehicle or active subscription record could not be found.");
      return;
    }

    setSaving(true);

    const customerUpdate = await supabase
      .from("customers")
      .update({
        full_name: editForm.name.trim(),
        mobile: editForm.mobile.trim(),
      })
      .eq("id", customer.id);

    if (customerUpdate.error) {
      setSaving(false);
      setError("Could not update customer: " + customerUpdate.error.message);
      return;
    }

    const vehicleUpdate = await supabase
      .from("vehicles")
      .update({
        registration: editForm.registration.trim(),
        make: editForm.make.trim(),
        model: editForm.model.trim(),
        vin: editForm.vin.trim() || null,
      })
      .eq("id", customer.vehicleId);

    if (vehicleUpdate.error) {
      setSaving(false);
      setError("Customer details were saved, but vehicle update failed: " + vehicleUpdate.error.message);
      return;
    }

    const selectedPlanId = editForm.plan === "Premium" ? PREMIUM_ID : BASIC_ID;

    const subscriptionUpdate = await supabase
      .from("subscriptions")
      .update({ plan_id: selectedPlanId })
      .eq("id", customer.subscriptionId);

    setSaving(false);

    if (subscriptionUpdate.error) {
      setError("Customer and vehicle were saved, but plan update failed: " + subscriptionUpdate.error.message);
      setRefreshKey((current) => current + 1);
      return;
    }

    setEditingCustomerId(null);
    setSuccess("Customer details updated successfully!");
    setRefreshKey((current) => current + 1);
  }

  async function archiveCustomer(customer: Customer) {
    if (staffRole !== "admin" && staffRole !== "manager") {
      setError("You do not have permission to archive customers.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to archive ${customer.name}? Their payment and wash history will be preserved. This will not cancel their subscription.`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setSaving(true);

    const { data, error } = await supabase
      .from("customers")
      .update({ archived: true })
      .eq("id", customer.id)
      .select("id")
      .maybeSingle();

    setSaving(false);

    if (error) {
      setError("Could not archive customer: " + error.message);
      return;
    }

    if (!data) {
      setError("Customer was not archived. Please check your account permissions.");
      return;
    }

    setEditingCustomerId(null);
    setSuccess(`${customer.name} has been archived successfully.`);
    setRefreshKey((current) => current + 1);
  }

  async function restoreCustomer(customer: Customer) {
    if (staffRole !== "admin" && staffRole !== "manager") {
      setError("You do not have permission to restore customers.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to restore ${customer.name} to active customers?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setSaving(true);

    const { data, error } = await supabase
      .from("customers")
      .update({ archived: false })
      .eq("id", customer.id)
      .select("id")
      .maybeSingle();

    setSaving(false);

    if (error) {
      setError("Could not restore customer: " + error.message);
      return;
    }

    if (!data) {
      setError("Customer was not restored. Please check your account permissions.");
      return;
    }

    setSuccess(`${customer.name} has been restored successfully.`);
    setRefreshKey((current) => current + 1);
  }

  const filteredPaymentActivityRecords = paymentActivityRecords.filter((activity) => {
    const search = activitySearch.trim().toLowerCase();

    const matchesSearch =
      !search ||
      activity.customerName.toLowerCase().includes(search) ||
      activity.registration.toLowerCase().includes(search) ||
      (activity.changedByName ?? "").toLowerCase().includes(search) ||
      activity.action.toLowerCase().includes(search) ||
      (activity.oldStatus ?? "").toLowerCase().includes(search) ||
      (activity.newStatus ?? "").toLowerCase().includes(search);

    const matchesType =
      activityTypeFilter === "all" || activity.action === activityTypeFilter;

    const date = new Date(activity.changedAt);
    const localDate = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");

    const matchesFrom = !activityDateFrom || localDate >= activityDateFrom;
    const matchesTo = !activityDateTo || localDate <= activityDateTo;

    return matchesSearch && matchesType && matchesFrom && matchesTo;
  });

  const menuItems = [
    "Dashboard",
    "Customers",
    "Customer Statements",
    "Subscriptions",
    "Weekly Washes",
    "Payments",
    "Customer Registration",
    ...((staffRole === "admin" || staffRole === "manager")
      ? ["Archived Customers"]
      : []),
    ...((staffRole === "admin" || staffRole === "manager")
      ? ["Staff Management", "Payment Activity"]
      : []),
  ];

  return (
    <main className="lib-app min-h-screen text-gray-900">
      <div className="flex min-h-screen flex-col md:flex-row">
        <aside className="lib-sidebar w-full p-5 text-white md:w-64 print:hidden">
          <h1 className="mb-1 text-2xl font-bold tracking-wide">L.I.B WASH CLUB</h1>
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
                className={`lib-nav-button rounded-xl px-4 py-3 text-left text-sm font-semibold ${
                  page === item ? "lib-nav-active" : "lib-nav-inactive"
                }`}
              >
                {item}
              </button>
            ))}
          </nav>
        </aside>

        <section className="lib-content flex-1 p-5 md:p-8">
          <header className="lib-page-header mb-7 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold">{page}</h2>
              <p className="mt-1 text-sm text-gray-500">
                L.I.B WASH CLUB management system
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                const { error } = await supabase.auth.signOut();
                if (error) {
                  setError(error.message);
                  return;
                }
                router.replace("/login");
                router.refresh();
              }}
              className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700"
            >
              Sign Out
            </button>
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
              <div className="lib-brand-card mb-6 rounded-2xl p-5 shadow-sm">
                <img src="/lib-wash-club-logo.png" alt="L.I.B WASH CLUB logo" className="mb-3 h-32 w-auto object-contain" />
                <p className="lib-address">⌖ 13 Development Pl, Pakenham</p>
                <button onClick={() => setPage("Customer Registration")} className="lib-primary-button mt-4 rounded-lg px-5 py-3 font-semibold text-white">Register a Customer</button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
                  <p className="text-sm text-gray-500">Registered Customers</p>
                  <p className="mt-2 text-3xl font-bold">{customers.length}</p>
                </div>
                <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
                  <p className="text-sm text-gray-500">Basic Plan</p>
                  <p className="mt-2 text-3xl font-bold">$8</p>
                  <p className="text-sm text-gray-500">Per week</p>
                </div>
                <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
                  <p className="text-sm text-gray-500">Premium Plan</p>
                  <p className="mt-2 text-3xl font-bold">$10.50</p>
                  <p className="text-sm text-gray-500">Per week</p>
                </div>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
                  <p className="text-sm text-gray-500">Active Subscriptions</p>
                  <p className="mt-2 text-3xl font-bold">
                    {subscriptionRecords.filter((record) => record.status.toLowerCase() === "active").length}
                  </p>
                </div>
                <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
                  <p className="text-sm text-gray-500">Completed This Week</p>
                  <p className="mt-2 text-3xl font-bold">
                    {washRecords.filter((record) => record.weekStart === currentWeekStart && record.status.toLowerCase() === "completed").length}
                  </p>
                </div>
                <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
                  <p className="text-sm text-gray-500">Cancelled This Week</p>
                  <p className="mt-2 text-3xl font-bold">
                    {washRecords.filter((record) => record.weekStart === currentWeekStart && record.status.toLowerCase() === "cancelled").length}
                  </p>
                </div>
                <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
                  <p className="text-sm text-gray-500">Expected Weekly Revenue</p>
                  <p className="mt-2 text-3xl font-bold">
                    {subscriptionRecords
                      .filter((record) => record.status.toLowerCase() === "active")
                      .reduce((total, record) => total + record.weeklyPrice, 0)
                      .toLocaleString("en-AU", { style: "currency", currency: "AUD" })}
                  </p>
                </div>
              </div>
              <div className="mt-7">
                <h3 className="mb-4 text-lg font-semibold">Payment Overview</h3>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
                    <p className="text-sm text-gray-500">Payments Received This Week</p>
                    <p className="mt-2 text-2xl font-bold">
                      {paymentRecords
                        .filter((payment) => payment.weekStart === currentWeekStart && payment.status.toLowerCase() === "paid")
                        .reduce((total, payment) => total + Number(payment.amount || 0), 0)
                        .toLocaleString("en-AU", { style: "currency", currency: "AUD" })}
                    </p>
                  </div>
                  <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
                    <p className="text-sm text-gray-500">Outstanding Payments</p>
                    <p className="mt-2 text-2xl font-bold">
                      {subscriptionRecords
                        .filter((sub) =>
                          sub.status.toLowerCase() === "active" &&
                          !paymentRecords.some((payment) =>
                            payment.subscriptionId === sub.id &&
                            payment.weekStart === currentWeekStart &&
                            payment.status.toLowerCase() === "paid"
                          )
                        )
                        .reduce((total, sub) => total + Number(sub.weeklyPrice || 0), 0)
                        .toLocaleString("en-AU", { style: "currency", currency: "AUD" })}
                    </p>
                  </div>
                  <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
                    <p className="text-sm text-gray-500">Failed Payments</p>
                    <p className="mt-2 text-2xl font-bold">
                      {paymentRecords.filter((payment) => payment.status.toLowerCase() === "failed").length}
                    </p>
                  </div>
                  <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
                    <p className="text-sm text-gray-500">Revenue Collected This Month</p>
                    <p className="mt-2 text-2xl font-bold">
                      {paymentRecords
                        .filter((payment) =>
                          (payment.paymentDate || payment.weekStart)?.slice(0, 7) === currentMonth &&
                          payment.status.toLowerCase() === "paid"
                        )
                        .reduce((total, payment) => total + Number(payment.amount || 0), 0)
                        .toLocaleString("en-AU", { style: "currency", currency: "AUD" })}
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-7 rounded-xl bg-white p-6 shadow-sm">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold">Outstanding Payment Alerts</h3>
                  <span className="rounded-full bg-red-100 px-3 py-1 text-sm font-semibold text-red-700">
                    {subscriptionRecords.filter((sub) =>
                      sub.status.toLowerCase() === "active" &&
                      !paymentRecords.some((payment) =>
                        payment.subscriptionId === sub.id &&
                        payment.weekStart === currentWeekStart &&
                        payment.status.toLowerCase() === "paid"
                      )
                    ).length} payments required
                  </span>
                </div>

                {subscriptionRecords.filter((sub) =>
                  sub.status.toLowerCase() === "active" &&
                  !paymentRecords.some((payment) =>
                    payment.subscriptionId === sub.id &&
                    payment.weekStart === currentWeekStart &&
                    payment.status.toLowerCase() === "paid"
                  )
                ).length === 0 ? (
                  <p className="rounded-lg bg-green-50 p-4 text-sm text-green-700">
                    All active subscriptions have paid for this week.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b text-gray-500">
                          <th className="p-3">Customer</th>
                          <th className="p-3">Registration</th>
                          <th className="p-3">Plan</th>
                          <th className="p-3">Amount Owing</th>
                          <th className="p-3">Payment Status</th>
                          {(staffRole === "admin" || staffRole === "manager") && (
                            <th className="p-3">Action</th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {subscriptionRecords
                          .filter((sub) =>
                            sub.status.toLowerCase() === "active" &&
                            !paymentRecords.some((payment) =>
                              payment.subscriptionId === sub.id &&
                              payment.weekStart === currentWeekStart &&
                              payment.status.toLowerCase() === "paid"
                            )
                          )
                          .map((sub) => {
                            const weeklyPayment = paymentRecords.find((payment) =>
                              payment.subscriptionId === sub.id &&
                              payment.weekStart === currentWeekStart
                            );
                            const status = weeklyPayment?.status.toLowerCase() ?? "not paid";
                            const statusLabel =
                              status === "pending" ? "Pending" :
                              status === "failed" ? "Failed" :
                              status === "refunded" ? "Refunded" :
                              "Not Paid";

                            return (
                              <tr key={sub.id} className="border-b last:border-0">
                                <td className="p-3">
                                  <p className="font-semibold">{sub.customerName}</p>
                                  <p className="text-xs text-gray-500">{sub.mobile}</p>
                                </td>
                                <td className="p-3">{sub.registration || "Not recorded"}</td>
                                <td className="p-3">{sub.plan}</td>
                                <td className="p-3 font-semibold">
                                  {sub.weeklyPrice.toLocaleString("en-AU", { style: "currency", currency: "AUD" })}
                                </td>
                                <td className="p-3">
                                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                    status === "failed"
                                      ? "bg-red-100 text-red-700"
                                      : status === "pending"
                                      ? "bg-yellow-100 text-yellow-800"
                                      : "bg-orange-100 text-orange-700"
                                  }`}>
                                    {statusLabel}
                                  </span>
                                </td>
                                {(staffRole === "admin" || staffRole === "manager") && (
                                  <td className="p-3">
                                    <button
                                      type="button"
                                      onClick={() => recordOutstandingPayment(sub)}
                                      disabled={saving}
                                      className="whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                                    >
                                      {saving ? "Saving..." : "Record Payment"}
                                    </button>
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="mt-7 rounded-xl bg-white p-6 shadow-sm">
                <h3 className="mb-4 text-lg font-semibold">Weekly Wash Usage</h3>
                <p className="mb-4 text-sm text-gray-500">
                  Subscription wash eligibility for the week starting{" "}
                  {currentWeekStart}
                </p>
                <div className="mb-5 grid gap-4 sm:grid-cols-3">
                  <div className="rounded-lg bg-green-50 p-4">
                    <p className="text-sm font-medium text-green-700">Available</p>
                    <p className="mt-1 text-2xl font-bold text-green-800">
                      {subscriptionRecords.filter((sub) => {
                        const paid = paymentRecords.some((payment) => payment.subscriptionId === sub.id && payment.weekStart === currentWeekStart && payment.status.toLowerCase() === "paid");
                        const used = washRecords.some((wash) => wash.subscriptionId === sub.id && wash.weekStart === currentWeekStart && wash.status.toLowerCase() === "completed");
                        return sub.status.toLowerCase() === "active" && paid && !used;
                      }).length}
                    </p>
                  </div>
                  <div className="rounded-lg bg-blue-50 p-4">
                    <p className="text-sm font-medium text-blue-700">Used</p>
                    <p className="mt-1 text-2xl font-bold text-blue-800">
                      {subscriptionRecords.filter((sub) => sub.status.toLowerCase() === "active" && washRecords.some((wash) => wash.subscriptionId === sub.id && wash.weekStart === currentWeekStart && wash.status.toLowerCase() === "completed")).length}
                    </p>
                  </div>
                  <div className="rounded-lg bg-amber-50 p-4">
                    <p className="text-sm font-medium text-amber-700">Payment Required</p>
                    <p className="mt-1 text-2xl font-bold text-amber-800">
                      {subscriptionRecords.filter((sub) => {
                        const paid = paymentRecords.some((payment) => payment.subscriptionId === sub.id && payment.weekStart === currentWeekStart && payment.status.toLowerCase() === "paid");
                        const used = washRecords.some((wash) => wash.subscriptionId === sub.id && wash.weekStart === currentWeekStart && wash.status.toLowerCase() === "completed");
                        return sub.status.toLowerCase() === "active" && !paid && !used;
                      }).length}
                    </p>
                  </div>
                </div>
                {subscriptionRecords.filter((record) => record.status.toLowerCase() === "active").length === 0 ? (
                  <p className="text-gray-500">No active subscriptions.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b text-gray-500">
                          <th className="p-3">Customer</th>
                          <th className="p-3">Registration</th>
                          <th className="p-3">Plan</th>
                          <th className="p-3">Weekly Wash Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {subscriptionRecords
                          .filter((record) => record.status.toLowerCase() === "active")
                          .map((subscription) => {
                            const weekStart = currentWeekStart;
                            const paymentPaid = paymentRecords.some(
                              (payment) =>
                                payment.subscriptionId === subscription.id &&
                                payment.weekStart === weekStart &&
                                payment.status.toLowerCase() === "paid"
                            );
                            const washUsed = washRecords.some(
                              (wash) =>
                                wash.subscriptionId === subscription.id &&
                                wash.weekStart === weekStart &&
                                wash.status.toLowerCase() === "completed"
                            );
                            const washStatus = washUsed
                              ? "Used"
                              : paymentPaid
                                ? "Available"
                                : "Payment Required";

                            return (
                              <tr key={subscription.id} className="border-b last:border-0">
                                <td className="p-3 font-medium">{subscription.customerName}</td>
                                <td className="p-3">{subscription.registration}</td>
                                <td className="p-3">{subscription.plan}</td>
                                <td className="p-3">
                                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                    washStatus === "Used"
                                      ? "bg-blue-100 text-blue-700"
                                      : washStatus === "Available"
                                        ? "bg-green-100 text-green-700"
                                        : "bg-amber-100 text-amber-700"
                                  }`}>
                                    {washStatus}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
              <div className="mt-7 rounded-xl bg-white p-6 shadow-sm">
                <h3 className="mb-2 text-lg font-semibold">Monthly Wash Report</h3>
                <div className="mb-5 flex flex-wrap items-center gap-3">
                  <label htmlFor="report-month" className="text-sm font-medium text-gray-600">
                    Select month
                  </label>
                  <input
                    id="report-month"
                    type="month"
                    value={currentMonth}
                    max={latestMonth}
                    onChange={(event) => setCurrentMonth(event.target.value)}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                  <p className="text-sm text-gray-500">
                    Report for {currentMonth || "Loading month..."}
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-lg bg-blue-50 p-4">
                    <p className="text-sm font-medium text-blue-700">Completed Washes</p>
                    <p className="mt-1 text-2xl font-bold text-blue-800">
                      {washRecords.filter((record) => record.washDate.slice(0, 7) === currentMonth && record.status.toLowerCase() === "completed").length}
                    </p>
                  </div>
                  <div className="rounded-lg bg-amber-50 p-4">
                    <p className="text-sm font-medium text-amber-700">Cancelled Washes</p>
                    <p className="mt-1 text-2xl font-bold text-amber-800">
                      {washRecords.filter((record) => record.washDate.slice(0, 7) === currentMonth && record.status.toLowerCase() === "cancelled").length}
                    </p>
                  </div>
                  <div className="rounded-lg bg-green-50 p-4">
                    <p className="text-sm font-medium text-green-700">Revenue Collected</p>
                    <p className="mt-1 text-2xl font-bold text-green-800">
                      {paymentRecords
                        .filter((payment) => (payment.paymentDate || payment.weekStart)?.slice(0, 7) === currentMonth && payment.status.toLowerCase() === "paid")
                        .reduce((total, payment) => total + payment.amount, 0)
                        .toLocaleString("en-AU", { style: "currency", currency: "AUD" })}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    const monthWashes = washRecords.filter(
                      (record) => record.washDate.slice(0, 7) === currentMonth
                    );
                    const monthPayments = paymentRecords.filter(
                      (payment) =>
                        (payment.paymentDate || payment.weekStart)?.slice(0, 7) === currentMonth
                    );
                    const revenue = monthPayments
                      .filter((payment) => payment.status.toLowerCase() === "paid")
                      .reduce((total, payment) => total + payment.amount, 0);

                    const rows = [
                      ["L.I.B WASH CLUB - Monthly Report"],
                      ["Month", currentMonth],
                      ["Completed Washes", monthWashes.filter((r) => r.status.toLowerCase() === "completed").length],
                      ["Cancelled Washes", monthWashes.filter((r) => r.status.toLowerCase() === "cancelled").length],
                      ["Revenue Collected", revenue.toFixed(2)],
                      [],
                      ["WASH RECORDS"],
                      ["Customer", "Registration", "Plan", "Wash Date", "Week Starting", "Status", "Notes"],
                      ...monthWashes.map((r) => [r.customerName, r.registration, r.plan, r.washDate, r.weekStart, r.status, r.notes || ""]),
                      [],
                      ["PAYMENT RECORDS"],
                      ["Customer", "Registration", "Plan", "Amount", "Payment Date", "Week Starting", "Status", "Reference"],
                      ...monthPayments.map((r) => [r.customerName, r.registration, r.plan, r.amount.toFixed(2), r.paymentDate || "", r.weekStart, r.status, r.reference || ""])
                    ];

                    const csv = rows
                      .map((row) =>
                        row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")
                      )
                      .join("\n");

                    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement("a");
                    link.href = url;
                    link.download = `LIB-WASH-CLUB-${currentMonth}-report.csv`;
                    link.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="mt-5 rounded-lg bg-green-600 px-5 py-3 font-semibold text-white hover:bg-green-700"
                >
                  Download Monthly Report (CSV)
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
            <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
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
                      {editingCustomerId === customer.id ? (
                        <form onSubmit={saveCustomer} className="space-y-3">
                          <h4 className="font-semibold">Edit Customer</h4>
                          <input required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} placeholder="Full name" className="w-full rounded-lg border p-3" />
                          <input required value={editForm.mobile} onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })} placeholder="Mobile number" className="w-full rounded-lg border p-3" />
                          <input required value={editForm.make} onChange={(e) => setEditForm({ ...editForm, make: e.target.value })} placeholder="Vehicle make" className="w-full rounded-lg border p-3" />
                          <input required value={editForm.model} onChange={(e) => setEditForm({ ...editForm, model: e.target.value })} placeholder="Vehicle model" className="w-full rounded-lg border p-3" />
                          <input required value={editForm.registration} onChange={(e) => setEditForm({ ...editForm, registration: e.target.value })} placeholder="Registration" className="w-full rounded-lg border p-3" />
                          <input value={editForm.vin} onChange={(e) => setEditForm({ ...editForm, vin: e.target.value })} placeholder="VIN (optional)" className="w-full rounded-lg border p-3" />
                          <select value={editForm.plan} onChange={(e) => setEditForm({ ...editForm, plan: e.target.value })} className="w-full rounded-lg border p-3">
                            <option value="Basic">Basic - $8 per week</option>
                            <option value="Premium">Premium - $10.50 per week</option>
                          </select>
                          <div className="flex flex-wrap gap-2">
                            <button type="submit" disabled={saving} className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50">
                              {saving ? "Saving..." : "Save Changes"}
                            </button>
                            <button type="button" onClick={() => setEditingCustomerId(null)} className="rounded-lg border px-4 py-2">
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <h4 className="font-semibold">{customer.name}</h4>
                          <p className="text-sm text-gray-600">Mobile: {customer.mobile}</p>
                          <p className="text-sm text-gray-600">Vehicle: {customer.make} {customer.model}</p>
                          <p className="text-sm text-gray-600">Registration: {customer.registration}</p>
                          {customer.vin && <p className="text-sm text-gray-600">VIN: {customer.vin}</p>}
                          <p className="mt-2 text-sm font-medium text-blue-700">Subscription: {customer.plan}</p>
                          {(staffRole === "admin" || staffRole === "manager") && (
                            <>
                              <button type="button" onClick={() => startEditing(customer)} className="mt-3 rounded-lg bg-slate-800 px-4 py-2 text-white">
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => archiveCustomer(customer)}
                                className="ml-2 mt-3 rounded-lg bg-red-600 px-4 py-2 text-white disabled:opacity-50"
                              >
                                Archive
                              </button>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {page === "Archived Customers" && (staffRole === "admin" || staffRole === "manager") && (
            <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
              <h3 className="mb-5 text-lg font-semibold">Archived Customers</h3>
              {loading ? (
                <p className="text-gray-500">Loading archived customers...</p>
              ) : archivedCustomers.length === 0 ? (
                <p className="text-gray-500">There are no archived customers.</p>
              ) : (
                <div className="space-y-4">
                  {archivedCustomers.map((customer) => (
                    <div key={customer.id} className="rounded-lg border border-gray-200 p-4">
                      <h4 className="font-semibold">{customer.name}</h4>
                      <p className="text-sm text-gray-600">Mobile: {customer.mobile}</p>
                      <p className="text-sm text-gray-600">Vehicle: {customer.make} {customer.model}</p>
                      <p className="text-sm text-gray-600">Registration: {customer.registration}</p>
                      {customer.vin && (
                        <p className="text-sm text-gray-600">VIN: {customer.vin}</p>
                      )}
                      <p className="mt-2 text-sm font-medium text-blue-700">
                        Subscription: {customer.plan}
                      </p>
                      {(staffRole === "admin" || staffRole === "manager") && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => restoreCustomer(customer)}
                          className="mt-3 rounded-lg bg-green-600 px-4 py-2 text-white disabled:opacity-50"
                        >
                          Restore Customer
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {page === "Customer Statements" && (
            <div className="space-y-5">
              <div className="rounded-xl bg-white p-6 shadow-sm print:hidden">
                <h3 className="mb-4 text-lg font-semibold">Customer Account Statement</h3>
                <label className="mb-2 block text-sm font-medium">Select customer</label>
                <select
                  value={statementCustomerId}
                  onChange={(event) => setStatementCustomerId(event.target.value)}
                  className="w-full rounded-lg border border-gray-300 p-3"
                >
                  <option value="">Choose a customer</option>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name} - {customer.registration}
                    </option>
                  ))}
                </select>
                {selectedStatementCustomer && (
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="mt-4 rounded-lg bg-blue-600 px-5 py-2 text-white"
                  >
                    Print Customer Statement
                  </button>
                )}
              </div>

              {selectedStatementCustomer && (
                <div className="rounded-xl bg-white p-6 shadow-sm" id="customer-statement">
                  <div className="mb-6 border-b pb-4">
                    <img src="/lib-wash-club-logo.png" alt="L.I.B WASH CLUB logo" className="mb-4 h-28 w-auto object-contain" />
                    <h2 className="text-2xl font-bold">L.I.B WASH CLUB</h2>
                    <p className="text-sm text-gray-500">Customer Account Statement</p>
                    <p className="mt-2 text-sm">Statement date: {new Date().toLocaleDateString("en-AU")}</p>
                  </div>

                  <h3 className="mb-2 text-lg font-semibold">Customer Details</h3>
                  <p>Name: {selectedStatementCustomer.name}</p>
                  <p>Mobile: {selectedStatementCustomer.mobile}</p>
                  <p>Vehicle: {selectedStatementCustomer.make} {selectedStatementCustomer.model}</p>
                  <p>Registration: {selectedStatementCustomer.registration}</p>
                  <p>VIN: {selectedStatementCustomer.vin || "Not provided"}</p>

                  <div className="my-6 border-t pt-4">
                    <h3 className="mb-2 text-lg font-semibold">Subscription Details</h3>
                    <p>Plan: {selectedStatementCustomer.plan}</p>
                    <p>Weekly price: {statementSubscription ? `$${statementSubscription.weeklyPrice.toFixed(2)}` : "Not found"}</p>
                    <p>Status: {statementSubscription?.status || "Not found"}</p>
                    <p>Start date: {statementSubscription?.startDate || "Not available"}</p>
                    <p>Next billing date: {statementSubscription?.nextBillingDate || "Not available"}</p>
                  </div>

                  <div className="my-6 border-t pt-4">
                    <h3 className="mb-3 text-lg font-semibold">Payment History</h3>
                    {statementPayments.length === 0 ? (
                      <p className="text-sm text-gray-500">No payment records found.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead><tr className="border-b"><th className="p-2">Date / Week</th><th className="p-2">Amount</th><th className="p-2">Status</th><th className="p-2">Reference</th><th className="p-2">Recorded By</th><th className="p-2">Recorded At</th></tr></thead>
                          <tbody>
                            {statementPayments.map((payment) => (
                              <tr key={payment.id} className="border-b">
                                <td className="p-2">{payment.paymentDate || payment.weekStart}</td>
                                <td className="p-2">${payment.amount.toFixed(2)}</td>
                                <td className="p-2">{payment.status}</td>
                                <td className="p-2">{payment.reference || "-"}</td>
                                <td className="p-2">{payment.recordedByName || "Not recorded"}</td>
                                <td className="p-2">{payment.recordedAt ? new Date(payment.recordedAt).toLocaleString("en-AU") : "Not recorded"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  <div className="my-6 border-t pt-4">
                    <h3 className="mb-3 text-lg font-semibold">Wash History</h3>
                    {statementWashes.length === 0 ? (
                      <p className="text-sm text-gray-500">No wash records found.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead><tr className="border-b"><th className="p-2">Wash Date</th><th className="p-2">Week Starting</th><th className="p-2">Status</th><th className="p-2">Staff Notes</th></tr></thead>
                          <tbody>
                            {statementWashes.map((wash) => (
                              <tr key={wash.id} className="border-b">
                                <td className="p-2">{wash.washDate}</td>
                                <td className="p-2">{wash.weekStart}</td>
                                <td className="p-2">{wash.status}</td>
                                <td className="p-2">{wash.notes || "-"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                  <p className="mt-8 border-t pt-4 text-xs text-gray-500">L.I.B WASH CLUB - Customer account statement</p>
                </div>
              )}
            </div>
          )}

          {page === "Subscriptions" && (
            <div className="space-y-6">
              <div className="grid gap-5 md:grid-cols-2">
                <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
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
                <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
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

              <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
                <h3 className="mb-5 text-lg font-semibold">Customer Subscriptions</h3>

                {loading ? (
                  <p className="text-gray-500">Loading subscriptions...</p>
                ) : subscriptionRecords.length === 0 ? (
                  <p className="text-gray-500">No customer subscriptions found.</p>
                ) : (
                  <div className="space-y-4">
                    {subscriptionRecords.map((subscription) => (
                      <div
                        key={subscription.id}
                        className="rounded-lg border border-gray-200 p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h4 className="font-semibold">{subscription.customerName}</h4>
                            <p className="text-sm text-gray-600">
                              Mobile: {subscription.mobile}
                            </p>
                            <p className="text-sm text-gray-600">
                              Vehicle registration: {subscription.registration || "Not recorded"}
                            </p>
                          </div>
                          <span className="rounded-full bg-gray-100 px-3 py-1 text-sm font-medium">
                            {subscription.status}
                          </span>
                        </div>

                        <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                          <p>Plan: <strong>{subscription.plan}</strong></p>
                          <p>Weekly price: <strong>${subscription.weeklyPrice.toFixed(2)}</strong></p>
                          <p>
                            Start date: {subscription.startDate
                              ? new Date(subscription.startDate).toLocaleDateString("en-AU")
                              : "Not recorded"}
                          </p>
                          <p>
                            Next billing date: {subscription.nextBillingDate
                              ? new Date(subscription.nextBillingDate).toLocaleDateString("en-AU")
                              : "Not recorded"}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {page === "Weekly Washes" && (
            <div className="space-y-6">
              <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
                <h3 className="mb-2 text-lg font-semibold">{editingWashId ? "Edit Weekly Wash" : "Record a Weekly Wash"}</h3>
                <p className="mb-5 text-sm text-gray-600">
                  Each active subscription allows one wash per week.
                </p>

                {(staffRole === "admin" || staffRole === "manager" || staffRole === "staff") && (
                  <form onSubmit={recordWash} className="space-y-4">
                    <div>
                      <label className="mb-1 block text-sm font-medium">
                        Active customer and vehicle
                      </label>
                      <select
                        required
                        value={washForm.subscriptionId}
                        onChange={(event) =>
                          setWashForm((current) => ({
                            ...current,
                            subscriptionId: event.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-gray-300 p-3"
                      >
                        <option value="">Select a subscription</option>
                        {subscriptionRecords
                          .filter((subscription) => subscription.status.toLowerCase() === "active")
                          .map((subscription) => (
                            <option key={subscription.id} value={subscription.id}>
                              {subscription.customerName} — {subscription.registration || "No registration"} — {subscription.plan}
                            </option>
                          ))}
                      </select>
                    </div>

                    {washForm.subscriptionId && (
                      <div className="rounded-lg bg-gray-50 p-3 text-sm">
                        {(() => {
                          const selected = subscriptionRecords.find(
                            (subscription) => subscription.id === washForm.subscriptionId
                          );
                          const customer = customers.find(
                            (item) => item.subscriptionId === washForm.subscriptionId
                          );
                          return (
                            <>
                              <p><strong>Customer:</strong> {selected?.customerName}</p>
                              <p><strong>Registration:</strong> {selected?.registration || "Not recorded"}</p>
                              <p><strong>Plan:</strong> {selected?.plan}</p>
                              <p><strong>VIN:</strong> {customer?.vin || "Not recorded"}</p>
                            </>
                          );
                        })()}
                      </div>
                    )}

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-sm font-medium">Wash date</label>
                        <input
                          type="date"
                          required
                          value={washForm.washDate}
                          onChange={(event) => {
                            const selectedDate = event.target.value;
                            let monday = "";

                            if (selectedDate) {
                              const date = new Date(selectedDate + "T12:00:00");
                              const daysSinceMonday = (date.getDay() + 6) % 7;
                              date.setDate(date.getDate() - daysSinceMonday);

                              monday = [
                                date.getFullYear(),
                                String(date.getMonth() + 1).padStart(2, "0"),
                                String(date.getDate()).padStart(2, "0"),
                              ].join("-");
                            }

                            setWashForm((current) => ({
                              ...current,
                              washDate: selectedDate,
                              weekStart: monday,
                            }));
                          }}
                          className="w-full rounded-lg border border-gray-300 p-3"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-sm font-medium">Week starting (Monday)</label>
                        <input
                          type="date"
                          required
                          value={washForm.weekStart}
                          readOnly
                          className="w-full rounded-lg border border-gray-300 p-3"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium">Wash status</label>
                      <select
                        required
                        value={washForm.status}
                        onChange={(event) =>
                          setWashForm((current) => ({
                            ...current,
                            status: event.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-gray-300 p-3"
                      >
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium">Staff notes</label>
                      <textarea
                        value={washForm.notes}
                        onChange={(event) =>
                          setWashForm((current) => ({
                            ...current,
                            notes: event.target.value,
                          }))
                        }
                        rows={3}
                        placeholder="Optional notes about this wash"
                        className="w-full rounded-lg border border-gray-300 p-3"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      {saving ? (editingWashId ? "Updating..." : "Saving...") : (editingWashId ? "Update Wash" : "Record Wash")}
                    </button>
                    {editingWashId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingWashId(null);
                          setWashForm({
                            subscriptionId: "",
                            washDate: "",
                            weekStart: "",
                            status: "completed",
                            notes: "",
                          });
                          setError("");
                          setSuccess("");
                        }}
                        className="ml-2 rounded-lg border border-gray-300 px-5 py-3 font-semibold"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </form>
                )}
              </div>

              <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
                <h3 className="mb-2 text-lg font-semibold">Weekly Wash Eligibility</h3>
                <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
                  <p className="text-sm text-gray-600">
                    Live wash eligibility for all subscriptions in the selected week.
                  </p>
                  <div>
                    <label htmlFor="eligibility-week" className="mb-1 block text-sm font-medium text-gray-700">
                      Select week starting (Monday)
                    </label>
                    <input
                      id="eligibility-week"
                      type="date"
                      value={currentWeekStart}
                      onChange={(event) => {
                        if (!event.target.value) return;
                        const selectedDate = new Date(`${event.target.value}T00:00:00`);
                        const daysSinceMonday = (selectedDate.getDay() + 6) % 7;
                        selectedDate.setDate(selectedDate.getDate() - daysSinceMonday);
                        const year = selectedDate.getFullYear();
                        const month = String(selectedDate.getMonth() + 1).padStart(2, "0");
                        const day = String(selectedDate.getDate()).padStart(2, "0");
                        setCurrentWeekStart(`${year}-${month}-${day}`);
                      }}
                      className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-xl border border-green-200 bg-green-50 p-4">
                    <p className="text-sm font-medium text-green-700">Available</p>
                    <p className="mt-1 text-2xl font-bold text-green-800">
                      {subscriptionRecords.filter((sub) =>
                        sub.status.toLowerCase() === "active" &&
                        paymentRecords.some((payment) =>
                          payment.subscriptionId === sub.id &&
                          payment.weekStart === currentWeekStart &&
                          payment.status.toLowerCase() === "paid"
                        ) &&
                        !washRecords.some((wash) =>
                          wash.subscriptionId === sub.id &&
                          wash.weekStart === currentWeekStart &&
                          wash.status.toLowerCase() === "completed"
                        )
                      ).length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                    <p className="text-sm font-medium text-blue-700">Used</p>
                    <p className="mt-1 text-2xl font-bold text-blue-800">
                      {subscriptionRecords.filter((sub) =>
                        sub.status.toLowerCase() === "active" &&
                        washRecords.some((wash) =>
                          wash.subscriptionId === sub.id &&
                          wash.weekStart === currentWeekStart &&
                          wash.status.toLowerCase() === "completed"
                        )
                      ).length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <p className="text-sm font-medium text-amber-700">Payment Required</p>
                    <p className="mt-1 text-2xl font-bold text-amber-800">
                      {subscriptionRecords.filter((sub) =>
                        sub.status.toLowerCase() === "active" &&
                        !paymentRecords.some((payment) =>
                          payment.subscriptionId === sub.id &&
                          payment.weekStart === currentWeekStart &&
                          payment.status.toLowerCase() === "paid"
                        ) &&
                        !washRecords.some((wash) =>
                          wash.subscriptionId === sub.id &&
                          wash.weekStart === currentWeekStart &&
                          wash.status.toLowerCase() === "completed"
                        )
                      ).length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                    <p className="text-sm font-medium text-gray-600">Cancelled</p>
                    <p className="mt-1 text-2xl font-bold text-gray-800">
                      {subscriptionRecords.filter((sub) =>
                        sub.status.toLowerCase() !== "active"
                      ).length}
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[650px] text-left text-sm">
                    <thead className="border-b bg-gray-50 text-gray-600">
                      <tr>
                        <th className="p-3">Customer</th>
                        <th className="p-3">Registration</th>
                        <th className="p-3">Plan</th>
                        <th className="p-3">Payment</th>
                        <th className="p-3">Wash eligibility</th>
                      </tr>
                    </thead>
                    <tbody>
                      {subscriptionRecords.map((subscription) => {
                        const active = subscription.status.toLowerCase() === "active";
                        const paid = paymentRecords.some(
                          (payment) =>
                            payment.subscriptionId === subscription.id &&
                            payment.weekStart === currentWeekStart &&
                            payment.status.toLowerCase() === "paid"
                        );
                        const used = washRecords.some(
                          (wash) =>
                            wash.subscriptionId === subscription.id &&
                            wash.weekStart === currentWeekStart &&
                            wash.status.toLowerCase() === "completed"
                        );
                        const eligibility = !active ? "Cancelled" : used ? "Used" : paid ? "Available" : "Payment Required";
                        const badgeStyle = eligibility === "Available"
                          ? "bg-green-100 text-green-800"
                          : eligibility === "Used"
                            ? "bg-blue-100 text-blue-800"
                            : eligibility === "Cancelled"
                              ? "bg-gray-100 text-gray-600"
                              : "bg-amber-100 text-amber-800";

                        return (
                          <tr key={subscription.id} className="border-b last:border-0">
                            <td className="p-3 font-medium">{subscription.customerName}</td>
                            <td className="p-3">{subscription.registration || "—"}</td>
                            <td className="p-3">{subscription.plan}</td>
                            <td className="p-3">{eligibility === "Cancelled" ? "—" : paid ? "Paid" : "Unpaid"}</td>
                            <td className="p-3">
                              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${badgeStyle}`}>
                                {eligibility}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="weekly-wash-report mb-6 rounded-xl bg-white p-6 shadow-sm">
                <style jsx global>{`
                  @media print {
                    body * {
                      visibility: hidden !important;
                    }
                    .weekly-wash-report,
                    .weekly-wash-report * {
                      visibility: visible !important;
                    }
                    .weekly-wash-report {
                      position: absolute !important;
                      left: 0 !important;
                      top: 0 !important;
                      width: 100% !important;
                      box-shadow: none !important;
                    }
                    .weekly-wash-report button {
                      display: none !important;
                    }
                  }
                `}</style>
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="mb-2 text-lg font-semibold">Weekly Wash Report</h3>
                    <p className="text-sm text-gray-600">
                      Weekly performance and payment summary for the selected week.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    Print Weekly Report
                  </button>
                </div>

                {(() => {
                  const activeSubscriptions = subscriptionRecords.filter(
                    (sub) => sub.status.toLowerCase() === "active"
                  );

                  const completedWashes = washRecords.filter(
                    (wash) =>
                      wash.weekStart === currentWeekStart &&
                      wash.status.toLowerCase() === "completed"
                  );

                  const paidPayments = paymentRecords.filter(
                    (payment) =>
                      payment.weekStart === currentWeekStart &&
                      payment.status.toLowerCase() === "paid"
                  );

                  const unpaidCustomers = activeSubscriptions.filter(
                    (sub) =>
                      !paymentRecords.some(
                        (payment) =>
                          payment.subscriptionId === sub.id &&
                          payment.weekStart === currentWeekStart &&
                          payment.status.toLowerCase() === "paid"
                      )
                  );

                  const remainingWashes = activeSubscriptions.filter(
                    (sub) =>
                      paymentRecords.some(
                        (payment) =>
                          payment.subscriptionId === sub.id &&
                          payment.weekStart === currentWeekStart &&
                          payment.status.toLowerCase() === "paid"
                      ) &&
                      !washRecords.some(
                        (wash) =>
                          wash.subscriptionId === sub.id &&
                          wash.weekStart === currentWeekStart &&
                          wash.status.toLowerCase() === "completed"
                      )
                  );

                  const totalReceived = paidPayments.reduce(
                    (total, payment) => total + Number(payment.amount || 0),
                    0
                  );

                  return (
                    <>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="rounded-xl border border-green-200 bg-green-50 p-4">
                          <p className="text-sm font-medium text-green-700">Active subscriptions</p>
                          <p className="mt-1 text-2xl font-bold text-green-800">{activeSubscriptions.length}</p>
                        </div>
                        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                          <p className="text-sm font-medium text-blue-700">Completed washes</p>
                          <p className="mt-1 text-2xl font-bold text-blue-800">{completedWashes.length}</p>
                        </div>
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                          <p className="text-sm font-medium text-amber-700">Washes remaining</p>
                          <p className="mt-1 text-2xl font-bold text-amber-800">{remainingWashes.length}</p>
                        </div>
                        <div className="rounded-xl border border-purple-200 bg-purple-50 p-4">
                          <p className="text-sm font-medium text-purple-700">Payments received</p>
                          <p className="mt-1 text-2xl font-bold text-purple-800">
                            ${totalReceived.toFixed(2)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-6">
                        <h4 className="mb-3 font-semibold">Customers requiring payment</h4>
                        {unpaidCustomers.length === 0 ? (
                          <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
                            All active subscriptions have paid for this week.
                          </p>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                              <thead className="border-b bg-gray-50 text-gray-600">
                                <tr>
                                  <th className="p-3">Customer</th>
                                  <th className="p-3">Registration</th>
                                  <th className="p-3">Plan</th>
                                  <th className="p-3">Weekly amount</th>
                                </tr>
                              </thead>
                              <tbody>
                                {unpaidCustomers.map((sub) => (
                                  <tr key={sub.id} className="border-b last:border-0">
                                    <td className="p-3 font-medium">{sub.customerName}</td>
                                    <td className="p-3">{sub.registration || "—"}</td>
                                    <td className="p-3">{sub.plan}</td>
                                    <td className="p-3">${Number(sub.weeklyPrice || 0).toFixed(2)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()}
              </div>

              <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
                <h3 className="mb-2 text-lg font-semibold">Wash History</h3>
                <p className="mb-5 text-sm text-gray-600">
                  View recorded washes for all subscriptions.
                </p>

                <div className="mb-5 grid gap-3 sm:grid-cols-2">
                  <select
                    value={washStatusFilter}
                    onChange={(event) => setWashStatusFilter(event.target.value)}
                    className="w-full rounded-lg border border-gray-300 p-3"
                  >
                    <option value="all">All washes</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                  <input
                    type="search"
                    value={washCustomerFilter}
                    onChange={(event) => setWashCustomerFilter(event.target.value)}
                    placeholder="Search customer name"
                    className="w-full rounded-lg border border-gray-300 p-3"
                  />
                </div>

                {washRecords.length === 0 ? (
                  <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-600">
                    No wash records have been recorded yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[850px] text-left text-sm">
                      <thead className="border-b bg-gray-50 text-gray-600">
                        <tr>
                          <th className="p-3">Customer</th>
                          <th className="p-3">Registration</th>
                          <th className="p-3">Plan</th>
                          <th className="p-3">Wash date</th>
                          <th className="p-3">Week starting</th>
                          <th className="p-3">Status</th>
                          <th className="p-3">Staff notes</th>
                          <th className="p-3">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {washRecords.filter((record) =>
                          (washStatusFilter === "all" || record.status === washStatusFilter) &&
                          record.customerName.toLowerCase().includes(washCustomerFilter.trim().toLowerCase())
                        ).map((record) => (
                          <tr key={record.id} className="border-b last:border-0">
                            <td className="p-3 font-medium">{record.customerName}</td>
                            <td className="p-3">{record.registration || "—"}</td>
                            <td className="p-3">{record.plan}</td>
                            <td className="p-3">
                              {new Date(record.washDate + "T12:00:00").toLocaleDateString("en-AU")}
                            </td>
                            <td className="p-3">
                              {new Date(record.weekStart + "T12:00:00").toLocaleDateString("en-AU")}
                            </td>
                            <td className="p-3">
                              <span className={`rounded-full px-2 py-1 text-xs font-semibold ${
                                record.status === "completed"
                                  ? "bg-green-100 text-green-700"
                                  : "bg-red-100 text-red-700"
                              }`}>
                                {record.status}
                              </span>
                            </td>
                            <td className="p-3">{record.notes || "—"}</td>
                            <td className="p-3">
                              <div className="flex gap-2">
                                {(staffRole === "admin" || staffRole === "manager" || staffRole === "staff") && (
                                  <button
                                    type="button"
                                    onClick={() => startEditWash(record)}
                                    className="rounded bg-blue-100 px-3 py-1 font-medium text-blue-700 hover:bg-blue-200"
                                  >
                                    Edit
                                  </button>
                                )}
                                {(staffRole === "admin" || staffRole === "manager") && (
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => deleteWash(record.id)}
                                    className="rounded bg-red-100 px-3 py-1 font-medium text-red-700 hover:bg-red-200 disabled:opacity-50"
                                  >
                                    Delete
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {page === "Payments" && (
            <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold">Payment History</h3>
                  <p className="text-sm text-gray-600">
                    View weekly subscription payments and their status.
                  </p>
                </div>
                <div className="rounded-lg bg-gray-100 px-4 py-2">
                  <p className="text-xs text-gray-500">Total records</p>
                  <p className="text-xl font-semibold">{paymentRecords.length}</p>
                </div>
              </div>

              {(staffRole === "admin" || staffRole === "manager") && (
                <form
                  onSubmit={recordPayment}
                  className="mb-6 space-y-4 rounded-lg border border-gray-200 p-4"
                >
                  <h4 className="font-semibold">Record a Weekly Payment</h4>

                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      Active customer subscription
                    </label>
                    <select
                      required
                      value={paymentForm.subscriptionId}
                      onChange={(event) =>
                        setPaymentForm((current) => ({
                          ...current,
                          subscriptionId: event.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-gray-300 p-3"
                    >
                      <option value="">Select a subscription</option>
                      {subscriptionRecords
                        .filter((subscription) => subscription.status.toLowerCase() === "active")
                        .map((subscription) => (
                          <option key={subscription.id} value={subscription.id}>
                            {subscription.customerName} — {subscription.registration} — {subscription.plan}
                          </option>
                        ))}
                    </select>
                    {paymentForm.subscriptionId && (
                      <p className="mt-1 text-sm text-gray-600">
                        Weekly amount: $
                        {(
                          subscriptionRecords.find(
                            (subscription) => subscription.id === paymentForm.subscriptionId
                          )?.weeklyPrice ?? 0
                        ).toFixed(2)}
                      </p>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-sm font-medium">
                        Week starting
                      </label>
                      <input
                        type="date"
                        required
                        value={paymentForm.weekStart}
                        onChange={(event) =>
                          setPaymentForm((current) => ({
                            ...current,
                            weekStart: event.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-gray-300 p-3"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium">
                        Payment status
                      </label>
                      <select
                        value={paymentForm.status}
                        onChange={(event) =>
                          setPaymentForm((current) => ({
                            ...current,
                            status: event.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-gray-300 p-3"
                      >
                        <option value="pending">Pending</option>
                        <option value="paid">Paid</option>
                        <option value="failed">Failed</option>
                        <option value="refunded">Refunded</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium">
                        Payment date (optional)
                      </label>
                      <input
                        type="date"
                        value={paymentForm.paymentDate}
                        onChange={(event) =>
                          setPaymentForm((current) => ({
                            ...current,
                            paymentDate: event.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-gray-300 p-3"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium">
                        Payment reference (optional)
                      </label>
                      <input
                        type="text"
                        value={paymentForm.reference}
                        onChange={(event) =>
                          setPaymentForm((current) => ({
                            ...current,
                            reference: event.target.value,
                          }))
                        }
                        placeholder="Receipt or transaction reference"
                        className="w-full rounded-lg border border-gray-300 p-3"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={saving || subscriptionRecords.every(
                      (subscription) => subscription.status.toLowerCase() !== "active"
                    )}
                    className="rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {saving ? "Saving..." : "Record Payment"}
                  </button>
                </form>
              )}

              {loading ? (
                <p className="text-gray-500">Loading payment records...</p>
              ) : paymentRecords.length === 0 ? (
                <div className="rounded-lg border border-dashed border-gray-300 p-8 text-center">
                  <h4 className="font-medium">No payment records yet</h4>
                  <p className="mt-1 text-sm text-gray-500">
                    Payment records will appear here when they are added.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {paymentRecords.map((payment) => (
                    <div
                      key={payment.id}
                      className="rounded-lg border border-gray-200 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h4 className="font-semibold">{payment.customerName}</h4>
                          <p className="text-sm text-gray-600">
                            Vehicle: {payment.registration}
                          </p>
                          <p className="text-sm text-gray-600">
                            Plan: {payment.plan}
                          </p>
                        </div>
                        <div className="text-left sm:text-right">
                          <p className="text-lg font-semibold">
                            ${payment.amount.toFixed(2)}
                          </p>
                          <span className="inline-block rounded-full bg-gray-100 px-3 py-1 text-xs font-medium capitalize">
                            {payment.status}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 grid gap-2 border-t border-gray-100 pt-3 text-sm sm:grid-cols-2">
                        <p>
                          Week starting: <strong>
                            {new Date(payment.weekStart + "T00:00:00").toLocaleDateString("en-AU")}
                          </strong>
                        </p>
                        <p>
                          Payment date: <strong>
                            {payment.paymentDate
                              ? new Date(payment.paymentDate).toLocaleDateString("en-AU")
                              : "Not recorded"}
                          </strong>
                        </p>
                        <p className="sm:col-span-2">
                          Reference: <strong>{payment.reference || "Not recorded"}</strong>
                        </p>
                        <p>
                          Recorded by: <strong>{payment.recordedByName || "Not recorded"}</strong>
                        </p>
                        <p>
                          Recorded at: <strong>
                            {payment.recordedAt
                              ? new Date(payment.recordedAt).toLocaleString("en-AU")
                              : "Not recorded"}
                          </strong>
                        </p>
                      </div>

                      {(staffRole === "admin" || staffRole === "manager") && (
                        <form
                          onSubmit={(event) => updatePaymentStatus(event, payment)}
                          className="mt-4 flex flex-wrap items-end gap-3 border-t border-gray-100 pt-3"
                        >
                          <div>
                            <label className="mb-1 block text-sm font-medium">
                              Update payment status
                            </label>
                            <select
                              name="status"
                              defaultValue={payment.status}
                              className="rounded-lg border border-gray-300 p-2"
                            >
                              <option value="pending">Pending</option>
                              <option value="paid">Paid</option>
                              <option value="failed">Failed</option>
                              <option value="refunded">Refunded</option>
                            </select>
                          </div>
                          <button
                            type="submit"
                            disabled={saving}
                            className="rounded-lg bg-gray-800 px-4 py-2 font-medium text-white hover:bg-gray-700 disabled:opacity-50"
                          >
                            {saving ? "Updating..." : "Update Status"}
                          </button>
                        </form>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {page === "Payment Activity" && (staffRole === "admin" || staffRole === "manager") && (
            <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold">Payment Activity History</h2>
                  <p className="mt-1 text-sm text-gray-600">
                    A read-only record of payments created and payment status changes.
                  </p>
                </div>
                <div className="rounded-lg bg-gray-100 px-4 py-2">
                  <p className="text-xs text-gray-500">Total activities</p>
                  <p className="text-xl font-semibold">{paymentActivityRecords.length}</p>
                </div>
              </div>

              <div className="mb-5 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                <input
                  type="search"
                  value={activitySearch}
                  onChange={(event) => setActivitySearch(event.target.value)}
                  placeholder="Search customer, registration or staff..."
                  className="rounded-lg border border-gray-300 p-3"
                />

                <select
                  value={activityTypeFilter}
                  onChange={(event) => setActivityTypeFilter(event.target.value)}
                  className="rounded-lg border border-gray-300 p-3"
                >
                  <option value="all">All activity types</option>
                  <option value="payment_created">Payment recorded</option>
                  <option value="status_changed">Payment status changed</option>
                </select>

                <input
                  type="date"
                  value={activityDateFrom}
                  onChange={(event) => setActivityDateFrom(event.target.value)}
                  aria-label="From date"
                  className="rounded-lg border border-gray-300 p-3"
                />

                <input
                  type="date"
                  value={activityDateTo}
                  onChange={(event) => setActivityDateTo(event.target.value)}
                  aria-label="To date"
                  className="rounded-lg border border-gray-300 p-3"
                />
              </div>

              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-gray-600">
                  Showing {filteredPaymentActivityRecords.length} of {paymentActivityRecords.length} activities
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActivitySearch("");
                    setActivityTypeFilter("all");
                    setActivityDateFrom("");
                    setActivityDateTo("");
                  }}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50"
                >
                  Clear filters
                </button>
              </div>

              {filteredPaymentActivityRecords.length === 0 ? (
                <p className="rounded-lg bg-gray-50 p-5 text-center text-gray-600">
                  No payment activity matches your search or filters.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[950px] text-left text-sm">
                    <thead>
                      <tr className="border-b bg-gray-50">
                        <th className="p-3">Date and time</th>
                        <th className="p-3">Activity</th>
                        <th className="p-3">Customer</th>
                        <th className="p-3">Registration</th>
                        <th className="p-3">Amount</th>
                        <th className="p-3">Status change</th>
                        <th className="p-3">Staff member</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPaymentActivityRecords.map((activity) => (
                        <tr key={activity.id} className="border-b border-gray-100">
                          <td className="whitespace-nowrap p-3">
                            {new Date(activity.changedAt).toLocaleString("en-AU")}
                          </td>
                          <td className="p-3">
                            {activity.action === "payment_created"
                              ? "Payment recorded"
                              : activity.action === "status_changed"
                                ? "Payment status changed"
                                : activity.action}
                          </td>
                          <td className="p-3">{activity.customerName}</td>
                          <td className="p-3">{activity.registration}</td>
                          <td className="p-3">
                            {activity.amount === null
                              ? "Unavailable"
                              : `$${activity.amount.toFixed(2)}`}
                          </td>
                          <td className="p-3">
                            {activity.oldStatus
                              ? `${activity.oldStatus} → ${activity.newStatus ?? "Unknown"}`
                              : activity.newStatus ?? "—"}
                          </td>
                          <td className="p-3">
                            {activity.changedByName || "Unknown staff member"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

            </div>
          )}

          {page === "Staff Management" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Staff Management</h2>
                <p className="mt-1 text-gray-600">
                  Manage staff accounts and access permissions.
                </p>
              </div>

              {staffRole === "admin" && (
                <form onSubmit={createStaff} className="rounded-xl bg-white p-6 shadow-sm space-y-4">
                  <h3 className="text-lg font-semibold">Create Staff Account</h3>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <input
                      required
                      placeholder="Full name"
                      value={staffForm.full_name}
                      onChange={(event) => setStaffForm({ ...staffForm, full_name: event.target.value })}
                      className="rounded-lg border border-gray-300 p-3"
                    />
                    <input
                      required
                      type="email"
                      placeholder="Email address"
                      value={staffForm.email}
                      onChange={(event) => setStaffForm({ ...staffForm, email: event.target.value })}
                      className="rounded-lg border border-gray-300 p-3"
                    />
                    <input
                      required
                      type="password"
                      minLength={8}
                      placeholder="Temporary password (minimum 8 characters)"
                      value={staffForm.password}
                      onChange={(event) => setStaffForm({ ...staffForm, password: event.target.value })}
                      className="rounded-lg border border-gray-300 p-3"
                    />
                    <select
                      value={staffForm.role}
                      onChange={(event) => setStaffForm({ ...staffForm, role: event.target.value })}
                      className="rounded-lg border border-gray-300 p-3"
                    >
                      <option value="staff">Staff</option>
                      <option value="manager">Manager</option>
                      <option value="admin">Administrator</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-gray-900 px-5 py-3 font-medium text-white hover:bg-gray-700 disabled:opacity-50"
                  >
                    Create Staff Account
                  </button>
                </form>
              )}

              {staffRole === "admin" && resetStaffId && (
                <form onSubmit={resetStaffPassword} className="rounded-xl bg-white p-6 shadow-sm space-y-4">
                  <div>
                    <h3 className="text-lg font-semibold">Reset Staff Password</h3>
                    <p className="mt-1 text-sm text-gray-600">
                      Set a temporary password for {staffMembers.find((member) => member.user_id === resetStaffId)?.full_name ?? "the selected staff member"}.
                    </p>
                  </div>
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Temporary password (minimum 8 characters)"
                    value={resetPassword}
                    onChange={(event) => setResetPassword(event.target.value)}
                    className="w-full max-w-lg rounded-lg border border-gray-300 p-3"
                  />
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="submit"
                      disabled={resettingPassword}
                      className="rounded-lg bg-gray-900 px-5 py-3 font-medium text-white hover:bg-gray-700 disabled:opacity-50"
                    >
                      {resettingPassword ? "Resetting..." : "Set Temporary Password"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResetStaffId("");
                        setResetPassword("");
                      }}
                      className="rounded-lg border border-gray-300 px-5 py-3 font-medium hover:bg-gray-100"
                    >
                      Cancel
                    </button>
                  </div>
                  <p className="text-sm text-gray-500">
                    Give the temporary password directly to the staff member. Do not send it by email.
                  </p>
                </form>
              )}

              <div className="lib-stat-card rounded-xl bg-white p-6 shadow-sm">
                <h3 className="mb-4 text-lg font-semibold">Staff Directory</h3>

                {staffMembers.length === 0 ? (
                  <p className="text-gray-500">No staff members found.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b bg-gray-50">
                          <th className="p-3">Name</th>
                          <th className="p-3">Role</th>
                          <th className="p-3">Status</th>
                          <th className="p-3">Created</th>
                          {staffRole === "admin" && <th className="p-3">Actions</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {staffMembers.map((member) => (
                          <tr key={member.user_id} className="border-b">
                            <td className="p-3 font-medium">{member.full_name}</td>
                            <td className="p-3">
                              {staffRole === "admin" ? (
                                <select
                                  value={member.role}
                                  onChange={(event) =>
                                    updateStaff(member.user_id, { role: event.target.value })
                                  }
                                  disabled={member.user_id === staffMembers.find((item) => item.role === "admin" && item.active)?.user_id}
                                  className="rounded-lg border border-gray-300 p-2"
                                >
                                  <option value="staff">Staff</option>
                                  <option value="manager">Manager</option>
                                  <option value="admin">Administrator</option>
                                </select>
                              ) : (
                                <span className="capitalize">{member.role}</span>
                              )}
                            </td>
                            <td className="p-3">
                              <span className={member.active ? "text-green-700" : "text-red-600"}>
                                {member.active ? "Active" : "Inactive"}
                              </span>
                            </td>
                            <td className="p-3">
                              {new Date(member.created_at).toLocaleDateString()}
                            </td>
                            {staffRole === "admin" && (
                              <td className="p-3">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateStaff(member.user_id, { active: !member.active })
                                  }
                                  disabled={member.user_id === staffMembers.find((item) => item.role === "admin" && item.active)?.user_id}
                                  className="rounded-lg border border-gray-300 px-3 py-2 font-medium hover:bg-gray-100 disabled:opacity-40"
                                >
                                  {member.active ? "Deactivate" : "Activate"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setResetStaffId(member.user_id);
                                    setResetPassword("");
                                    setError("");
                                    setSuccess("");
                                  }}
                                  disabled={!member.active}
                                  className="ml-2 rounded-lg border border-blue-300 px-3 py-2 font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-40"
                                >
                                  Reset Password
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
