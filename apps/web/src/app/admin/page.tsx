import dynamic from "next/dynamic";
import { Header } from "@/components/header";
import { DisclaimerBanner } from "@/components/disclaimer-banner";

const AdminDashboardWrapper = dynamic(
  () =>
    import("@/components/admin/admin-dashboard").then((m) => m.AdminDashboardWrapper),
  { ssr: false }
);

export const metadata = {
  title: "Admin - tilt",
  description: "Risk management and admin for Tilt V3 P2P markets.",
};

export default function AdminPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <DisclaimerBanner />

      <main className="flex-1 container max-w-7xl mx-auto px-4 py-6 md:py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight">Admin — Risk</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Monitor exposure and run owner actions for V3 P2P markets.
          </p>
        </div>

        <AdminDashboardWrapper />
      </main>
    </div>
  );
}
