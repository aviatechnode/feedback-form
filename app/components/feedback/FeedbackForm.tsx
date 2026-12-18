
"use client";

import { useState, type FormEvent } from "react";
import {
  CheckCircle2,
  LoaderCircle,
  MessageSquareText,
  Send,
  ShieldCheck,
} from "lucide-react";

import RatingInput from "./RatingInput";

interface FeedbackFormData {
  fullName: string;
  email: string;
  phone: string;
  orderNumber: string;
  productQualityRating: number;
  priceRating: number;
  customerServiceRating: number;
  comments: string;
  wouldRecommend: boolean | null;
}

const initialFormData: FeedbackFormData = {
  fullName: "",
  email: "",
  phone: "",
  orderNumber: "",
  productQualityRating: 0,
  priceRating: 0,
  customerServiceRating: 0,
  comments: "",
  wouldRecommend: null,
};

export default function FeedbackForm() {
  const [formData, setFormData] =
    useState<FeedbackFormData>(initialFormData);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  function updateField<K extends keyof FeedbackFormData>(
    field: K,
    value: FeedbackFormData[K]
  ) {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: "",
    }));
  }

  function validateForm() {
    const newErrors: Record<string, string> = {};

    if (formData.fullName.trim().length < 2) {
      newErrors.fullName = "Please enter your full name.";
    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        formData.email.trim()
      )
    ) {
      newErrors.email = "Please enter a valid email address.";
    }

    if (formData.phone.trim().length < 7) {
      newErrors.phone = "Please enter a valid phone number.";
    }

    if (formData.productQualityRating < 1) {
      newErrors.productQualityRating =
        "Please rate the product quality.";
    }

    if (formData.priceRating < 1) {
      newErrors.priceRating =
        "Please rate our product pricing.";
    }

    if (formData.customerServiceRating < 1) {
      newErrors.customerServiceRating =
        "Please rate the customer service experience.";
    }

    if (formData.wouldRecommend === null) {
      newErrors.wouldRecommend =
        "Please select an option.";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setErrorMessage("");
    setSuccess(false);

    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        if (result.errors) {
          const apiErrors: Record<string, string> = {};

          Object.entries(result.errors).forEach(
            ([field, messages]) => {
              if (
                Array.isArray(messages) &&
                messages.length > 0
              ) {
                apiErrors[field] = String(messages[0]);
              }
            }
          );

          setErrors(apiErrors);
        }

        throw new Error(
          result.message || "Unable to submit your feedback."
        );
      }

      setFormData(initialFormData);
      setErrors({});
      setSuccess(true);

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-gray-300 bg-white px-3.5 py-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#008751] focus:ring-2 focus:ring-[#008751]/10 disabled:bg-gray-100";

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-8"
      noValidate
    >
      {/* Success message */}
      {success && (
        <div
          role="status"
          className="flex gap-3 rounded-xl border border-green-200 bg-green-50 p-4"
        >
          <CheckCircle2
            className="mt-0.5 shrink-0 text-[#008751]"
            size={22}
          />

          <div>
            <h3 className="text-sm font-semibold text-green-900">
              Feedback submitted successfully!
            </h3>

            <p className="mt-1 text-sm text-green-800">
              Thank you for taking the time to share your
              experience with MOgrace Auto Parts.
            </p>
          </div>
        </div>
      )}

      {/* Error message */}
      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {errorMessage}
        </div>
      )}

      {/* Customer information */}
      <section className="space-y-5">
        <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
          <MessageSquareText
            size={19}
            className="text-[#008751]"
          />

          <h2 className="text-base font-semibold text-gray-900">
            Customer Information
          </h2>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <label
              htmlFor="fullName"
              className="text-sm font-medium text-gray-700"
            >
              Full Name <span className="text-red-500">*</span>
            </label>

            <input
              id="fullName"
              name="fullName"
              type="text"
              autoComplete="name"
              placeholder="Enter your full name"
              value={formData.fullName}
              onChange={(e) =>
                updateField("fullName", e.target.value)
              }
              disabled={loading}
              className={inputClass}
            />

            {errors.fullName && (
              <p className="text-xs text-red-600">
                {errors.fullName}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label
              htmlFor="email"
              className="text-sm font-medium text-gray-700"
            >
              Email Address <span className="text-red-500">*</span>
            </label>

            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={formData.email}
              onChange={(e) =>
                updateField("email", e.target.value)
              }
              disabled={loading}
              className={inputClass}
            />

            {errors.email && (
              <p className="text-xs text-red-600">
                {errors.email}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label
              htmlFor="phone"
              className="text-sm font-medium text-gray-700"
            >
              Phone Number <span className="text-red-500">*</span>
            </label>

            <input
              id="phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder="e.g. 08012345678"
              value={formData.phone}
              onChange={(e) =>
                updateField("phone", e.target.value)
              }
              disabled={loading}
              className={inputClass}
            />

            {errors.phone && (
              <p className="text-xs text-red-600">
                {errors.phone}
              </p>
            )}
          </div>

          <div className="space-y-2 sm:col-span-2">
            <label
              htmlFor="orderNumber"
              className="text-sm font-medium text-gray-700"
            >
              Order Number{" "}
              <span className="font-normal text-gray-400">
                (Optional)
              </span>
            </label>

            <input
              id="orderNumber"
              name="orderNumber"
              type="text"
              placeholder="e.g. MG-10482"
              value={formData.orderNumber}
              onChange={(e) =>
                updateField(
                  "orderNumber",
                  e.target.value.toUpperCase()
                )
              }
              disabled={loading}
              className={inputClass}
            />
          </div>
        </div>
      </section>

      {/* Customer ratings */}
      <section className="space-y-6">
        <div className="border-b border-gray-100 pb-3">
          <h2 className="text-base font-semibold text-gray-900">
            Rate Your Experience
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Select a star rating for each category.
          </p>
        </div>

        <RatingInput
          label="Product Quality"
          description="How would you rate the quality, condition and performance of the product?"
          value={formData.productQualityRating}
          onChange={(value) =>
            updateField("productQualityRating", value)
          }
          error={errors.productQualityRating}
        />

        <div className="border-t border-gray-100" />

        <RatingInput
          label="Price Satisfaction"
          description="How would you rate the fairness of our product prices and the value you received for your money?"
          value={formData.priceRating}
          onChange={(value) =>
            updateField("priceRating", value)
          }
          error={errors.priceRating}
        />

        <div className="border-t border-gray-100" />

        <RatingInput
          label="Customer Service Experience"
          description="How would you rate our staff's professionalism, communication and assistance?"
          value={formData.customerServiceRating}
          onChange={(value) =>
            updateField("customerServiceRating", value)
          }
          error={errors.customerServiceRating}
        />
      </section>

      {/* Additional comments */}
      <section className="space-y-3">
        <div>
          <label
            htmlFor="comments"
            className="text-sm font-semibold text-gray-900"
          >
            Additional Comments
          </label>

          <p className="mt-1 text-xs text-gray-500">
            Tell us what you liked or where we can improve.
          </p>
        </div>

        <textarea
          id="comments"
          name="comments"
          rows={4}
          maxLength={2000}
          placeholder="Share your experience with us..."
          value={formData.comments}
          onChange={(e) =>
            updateField("comments", e.target.value)
          }
          disabled={loading}
          className={`${inputClass} resize-y`}
        />

        <p className="text-right text-xs text-gray-400">
          {formData.comments.length}/2000
        </p>
      </section>

      {/* Recommendation */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-gray-900">
          Would you recommend MOgrace Auto Parts to others?
        </h2>

        <div className="flex flex-wrap gap-3">
          {[
            { label: "Yes", value: true },
            { label: "No", value: false },
          ].map((option) => (
            <label
              key={option.label}
              className={`flex cursor-pointer items-center gap-2 rounded-lg border px-5 py-3 text-sm transition ${
                formData.wouldRecommend === option.value
                  ? "border-[#008751] bg-green-50 text-[#008751]"
                  : "border-gray-200 text-gray-700 hover:border-gray-300"
              }`}
            >
              <input
                type="radio"
                name="wouldRecommend"
                checked={
                  formData.wouldRecommend === option.value
                }
                onChange={() =>
                  updateField("wouldRecommend", option.value)
                }
                disabled={loading}
                className="accent-[#008751]"
              />

              <span className="font-medium">
                {option.label}
              </span>
            </label>
          ))}
        </div>

        {errors.wouldRecommend && (
          <p className="text-xs text-red-600">
            {errors.wouldRecommend}
          </p>
        )}
      </section>

      {/* Privacy note */}
      <div className="flex gap-2 rounded-lg bg-gray-50 p-3">
        <ShieldCheck
          size={18}
          className="shrink-0 text-[#008751]"
        />

        <p className="text-xs leading-5 text-gray-500">
          Your information will be used to help us understand
          your experience and improve our products and services.
        </p>
      </div>

      {/* Submit */}
      <button
        type="submit"
        disabled={loading}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#008751] px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-[#006b40] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#008751] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? (
          <>
            <LoaderCircle size={18} className="animate-spin" />
            Submitting Feedback...
          </>
        ) : (
          <>
            <Send size={17} />
            Submit Feedback
          </>
        )}
      </button>

      <p className="text-center text-xs text-gray-400">
        Thank you for choosing MOgrace Auto Parts.
      </p>
    </form>
  );
}
