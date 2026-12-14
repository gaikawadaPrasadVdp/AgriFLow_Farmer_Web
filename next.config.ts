import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
  async redirects() {
    return [
      { source: "/seeds-catalog", destination: "/seeds", permanent: false },
      { source: "/farmer", destination: "/dashboard", permanent: false },
      { source: "/farmer/dashboard", destination: "/dashboard", permanent: false },
      { source: "/farmer/crops", destination: "/crops", permanent: false },
      { source: "/farmer/crops/:path*", destination: "/crops/:path*", permanent: false },
      { source: "/farmer/seeds", destination: "/seed-store", permanent: false },
      { source: "/farmer/seed-store", destination: "/seed-store", permanent: false },
      { source: "/farmer/grain-sales", destination: "/grain-sales", permanent: false },
      { source: "/farmer/booking-slots", destination: "/warehouses", permanent: false },
      { source: "/farmer/warehouses", destination: "/warehouses", permanent: false },
      { source: "/farmer/transactions", destination: "/transactions", permanent: false },
      { source: "/farmer/notifications", destination: "/notifications", permanent: false },
      { source: "/farmer/profile", destination: "/profile", permanent: false },
      { source: "/farmer/settings", destination: "/settings", permanent: false },
    ];
  },
  async rewrites() {
    const backendUrl = (
      process.env.BACKEND_API_URL || "https://agriflow-backend-760e.onrender.com"
    ).replace(/\/+$/, "");
    console.log("Backend URL:", backendUrl); 
    return [
      {
        source: "/api/v1/:path*",
        destination: `${backendUrl}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
