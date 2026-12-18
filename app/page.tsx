
import { MessageSquareHeart } from "lucide-react";
import FeedbackForm from "./components/feedback/FeedbackForm";
import CurrentYear from "./components/CurrentYear";
import Image from "next/image";
import logo from "./assets/logo.png";


export const metadata = {
  title: "Customer Feedback | MOgrace Auto Parts",
  description: "Share your experience with MOgrace Auto Parts. Your feedback helps us improve our products and services.",
};

export default function FeedbackPage() {
  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10 sm:py-14">
      <div className="mx-auto max-w-2xl">
        {/* Brand header */}
        <header className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-2xl text-white shadow-sm">
            <Image src={logo} alt="" width={100} height={100} />
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-gray-950 sm:text-3xl">
            MOgrace Auto Parts
          </h1>

          <p className="mt-2 text-sm font-medium text-[#008751]">
            Voice of Customers | Feedback Form
          </p>

          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-gray-500">
            We value your opinion. Tell us about your experience
            with our products, delivery and customer service.
            Your feedback helps us serve you better.
          </p>
        </header>

        {/* Feedback form */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-8">
          <FeedbackForm />
        </div>

        {/* Footer */}
        <footer className="mt-8 text-center">
          <p className="text-xs text-gray-400">
            © <CurrentYear /> MOgrace Auto Parts. All rights reserved.
          </p>
        </footer>
      </div>
    </main>
  );
}
