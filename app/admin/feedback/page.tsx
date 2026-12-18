
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

import {
  AlertTriangle,
  BadgeDollarSign,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  Headset,
  LoaderCircle,
  LockKeyhole,
  Mail,
  MessageSquare,
  Package,
  Phone,
  RefreshCw,
  Search,
  Star,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";

interface CustomerFeedback {
  _id: string;
  fullName: string;
  email: string;
  phone: string;
  orderNumber?: string;
  productQualityRating: number;
  priceRating: number;
  customerServiceRating: number;
  comments?: string;
  wouldRecommend: boolean;
  status: "pending" | "reviewed" | "resolved";
  createdAt: string;
}

interface FeedbackStatistics {
  total: number;
  returned: number;
  productQuality: number;
  price: number;
  customerService: number;
  recommended: number;
}

type FeedbackFilter = "all" | "pending" | "reviewed" | "resolved";

const EMPTY_STATISTICS: FeedbackStatistics = {
  total: 0,
  returned: 0,
  productQuality: 0,
  price: 0,
  customerService: 0,
  recommended: 0,
};

async function readApiResponse(response: Response) {
  const contentType = response.headers.get("content-type") ?? "";

  if (!contentType.includes("application/json")) {
    throw new Error(
      response.status === 404
        ? "The requested API route was not found. Check your API route location."
        : "The server returned an unexpected response instead of JSON. Check the server terminal for errors."
    );
  }

  try {
    return await response.json();
  } catch {
    throw new Error("The server returned an invalid JSON response.");
  }
}

function formatDate(date: string) {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Invalid date";
  }

  return parsedDate.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(date: string) {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Invalid date";
  }

  return parsedDate.toLocaleString("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function Rating({
  value,
  size = 16,
}: {
  value: number;
  size?: number;
}) {
  const safeValue = Math.max(0, Math.min(5, Math.round(value || 0)));

  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: 5 }).map((_, index) => (
        <Star
          key={index}
          size={size}
          className={
            index < safeValue
              ? "fill-amber-400 text-amber-400"
              : "text-gray-300"
          }
        />
      ))}

      <span className="ml-1 text-sm font-semibold text-gray-700">
        {Number(value || 0).toFixed(1)}/5
      </span>
    </div>
  );
}

function RatingSummary({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: typeof Package;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 bg-gray-50 p-3">
      <div className="flex items-center gap-2 text-sm text-gray-600">
        <Icon size={17} className="text-[#008751]" />
        {label}
      </div>

      <Rating value={value} size={14} />
    </div>
  );
}

function StatusBadge({
  status,
}: {
  status: CustomerFeedback["status"];
}) {
  const styles = {
    pending: "bg-amber-50 text-amber-700 border-amber-200",
    reviewed: "bg-blue-50 text-blue-700 border-blue-200",
    resolved: "bg-green-50 text-green-700 border-green-200",
  };

  const labels = {
    pending: "Pending",
    reviewed: "Reviewed",
    resolved: "Resolved",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}

export default function FeedbackAdminPage() {
  const [password, setPassword] = useState("");
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const [loading, setLoading] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [error, setError] = useState("");

  const [feedback, setFeedback] = useState<CustomerFeedback[]>([]);
  const [statistics, setStatistics] =
    useState<FeedbackStatistics>(EMPTY_STATISTICS);

  const [activeFilter, setActiveFilter] =
    useState<FeedbackFilter>("all");

  const [searchQuery, setSearchQuery] = useState("");

  const [selectedFeedbackId, setSelectedFeedbackId] =
    useState<string | null>(null);

  const [feedbackToDelete, setFeedbackToDelete] =
    useState<CustomerFeedback | null>(null);

  const [deletingFeedbackId, setDeletingFeedbackId] =
    useState<string | null>(null);

  const [updatingFeedbackId, setUpdatingFeedbackId] =
    useState<string | null>(null);

  const selectedFeedback = useMemo(
    () =>
      feedback.find((item) => item._id === selectedFeedbackId) ?? null,
    [feedback, selectedFeedbackId]
  );

  const filteredFeedback = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return feedback.filter((item) => {
      const matchesFilter =
        activeFilter === "all" || item.status === activeFilter;

      const matchesSearch =
        !query ||
        item.fullName.toLowerCase().includes(query) ||
        item.email.toLowerCase().includes(query) ||
        item.phone.toLowerCase().includes(query) ||
        (item.orderNumber ?? "").toLowerCase().includes(query) ||
        (item.comments ?? "").toLowerCase().includes(query);

      return matchesFilter && matchesSearch;
    });
  }, [feedback, activeFilter, searchQuery]);

  const pendingCount = useMemo(
    () => feedback.filter((item) => item.status === "pending").length,
    [feedback]
  );

  const loadFeedback = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/feedback", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      const result = await readApiResponse(response);

      if (response.status === 401) {
        setIsAuthenticated(false);
        setFeedback([]);
        setStatistics(EMPTY_STATISTICS);
        return;
      }

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load feedback."
        );
      }

      if (!Array.isArray(result.feedback)) {
        throw new Error(
          "Invalid feedback data returned by the server."
        );
      }

      const records: CustomerFeedback[] = result.feedback.map(
        (item: CustomerFeedback) => ({
          ...item,
          _id: String(item._id),
          wouldRecommend: Boolean(item.wouldRecommend),
        })
      );

      setFeedback(records);

      setStatistics({
        ...EMPTY_STATISTICS,
        ...(result.statistics ?? {}),
      });

      setIsAuthenticated(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load feedback."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFeedback();
  }, [loadFeedback]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!password.trim()) {
      setError("Please enter your admin password.");
      return;
    }

    try {
      setIsLoggingIn(true);
      setError("");

      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({
          password,
        }),
      });

      const result = await readApiResponse(response);

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to sign in."
        );
      }

      setPassword("");
      setIsAuthenticated(true);

      await loadFeedback();
    } catch (err) {
      setIsAuthenticated(false);

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setIsLoggingIn(false);
    }
  }

  async function logout() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/admin/logout", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
        },
      });

      const result = await readApiResponse(response);

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to sign out."
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign out."
      );

      return;
    } finally {
      setLoading(false);
    }

    setIsAuthenticated(false);
    setFeedback([]);
    setStatistics(EMPTY_STATISTICS);
    setSelectedFeedbackId(null);
    setFeedbackToDelete(null);
    setSearchQuery("");
    setActiveFilter("all");
    setPassword("");
  }

  async function updateFeedbackStatus(
    id: string,
    status: CustomerFeedback["status"]
  ) {
    try {
      setUpdatingFeedbackId(id);
      setError("");

      const response = await fetch("/api/feedback", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({
          id,
          status,
        }),
      });

      const result = await readApiResponse(response);

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to update feedback."
        );
      }

      setFeedback((current) =>
        current.map((item) =>
          item._id === id
            ? { ...item, status }
            : item
        )
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update feedback."
      );
    } finally {
      setUpdatingFeedbackId(null);
    }
  }

  async function deleteFeedback() {
    if (!feedbackToDelete) {
      return;
    }

    const id = feedbackToDelete._id;

    try {
      setDeletingFeedbackId(id);
      setError("");

      const response = await fetch("/api/feedback", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({ id }),
      });

      const result = await readApiResponse(response);

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to delete feedback."
        );
      }

      setFeedback((current) =>
        current.filter((item) => item._id !== id)
      );

      setFeedbackToDelete(null);
      setSelectedFeedbackId(null);

      await loadFeedback();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete feedback."
      );
    } finally {
      setDeletingFeedbackId(null);
    }
  }

  const filterOptions: {
    label: string;
    value: FeedbackFilter;
  }[] = [
    { label: "All feedback", value: "all" },
    { label: "Pending", value: "pending" },
    { label: "Reviewed", value: "reviewed" },
    { label: "Resolved", value: "resolved" },
  ];

  if (loading && !isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <LoaderCircle
            className="animate-spin text-[#008751]"
            size={32}
          />

          <p className="text-sm text-gray-500">
            Loading feedback dashboard...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-7 shadow-sm">
          <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-green-50 text-[#008751]">
            <MessageSquare size={25} />
          </div>

          <h1 className="text-2xl font-bold text-gray-900">
            Feedback Admin
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Sign in to manage customer feedback submitted to MOgrace Auto Parts.
          </p>

          <form
            onSubmit={handleLogin}
            className="mt-7 space-y-4"
          >
            <div>
              <label
                htmlFor="admin-password"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Admin password
              </label>

              <div className="relative">
                <LockKeyhole
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />

                <input
                  id="admin-password"
                  type="password"
                  value={password}
                  onChange={(event) =>
                    setPassword(event.target.value)
                  }
                  placeholder="Enter admin password"
                  autoComplete="current-password"
                  required
                  maxLength={200}
                  disabled={isLoggingIn}
                  className="w-full rounded-lg border border-gray-300 py-3 pl-10 pr-3 text-sm outline-none transition focus:border-[#008751] focus:ring-2 focus:ring-green-100 disabled:bg-gray-50"
                />
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={isLoggingIn || !password.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#008751] px-4 py-3 text-sm font-semibold text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoggingIn ? (
                <LoaderCircle
                  size={18}
                  className="animate-spin"
                />
              ) : (
                <LockKeyhole size={17} />
              )}

              {isLoggingIn ? "Signing in..." : "Sign in"}
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-[#008751]">
              MOgrace Auto Parts
            </p>

            <h1 className="mt-1 text-2xl font-bold text-gray-900">
              Customer Feedback
            </h1>

            <p className="mt-1 text-sm text-gray-500">
              Review and manage feedback submitted by your customers.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadFeedback()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>

            <button
              type="button"
              onClick={() => void logout()}
              disabled={loading}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
            >
              Sign out
            </button>
          </div>
        </div>

        {/* Error message */}
        {error && (
          <div
            role="alert"
            className="mb-5 flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <p>{error}</p>

            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Dismiss error"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* Statistics */}
        <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-gray-500">
                Total feedback
              </p>
              <MessageSquare className="text-[#008751]" size={20} />
            </div>

            <p className="mt-3 text-3xl font-bold text-gray-900">
              {statistics.total}
            </p>

            <p className="mt-1 text-xs text-gray-500">
              All customer submissions
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-gray-500">
                Pending review
              </p>
              <Clock className="text-amber-600" size={20} />
            </div>

            <p className="mt-3 text-3xl font-bold text-gray-900">
              {pendingCount}
            </p>

            <p className="mt-1 text-xs text-gray-500">
              Awaiting review
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-gray-500">
                Would recommend
              </p>
              <ThumbsUp className="text-[#008751]" size={20} />
            </div>

            <p className="mt-3 text-3xl font-bold text-gray-900">
              {statistics.recommended}
            </p>

            <p className="mt-1 text-xs text-gray-500">
              Customers who recommend MOgrace
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-gray-500">
                Product quality
              </p>
              <Package className="text-[#008751]" size={20} />
            </div>

            <p className="mt-3 text-3xl font-bold text-gray-900">
              {Number(statistics.productQuality).toFixed(1)}
              <span className="ml-1 text-base font-medium text-gray-400">
                / 5
              </span>
            </p>

            <Rating
              value={statistics.productQuality}
              size={13}
            />
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-gray-500">
                Price satisfaction
              </p>
              <BadgeDollarSign className="text-[#008751]" size={20} />
            </div>

            <p className="mt-3 text-3xl font-bold text-gray-900">
              {Number(statistics.price).toFixed(1)}
              <span className="ml-1 text-base font-medium text-gray-400">
                / 5
              </span>
            </p>

            <Rating
              value={statistics.price}
              size={13}
            />
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-gray-500">
                Customer service
              </p>
              <Headset className="text-[#008751]" size={20} />
            </div>

            <p className="mt-3 text-3xl font-bold text-gray-900">
              {Number(statistics.customerService).toFixed(1)}
              <span className="ml-1 text-base font-medium text-gray-400">
                / 5
              </span>
            </p>

            <Rating
              value={statistics.customerService}
              size={13}
            />
          </div>
        </div>

        {/* Feedback list */}
        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
          <div className="border-b border-gray-200 p-5">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  Feedback submissions
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  {filteredFeedback.length} result
                  {filteredFeedback.length === 1 ? "" : "s"}
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative">
                  <Search
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(event) =>
                      setSearchQuery(event.target.value)
                    }
                    placeholder="Search name, email, order..."
                    className="w-full rounded-lg border border-gray-300 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#008751] sm:w-64"
                  />
                </div>

                <div className="relative">
                  <select
                    value={activeFilter}
                    onChange={(event) =>
                      setActiveFilter(
                        event.target.value as FeedbackFilter
                      )
                    }
                    className="w-full appearance-none rounded-lg border border-gray-300 bg-white py-2.5 pl-3 pr-9 text-sm text-gray-700 outline-none focus:border-[#008751] sm:w-40"
                  >
                    {filterOptions.map((option) => (
                      <option
                        key={option.value}
                        value={option.value}
                      >
                        {option.label}
                      </option>
                    ))}
                  </select>

                  <ChevronDown
                    size={16}
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                </div>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-16">
              <LoaderCircle
                size={28}
                className="animate-spin text-[#008751]"
              />
            </div>
          ) : filteredFeedback.length === 0 ? (
            <div className="flex flex-col items-center px-5 py-16 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-gray-400">
                <MessageSquare size={22} />
              </div>

              <h3 className="font-semibold text-gray-800">
                No feedback found
              </h3>

              <p className="mt-1 text-sm text-gray-500">
                No submissions match your current search or filter.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredFeedback.map((item) => (
                <div
                  key={item._id}
                  className="p-5 transition hover:bg-gray-50/70"
                >
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-gray-900">
                          {item.fullName}
                        </h3>

                        <StatusBadge status={item.status} />
                      </div>

                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-xs text-gray-500">
                        <span className="inline-flex items-center gap-1.5">
                          <Mail size={13} />
                          {item.email}
                        </span>

                        <span className="inline-flex items-center gap-1.5">
                          <Phone size={13} />
                          {item.phone}
                        </span>

                        {item.orderNumber && (
                          <span className="inline-flex items-center gap-1.5">
                            <Package size={13} />
                            Order: {item.orderNumber}
                          </span>
                        )}

                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays size={13} />
                          {formatDate(item.createdAt)}
                        </span>
                      </div>

                      <div className="mt-4 grid gap-3 sm:grid-cols-3">
                        <div>
                          <p className="mb-1 text-xs text-gray-500">
                            Product quality
                          </p>
                          <Rating
                            value={item.productQualityRating}
                            size={13}
                          />
                        </div>

                        <div>
                          <p className="mb-1 text-xs text-gray-500">
                            Price satisfaction
                          </p>
                          <Rating
                            value={item.priceRating}
                            size={13}
                          />
                        </div>

                        <div>
                          <p className="mb-1 text-xs text-gray-500">
                            Customer service
                          </p>
                          <Rating
                            value={item.customerServiceRating}
                            size={13}
                          />
                        </div>
                      </div>

                      {item.comments && (
                        <p className="mt-4 line-clamp-2 max-w-3xl text-sm leading-6 text-gray-600">
                          {item.comments}
                        </p>
                      )}

                      <p className="mt-3 flex items-center gap-1.5 text-xs text-gray-500">
                        {item.wouldRecommend ? (
                          <>
                            <CheckCircle2
                              size={14}
                              className="text-[#008751]"
                            />
                            Would recommend MOgrace
                          </>
                        ) : (
                          <>
                            <X
                              size={14}
                              className="text-gray-400"
                            />
                            Would not recommend MOgrace
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedFeedbackId(item._id)
                        }
                        className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                      >
                        <Eye size={15} />
                        View details
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setFeedbackToDelete(item)
                        }
                        className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                      >
                        <Trash2 size={15} />
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Individual feedback details modal */}
      {selectedFeedback && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedFeedbackId(null);
            }
          }}
        >
          <div className="my-auto w-full max-w-2xl rounded-xl bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-gray-200 p-5">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  Feedback details
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  Full customer submission and ratings
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedFeedbackId(null)}
                aria-label="Close details"
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
              >
                <X size={20} />
              </button>
            </div>

            <div className="max-h-[75vh] space-y-6 overflow-y-auto p-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-semibold text-gray-900">
                    Customer information
                  </h3>

                  <StatusBadge status={selectedFeedback.status} />
                </div>

                <div className="mt-3 grid gap-4 rounded-lg border border-gray-200 p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-gray-500">
                      Full name
                    </p>

                    <p className="mt-1 text-sm font-medium text-gray-900">
                      {selectedFeedback.fullName}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">
                      Email address
                    </p>

                    <p className="mt-1 break-all text-sm font-medium text-gray-900">
                      {selectedFeedback.email}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">
                      Phone number
                    </p>

                    <p className="mt-1 text-sm font-medium text-gray-900">
                      {selectedFeedback.phone}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">
                      Order number
                    </p>

                    <p className="mt-1 text-sm font-medium text-gray-900">
                      {selectedFeedback.orderNumber || "Not provided"}
                    </p>
                  </div>

                  <div className="sm:col-span-2">
                    <p className="text-xs text-gray-500">
                      Submission date
                    </p>

                    <p className="mt-1 text-sm font-medium text-gray-900">
                      {formatDateTime(selectedFeedback.createdAt)}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="mb-3 font-semibold text-gray-900">
                  Customer ratings
                </h3>

                <div className="space-y-2">
                  <RatingSummary
                    label="Product quality"
                    value={selectedFeedback.productQualityRating}
                    icon={Package}
                  />

                  <RatingSummary
                    label="Price satisfaction"
                    value={selectedFeedback.priceRating}
                    icon={BadgeDollarSign}
                  />

                  <RatingSummary
                    label="Customer service"
                    value={selectedFeedback.customerServiceRating}
                    icon={Headset}
                  />
                </div>
              </div>

              <div>
                <h3 className="mb-3 font-semibold text-gray-900">
                  Customer comments
                </h3>

                <div className="min-h-20 rounded-lg border border-gray-200 bg-gray-50 p-4">
                  {selectedFeedback.comments?.trim() ? (
                    <p className="whitespace-pre-wrap text-sm leading-6 text-gray-700">
                      {selectedFeedback.comments}
                    </p>
                  ) : (
                    <p className="text-sm italic text-gray-400">
                      No additional comments provided.
                    </p>
                  )}
                </div>
              </div>

              <div>
                <h3 className="mb-3 font-semibold text-gray-900">
                  Recommendation
                </h3>

                <div className="flex items-center gap-2 rounded-lg border border-gray-200 p-4">
                  {selectedFeedback.wouldRecommend ? (
                    <>
                      <CheckCircle2
                        size={19}
                        className="text-[#008751]"
                      />

                      <span className="text-sm font-medium text-gray-800">
                        This customer would recommend MOgrace Auto Parts.
                      </span>
                    </>
                  ) : (
                    <>
                      <X
                        size={19}
                        className="text-red-500"
                      />

                      <span className="text-sm font-medium text-gray-800">
                        This customer would not recommend MOgrace Auto Parts.
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div>
                <h3 className="mb-3 font-semibold text-gray-900">
                  Update feedback status
                </h3>

                <div className="flex flex-wrap gap-2">
                  {(
                    ["pending", "reviewed", "resolved"] as const
                  ).map((status) => (
                    <button
                      key={status}
                      type="button"
                      disabled={
                        updatingFeedbackId === selectedFeedback._id ||
                        selectedFeedback.status === status
                      }
                      onClick={() =>
                        void updateFeedbackStatus(
                          selectedFeedback._id,
                          status
                        )
                      }
                      className={`rounded-lg border px-3 py-2 text-sm font-medium capitalize transition disabled:cursor-not-allowed disabled:opacity-50 ${
                        selectedFeedback.status === status
                          ? "border-[#008751] bg-green-50 text-[#008751]"
                          : "border-gray-300 text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      {updatingFeedbackId === selectedFeedback._id &&
                      selectedFeedback.status !== status ? (
                        <span className="inline-flex items-center gap-2">
                          <LoaderCircle
                            size={14}
                            className="animate-spin"
                          />
                          Updating
                        </span>
                      ) : (
                        status
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse justify-between gap-2 border-t border-gray-200 p-5 sm:flex-row">
              <button
                type="button"
                onClick={() =>
                  setFeedbackToDelete(selectedFeedback)
                }
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
              >
                <Trash2 size={16} />
                Delete feedback
              </button>

              <button
                type="button"
                onClick={() => setSelectedFeedbackId(null)}
                className="rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-gray-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation dialog */}
      {feedbackToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-600">
              <AlertTriangle size={23} />
            </div>

            <h2 className="text-lg font-bold text-gray-900">
              Delete feedback?
            </h2>

            <p className="mt-2 text-sm leading-6 text-gray-600">
              You are about to permanently delete the feedback submitted by{" "}
              <strong className="font-semibold text-gray-900">
                {feedbackToDelete.fullName}
              </strong>
              .
            </p>

            <p className="mt-2 text-sm leading-6 text-red-600">
              This action cannot be undone. The feedback record will be
              permanently removed.
            </p>

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={deletingFeedbackId !== null}
                onClick={() => setFeedbackToDelete(null)}
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={deletingFeedbackId !== null}
                onClick={() => void deleteFeedback()}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deletingFeedbackId === feedbackToDelete._id ? (
                  <>
                    <LoaderCircle
                      size={16}
                      className="animate-spin"
                    />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 size={16} />
                    Delete permanently
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
