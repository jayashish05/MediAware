import "./globals.css";

export const metadata = {
  title: "MediAware - Health Information Assistant",
  description: "AI-powered WhatsApp chatbot providing instant access to reliable health information, disease awareness, prevention tips, and vaccination details.",
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
