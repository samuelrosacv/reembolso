import "./globals.css";

export const metadata = {
  title: { default: "Reembolso", template: "%s · Reembolso" },
  description: "Controle pessoal de reembolso médico.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
