import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "DEFCON - Missile Command Game",
  description: "Nuclear Missile Defense Game",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 0, backgroundColor: "#000" }}>
        {children}
      </body>
    </html>
  );
}
