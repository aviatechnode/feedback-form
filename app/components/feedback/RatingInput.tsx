
"use client";

import { Star } from "lucide-react";

interface RatingInputProps {
  label: string;
  description: string;
  value: number;
  onChange: (value: number) => void;
  error?: string;
}

export default function RatingInput({
  label,
  description,
  value,
  onChange,
  error,
}: RatingInputProps) {
  return (
    <div className="w-full min-w-0 space-y-3">
      {/* Rating heading */}
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-gray-900 sm:text-base">
          {label}
        </h3>

        <p className="mt-1 text-xs leading-relaxed text-gray-500 sm:text-sm">
          {description}
        </p>
      </div>

      {/* Rating controls */}
      <div
        className="flex flex-wrap items-center gap-x-2 gap-y-2"
        role="radiogroup"
        aria-label={label}
      >
        <div className="flex items-center gap-1 sm:gap-2">
          {[1, 2, 3, 4, 5].map((rating) => (
            <button
              key={rating}
              type="button"
              role="radio"
              aria-checked={value === rating}
              aria-label={`${rating} out of 5 stars`}
              onClick={() => onChange(rating)}
              className="
                flex h-10 w-10 items-center justify-center
                rounded-lg transition-all duration-200
                hover:scale-110 hover:bg-green-50
                active:scale-95
                focus-visible:outline-none
                focus-visible:ring-2
                focus-visible:ring-[#008751]
                focus-visible:ring-offset-2
                sm:h-11 sm:w-11
              "
            >
              <Star
                className={`h-6 w-6 transition-colors sm:h-7 sm:w-7 ${
                  rating <= value
                    ? "fill-[#008751] text-[#008751]"
                    : "text-gray-300"
                }`}
                strokeWidth={1.8}
              />
            </button>
          ))}
        </div>

        {/* Selected rating */}
        <span className="whitespace-nowrap text-xs font-medium text-gray-600 sm:ml-2 sm:text-sm">
          {value > 0 ? `${value}/5` : "Not rated"}
        </span>
      </div>

      {/* Validation error */}
      {error && (
        <p
          className="wrap-break-word text-xs leading-relaxed text-red-600"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  );
}
