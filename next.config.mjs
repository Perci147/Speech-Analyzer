/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Lets a second local server (for example, automated tests) use its own build folder
  // so it doesn't collide with a running `npm run dev`. Defaults to Next.js's usual ".next".
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;
