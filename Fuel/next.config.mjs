/** @type {import('next').NextConfig} */
const isStaticExport = process.env.FUEL_STATIC_EXPORT === 'true';
const rawBasePath = process.env.NEXT_PUBLIC_BASE_PATH?.trim() || (isStaticExport ? '/fuel-app' : '');
const normalizedBasePath = rawBasePath.replace(/\/+$/, '');

const nextConfig = {
  reactStrictMode: true,
  ...(isStaticExport && {
    output: 'export',
    basePath: normalizedBasePath,
    assetPrefix: normalizedBasePath ? `${normalizedBasePath}/` : undefined,
    trailingSlash: true,
    images: {
      unoptimized: true,
    },
  }),
};

export default nextConfig;
