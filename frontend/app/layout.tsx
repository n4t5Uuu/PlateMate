import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Archivo, JetBrains_Mono } from "next/font/google";
import "./globals.css";

// Clerk's own wording; PlateMate says "log in".
const clerkSubtitle = "Welcome back! Please log in to continue";
const clerkText = {
  signIn: {
    start: { subtitle: clerkSubtitle, subtitleCombined: clerkSubtitle },
  },
};

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PlateMate",
  description: "Version control and critique for architectural plates.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ClerkProvider localization={clerkText}>{children}</ClerkProvider>
      </body>
    </html>
  );
}
