import ShellLoader from "@/components/ShellLoader";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return <ShellLoader>{children}</ShellLoader>;
}
