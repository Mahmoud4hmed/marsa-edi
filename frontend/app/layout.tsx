import "./globals.css";

export const viewport = { interactiveWidget: "resizes-content" } as const;

export const metadata = {
  title: "مرسى | Marsa EDI",
  description: "إدارة الشحن الدولي وتبادل المستندات • International shipping and EDI",
  icons: { icon: "/mark.svg" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
