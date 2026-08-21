import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Razorpay Agent Studio — AI Subscription Recovery Suite',
  description: 'Predict, prevent, recover, and convert failed subscription payments with Razorpay\'s AI-Powered Agent Suite.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet" />
      </head>
      <body>
        <div className="decor-orb orb-pink"></div>
        <div className="decor-orb orb-purple"></div>
        <div className="decor-orb orb-yellow"></div>
        <div className="decor-orb orb-blue"></div>
        {children}
      </body>
    </html>
  );
}
