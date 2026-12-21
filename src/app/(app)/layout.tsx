import { Shell } from "@/components/Shell";
import { StoreProvider } from "@/components/Store";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      <Shell>{children}</Shell>
    </StoreProvider>
  );
}
